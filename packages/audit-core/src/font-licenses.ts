export type FontLicenseStatus = 'free-commercial' | 'paid-warning' | 'unknown';

const FREE_COMMERCIAL_FONTS = new Set([
  'inter',
  'plus jakarta sans',
  'roboto',
  'roboto mono',
  'open sans',
  'noto sans',
  'noto serif',
  'lato',
  'montserrat',
  'be vietnam pro',
  'be vietnam',
  'source sans 3',
  'source sans pro',
  'ibm plex sans',
  'ibm plex mono',
  'work sans',
  'dm sans',
  'manrope',
  'nunito',
  'nunito sans',
  'poppins',
  'public sans',
  'jetbrains mono',
  'fira code',
  'fira sans',
  'lexend',
  'mulish',
  'barlow',
  'quicksand',
  'ubuntu',
  'merriweather',
  'lora',
  'playfair display',
  'pt sans',
  'pt serif',
  'arial',
  'segoe ui',
  'tahoma',
  'verdana',
  'trebuchet ms',
  'georgia',
  'times new roman',
  'courier new',
  'liberation sans',
  'dejavu sans',
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
  'sans-serif',
  'serif',
  'monospace',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
]);

const PAID_LICENSED_FONTS = new Set([
  'sf pro',
  'sf pro text',
  'sf pro display',
  'sf compact',
  'helvetica neue',
  'helvetica',
  'gotham',
  'futura',
  'proxima nova',
  'avenir',
  'avenir next',
  'gilroy',
  'circular',
  'circular std',
  'brandon grotesque',
  'din',
  'ff din',
  'myriad pro',
  'minion pro',
  'frutiger',
  'univers',
  'akzidenz-grotesk',
  'neue haas grotesk',
  'graphik',
  'tt norms',
  'product sans',
  'google sans',
  'calibri',
  'cambria',
  'candara',
  'consolas',
  'san francisco',
]);

const PAID_FONT_PREFIXES = ['svn-', 'utm-', 'iciel', 'uvn', 'vni-', 'hp-'];

const SERIF_FONTS = new Set([
  'times new roman',
  'times',
  'georgia',
  'garamond',
  'palatino',
  'palatino linotype',
  'book antiqua',
  'cambria',
  'didot',
  'bodoni',
  'merriweather',
  'playfair display',
  'lora',
  'noto serif',
  'pt serif',
  'libre baskerville',
  'minion pro',
  'serif',
]);

const DISPLAY_SCRIPT_FONTS = new Set([
  'lobster',
  'pacifico',
  'dancing script',
  'great vibes',
  'comic sans ms',
  'brush script mt',
  'impact',
  'papyrus',
  'bangers',
  'bebas neue',
  'anton',
  'abril fatface',
  'alfa slab one',
  'amatic sc',
  'caveat',
  'indie flower',
  'permanent marker',
  'shadows into light',
  'sacramento',
  'satisfy',
  'cursive',
  'fantasy',
]);

function normalizeFontName(family: string): string {
  return family.replace(/^['"\s]+|['"\s]+$/g, '').trim().toLowerCase();
}

export function classifyFontLicense(family: string): {
  status: FontLicenseStatus;
  note: string;
} {
  const norm = normalizeFontName(family);
  if (!norm) {
    return { status: 'unknown', note: 'Không xác định được họ font' };
  }

  if (FREE_COMMERCIAL_FONTS.has(norm)) {
    return {
      status: 'free-commercial',
      note: 'Miễn phí thương mại / font hệ thống chuẩn',
    };
  }

  if (
    PAID_LICENSED_FONTS.has(norm) ||
    PAID_FONT_PREFIXES.some((prefix) => norm.startsWith(prefix))
  ) {
    return {
      status: 'paid-warning',
      note: 'Font thương mại/việt hóa có bản quyền — cần kiểm tra giấy phép trước khi phát hành',
    };
  }

  return {
    status: 'unknown',
    note: 'Chưa có trong danh mục miễn phí mặc định — QA cần xác minh giấy phép',
  };
}

export function isSerifFont(family: string): boolean {
  const norm = normalizeFontName(family);
  return SERIF_FONTS.has(norm);
}

export function isDisplayOrScriptFont(family: string): boolean {
  const norm = normalizeFontName(family);
  return DISPLAY_SCRIPT_FONTS.has(norm);
}
