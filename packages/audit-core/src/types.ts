export type IssueCategory = 'font' | 'wcag' | 'spacing';
export type IssueSeverity = 'error' | 'warning';
export type WcagLevel = 'AA' | 'AAA';

export interface AuditRuleConfig {
  allowedFonts: string[];
  allowedFontSizes: number[];
  spacingBaseUnit: number;
  allowedSpacingScale: number[];
  wcagLevel: WcagLevel;
  maxFontFamilies: number;
  zk7Mode: boolean;
  ignoreSelectors: string[];
}

export const DEFAULT_AUDIT_CONFIG: AuditRuleConfig = {
  allowedFonts: ['Inter', 'Plus Jakarta Sans', 'Roboto', 'Segoe UI', 'Arial'],
  allowedFontSizes: [12, 13, 14, 16, 18, 20, 24, 28, 32, 36],
  spacingBaseUnit: 4,
  allowedSpacingScale: [0, 2, 4, 6, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64],
  wcagLevel: 'AA',
  maxFontFamilies: 2,
  zk7Mode: true,
  ignoreSelectors: ['[data-ui-audit-ignore]', '#ui-audit-overlay-root'],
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
}

export interface FontUsageSummary {
  family: string;
  count: number;
  allowed: boolean;
  sizes: number[];
}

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
  fontUsage: FontUsageSummary[];
  spacingOffenders: Array<{ value: number; count: number; nearest: number }>;
  paletteDetected: {
    primaryText: string;
    background: string;
    accent: string;
    border: string;
  };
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
  issues: AuditIssue[];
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
