import {
  compositeOver,
  contrastRatio,
  isNeutralColor,
  parseCssColor,
  rgbToHex,
  suggestAccessibleForeground,
  type RgbaColor,
} from './color.js';
import {
  isDisabledElement,
  parsePrimaryFontFamily,
  runSprint2ChecklistRules,
  type ScannedElementContext,
} from './checklist-rules.js';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  DEFAULT_AUDIT_CONFIG,
  MANUAL_CHECKLIST_ITEMS,
  type AuditIssue,
  type AuditReport,
  type AuditRuleConfig,
  type ChecklistGroup,
  type ChecklistGroupSummary,
  type FontUsageSummary,
  type IssueCategory,
  type PageLayoutSignature,
  type RegionRect,
  type Zk7DetectionInfo,
} from './types.js';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'META',
  'LINK',
  'HEAD',
  'TITLE',
  'BR',
  'HR',
  'SVG',
  'PATH',
  'DEFS',
  'CLIPPATH',
  'IFRAME',
  'TEMPLATE',
  'BASE',
  'PARAM',
  'SOURCE',
  'TRACK',
]);

const SPACING_PROPS: Array<{ camel: keyof CSSStyleDeclaration; kebab: string }> = [
  { camel: 'paddingTop', kebab: 'padding-top' },
  { camel: 'paddingRight', kebab: 'padding-right' },
  { camel: 'paddingBottom', kebab: 'padding-bottom' },
  { camel: 'paddingLeft', kebab: 'padding-left' },
  { camel: 'marginTop', kebab: 'margin-top' },
  { camel: 'marginRight', kebab: 'margin-right' },
  { camel: 'marginBottom', kebab: 'margin-bottom' },
  { camel: 'marginLeft', kebab: 'margin-left' },
  { camel: 'rowGap', kebab: 'row-gap' },
  { camel: 'columnGap', kebab: 'column-gap' },
];

const ZK_CLASS_REGEX = /^z-[a-z0-9-]+$/i;
const WHITE_FALLBACK: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };

interface WindowWithZk extends Window {
  zk?: {
    version?: string;
  };
}

function getOwnerDocument(root: Document | Element): Document {
  return root.nodeType === 9 ? (root as Document) : (root.ownerDocument ?? document);
}

function getDefaultView(doc: Document): WindowWithZk {
  return (doc.defaultView ?? window) as WindowWithZk;
}

function extractZkClasses(el: Element): string[] {
  const result: string[] = [];
  if (!el.classList || el.classList.length === 0) return result;
  for (let i = 0; i < el.classList.length; i++) {
    const cls = el.classList[i];
    if (ZK_CLASS_REGEX.test(cls)) {
      result.push(`.${cls}`);
    }
  }
  return result;
}

export function detectZk7(root: Document | Element = document): Zk7DetectionInfo {
  const doc = getOwnerDocument(root);
  const win = getDefaultView(doc);
  const version = typeof win.zk?.version === 'string' ? win.zk.version : undefined;

  const elements: Element[] = [];
  if (root.nodeType === 1) {
    elements.push(root as Element);
  }
  const descendants = root.querySelectorAll('*');
  for (let i = 0; i < descendants.length; i++) {
    elements.push(descendants[i]);
  }

  const widgetClassSet = new Set<string>();
  let widgetCount = 0;

  for (const el of elements) {
    const zkClasses = extractZkClasses(el);
    if (zkClasses.length > 0) {
      widgetCount++;
      for (const cls of zkClasses) {
        widgetClassSet.add(cls);
      }
    }
  }

  const detected = Boolean(version) || widgetCount > 0;
  return {
    detected,
    version,
    widgetCount,
    widgetClasses: Array.from(widgetClassSet).sort(),
  };
}

function findNearestZkWidgetClass(el: Element, stopRoot: Document | Element): string | undefined {
  let curr: Element | null = el;
  while (curr) {
    const zkClasses = extractZkClasses(curr);
    if (zkClasses.length > 0) {
      const specific = zkClasses.find((c) => c !== '.z-page');
      return specific ?? zkClasses[0];
    }
    if (curr === stopRoot) break;
    curr = curr.parentElement;
  }
  return undefined;
}

/** Phan tu ky thuat cua ZK (anchor giu focus, mask, loading) - nguoi dung khong nhin thay nhu control. */
const ZK_INTERNAL_SELECTOR = '.z-focus-a, .z-modal-mask, .z-apply-mask, .z-loading, .z-loading-indicator';

function isIgnoredElement(el: Element, ignoreSelectors: string[]): boolean {
  for (const sel of ignoreSelectors) {
    if (!sel) continue;
    try {
      if (el.matches(sel) || el.closest(sel)) {
        return true;
      }
    } catch {
      // Ignore malformed user selector
    }
  }
  return false;
}

function isElementVisible(el: Element, win: Window): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (curr.hasAttribute('hidden')) return false;
    const style = win.getComputedStyle(curr);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    const opacity = parseFloat(style.opacity);
    if (!Number.isNaN(opacity) && opacity === 0) {
      return false;
    }
    curr = curr.parentElement;
  }
  return true;
}

function getDirectTextSnippet(el: Element): string {
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    const input = el as HTMLInputElement | HTMLTextAreaElement;
    if (tag === 'INPUT' && input.type === 'hidden') return '';
    const val = (input.value || input.placeholder || '').trim();
    return val.slice(0, 80);
  }

  let text = '';
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === 3) {
      const chunk = (node.textContent ?? '').trim();
      if (chunk) {
        text += (text ? ' ' : '') + chunk;
      }
    }
  }
  return text.slice(0, 80);
}

function getFullText(el: Element): string {
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    const input = el as HTMLInputElement | HTMLTextAreaElement;
    if (tag === 'INPUT' && input.type === 'hidden') return '';
    return (input.value || input.placeholder || '').trim();
  }
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function getEffectiveBackground(el: Element, win: Window): RgbaColor {
  const layers: RgbaColor[] = [];
  let curr: Element | null = el;
  while (curr) {
    const style = win.getComputedStyle(curr);
    const parsed = parseCssColor(style.backgroundColor);
    if (parsed && parsed.a > 0) {
      layers.push(parsed);
      if (parsed.a >= 1) break;
    }
    curr = curr.parentElement;
  }

  let acc: RgbaColor = WHITE_FALLBACK;
  for (let i = layers.length - 1; i >= 0; i--) {
    acc = compositeOver(layers[i], acc);
  }
  return acc;
}

function parseFontWeight(weight: string): number {
  const lower = (weight || '').trim().toLowerCase();
  if (lower === 'bold' || lower === 'bolder') return 700;
  if (lower === 'normal' || lower === 'lighter' || !lower) return 400;
  const num = parseInt(lower, 10);
  return Number.isNaN(num) ? 400 : num;
}

function parsePx(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'auto' || trimmed === 'normal' || trimmed === 'none') return null;
  if (!trimmed.endsWith('px')) return null;
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) return null;
  return Number(num.toFixed(2));
}

function buildCssSelector(el: Element): string {
  if (el.id) {
    return `#${el.id}`;
  }
  const parts: string[] = [];
  let curr: Element | null = el;
  let depth = 0;

  while (curr && curr.nodeType === 1 && depth < 4) {
    const tag = curr.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') {
      parts.unshift(tag);
      break;
    }

    if (curr.id) {
      parts.unshift(`#${curr.id}`);
      break;
    }

    let segment = tag;
    const classList = Array.from(curr.classList).filter(
      (c) => c && !c.startsWith('ui-audit-'),
    );
    if (classList.length > 0) {
      const zkCls = classList.find((c) => ZK_CLASS_REGEX.test(c));
      const chosen = zkCls ? [zkCls] : classList.slice(0, 2);
      segment += '.' + chosen.join('.');
    }

    const parent: Element | null = curr.parentElement;
    if (parent) {
      const sameTagSiblings = Array.from(parent.children).filter(
        (child: Element) => child.tagName === curr!.tagName,
      );
      if (sameTagSiblings.length > 1) {
        const index = sameTagSiblings.indexOf(curr) + 1;
        segment += `:nth-of-type(${index})`;
      }
    }

    parts.unshift(segment);
    curr = parent;
    depth++;
  }

  return parts.join(' > ') || el.tagName.toLowerCase();
}

function findNearestNumber(value: number, candidates: number[]): number {
  let best = candidates[0] ?? value;
  let bestDiff = Math.abs(value - best);
  for (let i = 1; i < candidates.length; i++) {
    const diff = Math.abs(value - candidates[i]);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidates[i];
    }
  }
  return best;
}

function snapSpacingValue(
  value: number,
  allowedScale: number[],
  baseUnit: number,
): { valid: boolean; nearest: number } {
  const tolerance = 0.25;
  const inScale = allowedScale.some((s) => Math.abs(value - s) <= tolerance);
  const remainder = Math.abs(value % baseUnit);
  const isMultiple =
    baseUnit > 0 && (remainder <= tolerance || Math.abs(remainder - baseUnit) <= tolerance);

  if (inScale || isMultiple) {
    return { valid: true, nearest: Math.round(value) };
  }

  const candidateSet = new Set<number>(allowedScale);
  if (baseUnit > 0) {
    const lowerMult = Math.floor(value / baseUnit) * baseUnit;
    const upperMult = Math.ceil(value / baseUnit) * baseUnit;
    candidateSet.add(lowerMult);
    candidateSet.add(upperMult);
  }

  const candidates = Array.from(candidateSet).filter((n) => n >= 0);
  let best = candidates[0] ?? Math.round(value / baseUnit) * baseUnit;
  let bestDiff = Math.abs(value - best);

  for (let i = 1; i < candidates.length; i++) {
    const cand = candidates[i];
    const diff = Math.abs(value - cand);
    const isTie = Math.abs(diff - bestDiff) < 0.001;
    if (diff < bestDiff - 0.001) {
      best = cand;
      bestDiff = diff;
    } else if (isTie && baseUnit > 0) {
      const candIsMult = cand % baseUnit === 0;
      const bestIsMult = best % baseUnit === 0;
      if (candIsMult && !bestIsMult) {
        best = cand;
      }
    }
  }

  return { valid: false, nearest: best };
}

function getElementRect(
  el: Element,
  win: Window,
): { top: number; left: number; width: number; height: number } | undefined {
  if (typeof el.getBoundingClientRect !== 'function') return undefined;
  const r = el.getBoundingClientRect();
  return {
    top: Math.round(r.top + (win.scrollY || 0)),
    left: Math.round(r.left + (win.scrollX || 0)),
    width: Math.round(r.width),
    height: Math.round(r.height),
  };
}

function computeGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 55) return 'D';
  return 'F';
}

function mostFrequentColor(map: Map<string, number>, fallback: string): string {
  let winner = fallback;
  let maxCount = 0;
  for (const [hex, count] of map.entries()) {
    if (count > maxCount) {
      maxCount = count;
      winner = hex;
    }
  }
  return winner;
}

function buildChecklistSummary(issues: AuditIssue[]): ChecklistGroupSummary[] {
  return ALL_CHECKLIST_GROUPS.map((group) => {
    const meta = CHECKLIST_GROUP_META[group];
    const groupIssues = issues.filter((i) => i.checklistGroup === group);
    const autoIssues = groupIssues.filter((i) => i.verificationMode === 'auto').length;
    const semiAutoIssues = groupIssues.filter((i) => i.verificationMode === 'semi-auto').length;

    let status: ChecklistGroupSummary['status'] = 'pass';
    if (autoIssues > 0) {
      status = 'fail';
    } else if (semiAutoIssues > 0) {
      status = 'review';
    } else if (meta.autoCodes === 0 && meta.manualCodes > 0) {
      status = 'manual';
    }

    return {
      group,
      label: meta.label,
      totalCodes: meta.totalCodes,
      autoIssues,
      semiAutoIssues,
      manualItems: meta.manualCodes,
      status,
    };
  });
}

function captureRegionRect(
  scanRoot: Element,
  selectors: string[],
  win: Window,
  ignoreSelectors: string[],
  zk7Mode: boolean,
): RegionRect | null {
  let matchedEl: Element | null = null;

  for (const sel of selectors) {
    try {
      if (
        scanRoot.matches(sel) &&
        !isIgnoredElement(scanRoot, ignoreSelectors) &&
        isElementVisible(scanRoot, win)
      ) {
        matchedEl = scanRoot;
        break;
      }
      const candidates = scanRoot.querySelectorAll(sel);
      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        if (!isIgnoredElement(cand, ignoreSelectors) && isElementVisible(cand, win)) {
          matchedEl = cand;
          break;
        }
      }
      if (matchedEl) break;
    } catch {
      // Ignore unsupported selector syntax (e.g. case-insensitive attribute selector in older engines)
    }
  }

  if (!matchedEl) return null;

  const style = win.getComputedStyle(matchedEl);
  const rawRect = getElementRect(matchedEl, win);

  let top = rawRect?.top ?? 0;
  let left = rawRect?.left ?? 0;
  let width = rawRect?.width ?? 0;
  let height = rawRect?.height ?? 0;

  // JSDOM fallback: getBoundingClientRect() returns all zeros unless mocked
  if (width === 0 && height === 0) {
    const cssHeight = parsePx(style.height) ?? parsePx(style.minHeight);
    const cssWidth = parsePx(style.width) ?? parsePx(style.minWidth);
    const cssTop = parsePx(style.top);
    const cssLeft = parsePx(style.left);
    if (cssHeight !== null) height = Math.round(cssHeight);
    if (cssWidth !== null) width = Math.round(cssWidth);
    if (cssTop !== null) top = Math.round(cssTop);
    if (cssLeft !== null) left = Math.round(cssLeft);
  }

  return {
    top,
    left,
    width,
    height,
    selector: buildCssSelector(matchedEl),
    zkWidgetClass: zk7Mode ? findNearestZkWidgetClass(matchedEl, scanRoot) : undefined,
  };
}

function captureLayoutSignature(
  scanRoot: Element,
  win: Window,
  config: AuditRuleConfig,
  fontUsage: FontUsageSummary[],
  accentColorCounts: Map<string, number>,
): PageLayoutSignature {
  const header = captureRegionRect(
    scanRoot,
    ['header', '.z-north', '[role="banner"]'],
    win,
    config.ignoreSelectors,
    config.zk7Mode,
  );
  const sidebar = captureRegionRect(
    scanRoot,
    ['aside', '.z-west', '[class*="sidebar"]', '[role="complementary"]'],
    win,
    config.ignoreSelectors,
    config.zk7Mode,
  );
  const nav = captureRegionRect(
    scanRoot,
    ['nav', '.z-menubar', '.z-navbar', '[role="navigation"]'],
    win,
    config.ignoreSelectors,
    config.zk7Mode,
  );
  const footer = captureRegionRect(
    scanRoot,
    ['footer', '.z-south', '[role="contentinfo"]'],
    win,
    config.ignoreSelectors,
    config.zk7Mode,
  );
  const breadcrumb = captureRegionRect(
    scanRoot,
    ['[aria-label*="breadcrumb" i]', '[aria-label*="breadcrumb"]', '[class*="breadcrumb"]', '.z-breadcrumb'],
    win,
    config.ignoreSelectors,
    config.zk7Mode,
  );

  const primaryFont = fontUsage[0]?.family;

  const accentColors = Array.from(accentColorCounts.entries())
    .filter(([hex]) => {
      const parsed = parseCssColor(hex);
      return parsed ? !isNeutralColor(parsed) : false;
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([hex]) => hex);

  return {
    header,
    sidebar,
    nav,
    footer,
    breadcrumb,
    primaryFont,
    accentColors,
  };
}

export function scanDocument(
  root: Document | Element = document,
  partialConfig?: Partial<AuditRuleConfig>,
): AuditReport {
  const config: AuditRuleConfig = {
    ...DEFAULT_AUDIT_CONFIG,
    ...partialConfig,
    allowedFonts: partialConfig?.allowedFonts ?? [...DEFAULT_AUDIT_CONFIG.allowedFonts],
    allowedFontSizes: partialConfig?.allowedFontSizes ?? [...DEFAULT_AUDIT_CONFIG.allowedFontSizes],
    allowedSpacingScale:
      partialConfig?.allowedSpacingScale ?? [...DEFAULT_AUDIT_CONFIG.allowedSpacingScale],
    ignoreSelectors: partialConfig?.ignoreSelectors ?? [...DEFAULT_AUDIT_CONFIG.ignoreSelectors],
    productType: partialConfig?.productType ?? DEFAULT_AUDIT_CONFIG.productType ?? 'management-app',
    ecommerceMode:
      partialConfig?.ecommerceMode ??
      (partialConfig?.productType === 'ecommerce' ? true : DEFAULT_AUDIT_CONFIG.ecommerceMode),
    brandProfile: partialConfig?.brandProfile ?? {
      brandColors: [...(DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? ['#1D4ED8', '#0F172A'])],
    },
    enabledChecklistGroups:
      partialConfig?.enabledChecklistGroups ?? [...ALL_CHECKLIST_GROUPS],
  };

  const enabledGroups = new Set<ChecklistGroup>(
    config.enabledChecklistGroups ?? ALL_CHECKLIST_GROUPS,
  );

  const doc = getOwnerDocument(root);
  const win = getDefaultView(doc);
  const zk7 = detectZk7(root);

  const allowedFontsLower = new Set(config.allowedFonts.map((f) => f.trim().toLowerCase()));
  const primaryAllowedFont = config.allowedFonts[0] ?? 'Inter';

  const scanRoot: Element =
    root.nodeType === 9
      ? ((root as Document).body ?? (root as Document).documentElement)
      : (root as Element);

  const elements: Element[] = [];
  if (scanRoot) {
    if (root.nodeType === 1) {
      elements.push(scanRoot);
    }
    const all = scanRoot.querySelectorAll('*');
    for (let i = 0; i < all.length; i++) {
      elements.push(all[i]);
    }
  }

  const issues: AuditIssue[] = [];
  let issueSeq = 1;
  const nextId = (prefix: string): string => `${prefix}-${issueSeq++}`;

  const fontUsageMap = new Map<
    string,
    { family: string; count: number; allowed: boolean; sizes: Set<number> }
  >();
  const spacingOffendersMap = new Map<number, { value: number; count: number; nearest: number }>();
  const spacingIssueByKey = new Map<string, AuditIssue>();

  const textColorCounts = new Map<string, number>();
  const bgColorCounts = new Map<string, number>();
  const accentColorCounts = new Map<string, number>();
  const borderColorCounts = new Map<string, number>();

  const scannedContexts: ScannedElementContext[] = [];
  let totalElementsScanned = 0;

  for (const el of elements) {
    if (SKIP_TAGS.has(el.tagName.toUpperCase())) continue;
    if (isIgnoredElement(el, config.ignoreSelectors)) continue;
    if (config.zk7Mode && el.matches(ZK_INTERNAL_SELECTOR)) continue;
    if (!isElementVisible(el, win)) continue;

    totalElementsScanned++;
    const style = win.getComputedStyle(el);
    const selector = buildCssSelector(el);
    const zkWidgetClass = config.zk7Mode ? findNearestZkWidgetClass(el, scanRoot) : undefined;
    const directText = getDirectTextSnippet(el);
    const fullText = getFullText(el);
    const rect = getElementRect(el, win);
    const tagName = el.tagName.toLowerCase();
    const effectiveBg = getEffectiveBackground(el, win);
    const disabled = isDisabledElement(el, scanRoot);

    scannedContexts.push({
      el,
      style,
      selector,
      tagName,
      directText,
      fullText,
      zkWidgetClass,
      rect,
      effectiveBg,
      disabled,
    });

    // Collect palette frequencies
    const parsedBg = parseCssColor(style.backgroundColor);
    if (parsedBg && parsedBg.a > 0.1) {
      const hex = rgbToHex(parsedBg);
      bgColorCounts.set(hex, (bgColorCounts.get(hex) ?? 0) + 1);
      if (
        tagName === 'button' ||
        tagName === 'a' ||
        (zkWidgetClass && zkWidgetClass.includes('button'))
      ) {
        if (hex !== '#FFFFFF' && hex !== '#000000' && hex !== '#F9FAFB') {
          accentColorCounts.set(hex, (accentColorCounts.get(hex) ?? 0) + 1);
        }
      }
    }
    const parsedBorder = parseCssColor(style.borderTopColor || style.borderColor);
    const borderWidth = parsePx(style.borderTopWidth);
    if (parsedBorder && parsedBorder.a > 0.1 && borderWidth && borderWidth > 0) {
      const hex = rgbToHex(parsedBorder);
      borderColorCounts.set(hex, (borderColorCounts.get(hex) ?? 0) + 1);
    }

    // 1. Typography & WCAG checks on elements with direct text
    if (directText.length > 0) {
      const primaryFont = parsePrimaryFontFamily(style.fontFamily);
      const fontSize = parsePx(style.fontSize);

      if (primaryFont) {
        const lower = primaryFont.toLowerCase();
        const isAllowed = allowedFontsLower.has(lower);
        const existing = fontUsageMap.get(lower);
        if (existing) {
          existing.count++;
          if (fontSize !== null) existing.sizes.add(fontSize);
        } else {
          const sizes = new Set<number>();
          if (fontSize !== null) sizes.add(fontSize);
          fontUsageMap.set(lower, {
            family: primaryFont,
            count: 1,
            allowed: isAllowed,
            sizes,
          });
        }

        if (!isAllowed && enabledGroups.has('UI_05')) {
          const targetSel = zkWidgetClass ?? selector;
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'font-family-drift',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.2',
            verificationMode: 'auto',
            title: 'Font chữ lệch chuẩn hệ thống',
            message: `Phần tử đang dùng font "${primaryFont}" không nằm trong danh sách cho phép (${config.allowedFonts.join(', ')}).`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'font-family',
            currentValue: primaryFont,
            recommendedValue: primaryAllowedFont,
            fixSnippet: `${targetSel} {\n  font-family: '${primaryAllowedFont}', sans-serif;\n}`,
            rect,
          });
        }
      }

      if (
        enabledGroups.has('UI_05') &&
        fontSize !== null &&
        fontSize > 0 &&
        config.allowedFontSizes.length > 0
      ) {
        const matchesScale = config.allowedFontSizes.some((s) => Math.abs(fontSize - s) <= 0.5);
        if (!matchesScale) {
          const nearestSize = findNearestNumber(fontSize, config.allowedFontSizes);
          const targetSel = zkWidgetClass ?? selector;
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'font-size-off-scale',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.3',
            verificationMode: 'auto',
            title: 'Cỡ chữ ngoài thang tiêu chuẩn',
            message: `Cỡ chữ ${fontSize}px nằm ngoài thang chuẩn (${config.allowedFontSizes.join(', ')}px). Nên chuẩn hóa về ${nearestSize}px.`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'font-size',
            currentValue: `${fontSize}px`,
            recommendedValue: `${nearestSize}px`,
            fixSnippet: `${targetSel} {\n  font-size: ${nearestSize}px;\n}`,
            rect,
          });
        }
      }

      // 2. WCAG 2.1 Contrast check (with UI_07.1 disabled exemption)
      const fgColor = parseCssColor(style.color) ?? { r: 0, g: 0, b: 0, a: 1 };
      const fgHex = rgbToHex(fgColor);
      textColorCounts.set(fgHex, (textColorCounts.get(fgHex) ?? 0) + 1);

      if (enabledGroups.has('UI_04') && !disabled) {
        const bgHex = rgbToHex(effectiveBg);
        const ratio = contrastRatio(fgColor, effectiveBg);
        const roundedRatio = Number(ratio.toFixed(2));

        const effectiveFontSize = fontSize ?? 14;
        const fontWeight = parseFontWeight(style.fontWeight);
        const isLargeText =
          effectiveFontSize >= 24 || (effectiveFontSize >= 18.66 && fontWeight >= 700);
        const requiredRatio =
          config.wcagLevel === 'AAA' ? (isLargeText ? 4.5 : 7.0) : isLargeText ? 3.0 : 4.5;

        if (ratio < requiredRatio) {
          const suggestion = suggestAccessibleForeground(fgColor, effectiveBg, requiredRatio);
          const targetSel = zkWidgetClass ?? selector;
          issues.push({
            id: nextId('wcag'),
            category: 'wcag',
            severity: 'error',
            ruleId: 'wcag-contrast-fail',
            checklistGroup: 'UI_04',
            checklistCode: 'UI_04.2',
            verificationMode: 'auto',
            title: `Độ tương phản chữ chưa đạt WCAG ${config.wcagLevel}`,
            message: `Tỉ lệ tương phản ${roundedRatio}:1 thấp hơn ngưỡng ${requiredRatio}:1 (${config.wcagLevel}${isLargeText ? ' chữ lớn' : ''}). Nên đổi màu chữ sang ${suggestion.hex} (${suggestion.ratio}:1).`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'color',
            currentValue: fgHex,
            recommendedValue: suggestion.hex,
            fixSnippet: `${targetSel} {\n  color: ${suggestion.hex}; /* ${suggestion.ratio}:1 WCAG ${config.wcagLevel} */\n}`,
            rect,
            contrast: {
              foreground: fgHex,
              background: bgHex,
              ratio: roundedRatio,
              requiredRatio,
              isLargeText,
              suggestedForeground: suggestion.hex,
              suggestedRatio: suggestion.ratio,
            },
          });
        }
      }
    }

    // 3. Spacing off-grid checks (UI_03.4)
    if (enabledGroups.has('UI_03')) {
      for (const prop of SPACING_PROPS) {
        const rawVal = style[prop.camel];
        const px = parsePx(rawVal);
        if (px === null || px <= 0) continue;

        const snap = snapSpacingValue(px, config.allowedSpacingScale, config.spacingBaseUnit);
        if (!snap.valid) {
          const offender = spacingOffendersMap.get(px);
          if (offender) {
            offender.count++;
          } else {
            spacingOffendersMap.set(px, { value: px, count: 1, nearest: snap.nearest });
          }

          const targetSel = zkWidgetClass ?? selector;
          // Gom cung widget/selector + thuoc tinh + gia tri thanh 1 issue, dem so lan lap
          const groupKey = `${targetSel}|${prop.kebab}|${px}`;
          const existing = spacingIssueByKey.get(groupKey);
          if (existing) {
            const occurrences = Number(existing.evidence?.occurrences ?? 1) + 1;
            existing.evidence = { ...existing.evidence, occurrences };
            existing.message = `Thuộc tính ${prop.kebab} đang là ${px}px (${occurrences} phần tử), không thuộc hệ lưới ${config.spacingBaseUnit}px. Nên làm tròn về ${snap.nearest}px.`;
            continue;
          }
          const spacingIssue: AuditIssue = {
            id: nextId('spacing'),
            category: 'spacing',
            severity: 'warning',
            ruleId: 'spacing-off-grid',
            checklistGroup: 'UI_03',
            checklistCode: 'UI_03.4',
            verificationMode: 'auto',
            title: 'Khoảng cách lệch hệ lưới',
            message: `Thuộc tính ${prop.kebab} đang là ${px}px, không thuộc hệ lưới ${config.spacingBaseUnit}px. Nên làm tròn về ${snap.nearest}px.`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: prop.kebab,
            currentValue: `${px}px`,
            recommendedValue: `${snap.nearest}px`,
            fixSnippet: `${targetSel} {\n  ${prop.kebab}: ${snap.nearest}px;\n}`,
            rect,
            evidence: { occurrences: 1 },
          };
          spacingIssueByKey.set(groupKey, spacingIssue);
          issues.push(spacingIssue);
        }
      }
    }
  }

  // Global check: maxFontFamilies (UI_05.2)
  const fontUsage: FontUsageSummary[] = Array.from(fontUsageMap.values())
    .map((entry) => ({
      family: entry.family,
      count: entry.count,
      allowed: entry.allowed,
      sizes: Array.from(entry.sizes).sort((a, b) => a - b),
    }))
    .sort((a, b) => b.count - a.count);

  if (enabledGroups.has('UI_05') && fontUsage.length > config.maxFontFamilies) {
    const usedNames = fontUsage.map((f) => f.family).join(', ');
    issues.push({
      id: nextId('font'),
      category: 'font',
      severity: 'warning',
      ruleId: 'font-family-overload',
      checklistGroup: 'UI_05',
      checklistCode: 'UI_05.2',
      verificationMode: 'auto',
      title: 'Trang sử dụng quá nhiều họ font chữ',
      message: `Phát hiện ${fontUsage.length} họ font khác nhau (${usedNames}), vượt giới hạn tối đa ${config.maxFontFamilies} họ font.`,
      selector: 'body',
      tagName: 'body',
      textSnippet: usedNames.slice(0, 80),
      zkWidgetClass: zk7.detected ? '.z-page' : undefined,
      property: 'font-family',
      currentValue: `${fontUsage.length} họ font`,
      recommendedValue: `≤ ${config.maxFontFamilies} họ font (${primaryAllowedFont})`,
      fixSnippet: `body {\n  font-family: '${primaryAllowedFont}', sans-serif;\n}`,
    });
  }

  const paletteDetected = {
    primaryText: mostFrequentColor(textColorCounts, '#0F172A'),
    background: mostFrequentColor(bgColorCounts, '#FFFFFF'),
    accent: mostFrequentColor(accentColorCounts, '#1D4ED8'),
    border: mostFrequentColor(borderColorCounts, '#E2E8F0'),
  };

  const primaryBodyTextColor =
    parseCssColor(paletteDetected.primaryText) ?? { r: 15, g: 23, b: 42, a: 1 };

  // 4. Sprint 2 Comprehensive Checklist Rules (UI_01 -> UI_08)
  const brandEvidence = runSprint2ChecklistRules({
    doc,
    win,
    root,
    scanRoot,
    config,
    hasExplicitBrandProfile: Boolean(partialConfig?.brandProfile),
    elements: scannedContexts,
    fontUsageMap,
    primaryBodyTextColor,
    enabledGroups,
    zk7Detected: zk7.detected,
    nextId,
    issues,
  });

  // Aggregate counts
  const byCategory: Record<IssueCategory, number> = {
    wcag: 0,
    font: 0,
    spacing: 0,
    brand: 0,
    style: 0,
    layout: 0,
    color: 0,
    consistency: 0,
    hierarchy: 0,
    familiarity: 0,
  };
  let errorCount = 0;
  let warningCount = 0;
  let autoWcag = 0;
  let autoFont = 0;
  let autoSpacing = 0;
  let otherAutoErrors = 0;
  let otherAutoWarnings = 0;
  let semiAutoCount = 0;

  for (const issue of issues) {
    byCategory[issue.category]++;
    if (issue.severity === 'error') errorCount++;
    else warningCount++;

    if (issue.verificationMode === 'auto') {
      if (issue.category === 'wcag') autoWcag++;
      else if (issue.category === 'font') autoFont++;
      else if (issue.category === 'spacing') autoSpacing++;
      else if (issue.severity === 'error') otherAutoErrors++;
      else otherAutoWarnings++;
    } else if (issue.verificationMode === 'semi-auto') {
      semiAutoCount++;
    }
  }

  const wcagPenalty = Math.min(40, autoWcag * 4.5);
  const fontPenalty = Math.min(20, autoFont * 2.5);
  const spacingPenalty = Math.min(18, autoSpacing * 1.5);
  const otherAutoPenalty = Math.min(22, otherAutoErrors * 3.5 + otherAutoWarnings * 1.5);
  const semiAutoPenalty = Math.min(5, semiAutoCount * 0.5);

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        100 - wcagPenalty - fontPenalty - spacingPenalty - otherAutoPenalty - semiAutoPenalty,
      ),
    ),
  );
  const grade = computeGrade(score);

  const spacingOffenders = Array.from(spacingOffendersMap.values()).sort(
    (a, b) => b.count - a.count,
  );

  const checklistSummary = buildChecklistSummary(issues);
  const layoutSignature = scanRoot
    ? captureLayoutSignature(scanRoot, win, config, fontUsage, accentColorCounts)
    : undefined;

  return {
    id: `audit-${Date.now()}`,
    url: doc.location?.href || 'about:blank',
    pageTitle: doc.title || 'Untitled Page',
    scannedAt: new Date().toISOString(),
    viewport: {
      width: win.innerWidth || 1280,
      height: win.innerHeight || 720,
    },
    config,
    zk7,
    summary: {
      score,
      grade,
      totalElementsScanned,
      totalIssues: issues.length,
      errorCount,
      warningCount,
      byCategory,
      checklistSummary,
      fontUsage,
      spacingOffenders,
      paletteDetected,
    },
    brandEvidence,
    manualChecklist: [...MANUAL_CHECKLIST_ITEMS],
    issues,
    layoutSignature,
  };
}
