import {
  colorDistance,
  contrastRatio,
  isCoolColor,
  isGreenSuccessColor,
  isNeonColor,
  isNeutralColor,
  isRedDangerColor,
  parseCssColor,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  suggestAccessibleForeground,
  type RgbaColor,
} from './color.js';
import {
  classifyFontLicense,
  isDisplayOrScriptFont,
  isSerifFont,
} from './font-licenses.js';
import type {
  AuditIssue,
  AuditRuleConfig,
  BrandEvidence,
  ChecklistGroup,
  ElementRect,
  FontLicenseInfo,
  LogoEvidence,
} from './types.js';

export interface ScannedElementContext {
  el: Element;
  style: CSSStyleDeclaration;
  selector: string;
  tagName: string;
  directText: string;
  fullText: string;
  zkWidgetClass?: string;
  rect?: ElementRect;
  effectiveBg: RgbaColor;
  disabled: boolean;
}

export interface Sprint2RuleContext {
  doc: Document;
  win: Window;
  root: Document | Element;
  scanRoot: Element;
  config: AuditRuleConfig;
  hasExplicitBrandProfile: boolean;
  elements: ScannedElementContext[];
  fontUsageMap: Map<string, { family: string; count: number; allowed: boolean; sizes: Set<number> }>;
  primaryBodyTextColor: RgbaColor;
  enabledGroups: Set<ChecklistGroup>;
  zk7Detected: boolean;
  nextId: (prefix: string) => string;
  issues: AuditIssue[];
}

const DESTRUCTIVE_LABEL_RE =
  /(^|[\s\-_/])(xóa|xoa|hủy|huy|từ chối|tu choi|gỡ|go|delete|remove|cancel|reject|discard)([\s\-_/]|$)/i;
const POSITIVE_LABEL_RE =
  /(^|[\s\-_/])(lưu|luu|đồng ý|dong y|xác nhận|xac nhan|hoàn tất|hoan tat|save|confirm|submit|approve|apply)([\s\-_/]|$)/i;

function parsePx(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'auto' || trimmed === 'normal' || trimmed === 'none') return null;
  if (!trimmed.endsWith('px')) return null;
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) return null;
  return Number(num.toFixed(2));
}

function parseFontWeight(weight: string): number {
  const lower = (weight || '').trim().toLowerCase();
  if (lower === 'bold' || lower === 'bolder') return 700;
  if (lower === 'normal' || lower === 'lighter' || !lower) return 400;
  const num = parseInt(lower, 10);
  return Number.isNaN(num) ? 400 : num;
}

/** Gop @font-face dat ten theo do dam ("Roboto-Bold", "Roboto SemiBold Italic") ve ho font goc "Roboto". */
const FONT_WEIGHT_SUFFIX_RE =
  /[-_\s]+(?:(thin|hairline|extralight|ultralight|light|regular|normal|book|medium|semibold|demibold|bold|extrabold|ultrabold|black|heavy)[-_\s]*)?(italic|oblique)?$/i;

export function normalizeFontFamilyName(family: string): string {
  const match = family.match(FONT_WEIGHT_SUFFIX_RE);
  if (!match || (!match[1] && !match[2]) || match.index === undefined) return family;
  return family.slice(0, match.index).trim() || family;
}

export function parsePrimaryFontFamily(fontFamily: string): string {
  if (!fontFamily) return '';
  const first = fontFamily.split(',')[0] ?? '';
  return normalizeFontFamilyName(first.replace(/^['"\s]+|['"\s]+$/g, '').trim());
}

/** Lop phu co chu dich (popup, modal, trang ZK xep chong, phan tu fixed) - chong len noi dung la dung thiet ke. */
const OVERLAY_LAYER_SELECTOR =
  '.z-page, .z-window-modal, .z-window-highlighted, .z-window-overlapped, .z-window-popup, .z-popup, .z-notification, [role="dialog"]';

function isOverlayLayer(item: ScannedElementContext): boolean {
  return item.style.position === 'fixed' || item.el.matches(OVERLAY_LAYER_SELECTOR);
}

/** Hang header/footer "faker" an cua listbox/grid ZK chi de canh cot. */
const ZK_FAKER_ID_RE = /-(hd|bd|ft)faker$/;

/** 2 phan cua cung 1 widget ZK (VD combobox "<uuid>-real" va "<uuid>-btn") duoc ZK xep chong co chu dich. */
function isSameZkWidgetPart(a: Element, b: Element): boolean {
  if (ZK_FAKER_ID_RE.test(a.id) || ZK_FAKER_ID_RE.test(b.id)) return true;
  const uuidA = a.id.split('-')[0];
  return Boolean(uuidA) && a.id.includes('-') && b.id.includes('-') && uuidA === b.id.split('-')[0];
}

export function isDisabledElement(el: Element, stopRoot?: Document | Element): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (
      curr.hasAttribute('disabled') ||
      curr.getAttribute('aria-disabled') === 'true' ||
      (curr as HTMLButtonElement).disabled === true
    ) {
      return true;
    }
    if (curr.classList) {
      if (
        curr.classList.contains('z-button-disabled') ||
        curr.classList.contains('z-textbox-disabled') ||
        curr.classList.contains('z-combobox-disabled') ||
        curr.classList.contains('z-disabled') ||
        curr.classList.contains('disabled') ||
        curr.classList.contains('is-disabled')
      ) {
        return true;
      }
    }
    if (curr === stopRoot) break;
    curr = curr.parentElement;
  }
  return false;
}

function isAmberWarningColor(color: RgbaColor): boolean {
  if (isNeutralColor(color)) return false;
  const { h, s, l } = rgbToHsl(color);
  return h >= 28 && h <= 55 && s >= 60 && l >= 35 && l <= 65;
}

function isSemanticStatusColor(color: RgbaColor): boolean {
  return isRedDangerColor(color) || isGreenSuccessColor(color) || isAmberWarningColor(color);
}

function getMeasuredHeight(ctx: ScannedElementContext): number {
  if (ctx.rect && ctx.rect.height > 0) return ctx.rect.height;
  return parsePx(ctx.style.height) ?? 0;
}

function getMeasuredWidth(ctx: ScannedElementContext): number {
  if (ctx.rect && ctx.rect.width > 0) return ctx.rect.width;
  return parsePx(ctx.style.width) ?? 0;
}

function isControlElement(ctx: ScannedElementContext): boolean {
  const tag = ctx.tagName;
  if (tag === 'button' || tag === 'select') return true;
  if (tag === 'input') {
    const type = ((ctx.el as HTMLInputElement).type || 'text').toLowerCase();
    return type !== 'hidden' && type !== 'checkbox' && type !== 'radio';
  }
  if (ctx.el.classList) {
    return (
      ctx.el.classList.contains('z-button') ||
      ctx.el.classList.contains('z-textbox') ||
      ctx.el.classList.contains('z-combobox') ||
      ctx.el.classList.contains('z-combobox-input') ||
      ctx.el.classList.contains('z-listitem')
    );
  }
  return false;
}

function isInputLike(ctx: ScannedElementContext): boolean {
  const tag = ctx.tagName;
  if (tag === 'select') return true;
  if (tag === 'input') {
    const type = ((ctx.el as HTMLInputElement).type || 'text').toLowerCase();
    return type !== 'hidden' && type !== 'checkbox' && type !== 'radio' && type !== 'submit' && type !== 'button';
  }
  if (ctx.el.classList) {
    return (
      ctx.el.classList.contains('z-textbox') ||
      ctx.el.classList.contains('z-combobox') ||
      ctx.el.classList.contains('z-combobox-input')
    );
  }
  return false;
}

function isButtonLike(ctx: ScannedElementContext): boolean {
  if (ctx.tagName === 'button') return true;
  if (ctx.tagName === 'input') {
    const type = ((ctx.el as HTMLInputElement).type || '').toLowerCase();
    return type === 'submit' || type === 'button';
  }
  if (ctx.el.getAttribute('role') === 'button') return true;
  if (ctx.el.classList?.contains('z-button')) return true;
  return false;
}

function parseBoxShadowMaxAlpha(boxShadow: string): { maxAlpha: number; maxBlur: number } {
  if (!boxShadow || boxShadow === 'none') return { maxAlpha: 0, maxBlur: 0 };
  let maxAlpha = 0;
  let maxBlur = 0;

  const rgbaRe = /rgba?\(\s*([^)]+)\s*\)/gi;
  let match: RegExpExecArray | null;
  while ((match = rgbaRe.exec(boxShadow)) !== null) {
    const parsed = parseCssColor(match[0]);
    if (parsed && parsed.a > maxAlpha) {
      maxAlpha = parsed.a;
    }
  }
  // Check hex colors in box-shadow (alpha = 1)
  if (/#[0-9a-f]{3,8}\b/i.test(boxShadow)) {
    maxAlpha = Math.max(maxAlpha, 1);
  }

  // Extract px lengths to estimate blur (3rd px token in standard shadow)
  const pxMatches = boxShadow.match(/-?\d+(\.\d+)?px/g);
  if (pxMatches && pxMatches.length >= 3) {
    const blur = parseFloat(pxMatches[2]);
    if (!Number.isNaN(blur)) maxBlur = Math.max(maxBlur, blur);
  }

  return { maxAlpha, maxBlur };
}

export function runSprint2ChecklistRules(ctx: Sprint2RuleContext): BrandEvidence {
  const {
    doc,
    win,
    root,
    config,
    hasExplicitBrandProfile,
    elements,
    fontUsageMap,
    primaryBodyTextColor,
    enabledGroups,
    zk7Detected,
    nextId,
    issues,
  } = ctx;

  const productType = config.productType ?? 'management-app';
  const ecommerceActive = Boolean(
    config.ecommerceMode || productType === 'ecommerce' || config.brandProfile?.requireBctFooter,
  );
  const brandColorsRgb: RgbaColor[] = (config.brandProfile?.brandColors ?? [])
    .map((hex) => parseCssColor(hex))
    .filter((c): c is RgbaColor => c !== null);

  // =========================================================================
  // UI_01: Nhận diện thương hiệu (Brand Identity)
  // =========================================================================
  const logos: LogoEvidence[] = [];
  let headerHeight: number | undefined;

  // UI_01.2 — Logo detection & quality
  for (const item of elements) {
    const isImgOrSvg = item.tagName === 'img' || item.tagName === 'svg';
    if (!isImgOrSvg) continue;
    const alt = item.el.getAttribute('alt') ?? '';
    const src = item.el.getAttribute('src') ?? '';
    const cls = item.el.getAttribute('class') ?? '';
    const idAttr = item.el.getAttribute('id') ?? '';
    const inHeader = Boolean(item.el.closest('header, nav, .z-north, [role="banner"]'));
    const looksLikeLogo =
      /logo|brand/i.test(`${alt} ${src} ${cls} ${idAttr}`) || (inHeader && item.tagName === 'img');

    if (!looksLikeLogo) continue;

    let naturalWidth = 0;
    let naturalHeight = 0;
    let broken = false;
    const renderedWidth = getMeasuredWidth(item);
    const renderedHeight = getMeasuredHeight(item);

    if (item.tagName === 'img') {
      const img = item.el as HTMLImageElement;
      naturalWidth = img.naturalWidth || 0;
      naturalHeight = img.naturalHeight || 0;
      if (src && img.complete && naturalWidth === 0 && renderedWidth > 0) {
        broken = true;
      }
      if (img.getAttribute('data-broken') === 'true') {
        broken = true;
      }
    }

    let distorted = false;
    let blurry = false;
    if (naturalWidth > 0 && naturalHeight > 0 && renderedWidth > 0 && renderedHeight > 0) {
      const natRatio = naturalWidth / naturalHeight;
      const renRatio = renderedWidth / renderedHeight;
      const ratioDiff = Math.abs(natRatio - renRatio) / natRatio;
      if (ratioDiff > 0.05) {
        distorted = true;
      }
      if (renderedWidth > naturalWidth * 1.5 || renderedHeight > naturalHeight * 1.5) {
        blurry = true;
      }
    }

    const padTop = parsePx(item.style.paddingTop) ?? 0;
    const padRight = parsePx(item.style.paddingRight) ?? 0;
    const padBottom = parsePx(item.style.paddingBottom) ?? 0;
    const padLeft = parsePx(item.style.paddingLeft) ?? 0;
    const parentStyle = item.el.parentElement ? win.getComputedStyle(item.el.parentElement) : null;
    const parentPad = parentStyle
      ? Math.min(
          parsePx(parentStyle.paddingTop) ?? 0,
          parsePx(parentStyle.paddingLeft) ?? 0,
        )
      : 0;
    const paddingPx = Math.max(Math.min(padTop, padRight, padBottom, padLeft), parentPad);

    const logoEv: LogoEvidence = {
      src,
      alt: alt || undefined,
      naturalWidth,
      naturalHeight,
      renderedWidth,
      renderedHeight,
      distorted,
      blurry,
      broken,
      paddingPx,
      selector: item.selector,
    };
    logos.push(logoEv);

    if (enabledGroups.has('UI_01') && (broken || distorted || blurry)) {
      const reasons: string[] = [];
      if (broken) reasons.push('ảnh logo bị lỗi tải (broken)');
      if (distorted) reasons.push('méo tỉ lệ khung hình (> 5%)');
      if (blurry) reasons.push('ảnh bị phóng to gây mờ (> 1.5x)');
      issues.push({
        id: nextId('brand'),
        category: 'brand',
        severity: broken ? 'error' : 'warning',
        ruleId: 'brand-logo-check',
        checklistGroup: 'UI_01',
        checklistCode: 'UI_01.2',
        verificationMode: 'semi-auto',
        title: 'Logo thương hiệu có vấn đề hiển thị',
        message: `Logo (${item.selector}) phát hiện: ${reasons.join(', ')}.`,
        selector: item.selector,
        tagName: item.tagName,
        textSnippet: alt || src.slice(0, 60),
        zkWidgetClass: item.zkWidgetClass,
        property: 'object-fit',
        currentValue: `${renderedWidth}x${renderedHeight}px (gốc ${naturalWidth}x${naturalHeight}px)`,
        recommendedValue: 'Giữ nguyên tỉ lệ gốc (object-fit: contain) và độ phân giải >= 1x',
        fixSnippet: `${item.selector} {\n  object-fit: contain;\n  height: auto;\n}`,
        rect: item.rect,
        evidence: {
          naturalWidth,
          naturalHeight,
          renderedWidth,
          renderedHeight,
          distorted,
          blurry,
          broken,
        },
      });
    }
  }

  // UI_01.3 — Font licenses
  const fontLicenses: FontLicenseInfo[] = Array.from(fontUsageMap.values())
    .map((entry) => {
      const classified = classifyFontLicense(entry.family);
      return {
        family: entry.family,
        licenseStatus: classified.status,
        usageCount: entry.count,
        note: classified.note,
      };
    })
    .sort((a, b) => b.usageCount - a.usageCount);

  if (enabledGroups.has('UI_01')) {
    for (const fl of fontLicenses) {
      if (fl.licenseStatus === 'paid-warning') {
        issues.push({
          id: nextId('brand'),
          category: 'brand',
          severity: 'warning',
          ruleId: 'font-license-warning',
          checklistGroup: 'UI_01',
          checklistCode: 'UI_01.3',
          verificationMode: 'auto',
          title: 'Cảnh báo bản quyền Font chữ',
          message: `Font "${fl.family}" (dùng tại ${fl.usageCount} vị trí) thuộc nhóm font trả phí/cần giấy phép thương mại. Nên xác minh bản quyền hoặc thay bằng font miễn phí như Inter / Plus Jakarta Sans.`,
          selector: 'body',
          tagName: 'body',
          textSnippet: fl.family,
          zkWidgetClass: zk7Detected ? '.z-page' : undefined,
          property: 'font-family',
          currentValue: fl.family,
          recommendedValue: config.allowedFonts[0] ?? 'Inter',
          fixSnippet: `body {\n  font-family: '${config.allowedFonts[0] ?? 'Inter'}', sans-serif;\n}`,
          evidence: {
            family: fl.family,
            licenseStatus: fl.licenseStatus,
            usageCount: fl.usageCount,
          },
        });
      }
    }
  }

  // UI_01.4 — Footer Bộ Công Thương (online.gov.vn)
  const footerContainer =
    doc.querySelector('footer, [role="contentinfo"], .z-south') ?? doc.body;
  let hasBctFooterLink = false;
  if (footerContainer) {
    const links = footerContainer.querySelectorAll('a[href]');
    for (let i = 0; i < links.length; i++) {
      const href = (links[i].getAttribute('href') ?? '').toLowerCase();
      if (href.includes('online.gov.vn')) {
        hasBctFooterLink = true;
        break;
      }
    }
    if (!hasBctFooterLink) {
      const imgs = footerContainer.querySelectorAll('img');
      for (let i = 0; i < imgs.length; i++) {
        const src = (imgs[i].getAttribute('src') ?? '').toLowerCase();
        const alt = (imgs[i].getAttribute('alt') ?? '').toLowerCase();
        if (src.includes('online.gov.vn') || alt.includes('bộ công thương')) {
          hasBctFooterLink = true;
          break;
        }
      }
    }
  }

  if (enabledGroups.has('UI_01') && ecommerceActive && !hasBctFooterLink) {
    issues.push({
      id: nextId('brand'),
      category: 'brand',
      severity: 'error',
      ruleId: 'bct-footer-missing',
      checklistGroup: 'UI_01',
      checklistCode: 'UI_01.4',
      verificationMode: 'auto',
      title: 'Thiếu dấu Thông báo/Đăng ký Bộ Công Thương ở Footer',
      message:
        'Chế độ Thương mại điện tử đang bật nhưng không tìm thấy liên kết hợp lệ tới online.gov.vn trong vùng footer.',
      selector: 'footer',
      tagName: 'footer',
      textSnippet: 'online.gov.vn',
      property: 'href',
      currentValue: 'Không có liên kết online.gov.vn',
      recommendedValue: 'Gắn logo và liên kết xác thực tới http://online.gov.vn',
      fixSnippet: `<footer>\n  <a href="http://online.gov.vn/Home/WebDetails/..." target="_blank" rel="noopener">\n    <img src="/assets/logo-bct.png" alt="Đã thông báo Bộ Công Thương" />\n  </a>\n</footer>`,
      evidence: { ecommerceMode: true, hasBctFooterLink: false },
    });
  }

  // UI_01.5 — Header brand check
  const headerEl = doc.querySelector('header, [role="banner"], .z-north');
  if (headerEl) {
    const hStyle = win.getComputedStyle(headerEl);
    const hRect = headerEl.getBoundingClientRect?.();
    const hVal = hRect && hRect.height > 0 ? Math.round(hRect.height) : (parsePx(hStyle.height) ?? 0);
    if (hVal > 0) {
      headerHeight = hVal;
    }
    if (enabledGroups.has('UI_01') && config.brandProfile) {
      const minH = config.brandProfile.headerMinHeight;
      const maxH = config.brandProfile.headerMaxHeight;
      if (hVal > 0 && ((minH && hVal < minH) || (maxH && hVal > maxH))) {
        issues.push({
          id: nextId('brand'),
          category: 'brand',
          severity: 'warning',
          ruleId: 'brand-header-check',
          checklistGroup: 'UI_01',
          checklistCode: 'UI_01.5',
          verificationMode: 'semi-auto',
          title: 'Chiều cao Header lệch chuẩn thương hiệu',
          message: `Chiều cao vùng header đang là ${hVal}px, nằm ngoài khoảng chuẩn ${minH ?? 48}px–${maxH ?? 80}px.`,
          selector: headerEl.tagName.toLowerCase(),
          tagName: headerEl.tagName.toLowerCase(),
          textSnippet: 'Header',
          property: 'height',
          currentValue: `${hVal}px`,
          recommendedValue: `${minH ?? 56}px`,
          fixSnippet: `header {\n  min-height: ${minH ?? 56}px;\n}`,
          evidence: { headerHeight: hVal },
        });
      }
      if (config.brandProfile.headerBackground) {
        const expectedBg = parseCssColor(config.brandProfile.headerBackground);
        const actualBg = parseCssColor(hStyle.backgroundColor);
        if (expectedBg && actualBg && actualBg.a > 0.1 && colorDistance(expectedBg, actualBg) > 60) {
          issues.push({
            id: nextId('brand'),
            category: 'brand',
            severity: 'warning',
            ruleId: 'brand-header-bg-mismatch',
            checklistGroup: 'UI_01',
            checklistCode: 'UI_01.5',
            verificationMode: 'semi-auto',
            title: 'Màu nền Header lệch màu thương hiệu',
            message: `Màu nền Header (${rgbToHex(actualBg)}) lệch so với màu quy định (${rgbToHex(expectedBg)}).`,
            selector: headerEl.tagName.toLowerCase(),
            tagName: headerEl.tagName.toLowerCase(),
            textSnippet: 'Header background',
            property: 'background-color',
            currentValue: rgbToHex(actualBg),
            recommendedValue: rgbToHex(expectedBg),
            fixSnippet: `header {\n  background-color: ${rgbToHex(expectedBg)};\n}`,
            evidence: { currentBg: rgbToHex(actualBg), expectedBg: rgbToHex(expectedBg) },
          });
        }
      }
    }
  }

  // UI_01.6 — Favicon & Launcher icon
  const iconLinks = doc.head ? Array.from(doc.head.querySelectorAll('link[rel]')) : [];
  let faviconHref: string | null = null;
  let appleTouchHref: string | null = null;
  let manifestHref: string | null = null;

  for (const link of iconLinks) {
    const rel = (link.getAttribute('rel') ?? '').toLowerCase();
    const href = (link.getAttribute('href') ?? '').trim();
    if (rel.includes('apple-touch-icon') && href) {
      appleTouchHref = href;
    } else if (rel.includes('icon') && !rel.includes('apple-touch-icon')) {
      if (href) faviconHref = href;
    } else if (rel === 'manifest' && href) {
      manifestHref = href;
    }
  }

  const faviconEvidence = {
    href: faviconHref,
    hasAppleTouchIcon: Boolean(appleTouchHref),
    valid: Boolean(faviconHref),
  };
  const launcherEvidence = {
    appleTouchIconHref: appleTouchHref,
    manifestHref,
    valid: Boolean(appleTouchHref || manifestHref),
  };

  // Run UI_01.6 issue emission on full documents (avoid false positives on bare JSDOM fragments)
  const isFullDocumentScan =
    root.nodeType === 9 &&
    ((doc.head?.children.length ?? 0) > 0 || hasExplicitBrandProfile);

  if (enabledGroups.has('UI_01') && isFullDocumentScan) {
    if (!faviconEvidence.valid) {
      issues.push({
        id: nextId('brand'),
        category: 'brand',
        severity: 'error',
        ruleId: 'favicon-missing',
        checklistGroup: 'UI_01',
        checklistCode: 'UI_01.6',
        verificationMode: 'auto',
        title: 'Thiếu Favicon nhận diện trên tab trình duyệt',
        message: 'Không tìm thấy thẻ <link rel="icon" href="..."> hợp lệ trong <head>.',
        selector: 'head',
        tagName: 'head',
        textSnippet: '<link rel="icon">',
        property: 'link[rel="icon"]',
        currentValue: 'Không có',
        recommendedValue: '<link rel="icon" href="/favicon.ico" />',
        fixSnippet: `<link rel="icon" type="image/png" href="/favicon.png" />`,
        evidence: { hasFavicon: false, hasAppleTouchIcon: Boolean(appleTouchHref) },
      });
    } else if (!appleTouchHref && productType !== 'management-app') {
      // App quan ly noi bo chay tren desktop khong can launcher icon cho iOS
      issues.push({
        id: nextId('brand'),
        category: 'brand',
        severity: 'warning',
        ruleId: 'launcher-icon-missing',
        checklistGroup: 'UI_01',
        checklistCode: 'UI_01.6',
        verificationMode: 'auto',
        title: 'Thiếu Apple Touch Icon / Launcher Icon',
        message: 'Trang đã có favicon nhưng thiếu <link rel="apple-touch-icon"> để hiển thị đẹp khi ghim trên thiết bị di động.',
        selector: 'head',
        tagName: 'head',
        textSnippet: '<link rel="apple-touch-icon">',
        property: 'link[rel="apple-touch-icon"]',
        currentValue: 'Không có',
        recommendedValue: '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
        fixSnippet: `<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`,
        evidence: { hasFavicon: true, hasAppleTouchIcon: false },
      });
    }
  }

  // =========================================================================
  // Element-level Sprint 2 checks
  // =========================================================================
  let neutralArea = 0;
  let totalPaintedArea = 0;
  let paintedElementCount = 0;
  const nonSemanticTextColors = new Set<string>();
  const headingSizes: Record<'h1' | 'h2' | 'h3', number[]> = { h1: [], h2: [], h3: [] };
  const bodyFontSizes: number[] = [];
  const buttonRadii = new Set<number>();
  const inputRadii = new Set<number>();
  let firstOffRadiusButton: ScannedElementContext | null = null;
  let firstOffRadiusInput: ScannedElementContext | null = null;
  let hasInteractiveElements = false;

  for (const item of elements) {
    const { el, style, selector, tagName, directText, fullText, zkWidgetClass, rect, effectiveBg, disabled } = item;
    const targetSel = zkWidgetClass ?? selector;
    const fontSize = parsePx(style.fontSize);
    const fontWeight = parseFontWeight(style.fontWeight);
    const primaryFont = parsePrimaryFontFamily(style.fontFamily);

    const parsedBg = parseCssColor(style.backgroundColor);
    const parsedFg = parseCssColor(style.color);

    // Track neutral color area ratio (UI_04.4)
    if (parsedBg && parsedBg.a > 0.1) {
      const area = rect && rect.width > 0 && rect.height > 0 ? rect.width * rect.height : 1000;
      totalPaintedArea += area;
      paintedElementCount++;
      if (isNeutralColor(parsedBg)) {
        neutralArea += area;
      }
    }

    // Track non-semantic text colors (UI_04.4)
    if (directText.length > 0 && parsedFg && !disabled) {
      const fgHex = rgbToHex(parsedFg);
      const isWhiteOnDarkBtn =
        isButtonLike(item) && fgHex === '#FFFFFF';
      if (!isWhiteOnDarkBtn && !isSemanticStatusColor(parsedFg)) {
        nonSemanticTextColors.add(fgHex);
      }
    }

    // Track headings & body font sizes (UI_07.2)
    if (fontSize && fontSize > 0) {
      if (tagName === 'h1' || tagName === 'h2' || tagName === 'h3') {
        headingSizes[tagName].push(fontSize);
      } else if (tagName === 'p' && directText.length > 0) {
        bodyFontSizes.push(fontSize);
      }
    }

    // Track interactive elements
    if (isButtonLike(item) || tagName === 'a' || isInputLike(item)) {
      hasInteractiveElements = true;
    }

    // --- UI_01.1: Brand color compliance ---
    if (
      enabledGroups.has('UI_01') &&
      brandColorsRgb.length > 0 &&
      parsedBg &&
      parsedBg.a >= 0.8 &&
      !isNeutralColor(parsedBg) &&
      !isSemanticStatusColor(parsedBg) &&
      (isButtonLike(item) ||
        tagName === 'header' ||
        el.classList?.contains('z-window-header') ||
        el.classList?.contains('z-menubar'))
    ) {
      let minDist = Infinity;
      for (const bc of brandColorsRgb) {
        const d = colorDistance(parsedBg, bc);
        if (d < minDist) minDist = d;
      }
      if (minDist > 85) {
        const primaryBrandHex = config.brandProfile?.brandColors[0] ?? '#1D4ED8';
        issues.push({
          id: nextId('brand'),
          category: 'brand',
          severity: 'warning',
          ruleId: 'brand-color-mismatch',
          checklistGroup: 'UI_01',
          checklistCode: 'UI_01.1',
          verificationMode: 'auto',
          title: 'Màu nhấn lệch bảng màu thương hiệu',
          message: `Màu nền ${rgbToHex(parsedBg)} lệch khá xa bảng màu thương hiệu (${config.brandProfile?.brandColors.join(', ')}).`,
          selector,
          tagName,
          textSnippet: fullText.slice(0, 60),
          zkWidgetClass,
          property: 'background-color',
          currentValue: rgbToHex(parsedBg),
          recommendedValue: primaryBrandHex,
          fixSnippet: `${targetSel} {\n  background-color: ${primaryBrandHex};\n}`,
          rect,
          evidence: {
            detectedColor: rgbToHex(parsedBg),
            brandColors: (config.brandProfile?.brandColors ?? []).join(', '),
            colorDistance: minDist,
          },
        });
      }
    }

    // --- UI_02.1: Outdated border styles ---
    if (enabledGroups.has('UI_02')) {
      const borderStyles = [
        style.borderTopStyle,
        style.borderRightStyle,
        style.borderBottomStyle,
        style.borderLeftStyle,
      ];
      const outdated = borderStyles.find((s) =>
        s === 'inset' || s === 'outset' || s === 'ridge' || s === 'groove',
      );
      if (outdated) {
        issues.push({
          id: nextId('style'),
          category: 'style',
          severity: 'warning',
          ruleId: 'outdated-border-style',
          checklistGroup: 'UI_02',
          checklistCode: 'UI_02.1',
          verificationMode: 'semi-auto',
          title: 'Phong cách viền lỗi thời (3D bevel)',
          message: `Phần tử đang dùng border-style: ${outdated} kiểu cũ. Nên chuyển sang solid mảnh hiện đại.`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'border-style',
          currentValue: outdated,
          recommendedValue: 'solid',
          fixSnippet: `${targetSel} {\n  border-style: solid;\n  border-width: 1px;\n}`,
          rect,
          evidence: { borderStyle: outdated },
        });
      }
    }

    // --- UI_02.2: Control min-height >= 32px & Image quality ---
    if (enabledGroups.has('UI_02')) {
      if (isControlElement(item) || (tagName === 'tr' && el.querySelector('td'))) {
        const h = getMeasuredHeight(item);
        if (h > 0 && h < 32) {
          issues.push({
            id: nextId('style'),
            category: 'style',
            severity: 'error',
            ruleId: 'control-min-height',
            checklistGroup: 'UI_02',
            checklistCode: 'UI_02.2',
            verificationMode: 'auto',
            title: 'Chiều cao control nhỏ hơn chuẩn 32px',
            message: `Control (${tagName}${zkWidgetClass ? ` ${zkWidgetClass}` : ''}) có chiều cao ${h}px < 32px, gây khó thao tác và lệch tỷ lệ giao diện hiện đại.`,
            selector,
            tagName,
            textSnippet: fullText.slice(0, 60),
            zkWidgetClass,
            property: 'min-height',
            currentValue: `${h}px`,
            recommendedValue: '32px',
            fixSnippet: `${targetSel} {\n  min-height: 32px;\n}`,
            rect,
            evidence: { heightPx: h, minRequiredPx: 32 },
          });
        }
      }

      if (tagName === 'img') {
        const img = el as HTMLImageElement;
        const alt = img.getAttribute('alt') ?? '';
        const src = img.getAttribute('src') ?? '';
        const isLogo = /logo|brand/i.test(`${alt} ${src} ${img.className}`);
        if (!isLogo) {
          const nw = img.naturalWidth || 0;
          const nh = img.naturalHeight || 0;
          const rw = getMeasuredWidth(item);
          const rh = getMeasuredHeight(item);
          if (nw > 0 && nh > 0 && rw > 0 && rh > 0) {
            const natRatio = nw / nh;
            const renRatio = rw / rh;
            const distorted = Math.abs(natRatio - renRatio) / natRatio > 0.1;
            const blurry = rw > nw * 1.5 || rh > nh * 1.5;
            if (distorted || blurry) {
              issues.push({
                id: nextId('style'),
                category: 'style',
                severity: 'warning',
                ruleId: 'image-quality-issue',
                checklistGroup: 'UI_02',
                checklistCode: 'UI_02.2',
                verificationMode: 'auto',
                title: distorted ? 'Hình ảnh bị méo tỉ lệ' : 'Hình ảnh bị phóng to gây mờ',
                message: `Ảnh hiển thị ${rw}x${rh}px so với kích thước gốc ${nw}x${nh}px.`,
                selector,
                tagName,
                textSnippet: alt || src.slice(0, 60),
                zkWidgetClass,
                property: 'object-fit',
                currentValue: `${rw}x${rh}px`,
                recommendedValue: 'object-fit: cover / contain đúng tỉ lệ',
                fixSnippet: `${selector} {\n  object-fit: cover;\n}`,
                rect,
                evidence: { naturalWidth: nw, naturalHeight: nh, renderedWidth: rw, renderedHeight: rh, distorted, blurry },
              });
            }
          }
        }
      }
    }

    // --- UI_02.4: Heavy box-shadow ---
    if (enabledGroups.has('UI_02') && style.boxShadow && style.boxShadow !== 'none') {
      const { maxAlpha, maxBlur } = parseBoxShadowMaxAlpha(style.boxShadow);
      if (maxAlpha > 0.25) {
        issues.push({
          id: nextId('style'),
          category: 'style',
          severity: 'warning',
          ruleId: 'heavy-box-shadow',
          checklistGroup: 'UI_02',
          checklistCode: 'UI_02.4',
          verificationMode: 'semi-auto',
          title: 'Đổ bóng (box-shadow) quá đậm',
          message: `Độ mờ đổ bóng (alpha ${maxAlpha.toFixed(2)} > 0.25) tạo cảm giác nặng nề. Nên dùng bóng nhẹ tinh tế (alpha 0.06–0.15).`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'box-shadow',
          currentValue: style.boxShadow.slice(0, 60),
          recommendedValue: '0 2px 8px rgba(15, 23, 42, 0.08)',
          fixSnippet: `${targetSel} {\n  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);\n}`,
          rect,
          evidence: { maxAlpha: Number(maxAlpha.toFixed(2)), maxBlur },
        });
      }
    }

    // --- UI_02.5: Text clipping ---
    if (
      enabledGroups.has('UI_02') &&
      (style.overflow === 'hidden' || style.overflowX === 'hidden') &&
      style.textOverflow !== 'ellipsis'
    ) {
      const htmlEl = el as HTMLElement;
      if (htmlEl.clientWidth > 0 && htmlEl.scrollWidth > htmlEl.clientWidth + 2 && fullText.length > 0) {
        issues.push({
          id: nextId('layout'),
          category: 'layout',
          severity: 'error',
          ruleId: 'text-clipping',
          checklistGroup: 'UI_02',
          checklistCode: 'UI_02.5',
          verificationMode: 'auto',
          title: 'Văn bản bị cắt xén (text clipping)',
          message: `Nội dung tràn chiều rộng (${htmlEl.scrollWidth}px > ${htmlEl.clientWidth}px) khi overflow: hidden mà không có dấu chấm lửng (ellipsis).`,
          selector,
          tagName,
          textSnippet: fullText.slice(0, 60),
          zkWidgetClass,
          property: 'text-overflow',
          currentValue: `scrollWidth ${htmlEl.scrollWidth}px > clientWidth ${htmlEl.clientWidth}px`,
          recommendedValue: 'text-overflow: ellipsis; white-space: nowrap;',
          fixSnippet: `${targetSel} {\n  overflow: hidden;\n  text-overflow: ellipsis;\n}`,
          rect,
          evidence: { scrollWidth: htmlEl.scrollWidth, clientWidth: htmlEl.clientWidth },
        });
      }
    }

    // --- UI_03.2: Box padding < 8px on bordered/filled containers ---
    if (
      enabledGroups.has('UI_03') &&
      (tagName === 'div' ||
        tagName === 'section' ||
        tagName === 'article' ||
        tagName === 'aside' ||
        tagName === 'form' ||
        el.classList?.contains('z-window-content') ||
        el.classList?.contains('z-groupbox-content') ||
        el.classList?.contains('z-panel-body'))
    ) {
      const bw = parsePx(style.borderTopWidth) ?? 0;
      const hasBorder = bw > 0 && style.borderTopStyle !== 'none';
      const hasDistinctBg = Boolean(parsedBg && parsedBg.a > 0.1 && rgbToHex(parsedBg) !== '#FFFFFF');
      const hasContent = fullText.length > 0;
      if ((hasBorder || hasDistinctBg) && hasContent) {
        const pt = parsePx(style.paddingTop);
        const pr = parsePx(style.paddingRight);
        const pb = parsePx(style.paddingBottom);
        const pl = parsePx(style.paddingLeft);
        const definedPads = [pt, pr, pb, pl].filter((v): v is number => v !== null);
        if (definedPads.length > 0) {
          const minPad = Math.min(...definedPads);
          if (minPad > 0 && minPad < 8) {
            issues.push({
              id: nextId('layout'),
              category: 'layout',
              severity: 'warning',
              ruleId: 'box-padding-tight',
              checklistGroup: 'UI_03',
              checklistCode: 'UI_03.2',
              verificationMode: 'auto',
              title: 'Khoảng thở bên trong khối quá hẹp (< 8px)',
              message: `Khung chứa có padding tối thiểu ${minPad}px < 8px khiến nội dung sát viền. Nên đặt padding tối thiểu 8px–16px.`,
              selector,
              tagName,
              textSnippet: directText.slice(0, 60),
              zkWidgetClass,
              property: 'padding',
              currentValue: `${minPad}px`,
              recommendedValue: '12px',
              fixSnippet: `${targetSel} {\n  padding: 12px;\n}`,
              rect,
              evidence: { minPaddingPx: minPad },
            });
          }
        }
      }
    }

    // --- UI_04.1: Neon / over-saturated color ---
    if (enabledGroups.has('UI_04') && !disabled) {
      if (directText.length > 0 && parsedFg && isNeonColor(parsedFg)) {
        const hex = rgbToHex(parsedFg);
        issues.push({
          id: nextId('color'),
          category: 'color',
          severity: 'warning',
          ruleId: 'neon-color-warning',
          checklistGroup: 'UI_04',
          checklistCode: 'UI_04.1',
          verificationMode: 'auto',
          title: 'Cảnh báo màu chữ Neon / bão hòa gắt',
          message: `Màu chữ ${hex} có độ bão hòa quá cao (Neon), gây chói mắt khi đọc lâu.`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'color',
          currentValue: hex,
          recommendedValue: '#1D4ED8',
          fixSnippet: `${targetSel} {\n  color: #1D4ED8;\n}`,
          rect,
          evidence: { hex, target: 'text' },
        });
      }
      if (parsedBg && parsedBg.a > 0.5 && isNeonColor(parsedBg)) {
        const hex = rgbToHex(parsedBg);
        issues.push({
          id: nextId('color'),
          category: 'color',
          severity: 'warning',
          ruleId: 'neon-color-warning',
          checklistGroup: 'UI_04',
          checklistCode: 'UI_04.1',
          verificationMode: 'auto',
          title: 'Cảnh báo màu nền Neon / bão hòa gắt',
          message: `Màu nền ${hex} có độ bão hòa quá cao (Neon), gây mỏi mắt trên giao diện làm việc.`,
          selector,
          tagName,
          textSnippet: fullText.slice(0, 60),
          zkWidgetClass,
          property: 'background-color',
          currentValue: hex,
          recommendedValue: '#EFF6FF',
          fixSnippet: `${targetSel} {\n  background-color: #EFF6FF;\n}`,
          rect,
          evidence: { hex, target: 'background' },
        });
      }
    }

    // --- UI_04.2: Non-text contrast >= 3:1 (control borders) ---
    if (enabledGroups.has('UI_04') && !disabled && (isInputLike(item) || isButtonLike(item))) {
      const bw = parsePx(style.borderTopWidth) ?? 0;
      const borderColor = parseCssColor(style.borderTopColor || style.borderColor);
      if (bw >= 1 && style.borderTopStyle !== 'none' && borderColor && borderColor.a > 0.1) {
        const parentBg = el.parentElement
          ? (parseCssColor(win.getComputedStyle(el.parentElement).backgroundColor) ?? { r: 255, g: 255, b: 255, a: 1 })
          : { r: 255, g: 255, b: 255, a: 1 };
        const bgForCheck = parentBg.a > 0 ? parentBg : { r: 255, g: 255, b: 255, a: 1 };
        // Only require border contrast >= 3:1 if the control doesn't already have a high-contrast filled background
        const fillRatio = parsedBg && parsedBg.a > 0.5 ? contrastRatio(parsedBg, bgForCheck) : 1;
        if (fillRatio < 3.0) {
          const borderRatio = contrastRatio(borderColor, bgForCheck);
          if (borderRatio < 3.0) {
            const suggested = suggestAccessibleForeground(borderColor, bgForCheck, 3.0);
            issues.push({
              id: nextId('wcag'),
              category: 'wcag',
              severity: 'error',
              ruleId: 'non-text-contrast-fail',
              checklistGroup: 'UI_04',
              checklistCode: 'UI_04.2',
              verificationMode: 'auto',
              title: 'Độ tương phản viền control chưa đạt 3:1 (Non-text WCAG)',
              message: `Viền ${rgbToHex(borderColor)} trên nền ${rgbToHex(bgForCheck)} chỉ đạt ${borderRatio.toFixed(2)}:1 (< 3.0:1). Nên đổi sang ${suggested.hex} (${suggested.ratio}:1).`,
              selector,
              tagName,
              textSnippet: fullText.slice(0, 60) || tagName,
              zkWidgetClass,
              property: 'border-color',
              currentValue: rgbToHex(borderColor),
              recommendedValue: suggested.hex,
              fixSnippet: `${targetSel} {\n  border-color: ${suggested.hex}; /* ${suggested.ratio}:1 */\n}`,
              rect,
              contrast: {
                foreground: rgbToHex(borderColor),
                background: rgbToHex(bgForCheck),
                ratio: Number(borderRatio.toFixed(2)),
                requiredRatio: 3.0,
                isLargeText: false,
                suggestedForeground: suggested.hex,
                suggestedRatio: suggested.ratio,
              },
              evidence: { borderRatio: Number(borderRatio.toFixed(2)), requiredRatio: 3.0 },
            });
          }
        }
      }
    }

    // --- UI_04.3: Button/badge text vs icon color mismatch ---
    if (enabledGroups.has('UI_04') && isButtonLike(item) && fullText.length > 0 && parsedFg) {
      const icon = el.querySelector('svg, i, [class*="icon"]');
      if (icon) {
        const iconStyle = win.getComputedStyle(icon);
        const iconColor =
          parseCssColor(iconStyle.color) ??
          parseCssColor(icon.getAttribute('fill') ?? '') ??
          parseCssColor(iconStyle.fill);
        if (iconColor && iconColor.a > 0.2) {
          const dist = colorDistance(parsedFg, iconColor);
          if (dist > 45) {
            issues.push({
              id: nextId('color'),
              category: 'color',
              severity: 'warning',
              ruleId: 'button-icon-color-mismatch',
              checklistGroup: 'UI_04',
              checklistCode: 'UI_04.3',
              verificationMode: 'semi-auto',
              title: 'Màu icon và màu chữ trong nút không đồng bộ',
              message: `Chữ trong nút dùng màu ${rgbToHex(parsedFg)} nhưng icon dùng màu ${rgbToHex(iconColor)}.`,
              selector,
              tagName,
              textSnippet: fullText.slice(0, 60),
              zkWidgetClass,
              property: 'color',
              currentValue: `Icon ${rgbToHex(iconColor)} vs Chữ ${rgbToHex(parsedFg)}`,
              recommendedValue: rgbToHex(parsedFg),
              fixSnippet: `${targetSel} svg, ${targetSel} i {\n  color: currentColor;\n  fill: currentColor;\n}`,
              rect,
              evidence: { textColor: rgbToHex(parsedFg), iconColor: rgbToHex(iconColor) },
            });
          }
        }
      }
    }

    // --- UI_04.4: Link color colliding with body text without underline ---
    if (enabledGroups.has('UI_04') && tagName === 'a' && directText.length > 0 && parsedFg && !disabled) {
      const dec = (style.textDecorationLine || style.textDecoration || '').toLowerCase();
      const hasUnderline = dec.includes('underline');
      // Link chu sang tren nen toi (thanh menu/header) la dieu huong co chu dich, khong phai text-link trong noi dung
      const onDarkBar = relativeLuminance(effectiveBg) < 0.2;
      if (!hasUnderline && !onDarkBar && colorDistance(parsedFg, primaryBodyTextColor) < 25) {
        issues.push({
          id: nextId('color'),
          category: 'color',
          severity: 'warning',
          ruleId: 'link-color-collision',
          checklistGroup: 'UI_04',
          checklistCode: 'UI_04.4',
          verificationMode: 'auto',
          title: 'Màu liên kết (Text-link) trùng với màu chữ thường',
          message: `Thẻ <a> dùng màu ${rgbToHex(parsedFg)} gần giống chữ thường (${rgbToHex(primaryBodyTextColor)}) và không có gạch chân, khiến người dùng khó nhận biết link.`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'color',
          currentValue: rgbToHex(parsedFg),
          recommendedValue: '#1D4ED8',
          fixSnippet: `${targetSel} {\n  color: #1D4ED8;\n  text-decoration: underline;\n}`,
          rect,
          evidence: { linkColor: rgbToHex(parsedFg), bodyColor: rgbToHex(primaryBodyTextColor) },
        });
      }
    }

    // --- UI_05: Typography (UI_05.1 -> UI_05.6) ---
    if (enabledGroups.has('UI_05') && directText.length > 0) {
      const isBodyTag =
        tagName === 'p' ||
        tagName === 'li' ||
        tagName === 'td' ||
        tagName === 'span' ||
        tagName === 'div' ||
        el.classList?.contains('z-label') ||
        el.classList?.contains('z-listcell-content');
      const isHeading = /^h[1-6]$/.test(tagName);
      const isTightLabel =
        tagName === 'small' ||
        tagName === 'label' ||
        tagName === 'th' ||
        tagName === 'caption' ||
        el.classList?.contains('z-column-content') ||
        el.classList?.contains('badge') ||
        el.classList?.contains('caption');

      // UI_05.1: text-shadow on body text in management-app
      if (
        productType === 'management-app' &&
        isBodyTag &&
        !isHeading &&
        style.textShadow &&
        style.textShadow !== 'none'
      ) {
        issues.push({
          id: nextId('font'),
          category: 'font',
          severity: 'warning',
          ruleId: 'text-shadow-on-body',
          checklistGroup: 'UI_05',
          checklistCode: 'UI_05.1',
          verificationMode: 'auto',
          title: 'Không nên dùng text-shadow trên văn bản nội dung',
          message: 'Ứng dụng quản lý cần văn bản sắc nét, không dùng hiệu ứng đổ bóng chữ (text-shadow) trên nội dung.',
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'text-shadow',
          currentValue: style.textShadow.slice(0, 40),
          recommendedValue: 'none',
          fixSnippet: `${targetSel} {\n  text-shadow: none;\n}`,
          rect,
        });
      }

      // UI_05.1: uppercase/bold/italic abuse on long text (> 60 chars) or <label>
      const textLen = fullText.length;
      if (
        (style.textTransform === 'uppercase' && (textLen > 60 || (tagName === 'label' && textLen > 24))) ||
        (style.fontStyle === 'italic' && textLen > 60) ||
        (tagName === 'p' && fontWeight >= 700 && textLen > 60)
      ) {
        const effect =
          style.textTransform === 'uppercase'
            ? 'text-transform: uppercase'
            : style.fontStyle === 'italic'
              ? 'font-style: italic'
              : `font-weight: ${fontWeight}`;
        issues.push({
          id: nextId('font'),
          category: 'font',
          severity: 'warning',
          ruleId: 'text-effect-abuse',
          checklistGroup: 'UI_05',
          checklistCode: 'UI_05.1',
          verificationMode: 'auto',
          title: 'Lạm dụng hiệu ứng chữ trên đoạn văn / nhãn dài',
          message: `Đoạn văn dài ${textLen} ký tự đang áp dụng ${effect}, làm giảm tốc độ đọc tiếng Việt.`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: style.textTransform === 'uppercase' ? 'text-transform' : style.fontStyle === 'italic' ? 'font-style' : 'font-weight',
          currentValue: effect,
          recommendedValue: 'normal',
          fixSnippet: `${targetSel} {\n  text-transform: none;\n  font-style: normal;\n  font-weight: 400;\n}`,
          rect,
          evidence: { textLength: textLen, effect },
        });
      }

      // UI_05.2: Sans-serif required in management-app
      if (productType === 'management-app' && primaryFont && isSerifFont(primaryFont)) {
        issues.push({
          id: nextId('font'),
          category: 'font',
          severity: 'warning',
          ruleId: 'serif-in-management-app',
          checklistGroup: 'UI_05',
          checklistCode: 'UI_05.2',
          verificationMode: 'auto',
          title: 'Ứng dụng quản lý nên dùng font không chân (Sans-serif)',
          message: `Đang sử dụng font có chân "${primaryFont}" trong sản phẩm loại App quản lý. Nên chuyển sang font Sans-serif (${config.allowedFonts[0] ?? 'Inter'}).`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'font-family',
          currentValue: primaryFont,
          recommendedValue: config.allowedFonts[0] ?? 'Inter',
          fixSnippet: `${targetSel} {\n  font-family: '${config.allowedFonts[0] ?? 'Inter'}', sans-serif;\n}`,
          rect,
        });
      }

      // UI_05.2: Display/Script font at small size
      if (primaryFont && isDisplayOrScriptFont(primaryFont) && fontSize !== null && fontSize < 20) {
        issues.push({
          id: nextId('font'),
          category: 'font',
          severity: 'warning',
          ruleId: 'display-font-too-small',
          checklistGroup: 'UI_05',
          checklistCode: 'UI_05.2',
          verificationMode: 'auto',
          title: 'Không dùng font trang trí (Display/Script) ở cỡ chữ nhỏ',
          message: `Font trang trí "${primaryFont}" đang hiển thị ở cỡ ${fontSize}px (< 20px), rất khó đọc.`,
          selector,
          tagName,
          textSnippet: directText,
          zkWidgetClass,
          property: 'font-family',
          currentValue: `${primaryFont} (${fontSize}px)`,
          recommendedValue: `${config.allowedFonts[0] ?? 'Inter'}`,
          fixSnippet: `${targetSel} {\n  font-family: '${config.allowedFonts[0] ?? 'Inter'}', sans-serif;\n}`,
          rect,
        });
      }

      // UI_05.2: Underline on non-link body paragraph
      if (tagName === 'p') {
        const dec = (style.textDecorationLine || style.textDecoration || '').toLowerCase();
        if (dec.includes('underline')) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'paragraph-underline-abuse',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.2',
            verificationMode: 'auto',
            title: 'Không nên gạch chân đoạn văn thường (dễ nhầm với liên kết)',
            message: 'Đoạn văn <p> đang đặt text-decoration: underline khiến người dùng tưởng là đường dẫn có thể click.',
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'text-decoration',
            currentValue: 'underline',
            recommendedValue: 'none',
            fixSnippet: `${targetSel} {\n  text-decoration: none;\n}`,
            rect,
          });
        }
      }

      // UI_05.3: Minimum font sizes (body >= 14px, tight label >= 12px)
      if (fontSize !== null && fontSize > 0) {
        if (isTightLabel && fontSize < 12) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'error',
            ruleId: 'label-font-too-small',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.3',
            verificationMode: 'auto',
            title: 'Cỡ chữ nhãn/chú thích nhỏ hơn tối thiểu 12px',
            message: `Nhãn (${tagName}) đang dùng cỡ chữ ${fontSize}px < 12px tối thiểu.`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'font-size',
            currentValue: `${fontSize}px`,
            recommendedValue: '12px',
            fixSnippet: `${targetSel} {\n  font-size: 12px;\n}`,
            rect,
            evidence: { fontSizePx: fontSize, minPx: 12 },
          });
        } else if (!isTightLabel && !isHeading && (tagName === 'p' || tagName === 'li' || tagName === 'td' || el.classList?.contains('z-label') || el.classList?.contains('z-listcell-content')) && fontSize < 14) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'error',
            ruleId: 'body-font-too-small',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.3',
            verificationMode: 'auto',
            title: 'Cỡ chữ nội dung nhỏ hơn tối thiểu 14px',
            message: `Văn bản nội dung đang dùng cỡ chữ ${fontSize}px < 14px tối thiểu để đọc thoải mái.`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'font-size',
            currentValue: `${fontSize}px`,
            recommendedValue: '14px',
            fixSnippet: `${targetSel} {\n  font-size: 14px;\n}`,
            rect,
            evidence: { fontSizePx: fontSize, minPx: 14 },
          });
        }
      }

      // UI_05.4: Paragraph alignment (LTR > 80 chars) & text-indent
      if (tagName === 'p') {
        const dir = (style.direction || 'ltr').toLowerCase();
        if (dir === 'ltr' && fullText.length > 80) {
          const align = (style.textAlign || '').toLowerCase();
          if (align === 'center' || align === 'right' || align === 'justify') {
            issues.push({
              id: nextId('font'),
              category: 'font',
              severity: 'warning',
              ruleId: 'paragraph-alignment-ltr',
              checklistGroup: 'UI_05',
              checklistCode: 'UI_05.4',
              verificationMode: 'auto',
              title: 'Đoạn văn dài nên căn lề trái (LTR)',
              message: `Đoạn văn dài ${fullText.length} ký tự đang căn "${align}". Với ngôn ngữ LTR nên căn trái (left) để dễ theo dõi dòng.`,
              selector,
              tagName,
              textSnippet: directText,
              zkWidgetClass,
              property: 'text-align',
              currentValue: align,
              recommendedValue: 'left',
              fixSnippet: `${targetSel} {\n  text-align: left;\n}`,
              rect,
              evidence: { textAlign: align, textLength: fullText.length },
            });
          }
        }
        const indent = parsePx(style.textIndent);
        if (indent !== null && indent > 0) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'paragraph-text-indent',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.4',
            verificationMode: 'auto',
            title: 'Không nên thụt đầu dòng (text-indent) trên giao diện web',
            message: `Đoạn văn đang đặt text-indent: ${indent}px. Trên giao diện số nên phân tách đoạn bằng margin-bottom thay vì thụt đầu dòng.`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'text-indent',
            currentValue: `${indent}px`,
            recommendedValue: '0px',
            fixSnippet: `${targetSel} {\n  text-indent: 0;\n}`,
            rect,
          });
        }
      }

      // UI_05.5: Line-height (body ~1.5x, heading 1.1-1.4x) & paragraph margin
      const lhPx = parsePx(style.lineHeight);
      if (lhPx !== null && fontSize !== null && fontSize > 0) {
        const lhRatio = Number((lhPx / fontSize).toFixed(2));
        if (isHeading && (lhRatio < 1.1 || lhRatio > 1.4)) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'heading-line-height',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.5',
            verificationMode: 'auto',
            title: 'Chiều cao dòng (line-height) tiêu đề chưa tối ưu',
            message: `Tiêu đề ${tagName.toUpperCase()} có tỉ lệ line-height ${lhRatio}x (chuẩn khuyến nghị 1.1x–1.4x).`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'line-height',
            currentValue: `${lhRatio}`,
            recommendedValue: '1.25',
            fixSnippet: `${targetSel} {\n  line-height: 1.25;\n}`,
            rect,
            evidence: { lineHeightRatio: lhRatio },
          });
        } else if (tagName === 'p' && (lhRatio < 1.35 || lhRatio > 1.7)) {
          issues.push({
            id: nextId('font'),
            category: 'font',
            severity: 'warning',
            ruleId: 'body-line-height',
            checklistGroup: 'UI_05',
            checklistCode: 'UI_05.5',
            verificationMode: 'auto',
            title: 'Chiều cao dòng (line-height) đoạn văn chưa đạt ~1.5x',
            message: `Đoạn văn có line-height ${lhRatio}x, nằm ngoài vùng dễ đọc 1.35x–1.7x (mục tiêu 1.5x).`,
            selector,
            tagName,
            textSnippet: directText,
            zkWidgetClass,
            property: 'line-height',
            currentValue: `${lhRatio}`,
            recommendedValue: '1.5',
            fixSnippet: `${targetSel} {\n  line-height: 1.5;\n}`,
            rect,
            evidence: { lineHeightRatio: lhRatio },
          });
        }
      }

      if (tagName === 'p' && fontSize !== null && fontSize > 0) {
        const nextEl = el.nextElementSibling;
        if (nextEl && nextEl.tagName.toLowerCase() === 'p') {
          const mb = parsePx(style.marginBottom);
          const nextMt = parsePx(win.getComputedStyle(nextEl).marginTop);
          const gap = Math.max(mb ?? 0, nextMt ?? 0);
          if (gap > 0) {
            const minGap = Number((fontSize * 0.75).toFixed(1));
            const maxGap = Number((fontSize * 1.25).toFixed(1));
            if (gap < minGap || gap > maxGap) {
              const recGap = Math.round(fontSize);
              issues.push({
                id: nextId('font'),
                category: 'font',
                severity: 'warning',
                ruleId: 'paragraph-margin-spacing',
                checklistGroup: 'UI_05',
                checklistCode: 'UI_05.5',
                verificationMode: 'auto',
                title: 'Khoảng cách giữa các đoạn văn chưa cân đối',
                message: `Khoảng cách giữa 2 đoạn <p> đang là ${gap}px (chuẩn khuyến nghị 0.75x–1.25x cỡ chữ, tức ${minGap}px–${maxGap}px).`,
                selector,
                tagName,
                textSnippet: directText,
                zkWidgetClass,
                property: 'margin-bottom',
                currentValue: `${gap}px`,
                recommendedValue: `${recGap}px`,
                fixSnippet: `${targetSel} {\n  margin-bottom: ${recGap}px;\n}`,
                rect,
                evidence: { paragraphGapPx: gap, fontSizePx: fontSize },
              });
            }
          }
        }
      }

      // UI_05.6: Paragraph line length (50-120 chars/line)
      if (tagName === 'p' && fullText.length >= 50 && fontSize !== null && fontSize > 0) {
        const w = getMeasuredWidth(item);
        if (w > 0) {
          const charsPerLine = Math.round(w / (fontSize * 0.5));
          if (charsPerLine < 50 || charsPerLine > 120) {
            issues.push({
              id: nextId('font'),
              category: 'font',
              severity: 'warning',
              ruleId: 'paragraph-line-length',
              checklistGroup: 'UI_05',
              checklistCode: 'UI_05.6',
              verificationMode: 'auto',
              title: 'Độ dài dòng văn bản ngoài ngưỡng tối ưu (50–120 ký tự)',
              message: `Độ dài dòng ước lượng ~${charsPerLine} ký tự/dòng (chiều rộng ${w}px, cỡ chữ ${fontSize}px). Khuyến nghị 50–120 ký tự/dòng.`,
              selector,
              tagName,
              textSnippet: directText,
              zkWidgetClass,
              property: 'max-width',
              currentValue: `~${charsPerLine} ký tự/dòng (${w}px)`,
              recommendedValue: '75ch',
              fixSnippet: `${targetSel} {\n  max-width: 75ch;\n}`,
              rect,
              evidence: { charsPerLine, widthPx: w, fontSizePx: fontSize },
            });
          }
        }
      }
    }

    // --- UI_06.1: Collect border-radius consistency ---
    if (enabledGroups.has('UI_06')) {
      const br = parsePx(style.borderTopLeftRadius);
      if (br !== null && br < 999) {
        if (isButtonLike(item)) {
          buttonRadii.add(br);
          if (!firstOffRadiusButton) firstOffRadiusButton = item;
        } else if (isInputLike(item)) {
          inputRadii.add(br);
          if (!firstOffRadiusInput) firstOffRadiusInput = item;
        }
      }
    }

    // --- UI_07.1: Active state color-only & Breadcrumb current clickable ---
    if (enabledGroups.has('UI_07')) {
      const isActiveTabOrMenu =
        (el.classList?.contains('active') ||
          el.classList?.contains('z-tab-selected') ||
          el.getAttribute('aria-current') === 'page' ||
          el.getAttribute('aria-selected') === 'true') &&
        Boolean(el.closest('nav, [role="tablist"], .z-tabs, .z-menubar'));

      if (isActiveTabOrMenu) {
        const borderB = parsePx(style.borderBottomWidth) ?? 0;
        const borderL = parsePx(style.borderLeftWidth) ?? 0;
        const dec = (style.textDecorationLine || style.textDecoration || '').toLowerCase();
        const hasDistinctBg = Boolean(parsedBg && parsedBg.a > 0.1 && rgbToHex(parsedBg) !== '#FFFFFF');
        const hasNonColorCue =
          fontWeight >= 600 || borderB >= 2 || borderL >= 2 || dec.includes('underline') || hasDistinctBg;

        if (!hasNonColorCue) {
          issues.push({
            id: nextId('hierarchy'),
            category: 'hierarchy',
            severity: 'warning',
            ruleId: 'active-state-color-only',
            checklistGroup: 'UI_07',
            checklistCode: 'UI_07.1',
            verificationMode: 'semi-auto',
            title: 'Trạng thái Active chỉ dựa vào màu sắc',
            message: 'Mục menu/tab đang chọn chỉ đổi màu chữ mà không có dấu hiệu bổ sung (đậm chữ, viền dưới, hoặc nền nổi bật).',
            selector,
            tagName,
            textSnippet: fullText.slice(0, 60),
            zkWidgetClass,
            property: 'font-weight',
            currentValue: `font-weight: ${fontWeight}`,
            recommendedValue: 'font-weight: 600; border-bottom: 2px solid currentColor;',
            fixSnippet: `${targetSel} {\n  font-weight: 600;\n  border-bottom: 2px solid currentColor;\n}`,
            rect,
          });
        }
      }
    }

    // --- UI_08.1: Color psychology mismatch on buttons ---
    if (enabledGroups.has('UI_08') && isButtonLike(item) && !disabled && fullText.length > 0 && parsedBg && parsedBg.a >= 0.7) {
      const label = fullText.trim();
      if (DESTRUCTIVE_LABEL_RE.test(label) && (isGreenSuccessColor(parsedBg) || isCoolColor(parsedBg))) {
        issues.push({
          id: nextId('familiarity'),
          category: 'familiarity',
          severity: 'warning',
          ruleId: 'color-psychology-mismatch',
          checklistGroup: 'UI_08',
          checklistCode: 'UI_08.1',
          verificationMode: 'semi-auto',
          title: 'Màu nút ngược tâm lý học màu sắc (Hành động hủy/xóa)',
          message: `Nút "${label}" mang nghĩa xóa/hủy nhưng lại dùng nền màu lạnh/xanh (${rgbToHex(parsedBg)}). Nên dùng màu đỏ cảnh báo (#DC2626) hoặc nút phụ trung tính.`,
          selector,
          tagName,
          textSnippet: label.slice(0, 60),
          zkWidgetClass,
          property: 'background-color',
          currentValue: rgbToHex(parsedBg),
          recommendedValue: '#DC2626',
          fixSnippet: `${targetSel} {\n  background-color: #DC2626;\n  color: #FFFFFF;\n}`,
          rect,
          evidence: { buttonLabel: label, backgroundColor: rgbToHex(parsedBg), intent: 'destructive' },
        });
      } else if (POSITIVE_LABEL_RE.test(label) && isRedDangerColor(parsedBg)) {
        issues.push({
          id: nextId('familiarity'),
          category: 'familiarity',
          severity: 'warning',
          ruleId: 'color-psychology-mismatch',
          checklistGroup: 'UI_08',
          checklistCode: 'UI_08.1',
          verificationMode: 'semi-auto',
          title: 'Màu nút ngược tâm lý học màu sắc (Hành động lưu/đồng ý)',
          message: `Nút "${label}" mang nghĩa xác nhận/lưu nhưng lại dùng nền màu đỏ nguy hiểm (${rgbToHex(parsedBg)}). Nên dùng màu chính thương hiệu (#1D4ED8) hoặc xanh lá (#059669).`,
          selector,
          tagName,
          textSnippet: label.slice(0, 60),
          zkWidgetClass,
          property: 'background-color',
          currentValue: rgbToHex(parsedBg),
          recommendedValue: '#1D4ED8',
          fixSnippet: `${targetSel} {\n  background-color: #1D4ED8;\n  color: #FFFFFF;\n}`,
          rect,
          evidence: { buttonLabel: label, backgroundColor: rgbToHex(parsedBg), intent: 'positive' },
        });
      }
    }
  }

  // =========================================================================
  // Container & Document-level Sprint 2 checks
  // =========================================================================

  // UI_02.4 — CSSOM :hover / :focus / :active check (CORS-safe)
  if (enabledGroups.has('UI_02') && hasInteractiveElements && doc.styleSheets && doc.styleSheets.length > 0) {
    let accessibleSheets = 0;
    let hasHoverOrFocus = false;
    for (let i = 0; i < doc.styleSheets.length; i++) {
      try {
        const rules = doc.styleSheets[i].cssRules;
        accessibleSheets++;
        for (let j = 0; j < rules.length; j++) {
          const text = rules[j].cssText || '';
          if (/:(hover|focus|focus-visible|active)\b/i.test(text)) {
            hasHoverOrFocus = true;
            break;
          }
        }
        if (hasHoverOrFocus) break;
      } catch {
        // Cross-origin stylesheet — safely ignore
      }
    }
    if (accessibleSheets > 0 && !hasHoverOrFocus) {
      issues.push({
        id: nextId('style'),
        category: 'style',
        severity: 'warning',
        ruleId: 'missing-interactive-states',
        checklistGroup: 'UI_02',
        checklistCode: 'UI_02.4',
        verificationMode: 'semi-auto',
        title: 'Chưa thấy khai báo trạng thái :hover / :focus / :active trong CSS',
        message: 'Quét CSSOM cục bộ chưa phát hiện rule :hover, :focus hoặc :active cho phần tử tương tác. QA cần kiểm tra phản hồi khi rê chuột và điều hướng bàn phím.',
        selector: 'body',
        tagName: 'body',
        textSnippet: ':hover / :focus',
        property: ':focus-visible',
        currentValue: 'Không tìm thấy trong stylesheet cục bộ',
        recommendedValue: 'Bổ sung trạng thái :hover và :focus-visible rõ ràng',
        fixSnippet: `button:focus-visible, a:focus-visible {\n  outline: 2px solid #1D4ED8;\n  outline-offset: 2px;\n}`,
        evidence: { accessibleSheets, hasHoverOrFocus: false },
      });
    }
  }

  // UI_02.5 — Horizontal page overflow
  if (enabledGroups.has('UI_02') && root.nodeType === 9 && doc.documentElement) {
    const cw = doc.documentElement.clientWidth;
    const sw = doc.documentElement.scrollWidth;
    if (cw > 0 && sw > cw + 4) {
      issues.push({
        id: nextId('layout'),
        category: 'layout',
        severity: 'error',
        ruleId: 'horizontal-overflow',
        checklistGroup: 'UI_02',
        checklistCode: 'UI_02.5',
        verificationMode: 'auto',
        title: 'Trang bị tràn ngang (Horizontal Overflow)',
        message: `Chiều rộng nội dung (${sw}px) vượt chiều rộng khung nhìn (${cw}px) gây xuất hiện thanh cuộn ngang bất thường.`,
        selector: 'html',
        tagName: 'html',
        textSnippet: `scrollWidth ${sw}px > clientWidth ${cw}px`,
        property: 'overflow-x',
        currentValue: `${sw}px > ${cw}px`,
        recommendedValue: 'Đảm bảo các khối con có max-width: 100%',
        fixSnippet: `html, body {\n  max-width: 100%;\n  overflow-x: hidden;\n}`,
        evidence: { scrollWidth: sw, clientWidth: cw },
      });
    }
  }

  // UI_02.5 (overlap), UI_03.1 (minor sibling alignment drift), UI_03.4 (inconsistent sibling gaps)
  const parentGroups = new Map<Element, ScannedElementContext[]>();
  for (const item of elements) {
    if (!item.rect || item.rect.width <= 0 || item.rect.height <= 0) continue;
    const parent = item.el.parentElement;
    if (!parent) continue;
    let list = parentGroups.get(parent);
    if (!list) {
      list = [];
      parentGroups.set(parent, list);
    }
    list.push(item);
  }

  let alignmentDriftCount = 0;
  let overlapCount = 0;

  for (const [, siblings] of parentGroups.entries()) {
    if (siblings.length < 2) continue;

    // Overlap check (UI_02.5)
    if (enabledGroups.has('UI_02') && overlapCount < 5) {
      for (let i = 0; i < siblings.length && overlapCount < 5; i++) {
        for (let j = i + 1; j < siblings.length && overlapCount < 5; j++) {
          const a = siblings[i];
          const b = siblings[j];
          if (!a.rect || !b.rect) continue;
          if (isOverlayLayer(a) || isOverlayLayer(b) || isSameZkWidgetPart(a.el, b.el)) continue;
          const overlapX = Math.min(a.rect.left + a.rect.width, b.rect.left + b.rect.width) - Math.max(a.rect.left, b.rect.left);
          const overlapY = Math.min(a.rect.top + a.rect.height, b.rect.top + b.rect.height) - Math.max(a.rect.top, b.rect.top);
          if (overlapX > 4 && overlapY > 4) {
            overlapCount++;
            issues.push({
              id: nextId('layout'),
              category: 'layout',
              severity: 'error',
              ruleId: 'element-overlap',
              checklistGroup: 'UI_02',
              checklistCode: 'UI_02.5',
              verificationMode: 'auto',
              title: 'Phát hiện phần tử bị chồng lấn (Overlap)',
              message: `Phần tử ${a.selector} và ${b.selector} chồng lấn nhau (${overlapX}x${overlapY}px).`,
              selector: a.selector,
              tagName: a.tagName,
              textSnippet: a.fullText.slice(0, 60),
              zkWidgetClass: a.zkWidgetClass,
              property: 'position',
              currentValue: `Chồng lấn ${overlapX}x${overlapY}px`,
              recommendedValue: 'Tách khoảng cách bằng flex/grid gap',
              fixSnippet: `${a.selector} {\n  position: relative;\n  margin: 0;\n}`,
              rect: a.rect,
              evidence: { overlapX, overlapY, otherSelector: b.selector },
            });
          }
        }
      }
    }

    // Minor sibling alignment drift (UI_03.1)
    if (enabledGroups.has('UI_03') && alignmentDriftCount < 3) {
      for (let i = 0; i < siblings.length - 1 && alignmentDriftCount < 3; i++) {
        const a = siblings[i];
        const b = siblings[i + 1];
        if (!a.rect || !b.rect) continue;
        const sameRow = Math.abs(a.rect.top - b.rect.top) > 0 && Math.abs(a.rect.top - b.rect.top) <= 4 && Math.abs(a.rect.left - b.rect.left) > 10;
        if (sameRow) {
          alignmentDriftCount++;
          const diff = Math.abs(a.rect.top - b.rect.top);
          issues.push({
            id: nextId('layout'),
            category: 'layout',
            severity: 'warning',
            ruleId: 'sibling-alignment-drift',
            checklistGroup: 'UI_03',
            checklistCode: 'UI_03.1',
            verificationMode: 'semi-auto',
            title: 'Lệch gióng hàng nhẹ giữa các phần tử cùng hàng',
            message: `Phần tử ${a.selector} và ${b.selector} bị lệch trục dọc ${diff}px trên cùng một hàng.`,
            selector: b.selector,
            tagName: b.tagName,
            textSnippet: b.fullText.slice(0, 60),
            zkWidgetClass: b.zkWidgetClass,
            property: 'align-items',
            currentValue: `Lệch ${diff}px`,
            recommendedValue: 'align-items: center',
            fixSnippet: `/* Đặt trên phần tử cha */\n.row-container {\n  display: flex;\n  align-items: center;\n}`,
            rect: b.rect,
            evidence: { driftPx: diff },
          });
        }
      }
    }

    // Inconsistent sibling gaps (UI_03.4)
    if (enabledGroups.has('UI_03') && siblings.length >= 3) {
      const sorted = [...siblings].sort((a, b) => a.rect!.left - b.rect!.left);
      const sameRowAll = sorted.every((s) => Math.abs(s.rect!.top - sorted[0].rect!.top) <= 6);
      if (sameRowAll) {
        const gaps: number[] = [];
        for (let i = 0; i < sorted.length - 1; i++) {
          const g = sorted[i + 1].rect!.left - (sorted[i].rect!.left + sorted[i].rect!.width);
          if (g >= 0) gaps.push(g);
        }
        if (gaps.length >= 2) {
          const minG = Math.min(...gaps);
          const maxG = Math.max(...gaps);
          if (maxG - minG >= 4) {
            issues.push({
              id: nextId('spacing'),
              category: 'spacing',
              severity: 'warning',
              ruleId: 'inconsistent-sibling-gap',
              checklistGroup: 'UI_03',
              checklistCode: 'UI_03.4',
              verificationMode: 'auto',
              title: 'Khoảng cách giữa các phần tử anh em không đồng nhất',
              message: `Các phần tử cùng hàng có khoảng cách dao động từ ${minG}px đến ${maxG}px. Nên dùng thuộc tính gap đồng nhất.`,
              selector: sorted[0].selector,
              tagName: sorted[0].tagName,
              textSnippet: sorted[0].fullText.slice(0, 60),
              zkWidgetClass: sorted[0].zkWidgetClass,
              property: 'gap',
              currentValue: `${minG}px–${maxG}px`,
              recommendedValue: `${Math.max(8, Math.round((minG + maxG) / 2 / 4) * 4)}px`,
              fixSnippet: `/* Đặt trên container cha */\n.container {\n  display: flex;\n  gap: 8px;\n}`,
              rect: sorted[0].rect,
              evidence: { minGapPx: minG, maxGapPx: maxG },
            });
          }
        }
      }
    }
  }

  // UI_04.4 — Neutral color ratio & max 3 non-semantic text colors
  const neutralColorRatio =
    totalPaintedArea > 0 ? Math.round((neutralArea / totalPaintedArea) * 100) : 100;
  const textColorCount = nonSemanticTextColors.size;

  if (enabledGroups.has('UI_04')) {
    if (paintedElementCount >= 3 && neutralColorRatio < 60) {
      issues.push({
        id: nextId('color'),
        category: 'color',
        severity: 'warning',
        ruleId: 'neutral-color-ratio-low',
        checklistGroup: 'UI_04',
        checklistCode: 'UI_04.4',
        verificationMode: 'auto',
        title: 'Tỉ lệ màu trung tính thấp hơn mức chuẩn 60%',
        message: `Diện tích màu trung tính ước lượng đạt ${neutralColorRatio}% (< 60%). Giao diện có quá nhiều mảng màu rực gây rối mắt.`,
        selector: 'body',
        tagName: 'body',
        textSnippet: `Trung tính: ${neutralColorRatio}%`,
        property: 'background-color',
        currentValue: `${neutralColorRatio}% màu trung tính`,
        recommendedValue: '>= 60% màu trung tính (#FFFFFF, #F9FAFB, #F1F5F9)',
        fixSnippet: `body {\n  background-color: #F9FAFB;\n}`,
        evidence: { neutralColorRatio, targetRatio: 60 },
      });
    }

    if (textColorCount > 3) {
      issues.push({
        id: nextId('color'),
        category: 'color',
        severity: 'warning',
        ruleId: 'too-many-text-colors',
        checklistGroup: 'UI_04',
        checklistCode: 'UI_04.4',
        verificationMode: 'auto',
        title: 'Quá nhiều màu chữ không mang ngữ nghĩa trên cùng màn hình',
        message: `Phát hiện ${textColorCount} màu chữ chính khác nhau (${Array.from(nonSemanticTextColors).slice(0, 6).join(', ')}), vượt giới hạn tối đa 3 màu chữ.`,
        selector: 'body',
        tagName: 'body',
        textSnippet: Array.from(nonSemanticTextColors).slice(0, 5).join(', '),
        property: 'color',
        currentValue: `${textColorCount} màu chữ`,
        recommendedValue: '≤ 3 màu chữ (chính #0F172A, phụ #475569, link #1D4ED8)',
        fixSnippet: `body {\n  color: #0F172A;\n}`,
        evidence: { textColorCount, maxAllowed: 3 },
      });
    }
  }

  // UI_06.1 — Input vs Button height mismatch in same form / toolbar & border-radius consistency
  if (enabledGroups.has('UI_06')) {
    const formScopes = Array.from(
      ctx.scanRoot.querySelectorAll('form, .z-toolbar, .z-hbox, .form-row, .toolbar'),
    );
    const elementCtxMap = new Map<Element, ScannedElementContext>();
    for (const item of elements) elementCtxMap.set(item.el, item);

    for (const scope of formScopes) {
      const inputs: ScannedElementContext[] = [];
      const buttons: ScannedElementContext[] = [];
      const descendants = scope.querySelectorAll('*');
      for (let i = 0; i < descendants.length; i++) {
        const sc = elementCtxMap.get(descendants[i]);
        if (!sc) continue;
        if (isInputLike(sc)) inputs.push(sc);
        else if (isButtonLike(sc)) buttons.push(sc);
      }

      if (inputs.length > 0 && buttons.length > 0) {
        const inputH = getMeasuredHeight(inputs[0]);
        const btnH = getMeasuredHeight(buttons[0]);
        if (inputH > 0 && btnH > 0 && Math.abs(inputH - btnH) > 1) {
          const targetH = Math.max(32, inputH, btnH);
          const targetSel = buttons[0].zkWidgetClass ?? buttons[0].selector;
          issues.push({
            id: nextId('consistency'),
            category: 'consistency',
            severity: 'error',
            ruleId: 'input-button-height-mismatch',
            checklistGroup: 'UI_06',
            checklistCode: 'UI_06.1',
            verificationMode: 'auto',
            title: 'Chiều cao Input và Button không đồng bộ trong cùng biểu mẫu',
            message: `Input cao ${inputH}px nhưng Button kế cận cao ${btnH}px (lệch ${Math.abs(inputH - btnH)}px). Nên chuẩn hóa cùng chiều cao ${targetH}px.`,
            selector: buttons[0].selector,
            tagName: buttons[0].tagName,
            textSnippet: buttons[0].fullText.slice(0, 60),
            zkWidgetClass: buttons[0].zkWidgetClass,
            property: 'height',
            currentValue: `Input ${inputH}px vs Button ${btnH}px`,
            recommendedValue: `${targetH}px`,
            fixSnippet: `${inputs[0].zkWidgetClass ?? inputs[0].selector}, ${targetSel} {\n  height: ${targetH}px;\n}`,
            rect: buttons[0].rect,
            evidence: { inputHeightPx: inputH, buttonHeightPx: btnH },
          });
        }
      }
    }

    if (buttonRadii.size > 2 && firstOffRadiusButton) {
      issues.push({
        id: nextId('consistency'),
        category: 'consistency',
        severity: 'warning',
        ruleId: 'inconsistent-border-radius',
        checklistGroup: 'UI_06',
        checklistCode: 'UI_06.1',
        verificationMode: 'auto',
        title: 'Bo góc (border-radius) của các nút bấm không nhất quán',
        message: `Phát hiện ${buttonRadii.size} giá trị border-radius khác nhau trên nút bấm (${Array.from(buttonRadii).join('px, ')}px). Nên thống nhất 1–2 mức chuẩn (vd: 6px hoặc 8px).`,
        selector: firstOffRadiusButton.selector,
        tagName: firstOffRadiusButton.tagName,
        textSnippet: firstOffRadiusButton.fullText.slice(0, 60),
        zkWidgetClass: firstOffRadiusButton.zkWidgetClass,
        property: 'border-radius',
        currentValue: `${Array.from(buttonRadii).join('px, ')}px`,
        recommendedValue: '8px',
        fixSnippet: `button, .z-button {\n  border-radius: 8px;\n}`,
        rect: firstOffRadiusButton.rect,
        evidence: { distinctRadii: Array.from(buttonRadii).join(', ') },
      });
    }

    if (inputRadii.size > 2 && firstOffRadiusInput) {
      issues.push({
        id: nextId('consistency'),
        category: 'consistency',
        severity: 'warning',
        ruleId: 'inconsistent-border-radius',
        checklistGroup: 'UI_06',
        checklistCode: 'UI_06.1',
        verificationMode: 'auto',
        title: 'Bo góc (border-radius) của các ô nhập liệu không nhất quán',
        message: `Phát hiện ${inputRadii.size} giá trị border-radius khác nhau trên ô nhập (${Array.from(inputRadii).join('px, ')}px).`,
        selector: firstOffRadiusInput.selector,
        tagName: firstOffRadiusInput.tagName,
        textSnippet: firstOffRadiusInput.fullText.slice(0, 60),
        zkWidgetClass: firstOffRadiusInput.zkWidgetClass,
        property: 'border-radius',
        currentValue: `${Array.from(inputRadii).join('px, ')}px`,
        recommendedValue: '6px',
        fixSnippet: `input, select, .z-textbox, .z-combobox {\n  border-radius: 6px;\n}`,
        rect: firstOffRadiusInput.rect,
        evidence: { distinctRadii: Array.from(inputRadii).join(', ') },
      });
    }
  }

  // UI_07.1 — Breadcrumb current item clickable
  if (enabledGroups.has('UI_07')) {
    const breadcrumbs = ctx.scanRoot.querySelectorAll('[aria-label*="breadcrumb" i], .breadcrumb');
    for (let i = 0; i < breadcrumbs.length; i++) {
      const items = breadcrumbs[i].querySelectorAll('li, a, span');
      const last = items[items.length - 1];
      if (last && last.tagName.toLowerCase() === 'a' && last.hasAttribute('href')) {
        issues.push({
          id: nextId('hierarchy'),
          category: 'hierarchy',
          severity: 'warning',
          ruleId: 'breadcrumb-current-clickable',
          checklistGroup: 'UI_07',
          checklistCode: 'UI_07.1',
          verificationMode: 'semi-auto',
          title: 'Mục hiện tại trong Breadcrumb không nên là liên kết có thể bấm',
          message: `Mục cuối cùng "${(last.textContent ?? '').trim()}" trong Breadcrumb đang dùng thẻ <a href>, dễ gây nhầm lẫn với các cấp cha.`,
          selector: 'nav[aria-label="breadcrumb"] a:last-child',
          tagName: 'a',
          textSnippet: (last.textContent ?? '').trim().slice(0, 60),
          property: 'aria-current',
          currentValue: '<a href="...">',
          recommendedValue: '<span aria-current="page">',
          fixSnippet: `<span aria-current="page">${(last.textContent ?? '').trim()}</span>`,
        });
      }
    }
  }

  // UI_07.2 — Heading hierarchy (H1 > H2 > H3 >= Body)
  if (enabledGroups.has('UI_07')) {
    const maxH1 = headingSizes.h1.length > 0 ? Math.max(...headingSizes.h1) : null;
    const maxH2 = headingSizes.h2.length > 0 ? Math.max(...headingSizes.h2) : null;
    const maxH3 = headingSizes.h3.length > 0 ? Math.max(...headingSizes.h3) : null;
    const bodyMax = bodyFontSizes.length > 0 ? Math.max(...bodyFontSizes) : null;

    if (maxH1 !== null && maxH2 !== null && maxH1 <= maxH2) {
      issues.push({
        id: nextId('hierarchy'),
        category: 'hierarchy',
        severity: 'error',
        ruleId: 'heading-hierarchy-broken',
        checklistGroup: 'UI_07',
        checklistCode: 'UI_07.2',
        verificationMode: 'auto',
        title: 'Phân cấp tiêu đề không hợp lý (H1 ≤ H2)',
        message: `Tiêu đề H1 (${maxH1}px) không lớn hơn H2 (${maxH2}px), phá vỡ thứ bậc thị giác H1 > H2 > H3 >= Body.`,
        selector: 'h1',
        tagName: 'h1',
        textSnippet: `H1 ${maxH1}px <= H2 ${maxH2}px`,
        property: 'font-size',
        currentValue: `H1: ${maxH1}px, H2: ${maxH2}px`,
        recommendedValue: `${Math.max(24, maxH2 + 4)}px`,
        fixSnippet: `h1 {\n  font-size: ${Math.max(24, maxH2 + 4)}px;\n}`,
        evidence: { h1Px: maxH1, h2Px: maxH2 },
      });
    }
    if (maxH2 !== null && maxH3 !== null && maxH2 <= maxH3) {
      issues.push({
        id: nextId('hierarchy'),
        category: 'hierarchy',
        severity: 'error',
        ruleId: 'heading-hierarchy-broken',
        checklistGroup: 'UI_07',
        checklistCode: 'UI_07.2',
        verificationMode: 'auto',
        title: 'Phân cấp tiêu đề không hợp lý (H2 ≤ H3)',
        message: `Tiêu đề H2 (${maxH2}px) không lớn hơn H3 (${maxH3}px).`,
        selector: 'h2',
        tagName: 'h2',
        textSnippet: `H2 ${maxH2}px <= H3 ${maxH3}px`,
        property: 'font-size',
        currentValue: `H2: ${maxH2}px, H3: ${maxH3}px`,
        recommendedValue: `${Math.max(20, maxH3 + 2)}px`,
        fixSnippet: `h2 {\n  font-size: ${Math.max(20, maxH3 + 2)}px;\n}`,
        evidence: { h2Px: maxH2, h3Px: maxH3 },
      });
    }
    if (maxH3 !== null && bodyMax !== null && maxH3 < bodyMax) {
      issues.push({
        id: nextId('hierarchy'),
        category: 'hierarchy',
        severity: 'error',
        ruleId: 'heading-hierarchy-broken',
        checklistGroup: 'UI_07',
        checklistCode: 'UI_07.2',
        verificationMode: 'auto',
        title: 'Tiêu đề H3 nhỏ hơn chữ nội dung (Body)',
        message: `Tiêu đề H3 (${maxH3}px) nhỏ hơn văn bản nội dung (${bodyMax}px).`,
        selector: 'h3',
        tagName: 'h3',
        textSnippet: `H3 ${maxH3}px < Body ${bodyMax}px`,
        property: 'font-size',
        currentValue: `${maxH3}px`,
        recommendedValue: `${Math.max(16, bodyMax + 2)}px`,
        fixSnippet: `h3 {\n  font-size: ${Math.max(16, bodyMax + 2)}px;\n}`,
        evidence: { h3Px: maxH3, bodyPx: bodyMax },
      });
    }
  }

  // UI_07.3 — More than 1 Primary filled prominent button in same form/modal/view
  if (enabledGroups.has('UI_07')) {
    const scopeElements = Array.from(
      ctx.scanRoot.querySelectorAll('form, .z-window, [role="dialog"]'),
    );
    const scopes: Element[] = scopeElements.length > 0 ? scopeElements : [ctx.scanRoot];
    const elementCtxMap = new Map<Element, ScannedElementContext>();
    for (const item of elements) elementCtxMap.set(item.el, item);

    for (const scope of scopes) {
      const primaryButtons: ScannedElementContext[] = [];
      const btns = scope.querySelectorAll('button, .z-button, input[type="submit"]');
      for (let i = 0; i < btns.length; i++) {
        const sc = elementCtxMap.get(btns[i]);
        if (!sc || sc.disabled) continue;
        // Skip if nested in a tighter form/dialog already in scopes
        const closestScope = sc.el.closest('form, .z-window, [role="dialog"]');
        if (closestScope && closestScope !== scope && scope === ctx.scanRoot) continue;

        const bg = parseCssColor(sc.style.backgroundColor);
        const fg = parseCssColor(sc.style.color);
        // Nen pastel (L > 85%) la chip/tag loc, khong phai nut Primary dac
        const isFilledProminent =
          Boolean(bg && bg.a >= 0.8 && !isNeutralColor(bg) && !isRedDangerColor(bg) && rgbToHsl(bg).l <= 85) &&
          Boolean(fg && contrastRatio(fg, bg!) >= 3.0);

        if (isFilledProminent) {
          primaryButtons.push(sc);
        }
      }

      if (primaryButtons.length > 1) {
        const extraBtn = primaryButtons[1];
        const targetSel = extraBtn.zkWidgetClass ?? extraBtn.selector;
        issues.push({
          id: nextId('hierarchy'),
          category: 'hierarchy',
          severity: 'error',
          ruleId: 'multiple-primary-buttons',
          checklistGroup: 'UI_07',
          checklistCode: 'UI_07.3',
          verificationMode: 'auto',
          title: 'Có nhiều hơn 1 nút Primary dạng đặc trong cùng vùng thao tác',
          message: `Phát hiện ${primaryButtons.length} nút Primary nền đặc cạnh tranh sự chú ý (${primaryButtons.map((b) => `"${b.fullText.slice(0, 20)}"`).join(', ')}). Chỉ nên giữ 1 nút Primary, các nút còn lại chuyển sang kiểu Secondary/Outline.`,
          selector: extraBtn.selector,
          tagName: extraBtn.tagName,
          textSnippet: extraBtn.fullText.slice(0, 60),
          zkWidgetClass: extraBtn.zkWidgetClass,
          property: 'background-color',
          currentValue: `${primaryButtons.length} nút Primary`,
          recommendedValue: '1 nút Primary + nút Secondary (nền #FFFFFF, viền #CBD5E1)',
          fixSnippet: `${targetSel} {\n  background-color: #FFFFFF;\n  color: #0F172A;\n  border: 1px solid #CBD5E1;\n}`,
          rect: extraBtn.rect,
          evidence: { primaryButtonCount: primaryButtons.length },
        });
      }
    }
  }

  // UI_08.4 — Conventional placement heuristic (modal close button on left)
  if (enabledGroups.has('UI_08')) {
    const modals = ctx.scanRoot.querySelectorAll('[role="dialog"], .modal, .z-window');
    for (let i = 0; i < modals.length; i++) {
      const modal = modals[i];
      const modalRect = modal.getBoundingClientRect?.();
      if (!modalRect || modalRect.width <= 0) continue;
      const closeBtn = modal.querySelector(
        '[aria-label*="close" i], [aria-label*="đóng" i], .z-window-close, .modal-close',
      );
      if (!closeBtn) continue;
      const closeRect = closeBtn.getBoundingClientRect?.();
      if (closeRect && closeRect.width > 0 && closeRect.left < modalRect.left + modalRect.width * 0.4) {
        issues.push({
          id: nextId('familiarity'),
          category: 'familiarity',
          severity: 'warning',
          ruleId: 'conventional-placement-modal-close',
          checklistGroup: 'UI_08',
          checklistCode: 'UI_08.4',
          verificationMode: 'semi-auto',
          title: 'Vị trí nút đóng Modal khác thông lệ (nằm bên trái)',
          message: 'Nút đóng hộp thoại thường đặt ở góc trên bên phải để khớp thói quen người dùng.',
          selector: '.modal-close',
          tagName: closeBtn.tagName.toLowerCase(),
          textSnippet: 'Close modal',
          property: 'margin-left',
          currentValue: `left: ${Math.round(closeRect.left)}px`,
          recommendedValue: 'Đặt ở góc trên bên phải hộp thoại',
          fixSnippet: `.modal-header {\n  display: flex;\n  justify-content: space-between;\n}`,
          evidence: { closeLeft: Math.round(closeRect.left), modalLeft: Math.round(modalRect.left) },
        });
      }
    }
  }

  return {
    logos,
    logo: logos[0],
    favicon: faviconEvidence,
    launcherIcon: launcherEvidence,
    fontLicenses,
    detectedFonts: fontLicenses,
    neutralColorRatio,
    textColorCount,
    hasBctFooterLink,
    headerHeight,
  };
}
