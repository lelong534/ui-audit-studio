// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseCssColor,
  rgbToHex,
  rgbToHsl,
  hslToRgb,
  colorDistance,
  isNeutralColor,
  isNeonColor,
  isWarmColor,
  isCoolColor,
  compositeOver,
  relativeLuminance,
  contrastRatio,
  suggestAccessibleForeground,
  detectZk7,
  scanDocument,
  exportConfig,
  exportAllConfigs,
  generateHtmlReport,
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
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

describe('Sprint 2 — Color Helpers (HSL, Distance, Neutral, Neon, Warm/Cool)', () => {
  it('converts RGB <-> HSL and classifies neutral, neon, warm, cool colors', () => {
    const cobalt = parseCssColor('#1D4ED8')!;
    const hsl = rgbToHsl(cobalt);
    expect(hsl.h).toBeGreaterThan(210);
    expect(hsl.h).toBeLessThan(240);
    const back = hslToRgb(hsl);
    expect(colorDistance(cobalt, back)).toBeLessThan(5);

    expect(isNeutralColor(parseCssColor('#FFFFFF')!)).toBe(true);
    expect(isNeutralColor(parseCssColor('#F1F5F9')!)).toBe(true);
    expect(isNeutralColor(parseCssColor('#0F172A')!)).toBe(false);
    expect(isNeutralColor(parseCssColor('#000000')!)).toBe(true);

    expect(isNeonColor(parseCssColor('#00FF00')!)).toBe(true);
    expect(isNeonColor(parseCssColor('#FF00FF')!)).toBe(true);
    expect(isNeonColor(parseCssColor('#1D4ED8')!)).toBe(false);

    expect(isWarmColor(parseCssColor('#DC2626')!)).toBe(true);
    expect(isCoolColor(parseCssColor('#059669')!)).toBe(true);
    expect(isCoolColor(parseCssColor('#1D4ED8')!)).toBe(true);
  });
});

describe('Sprint 2 — Comprehensive Checklist Rules (UI_01 -> UI_08)', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('UI_01: detects brand color mismatch, paid font license, BCT footer in ecommerceMode, and missing favicon', () => {
    document.head.innerHTML = `<title>Shop Demo</title>`;
    document.body.innerHTML = `
      <header style="background-color: #FFFFFF; padding: 12px;">
        <img src="/logo.png" alt="Brand Logo" style="width: 120px; height: 40px;" />
      </header>
      <main style="background-color: #FFFFFF; padding: 16px;">
        <p style="font-family: 'SF Pro', sans-serif; font-size: 14px; color: #0F172A;">Sản phẩm nổi bật</p>
        <button style="background-color: #EC4899; color: #FFFFFF; font-family: Inter; font-size: 14px; height: 36px;">
          Mua ngay
        </button>
      </main>
      <footer style="background-color: #F8FAFC; padding: 16px;">
        <span>© 2026 Shop Demo</span>
      </footer>
    `;

    const report = scanDocument(document, {
      productType: 'ecommerce',
      ecommerceMode: true,
      brandProfile: { brandColors: ['#1D4ED8', '#0F172A'] },
    });

    const codes = new Set(report.issues.map((i) => i.checklistCode));
    expect(codes.has('UI_01.1')).toBe(true); // #EC4899 vs #1D4ED8
    expect(codes.has('UI_01.3')).toBe(true); // SF Pro paid font
    expect(codes.has('UI_01.4')).toBe(true); // Missing online.gov.vn
    expect(codes.has('UI_01.6')).toBe(true); // Missing favicon

    expect(report.brandEvidence.favicon.valid).toBe(false);
    expect(report.brandEvidence.hasBctFooterLink).toBe(false);
    expect(report.brandEvidence.fontLicenses.some((f) => f.family === 'SF Pro' && f.licenseStatus === 'paid-warning')).toBe(true);
    expect(report.brandEvidence.logos.length).toBe(1);
    expect(report.summary.checklistSummary).toHaveLength(8);
    expect(report.manualChecklist).toHaveLength(5);

    // Verify BCT passes when online.gov.vn link exists
    document.body.querySelector('footer')!.innerHTML = `<a href="http://online.gov.vn/Home/WebDetails/12345">Bộ Công Thương</a>`;
    document.head.innerHTML = `<title>Shop</title><link rel="icon" href="/favicon.ico" /><link rel="apple-touch-icon" href="/apple.png" />`;
    const report2 = scanDocument(document, { productType: 'ecommerce' });
    expect(report2.brandEvidence.hasBctFooterLink).toBe(true);
    expect(report2.brandEvidence.favicon.valid).toBe(true);
    expect(report2.issues.some((i) => i.checklistCode === 'UI_01.4')).toBe(false);
    expect(report2.issues.some((i) => i.checklistCode === 'UI_01.6')).toBe(false);
  });

  it('UI_02 & UI_03: detects outdated border, control < 32px, heavy shadow, and tight box padding', () => {
    document.body.innerHTML = `
      <div class="z-window" style="border: 2px ridge #CBD5E1; padding: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); background-color: #FFFFFF;">
        <input class="z-textbox" type="text" style="height: 24px; font-family: Inter; font-size: 14px;" value="Mã KH" />
        <button class="z-button" style="height: 26px; font-family: Inter; font-size: 14px; background-color: #1D4ED8; color: #FFFFFF;">Tìm</button>
      </div>
    `;

    const report = scanDocument(document);
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));
    expect(ruleIds.has('outdated-border-style')).toBe(true); // UI_02.1
    expect(ruleIds.has('control-min-height')).toBe(true); // UI_02.2
    expect(ruleIds.has('heavy-box-shadow')).toBe(true); // UI_02.4
    expect(ruleIds.has('box-padding-tight')).toBe(true); // UI_03.2
  });

  it('UI_04 & UI_07.1: detects neon color, non-text contrast fail, >3 text colors, link collision, and exempts disabled elements from WCAG', () => {
    document.body.innerHTML = `
      <main style="background-color: #FFFFFF; padding: 16px;">
        <p style="color: #0F172A; font-family: Inter; font-size: 14px;">Văn bản 1</p>
        <p style="color: #1E3A8A; font-family: Inter; font-size: 14px;">Văn bản 2</p>
        <p style="color: #581C87; font-family: Inter; font-size: 14px;">Văn bản 3</p>
        <p style="color: #115E59; font-family: Inter; font-size: 14px;">Văn bản 4</p>
        <span style="color: #00FF00; background-color: #000000; font-family: Inter; font-size: 14px;">Neon text</span>
        <a href="/detail" style="color: #0F172A; text-decoration: none; font-family: Inter; font-size: 14px;">Xem chi tiết</a>
        <input type="text" style="height: 36px; border: 1px solid #E2E8F0; background-color: #FFFFFF; font-family: Inter; font-size: 14px;" value="Border nhạt" />
        <button disabled style="color: #CBD5E1; background-color: #FFFFFF; font-family: Inter; font-size: 14px; height: 36px;">
          Nút vô hiệu hóa
        </button>
      </main>
    `;

    const report = scanDocument(document);
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));
    expect(ruleIds.has('neon-color-warning')).toBe(true); // UI_04.1
    expect(ruleIds.has('non-text-contrast-fail')).toBe(true); // UI_04.2
    expect(ruleIds.has('too-many-text-colors')).toBe(true); // UI_04.4
    expect(ruleIds.has('link-color-collision')).toBe(true); // UI_04.4

    // Disabled button MUST NOT trigger WCAG contrast failure (UI_07.1 exemption)
    const disabledWcag = report.issues.find(
      (i) => i.ruleId === 'wcag-contrast-fail' && i.textSnippet.includes('vô hiệu hóa'),
    );
    expect(disabledWcag).toBeUndefined();
  });

  it('UI_05: detects typography issues across UI_05.1 through UI_05.6', () => {
    const longText =
      'Đây là một đoạn văn bản rất dài dùng để kiểm định quy tắc căn lề, hiệu ứng chữ và độ dài dòng trong hệ thống quản lý doanh nghiệp hiện đại.';
    document.body.innerHTML = `
      <main style="background-color: #FFFFFF; padding: 16px;">
        <h1 style="font-family: Inter; font-size: 24px; line-height: 44px; color: #0F172A;">Tiêu đề line-height quá lớn</h1>
        <p style="font-family: Georgia; font-size: 12px; line-height: 14px; text-shadow: 1px 1px 2px #000; text-transform: uppercase; text-align: justify; text-indent: 24px; width: 1400px; color: #0F172A; margin-bottom: 4px;">
          ${longText}
        </p>
        <p style="font-family: Inter; font-size: 14px; color: #0F172A;">Đoạn tiếp theo</p>
        <small style="font-family: Inter; font-size: 10px; color: #475569;">Chú thích siêu nhỏ</small>
      </main>
    `;

    const report = scanDocument(document, { productType: 'management-app' });
    const codes = new Set(report.issues.map((i) => i.checklistCode));
    expect(codes.has('UI_05.1')).toBe(true); // text-shadow + uppercase abuse
    expect(codes.has('UI_05.2')).toBe(true); // serif in management-app
    expect(codes.has('UI_05.3')).toBe(true); // body < 14px & label < 12px
    expect(codes.has('UI_05.4')).toBe(true); // justify + text-indent
    expect(codes.has('UI_05.5')).toBe(true); // heading/body line-height + paragraph margin
    expect(codes.has('UI_05.6')).toBe(true); // line length > 120 chars
  });

  it('UI_06, UI_07 & UI_08: detects input/button height mismatch, heading hierarchy, >1 primary button, and color psychology mismatch', () => {
    document.body.innerHTML = `
      <main style="background-color: #FFFFFF; padding: 16px;">
        <h1 style="font-family: Inter; font-size: 18px; color: #0F172A;">H1 nhỏ hơn H2</h1>
        <h2 style="font-family: Inter; font-size: 24px; color: #0F172A;">H2 lớn hơn H1</h2>
        <form>
          <input type="text" style="height: 32px; font-family: Inter; font-size: 14px; border: 1px solid #475569;" value="Tên" />
          <button style="height: 40px; background-color: #1D4ED8; color: #FFFFFF; font-family: Inter; font-size: 14px;">Tạo mới</button>
          <button style="height: 40px; background-color: #059669; color: #FFFFFF; font-family: Inter; font-size: 14px;">Xóa đơn</button>
          <button style="height: 40px; background-color: #DC2626; color: #FFFFFF; font-family: Inter; font-size: 14px;">Lưu lại</button>
        </form>
      </main>
    `;

    const report = scanDocument(document);
    const codes = new Set(report.issues.map((i) => i.checklistCode));
    expect(codes.has('UI_06.1')).toBe(true); // input 32px vs button 40px
    expect(codes.has('UI_07.2')).toBe(true); // H1 <= H2
    expect(codes.has('UI_07.3')).toBe(true); // 2 primary filled buttons (#1D4ED8 & #059669)
    expect(codes.has('UI_08.1')).toBe(true); // "Xóa đơn" green & "Lưu lại" red

    // Every issue must carry valid Sprint 2 metadata
    for (const issue of report.issues) {
      expect(ALL_CHECKLIST_GROUPS).toContain(issue.checklistGroup);
      expect(CHECKLIST_GROUP_META[issue.checklistGroup]).toBeDefined();
      expect(issue.checklistCode).toMatch(/^UI_0[1-8]\.\d+$/);
      expect(['auto', 'semi-auto', 'manual']).toContain(issue.verificationMode);
    }
  });

  it('report-html.ts: renders UI_01..UI_08 checklist summary, Brand Evidence, and Interactive Manual Checklist', () => {
    document.head.innerHTML = `<title>ERP Portal</title><link rel="icon" href="/favicon.ico" />`;
    document.body.innerHTML = `
      <div class="z-page" style="background-color: #FFFFFF; padding: 16px;">
        <button class="z-button" style="height: 26px; background-color: #059669; color: #FFFFFF; font-family: Inter; font-size: 14px;">Xóa bản ghi</button>
      </div>
    `;

    const report = scanDocument(document);
    const html = generateHtmlReport(report);

    expect(html).toContain('Bảng tổng hợp Checklist UI_01 → UI_08');
    expect(html).toContain('Brand Evidence');
    expect(html).toContain('Checklist Thủ công tương tác');
    expect(html).toContain('UI_01.7');
    expect(html).toContain('UI_02.3');
    expect(html).toContain('UI_03.3');
    expect(html).toContain('UI_08.2');
    expect(html).toContain('UI_08.3');
    expect(html).toContain('data-filter-group="UI_01"');
    expect(html).toContain('data-filter-group="UI_08"');
    expect(html).toContain('manual-progress-badge');
  });
});
