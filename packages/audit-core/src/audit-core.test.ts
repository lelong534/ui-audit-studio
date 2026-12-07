// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseCssColor,
  rgbToHex,
  compositeOver,
  relativeLuminance,
  contrastRatio,
  suggestAccessibleForeground,
  detectZk7,
  scanDocument,
  exportConfig,
  exportAllConfigs,
  generateHtmlReport,
} from './index.js';

describe('color.ts — CSS Color Parsing & WCAG 2.1 Math', () => {
  it('parses hex, rgb/rgba, named colors, and transparent', () => {
    expect(parseCssColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseCssColor('#0f172a')).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(parseCssColor('rgb(29, 78, 216)')).toEqual({ r: 29, g: 78, b: 216, a: 1 });
    expect(parseCssColor('rgba(15, 23, 42, 0.5)')).toEqual({ r: 15, g: 23, b: 42, a: 0.5 });
    expect(parseCssColor('rgb(255 0 0 / 50%)')).toEqual({ r: 255, g: 0, b: 0, a: 0.5 });
    expect(parseCssColor('white')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseCssColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
    expect(parseCssColor('invalid-color')).toBeNull();
  });

  it('converts RGBA to uppercase hex and composites alpha over background', () => {
    expect(rgbToHex({ r: 15, g: 23, b: 42, a: 1 })).toBe('#0F172A');
    const comp = compositeOver(
      { r: 0, g: 0, b: 0, a: 0.5 },
      { r: 255, g: 255, b: 255, a: 1 },
    );
    expect(comp.r).toBe(128);
    expect(comp.g).toBe(128);
    expect(comp.b).toBe(128);
    expect(comp.a).toBe(1);
  });

  it('computes W3C relative luminance and contrast ratio accurately', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(relativeLuminance(black)).toBeCloseTo(0, 5);
    expect(relativeLuminance(white)).toBeCloseTo(1, 5);
    expect(contrastRatio(black, white)).toBeCloseTo(21, 2);

    // #94A3B8 on #FFFFFF fails AA (< 4.5:1)
    const muted = parseCssColor('#94A3B8')!;
    const ratio = contrastRatio(muted, white);
    expect(ratio).toBeGreaterThan(2.4);
    expect(ratio).toBeLessThan(3.0);
  });

  it('suggests closest accessible foreground on both light and dark backgrounds', () => {
    const white = parseCssColor('#FFFFFF')!;
    const muted = parseCssColor('#94A3B8')!;
    const lightFixAA = suggestAccessibleForeground(muted, white, 4.5);
    expect(lightFixAA.ratio).toBeGreaterThanOrEqual(4.5);
    expect(lightFixAA.hex).toMatch(/^#[0-9A-F]{6}$/);

    const lightFixAAA = suggestAccessibleForeground(muted, white, 7.0);
    expect(lightFixAAA.ratio).toBeGreaterThanOrEqual(7.0);

    const darkBg = parseCssColor('#0F172A')!;
    const dimText = parseCssColor('#475569')!;
    const darkFixAA = suggestAccessibleForeground(dimText, darkBg, 4.5);
    expect(darkFixAA.ratio).toBeGreaterThanOrEqual(4.5);
  });
});

describe('scanner.ts — ZK 7 Detection & DOM Scanning', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    delete (window as unknown as { zk?: unknown }).zk;
  });

  it('detects ZK 7 via .z-* classes and window.zk.version', () => {
    document.body.innerHTML = `
      <div class="z-page">
        <div class="z-window">
          <button class="z-button">Lưu</button>
          <span class="z-label">Khách hàng</span>
        </div>
      </div>
    `;
    (window as unknown as { zk?: { version: string } }).zk = { version: '7.0.8' };

    const info = detectZk7(document);
    expect(info.detected).toBe(true);
    expect(info.version).toBe('7.0.8');
    expect(info.widgetCount).toBe(4);
    expect(info.widgetClasses).toContain('.z-window');
    expect(info.widgetClasses).toContain('.z-button');
    expect(info.widgetClasses).toContain('.z-label');
  });

  it('detects Font drift, WCAG alpha-composited contrast fail, and Spacing off-grid with ZK 7 tags', () => {
    document.body.innerHTML = `
      <div class="z-page" style="background-color: rgb(255, 255, 255); font-family: Inter, sans-serif;">
        <div class="z-window" style="background-color: rgba(241, 245, 249, 0.8); padding-left: 7px; margin-top: 13px;">
          <span class="z-label" style="color: rgb(148, 163, 184); font-family: 'Times New Roman', serif; font-size: 15px;">
            Nhãn xám nhạt khó đọc
          </span>
          <button class="z-button" style="color: rgb(255, 255, 255); background-color: rgb(29, 78, 216); font-family: Inter; font-size: 14px; padding-top: 8px; padding-bottom: 8px;">
            Lưu đơn hàng
          </button>
        </div>
        <div id="ui-audit-overlay-root" data-ui-audit-ignore="true" style="color: rgb(200, 200, 200); padding-left: 11px;">
          Overlay nên bị bỏ qua
        </div>
      </div>
    `;

    const report = scanDocument(document);

    expect(report.zk7.detected).toBe(true);
    expect(report.summary.byCategory.wcag).toBeGreaterThanOrEqual(1);
    expect(report.summary.byCategory.font).toBeGreaterThanOrEqual(2); // family + size 15px
    expect(report.summary.byCategory.spacing).toBeGreaterThanOrEqual(2); // 7px, 13px

    // Overlay must be ignored
    const overlayIssue = report.issues.find((i) => i.selector.includes('ui-audit-overlay-root'));
    expect(overlayIssue).toBeUndefined();

    // Check WCAG issue details & ZK 7 widget class
    const wcagIssue = report.issues.find((i) => i.category === 'wcag');
    expect(wcagIssue).toBeDefined();
    expect(wcagIssue?.zkWidgetClass).toBe('.z-label');
    expect(wcagIssue?.contrast?.ratio).toBeLessThan(4.5);
    expect(wcagIssue?.contrast?.suggestedRatio).toBeGreaterThanOrEqual(4.5);

    // Check spacing tie-breaking prefers baseUnit multiple (7px with scale [6,8] -> 8px multiple of 4)
    const padIssue = report.issues.find((i) => i.property === 'padding-left');
    expect(padIssue?.currentValue).toBe('7px');
    expect(padIssue?.recommendedValue).toBe('8px');
    expect(padIssue?.zkWidgetClass).toBe('.z-window');

    expect(report.summary.score).toBeLessThan(100);
    expect(['A', 'B', 'C', 'D', 'F']).toContain(report.summary.grade);
  });

  it('scores 100 (Grade A) on a fully compliant DOM', () => {
    document.body.innerHTML = `
      <main style="background-color: rgb(255, 255, 255); padding: 16px;">
        <h1 style="color: rgb(15, 23, 42); font-family: Inter; font-size: 24px; margin-bottom: 16px;">Tiêu đề đạt chuẩn</h1>
        <p style="color: rgb(51, 65, 85); font-family: Inter; font-size: 14px; margin-bottom: 8px;">Nội dung rõ nét chuẩn WCAG AA.</p>
      </main>
    `;

    const report = scanDocument(document);
    expect(report.summary.totalIssues).toBe(0);
    expect(report.summary.score).toBe(100);
    expect(report.summary.grade).toBe('A');
  });
});

describe('exporters.ts & report-html.ts — Config Exports & Standalone HTML/PDF Report', () => {
  it('exports all 4 formats and generates self-contained printable HTML report', () => {
    document.body.innerHTML = `
      <div class="z-page" style="background-color: rgb(255, 255, 255);">
        <div class="z-window" style="padding-left: 7px;">
          <span class="z-label" style="color: rgb(148, 163, 184); font-family: Georgia; font-size: 15px;">Thông báo</span>
        </div>
      </div>
    `;
    const report = scanDocument(document);

    const all = exportAllConfigs(report);
    expect(all).toHaveLength(4);

    const lessFile = exportConfig(report, 'zk7-less');
    expect(lessFile.filename).toBe('_zkvariables.less');
    expect(lessFile.content).toContain('@baseFontFamily:');
    expect(lessFile.content).toContain('@baseSpacingUnit:');

    const cssFile = exportConfig(report, 'zk7-css-override');
    expect(cssFile.filename).toBe('zk-audit-override.css');
    expect(cssFile.content).toContain('.z-label');
    expect(cssFile.content).toContain('.z-window');

    const varsFile = exportConfig(report, 'css-variables');
    expect(varsFile.filename).toBe('tokens.css');
    expect(varsFile.content).toContain(':root');

    const jsonFile = exportConfig(report, 'design-tokens-json');
    expect(jsonFile.filename).toBe('tokens.json');
    const parsed = JSON.parse(jsonFile.content);
    expect(parsed.color.text.primary.$type).toBe('color');
    expect(parsed.$extensions['ui-audit-studio'].zk7Detected).toBe(true);

    const html = generateHtmlReport(report);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('In / Lưu PDF');
    expect(html).toContain('Tóm tắt điều hành (Executive Summary)');
    expect(html).toContain('Tổng hợp Widget ZK 7 bị ảnh hưởng');
    expect(html).toContain('@media print');
    expect(html).toContain('size: A4');
    expect(html).toContain('break-inside: avoid');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain('swatch-dot');
  });
});
