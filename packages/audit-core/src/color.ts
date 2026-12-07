export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface HslColor {
  /** Hue in degrees [0, 360) */
  h: number;
  /** Saturation in percentage [0, 100] */
  s: number;
  /** Lightness in percentage [0, 100] */
  l: number;
}

export interface SuggestedColorResult {
  color: RgbaColor;
  hex: string;
  ratio: number;
}

const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  lime: [0, 255, 0],
  blue: [0, 0, 255],
  yellow: [255, 255, 0],
  cyan: [0, 255, 255],
  aqua: [0, 255, 255],
  magenta: [255, 0, 255],
  fuchsia: [255, 0, 255],
  silver: [192, 192, 192],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  darkgray: [169, 169, 169],
  darkgrey: [169, 169, 169],
  lightgray: [211, 211, 211],
  lightgrey: [211, 211, 211],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  slategray: [112, 128, 144],
  slategrey: [112, 128, 144],
  maroon: [128, 0, 0],
  olive: [128, 128, 0],
  purple: [128, 0, 128],
  teal: [0, 128, 128],
  navy: [0, 0, 128],
  orange: [255, 165, 0],
  pink: [255, 192, 203],
  brown: [165, 42, 42],
  gold: [255, 215, 0],
  indigo: [75, 0, 130],
  violet: [238, 130, 238],
  coral: [255, 127, 80],
  crimson: [220, 20, 60],
  tomato: [255, 99, 71],
  steelblue: [70, 130, 180],
  royalblue: [65, 105, 225],
  skyblue: [135, 206, 235],
  whitesmoke: [245, 245, 245],
  ivory: [255, 255, 240],
  beige: [245, 245, 220],
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function clampAlpha(n: number): number {
  return Math.max(0, Math.min(1, n));
}

function parseChannel(token: string): number | null {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isNaN(pct)) return null;
    return clampByte((pct / 100) * 255);
  }
  const val = parseFloat(trimmed);
  if (Number.isNaN(val)) return null;
  return clampByte(val);
}

function parseAlpha(token: string): number | null {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isNaN(pct)) return null;
    return clampAlpha(pct / 100);
  }
  const val = parseFloat(trimmed);
  if (Number.isNaN(val)) return null;
  return clampAlpha(val);
}

export function parseCssColor(input: string): RgbaColor | null {
  if (!input) return null;
  const raw = input.trim().toLowerCase();
  if (!raw || raw === 'none') return null;
  if (raw === 'transparent') {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  // Named colors
  const named = NAMED_COLORS[raw];
  if (named) {
    return { r: named[0], g: named[1], b: named[2], a: 1 };
  }

  // Hex notation: #rgb, #rgba, #rrggbb, #rrggbbaa
  if (raw.startsWith('#')) {
    const hex = raw.slice(1);
    if (!/^[0-9a-f]+$/.test(hex)) return null;
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }
    return null;
  }

  // rgb(...) / rgba(...)
  const rgbMatch = /^rgba?\(\s*([^)]+)\s*\)$/.exec(raw);
  if (rgbMatch) {
    const inner = rgbMatch[1].trim();
    let channelsPart = inner;
    let alphaPart: string | undefined;

    if (inner.includes('/')) {
      const parts = inner.split('/');
      if (parts.length !== 2) return null;
      channelsPart = parts[0].trim();
      alphaPart = parts[1].trim();
    }

    const tokens = channelsPart.includes(',')
      ? channelsPart.split(',').map((t) => t.trim())
      : channelsPart.split(/\s+/).filter(Boolean);

    if (tokens.length !== 3 && tokens.length !== 4) return null;
    const r = parseChannel(tokens[0]);
    const g = parseChannel(tokens[1]);
    const b = parseChannel(tokens[2]);
    if (r === null || g === null || b === null) return null;

    let a = 1;
    if (alphaPart !== undefined) {
      const parsed = parseAlpha(alphaPart);
      if (parsed === null) return null;
      a = parsed;
    } else if (tokens.length === 4) {
      const parsed = parseAlpha(tokens[3]);
      if (parsed === null) return null;
      a = parsed;
    }

    return { r, g, b, a };
  }

  return null;
}

export function rgbToHex(color: RgbaColor): string {
  const toHex = (n: number): string => clampByte(n).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

/**
 * Alpha-composite foreground over background using standard Porter-Duff source-over.
 */
export function compositeOver(fg: RgbaColor, bg: RgbaColor): RgbaColor {
  const fgA = clampAlpha(fg.a);
  const bgA = clampAlpha(bg.a);
  const outA = fgA + bgA * (1 - fgA);
  if (outA <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }
  const r = (fg.r * fgA + bg.r * bgA * (1 - fgA)) / outA;
  const g = (fg.g * fgA + bg.g * bgA * (1 - fgA)) / outA;
  const b = (fg.b * fgA + bg.b * bgA * (1 - fgA)) / outA;
  return {
    r: clampByte(r),
    g: clampByte(g),
    b: clampByte(b),
    a: outA,
  };
}

/**
 * WCAG 2.1 Relative Luminance.
 */
export function relativeLuminance(color: RgbaColor): number {
  const linearize = (channel: number): number => {
    const srgb = clampByte(channel) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  const R = linearize(color.r);
  const G = linearize(color.g);
  const B = linearize(color.b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * WCAG 2.1 Contrast Ratio (1 to 21).
 */
export function contrastRatio(fg: RgbaColor, bg: RgbaColor): number {
  const opaqueBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const effectiveFg = fg.a < 1 ? compositeOver(fg, opaqueBg) : fg;
  const l1 = relativeLuminance(effectiveFg);
  const l2 = relativeLuminance(opaqueBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_INK: RgbaColor = { r: 15, g: 23, b: 42, a: 1 }; // #0F172A
const PURE_BLACK: RgbaColor = { r: 0, g: 0, b: 0, a: 1 }; // #000000
const PURE_WHITE: RgbaColor = { r: 255, g: 255, b: 255, a: 1 }; // #FFFFFF

function mixColor(from: RgbaColor, to: RgbaColor, t: number): RgbaColor {
  return {
    r: clampByte(from.r + (to.r - from.r) * t),
    g: clampByte(from.g + (to.g - from.g) * t),
    b: clampByte(from.b + (to.b - from.b) * t),
    a: 1,
  };
}

/**
 * Binary-search closest accessible foreground color toward #0F172A on light bg
 * or #FFFFFF on dark bg.
 */
export function suggestAccessibleForeground(
  fg: RgbaColor,
  bg: RgbaColor,
  targetRatio: number,
): SuggestedColorResult {
  const opaqueBg = bg.a < 1 ? compositeOver(bg, PURE_WHITE) : bg;
  const baseFg = fg.a < 1 ? compositeOver(fg, opaqueBg) : { ...fg, a: 1 };

  const currentRatio = contrastRatio(baseFg, opaqueBg);
  if (currentRatio >= targetRatio) {
    return {
      color: baseFg,
      hex: rgbToHex(baseFg),
      ratio: Number(currentRatio.toFixed(2)),
    };
  }

  const bgLum = relativeLuminance(opaqueBg);
  const isLightBg = bgLum > 0.179;
  let target = isLightBg ? DARK_INK : PURE_WHITE;

  // If #0F172A isn't quite enough on a medium-light background, fall back to pure black
  if (isLightBg && contrastRatio(target, opaqueBg) < targetRatio) {
    target = PURE_BLACK;
  }

  // If even the extreme target can't reach targetRatio, pick whichever extreme has higher contrast
  const targetMaxRatio = contrastRatio(target, opaqueBg);
  if (targetMaxRatio < targetRatio) {
    const alt = isLightBg ? PURE_WHITE : PURE_BLACK;
    const altRatio = contrastRatio(alt, opaqueBg);
    const winner = altRatio > targetMaxRatio ? alt : target;
    return {
      color: winner,
      hex: rgbToHex(winner),
      ratio: Number(Math.max(targetMaxRatio, altRatio).toFixed(2)),
    };
  }

  let lo = 0;
  let hi = 1;
  let bestColor = target;
  let bestRatio = targetMaxRatio;

  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    const candidate = mixColor(baseFg, target, mid);
    const ratio = contrastRatio(candidate, opaqueBg);
    if (ratio >= targetRatio) {
      bestColor = candidate;
      bestRatio = ratio;
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return {
    color: bestColor,
    hex: rgbToHex(bestColor),
    ratio: Number(bestRatio.toFixed(2)),
  };
}

/**
 * Convert RGB (0-255) to HSL (h: 0-360, s: 0-100, l: 0-100).
 */
export function rgbToHsl(color: RgbaColor): HslColor {
  const r = clampByte(color.r) / 255;
  const g = clampByte(color.g) / 255;
  const b = clampByte(color.b) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === r) {
      h = ((g - b) / delta) % 6;
    } else if (max === g) {
      h = (b - r) / delta + 2;
    } else {
      h = (r - g) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Number(h.toFixed(1)),
    s: Number((s * 100).toFixed(1)),
    l: Number((l * 100).toFixed(1)),
  };
}

/**
 * Convert HSL (h: 0-360, s: 0-100, l: 0-100) to RGBA.
 */
export function hslToRgb(hsl: HslColor, a = 1): RgbaColor {
  const h = ((hsl.h % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, hsl.s)) / 100;
  const l = Math.max(0, Math.min(100, hsl.l)) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) {
    r1 = c;
    g1 = x;
  } else if (h < 120) {
    r1 = x;
    g1 = c;
  } else if (h < 180) {
    g1 = c;
    b1 = x;
  } else if (h < 240) {
    g1 = x;
    b1 = c;
  } else if (h < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: clampByte((r1 + m) * 255),
    g: clampByte((g1 + m) * 255),
    b: clampByte((b1 + m) * 255),
    a: clampAlpha(a),
  };
}

/**
 * Perceptually weighted RGB Euclidean distance (redmean approximation).
 * Range: 0 (identical) to ~765 (black vs white).
 */
export function colorDistance(c1: RgbaColor, c2: RgbaColor): number {
  const rMean = (c1.r + c2.r) / 2;
  const dr = c1.r - c2.r;
  const dg = c1.g - c2.g;
  const db = c1.b - c2.b;
  const weightR = 2 + rMean / 256;
  const weightG = 4;
  const weightB = 2 + (255 - rMean) / 256;
  return Number(Math.sqrt(weightR * dr * dr + weightG * dg * dg + weightB * db * db).toFixed(2));
}

/**
 * True if color is neutral (saturation < 15% or near-white / near-black).
 */
export function isNeutralColor(color: RgbaColor): boolean {
  const { s, l } = rgbToHsl(color);
  return s < 15 || l <= 8 || l >= 95;
}

/**
 * True if color is neon / over-saturated (S >= 90% and mid lightness 42-62%).
 */
export function isNeonColor(color: RgbaColor): boolean {
  const { s, l } = rgbToHsl(color);
  return s >= 90 && l >= 42 && l <= 62;
}

/**
 * True if color is a non-neutral warm tone (red, orange, yellow, crimson).
 */
export function isWarmColor(color: RgbaColor): boolean {
  if (isNeutralColor(color)) return false;
  const { h } = rgbToHsl(color);
  return h <= 65 || h >= 320;
}

/**
 * True if color is a non-neutral cool tone (green, teal, cyan, blue).
 */
export function isCoolColor(color: RgbaColor): boolean {
  if (isNeutralColor(color)) return false;
  const { h } = rgbToHsl(color);
  return h >= 80 && h <= 260;
}

/**
 * True if color falls in a semantic red / danger range.
 */
export function isRedDangerColor(color: RgbaColor): boolean {
  if (isNeutralColor(color)) return false;
  const { h, s, l } = rgbToHsl(color);
  return (h <= 25 || h >= 335) && s >= 45 && l >= 20 && l <= 65;
}

/**
 * True if color falls in a semantic green / success range.
 */
export function isGreenSuccessColor(color: RgbaColor): boolean {
  if (isNeutralColor(color)) return false;
  const { h, s, l } = rgbToHsl(color);
  return h >= 85 && h <= 165 && s >= 35 && l >= 20 && l <= 62;
}
