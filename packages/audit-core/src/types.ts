export type ChecklistGroup =
  | 'UI_01'
  | 'UI_02'
  | 'UI_03'
  | 'UI_04'
  | 'UI_05'
  | 'UI_06'
  | 'UI_07'
  | 'UI_08';

export type VerificationMode = 'auto' | 'semi-auto' | 'manual';

export type ProductType = 'management-app' | 'portal' | 'ecommerce';

export type IssueCategory =
  | 'font'
  | 'wcag'
  | 'spacing'
  | 'brand'
  | 'style'
  | 'layout'
  | 'color'
  | 'consistency'
  | 'hierarchy'
  | 'familiarity';

export type IssueSeverity = 'error' | 'warning';
export type WcagLevel = 'AA' | 'AAA';

export interface ChecklistGroupMeta {
  group: ChecklistGroup;
  label: string;
  shortLabel: string;
  totalCodes: number;
  autoCodes: number;
  semiAutoCodes: number;
  manualCodes: number;
  signalColor: string;
  bgTint: string;
}

export const ALL_CHECKLIST_GROUPS: ChecklistGroup[] = [
  'UI_01',
  'UI_02',
  'UI_03',
  'UI_04',
  'UI_05',
  'UI_06',
  'UI_07',
  'UI_08',
];

export const CHECKLIST_GROUP_META: Record<ChecklistGroup, ChecklistGroupMeta> = {
  UI_01: {
    group: 'UI_01',
    label: 'Nhận diện thương hiệu',
    shortLabel: 'Thương hiệu',
    totalCodes: 7,
    autoCodes: 4,
    semiAutoCodes: 2,
    manualCodes: 1,
    signalColor: '#1D4ED8',
    bgTint: '#EFF6FF',
  },
  UI_02: {
    group: 'UI_02',
    label: 'Phong cách',
    shortLabel: 'Phong cách',
    totalCodes: 5,
    autoCodes: 2,
    semiAutoCodes: 2,
    manualCodes: 1,
    signalColor: '#7C3AED',
    bgTint: '#F5F3FF',
  },
  UI_03: {
    group: 'UI_03',
    label: 'Bố cục',
    shortLabel: 'Bố cục',
    totalCodes: 4,
    autoCodes: 2,
    semiAutoCodes: 1,
    manualCodes: 1,
    signalColor: '#4F46E5',
    bgTint: '#EEF2FF',
  },
  UI_04: {
    group: 'UI_04',
    label: 'Màu sắc',
    shortLabel: 'Màu sắc',
    totalCodes: 4,
    autoCodes: 3,
    semiAutoCodes: 1,
    manualCodes: 0,
    signalColor: '#DC2626',
    bgTint: '#FEF2F2',
  },
  UI_05: {
    group: 'UI_05',
    label: 'Typography',
    shortLabel: 'Typography',
    totalCodes: 6,
    autoCodes: 6,
    semiAutoCodes: 0,
    manualCodes: 0,
    signalColor: '#D97706',
    bgTint: '#FFFBEB',
  },
  UI_06: {
    group: 'UI_06',
    label: 'Nhất quán',
    shortLabel: 'Nhất quán',
    totalCodes: 3,
    autoCodes: 1,
    semiAutoCodes: 2,
    manualCodes: 0,
    signalColor: '#0284C7',
    bgTint: '#F0F9FF',
  },
  UI_07: {
    group: 'UI_07',
    label: 'Phân cấp',
    shortLabel: 'Phân cấp',
    totalCodes: 4,
    autoCodes: 2,
    semiAutoCodes: 2,
    manualCodes: 0,
    signalColor: '#0D9488',
    bgTint: '#F0FDFA',
  },
  UI_08: {
    group: 'UI_08',
    label: 'Quen thuộc',
    shortLabel: 'Quen thuộc',
    totalCodes: 4,
    autoCodes: 0,
    semiAutoCodes: 2,
    manualCodes: 2,
    signalColor: '#475569',
    bgTint: '#F8FAFC',
  },
};

export interface BrandProfile {
  brandName?: string;
  /** Danh sách mã màu Hex thương hiệu, mặc định ['#1D4ED8', '#0F172A'] */
  brandColors: string[];
  /** Tùy chọn kiểm tra footer Bộ Công Thương (online.gov.vn) */
  requireBctFooter?: boolean;
  /** Chiều cao header tối thiểu/tối đa (px) nếu cần kiểm tra UI_01.5 */
  headerMinHeight?: number;
  headerMaxHeight?: number;
  /** Màu nền header chuẩn nếu cần kiểm tra UI_01.5 */
  headerBackground?: string;
}

export interface AuditRuleConfig {
  allowedFonts: string[];
  allowedFontSizes: number[];
  spacingBaseUnit: number;
  allowedSpacingScale: number[];
  wcagLevel: WcagLevel;
  maxFontFamilies: number;
  zk7Mode: boolean;
  ignoreSelectors: string[];
  /** Loại sản phẩm (Sprint 2 — mặc định 'management-app') */
  productType?: ProductType;
  /** Bật kiểm tra dấu Bộ Công Thương online.gov.vn (UI_01.4) */
  ecommerceMode?: boolean;
  /** Hồ sơ nhận diện thương hiệu (UI_01.1, UI_01.5) */
  brandProfile?: BrandProfile;
  /** Danh sách nhóm tiêu chí UI_01..UI_08 được bật */
  enabledChecklistGroups?: ChecklistGroup[];
}

export const DEFAULT_AUDIT_CONFIG: AuditRuleConfig = {
  allowedFonts: ['Inter', 'Plus Jakarta Sans', 'Roboto', 'Segoe UI', 'Arial'],
  allowedFontSizes: [12, 13, 14, 16, 18, 20, 24, 28, 32, 36],
  spacingBaseUnit: 4,
  allowedSpacingScale: [0, 2, 4, 6, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64],
  wcagLevel: 'AA',
  maxFontFamilies: 3,
  zk7Mode: true,
  ignoreSelectors: ['[data-ui-audit-ignore]', '#ui-audit-overlay-root'],
  productType: 'management-app',
  ecommerceMode: false,
  brandProfile: {
    brandColors: ['#1D4ED8', '#0F172A'],
  },
  enabledChecklistGroups: [...ALL_CHECKLIST_GROUPS],
};

export interface ElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ContrastDetails {
  foreground: string;
  background: string;
  ratio: number;
  requiredRatio: number;
  isLargeText: boolean;
  suggestedForeground: string;
  suggestedRatio: number;
}

export interface AuditIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  ruleId: string;
  checklistGroup: ChecklistGroup;
  checklistCode: string;
  verificationMode: VerificationMode;
  title: string;
  message: string;
  selector: string;
  tagName: string;
  textSnippet: string;
  zkWidgetClass?: string;
  property: string;
  currentValue: string;
  recommendedValue: string;
  fixSnippet: string;
  rect?: ElementRect;
  contrast?: ContrastDetails;
  evidence?: Record<string, string | number | boolean>;
}

export interface FontUsageSummary {
  family: string;
  count: number;
  allowed: boolean;
  sizes: number[];
}

export interface FontLicenseInfo {
  family: string;
  licenseStatus: 'free-commercial' | 'paid-warning' | 'unknown';
  usageCount: number;
  note?: string;
}

export interface LogoEvidence {
  src: string;
  alt?: string;
  naturalWidth: number;
  naturalHeight: number;
  renderedWidth: number;
  renderedHeight: number;
  distorted: boolean;
  blurry: boolean;
  broken: boolean;
  paddingPx: number;
  selector: string;
}

export interface BrandEvidence {
  logos: LogoEvidence[];
  /** Logo chính đầu tiên tìm thấy (tiện truy cập nhanh) */
  logo?: LogoEvidence;
  favicon: {
    href: string | null;
    hasAppleTouchIcon: boolean;
    valid: boolean;
  };
  launcherIcon: {
    appleTouchIconHref: string | null;
    manifestHref: string | null;
    valid: boolean;
  };
  fontLicenses: FontLicenseInfo[];
  /** Alias của fontLicenses để tương thích UX Spec */
  detectedFonts: FontLicenseInfo[];
  neutralColorRatio: number;
  textColorCount: number;
  hasBctFooterLink: boolean;
  headerHeight?: number;
}

export interface ChecklistGroupSummary {
  group: ChecklistGroup;
  label: string;
  totalCodes: number;
  autoIssues: number;
  semiAutoIssues: number;
  manualItems: number;
  status: 'pass' | 'fail' | 'review' | 'manual';
}

export interface ManualChecklistItem {
  checklistCode: 'UI_01.7' | 'UI_02.3' | 'UI_03.3' | 'UI_08.2' | 'UI_08.3';
  checklistGroup: ChecklistGroup;
  title: string;
  guidance: string;
}

export const MANUAL_CHECKLIST_ITEMS: ManualChecklistItem[] = [
  {
    checklistCode: 'UI_01.7',
    checklistGroup: 'UI_01',
    title: 'Họa tiết cơ sở (Brand Motif)',
    guidance:
      'Kiểm tra họa tiết, hình khối hoặc đồ họa nhận diện đặc trưng của thương hiệu (nếu dự án có bộ nhận diện).',
  },
  {
    checklistCode: 'UI_02.3',
    checklistGroup: 'UI_02',
    title: 'Kiểu dáng tối giản',
    guidance:
      'Đánh giá tổng thể giao diện có gọn gàng, sạch sẽ, tránh chi tiết trang trí thừa gây nhiễu thị giác hay không.',
  },
  {
    checklistCode: 'UI_03.3',
    checklistGroup: 'UI_03',
    title: 'Đường dẫn mắt (Visual Flow)',
    guidance:
      'Đánh giá luồng đọc tự nhiên (F-pattern / Z-pattern), mắt người dùng có đi đúng thứ tự thông tin ưu tiên hay không.',
  },
  {
    checklistCode: 'UI_08.2',
    checklistGroup: 'UI_08',
    title: 'Hình ảnh & biểu tượng quen thuộc',
    guidance:
      'Đánh giá icon và hình minh họa có sử dụng ẩn dụ quen thuộc, dễ hiểu ngay với người dùng cuối hay không.',
  },
  {
    checklistCode: 'UI_08.3',
    checklistGroup: 'UI_08',
    title: 'Logic thông thường',
    guidance:
      'Đánh giá luồng thao tác, thứ tự trường nhập liệu và thông báo phản hồi có thuận theo thói quen nghiệp vụ thông thường hay không.',
  },
];

export interface Zk7DetectionInfo {
  detected: boolean;
  version?: string;
  widgetCount: number;
  widgetClasses: string[];
}

export interface AuditSummary {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  totalElementsScanned: number;
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  byCategory: Record<IssueCategory, number>;
  checklistSummary: ChecklistGroupSummary[];
  fontUsage: FontUsageSummary[];
  spacingOffenders: Array<{ value: number; count: number; nearest: number }>;
  paletteDetected: {
    primaryText: string;
    background: string;
    accent: string;
    border: string;
  };
}

export interface RegionRect {
  top: number;
  left: number;
  width: number;
  height: number;
  selector?: string;
  zkWidgetClass?: string;
}

export interface PageLayoutSignature {
  header?: RegionRect | null;
  sidebar?: RegionRect | null;
  nav?: RegionRect | null;
  footer?: RegionRect | null;
  breadcrumb?: RegionRect | null;
  primaryFont?: string;
  accentColors?: string[];
}

export type CrossPageRegion =
  | 'header'
  | 'sidebar'
  | 'nav'
  | 'footer'
  | 'breadcrumb'
  | 'typography'
  | 'brand-color';

export interface CrossPageAffectedPage {
  url: string;
  title: string;
  detail: string;
}

export interface CrossPageIssue {
  id: string;
  checklistGroup: ChecklistGroup;
  checklistCode: 'UI_06.3' | 'UI_06.1' | 'UI_01.1';
  verificationMode: 'auto' | 'semi-auto';
  severity: 'error' | 'warning';
  region?: CrossPageRegion;
  title: string;
  message: string;
  expected: string;
  actual: string;
  suggestion: string;
  affectedPages: CrossPageAffectedPage[];
}

export interface PerPageStat {
  url: string;
  title: string;
  scannedAt: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  isZk7: boolean;
}

export interface MultiPageAuditSummary {
  averageScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  totalPages: number;
  totalIssues: number;
  totalCrossPageIssues: number;
  errorCount: number;
  warningCount: number;
  byCategory: Record<IssueCategory, number>;
  checklistSummary: ChecklistGroupSummary[];
  perPageStats: PerPageStat[];
}

export interface MultiPageAuditReport {
  id: string;
  sessionName: string;
  createdAt: string;
  updatedAt: string;
  brandProfile?: BrandProfile;
  pages: AuditReport[];
  crossPageIssues: CrossPageIssue[];
  summary: MultiPageAuditSummary;
}

export interface AuditReport {
  id: string;
  url: string;
  pageTitle: string;
  scannedAt: string;
  viewport: { width: number; height: number };
  config: AuditRuleConfig;
  zk7: Zk7DetectionInfo;
  summary: AuditSummary;
  brandEvidence: BrandEvidence;
  manualChecklist: ManualChecklistItem[];
  issues: AuditIssue[];
  layoutSignature?: PageLayoutSignature;
}

export type ExportFormat =
  | 'zk7-less'
  | 'zk7-css-override'
  | 'css-variables'
  | 'design-tokens-json';

export interface ExportedFile {
  format: ExportFormat;
  filename: string;
  mimeType: string;
  label: string;
  description: string;
  content: string;
}
