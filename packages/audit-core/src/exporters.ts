import type { AuditIssue, AuditReport, ExportFormat, ExportedFile } from './types.js';

function getPrimaryFont(report: AuditReport): string {
  return report.config.allowedFonts[0] ?? 'Inter';
}

function getFontStack(report: AuditReport): string {
  const primary = getPrimaryFont(report);
  return `'${primary}', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif`;
}

function getRecommendedTextColor(report: AuditReport): string {
  const wcagIssue = report.issues.find(
    (i) => i.category === 'wcag' && i.contrast && !i.zkWidgetClass?.includes('button'),
  );
  if (wcagIssue?.contrast?.suggestedForeground) {
    return wcagIssue.contrast.suggestedForeground;
  }
  return report.summary.paletteDetected.primaryText || '#0F172A';
}

function getRecommendedButtonColors(report: AuditReport): { text: string; bg: string } {
  const btnIssue = report.issues.find(
    (i) => i.category === 'wcag' && i.zkWidgetClass?.includes('button') && i.contrast,
  );
  if (btnIssue?.contrast) {
    return {
      text: btnIssue.contrast.suggestedForeground,
      bg: btnIssue.contrast.background,
    };
  }
  return {
    text: '#FFFFFF',
    bg: report.summary.paletteDetected.accent || '#1D4ED8',
  };
}

function generateZk7Less(report: AuditReport): string {
  const fontStack = getFontStack(report);
  const textColor = getRecommendedTextColor(report);
  const bgColor = report.summary.paletteDetected.background || '#FFFFFF';
  const borderColor = report.summary.paletteDetected.border || '#E2E8F0';
  const btn = getRecommendedButtonColors(report);
  const baseSpacing = report.config.spacingBaseUnit || 4;
  const baseFontSize = report.config.allowedFontSizes.includes(14)
    ? 14
    : (report.config.allowedFontSizes[0] ?? 14);
  const titleFontSize = report.config.allowedFontSizes.includes(16)
    ? 16
    : baseFontSize + 2;

  return `// =============================================================================
// UI Audit Studio — ZK 7 Theme Variables Override
// Nguồn quét : ${report.url}
// Ngày xuất  : ${report.scannedAt}
// Điểm UI    : ${report.summary.score}/100 (Hạng ${report.summary.grade}) | Lỗi: ${report.summary.totalIssues}
//
// HƯỚNG DẪN TÍCH HỢP ZK 7:
// 1. Đặt file này vào: src/archive/web/zul/less/_zkvariables.less
//    (hoặc import ở đầu theme LESS tùy chỉnh của bạn).
// 2. Biên dịch lại ZK 7 theme bằng maven zkless-engine-plugin / lessc.
// =============================================================================

// Typography
@baseFontFamily:        ${fontStack};
@baseTitleFontFamily:   ${fontStack};
@baseFontSize:          ${baseFontSize}px;
@baseContentFontSize:   ${baseFontSize}px;
@baseTitleFontSize:     ${titleFontSize}px;

// Colors (WCAG ${report.config.wcagLevel} Verified)
@baseTextColor:         ${textColor};
@baseBackgroundColor:   ${bgColor};
@baseBorderColor:       ${borderColor};
@baseButtonColor:       ${btn.text};
@baseButtonBackground:  ${btn.bg};

// Spacing Grid (${baseSpacing}px Base Unit)
@baseSpacingUnit:       ${baseSpacing}px;
`;
}

const EXPORTABLE_CSS_PROPERTIES = new Set([
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'text-align',
  'text-indent',
  'text-shadow',
  'text-transform',
  'text-decoration',
  'color',
  'background-color',
  'border-color',
  'border-style',
  'border-radius',
  'box-shadow',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'row-gap',
  'column-gap',
  'gap',
  'min-height',
  'height',
  'max-width',
]);

function isDirectCssValue(val: string): boolean {
  if (!val || val.length > 64) return false;
  // Reject descriptive Vietnamese/English sentences
  if (/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(val)) {
    return false;
  }
  if (val.includes(';') || val.includes('<')) return false;
  return true;
}

function buildCssOverrideRules(report: AuditReport): string {
  const fontStack = getFontStack(report);

  // Detect conflicts when multiple elements share a zkWidgetClass but require different property values
  const widgetPropValues = new Map<string, Set<string>>();
  for (const issue of report.issues) {
    if (issue.ruleId === 'font-family-overload' || issue.ruleId === 'font-license-warning') continue;
    if (!EXPORTABLE_CSS_PROPERTIES.has(issue.property)) continue;
    if (issue.property !== 'font-family' && !isDirectCssValue(issue.recommendedValue)) continue;
    if (!issue.zkWidgetClass) continue;
    const key = `${issue.zkWidgetClass}::${issue.property}`;
    let set = widgetPropValues.get(key);
    if (!set) {
      set = new Set<string>();
      widgetPropValues.set(key, set);
    }
    set.add(issue.recommendedValue);
  }

  // Group declarations by target selector
  const selectorMap = new Map<string, Map<string, { value: string; comment?: string }>>();

  const addDecl = (sel: string, prop: string, val: string, comment?: string): void => {
    let props = selectorMap.get(sel);
    if (!props) {
      props = new Map();
      selectorMap.set(sel, props);
    }
    if (!props.has(prop)) {
      props.set(prop, { value: val, comment });
    }
  };

  for (const issue of report.issues) {
    if (issue.ruleId === 'font-family-overload' || issue.ruleId === 'font-license-warning') continue;
    if (!EXPORTABLE_CSS_PROPERTIES.has(issue.property)) continue;
    if (issue.property !== 'font-family' && !isDirectCssValue(issue.recommendedValue)) continue;
    if (issue.verificationMode === 'semi-auto') continue;

    let targetSelector = issue.selector;
    if (issue.zkWidgetClass) {
      const key = `${issue.zkWidgetClass}::${issue.property}`;
      const distinctValues = widgetPropValues.get(key);
      // Use widget class if all instances agree on the same fix; otherwise use exact selector
      if (distinctValues && distinctValues.size === 1) {
        targetSelector = issue.zkWidgetClass;
      }
    }

    let cssVal = issue.recommendedValue;
    let comment: string | undefined;

    if (issue.property === 'font-family') {
      cssVal = fontStack;
      comment = `Chuẩn hóa từ "${issue.currentValue}" (${issue.checklistCode})`;
    } else if (issue.category === 'wcag' && issue.contrast) {
      comment = `WCAG ${report.config.wcagLevel}: ${issue.contrast.ratio}:1 -> ${issue.contrast.suggestedRatio}:1 (${issue.checklistCode})`;
    } else if (issue.category === 'spacing') {
      comment = `Snap ${issue.currentValue} -> ${issue.recommendedValue} (${issue.checklistCode})`;
    } else {
      comment = `${issue.checklistCode}`;
    }

    addDecl(targetSelector, issue.property, cssVal, comment);
  }

  const blocks: string[] = [];

  if (report.zk7.detected) {
    blocks.push(
      `/* Base ZK 7 typography normalization */\n.z-page,\n.z-window,\n.z-label,\n.z-button,\n.z-textbox,\n.z-combobox-input,\n.z-listcell-content,\n.z-cell {\n  font-family: ${fontStack} !important;\n}`,
    );
  }

  const sortedSelectors = Array.from(selectorMap.keys()).sort((a, b) => {
    const aIsZk = a.startsWith('.z-') ? 0 : 1;
    const bIsZk = b.startsWith('.z-') ? 0 : 1;
    if (aIsZk !== bIsZk) return aIsZk - bIsZk;
    return a.localeCompare(b);
  });

  for (const sel of sortedSelectors) {
    const props = selectorMap.get(sel)!;
    const lines: string[] = [];
    for (const [prop, meta] of props.entries()) {
      const suffix = meta.comment ? ` /* ${meta.comment} */` : '';
      lines.push(`  ${prop}: ${meta.value} !important;${suffix}`);
    }
    blocks.push(`${sel} {\n${lines.join('\n')}\n}`);
  }

  if (blocks.length === 0) {
    blocks.push(`/* Không có lỗi cần ghi đè — giao diện đã đạt chuẩn! */`);
  }

  return `/* =============================================================================
 * UI Audit Studio — ZK 7 CSS Override Sheet
 * Nguồn quét : ${report.url}
 * Ngày xuất  : ${report.scannedAt}
 * Điểm UI    : ${report.summary.score}/100 (Hạng ${report.summary.grade}) | Lỗi: ${report.summary.totalIssues}
 *
 * HƯỚNG DẪN TÍCH HỢP ZK 7:
 * Cách 1 (Toàn ứng dụng): Khai báo trong WEB-INF/zk.xml:
 *   <desktop-config>
 *     <theme-uri>/css/zk-audit-override.css</theme-uri>
 *   </desktop-config>
 * Cách 2 (Theo màn hình .zul): Nhúng thẻ <style src="/css/zk-audit-override.css"/>
 * ============================================================================= */

${blocks.join('\n\n')}
`;
}

function generateCssVariables(report: AuditReport): string {
  const fontStack = getFontStack(report);
  const textColor = getRecommendedTextColor(report);
  const bgColor = report.summary.paletteDetected.background || '#FFFFFF';
  const accentColor = report.summary.paletteDetected.accent || '#1D4ED8';
  const borderColor = report.summary.paletteDetected.border || '#E2E8F0';
  const baseUnit = report.config.spacingBaseUnit || 4;
  const baseFontSize = report.config.allowedFontSizes.includes(14)
    ? 14
    : (report.config.allowedFontSizes[0] ?? 14);

  return `/* =============================================================================
 * UI Audit Studio — CSS Custom Properties (Design Tokens)
 * Nguồn quét : ${report.url}
 * Ngày xuất  : ${report.scannedAt}
 * ============================================================================= */

:root {
  /* Typography */
  --font-family-base: ${fontStack};
  --font-family-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  --font-size-base: ${baseFontSize}px;

  /* Colors (WCAG ${report.config.wcagLevel}) */
  --color-text-primary: ${textColor};
  --color-text-secondary: #475569;
  --color-bg-surface: ${bgColor};
  --color-bg-canvas: #F9FAFB;
  --color-accent: ${accentColor};
  --color-border: ${borderColor};

  /* Spacing Scale (${baseUnit}px base unit) */
  --space-unit: ${baseUnit}px;
  --space-1: ${baseUnit * 1}px;
  --space-2: ${baseUnit * 2}px;
  --space-3: ${baseUnit * 3}px;
  --space-4: ${baseUnit * 4}px;
  --space-6: ${baseUnit * 6}px;
  --space-8: ${baseUnit * 8}px;
}
`;
}

function generateDesignTokensJson(report: AuditReport): string {
  const primaryFont = getPrimaryFont(report);
  const textColor = getRecommendedTextColor(report);
  const bgColor = report.summary.paletteDetected.background || '#FFFFFF';
  const accentColor = report.summary.paletteDetected.accent || '#1D4ED8';
  const borderColor = report.summary.paletteDetected.border || '#E2E8F0';
  const baseUnit = report.config.spacingBaseUnit || 4;

  const spacingTokens: Record<string, { $value: string; $type: string }> = {};
  for (const val of report.config.allowedSpacingScale) {
    if (val === 0) continue;
    spacingTokens[`space-${val}`] = {
      $value: `${val}px`,
      $type: 'dimension',
    };
  }

  const fontSizeTokens: Record<string, { $value: string; $type: string }> = {};
  for (const size of report.config.allowedFontSizes) {
    fontSizeTokens[`size-${size}`] = {
      $value: `${size}px`,
      $type: 'dimension',
    };
  }

  const dtcg = {
    $schema: 'https://tr.designtokens.org/format/',
    color: {
      text: {
        primary: { $value: textColor, $type: 'color' },
        secondary: { $value: '#475569', $type: 'color' },
      },
      background: {
        surface: { $value: bgColor, $type: 'color' },
        canvas: { $value: '#F9FAFB', $type: 'color' },
      },
      accent: {
        primary: { $value: accentColor, $type: 'color' },
      },
      border: {
        default: { $value: borderColor, $type: 'color' },
      },
    },
    typography: {
      fontFamily: {
        base: {
          $value: [primaryFont, 'Plus Jakarta Sans', 'Segoe UI', 'Arial', 'sans-serif'],
          $type: 'fontFamily',
        },
        mono: {
          $value: ['JetBrains Mono', 'ui-monospace', 'monospace'],
          $type: 'fontFamily',
        },
      },
      fontSize: fontSizeTokens,
    },
    spacing: {
      baseUnit: { $value: `${baseUnit}px`, $type: 'dimension' },
      ...spacingTokens,
    },
    $extensions: {
      'ui-audit-studio': {
        url: report.url,
        scannedAt: report.scannedAt,
        score: report.summary.score,
        grade: report.summary.grade,
        wcagLevel: report.config.wcagLevel,
        zk7Detected: report.zk7.detected,
        zk7Version: report.zk7.version ?? null,
        totalIssues: report.summary.totalIssues,
      },
    },
  };

  return JSON.stringify(dtcg, null, 2) + '\n';
}

export function exportConfig(report: AuditReport, format: ExportFormat): ExportedFile {
  switch (format) {
    case 'zk7-less':
      return {
        format,
        filename: '_zkvariables.less',
        mimeType: 'text/plain;charset=utf-8',
        label: '_zkvariables.less',
        description: 'Biến LESS chuẩn ZK 7 — đặt vào src/archive/web/zul/less/_zkvariables.less',
        content: generateZk7Less(report),
      };
    case 'zk7-css-override':
      return {
        format,
        filename: 'zk-audit-override.css',
        mimeType: 'text/css;charset=utf-8',
        label: 'zk-audit-override.css',
        description: 'CSS Override gom theo widget .z-* — nhúng vào zk.xml (<theme-uri>) hoặc .zul',
        content: buildCssOverrideRules(report),
      };
    case 'css-variables':
      return {
        format,
        filename: 'tokens.css',
        mimeType: 'text/css;charset=utf-8',
        label: 'tokens.css',
        description: 'Biến :root CSS Custom Properties để hiện đại hóa giao diện',
        content: generateCssVariables(report),
      };
    case 'design-tokens-json':
      return {
        format,
        filename: 'tokens.json',
        mimeType: 'application/json;charset=utf-8',
        label: 'tokens.json',
        description: 'Design Tokens chuẩn W3C DTCG JSON cho Figma / Style Dictionary',
        content: generateDesignTokensJson(report),
      };
  }
}

export function exportAllConfigs(report: AuditReport): ExportedFile[] {
  const formats: ExportFormat[] = [
    'zk7-less',
    'zk7-css-override',
    'css-variables',
    'design-tokens-json',
  ];
  return formats.map((fmt) => exportConfig(report, fmt));
}

export type { AuditIssue };
