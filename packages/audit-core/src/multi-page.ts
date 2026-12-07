import { colorDistance, parseCssColor } from './color.js';
import { exportAllConfigs } from './exporters.js';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  DEFAULT_AUDIT_CONFIG,
  MANUAL_CHECKLIST_ITEMS,
  type AuditIssue,
  type AuditReport,
  type ChecklistGroup,
  type ChecklistGroupSummary,
  type CrossPageAffectedPage,
  type CrossPageIssue,
  type ExportedFile,
  type IssueCategory,
  type MultiPageAuditReport,
  type PageLayoutSignature,
  type PerPageStat,
  type RegionRect,
} from './types.js';

type LayoutRegionKey = 'header' | 'sidebar' | 'nav' | 'footer' | 'breadcrumb';

const LAYOUT_REGIONS: Array<{
  key: LayoutRegionKey;
  label: string;
  zkHint: string;
  requiredIfPresent: boolean;
}> = [
  { key: 'header', label: 'Header (Đầu trang)', zkHint: '.z-north / <header>', requiredIfPresent: true },
  { key: 'sidebar', label: 'Sidebar (Thanh bên)', zkHint: '.z-west / <aside>', requiredIfPresent: true },
  { key: 'nav', label: 'Thanh điều hướng (Nav)', zkHint: '.z-menubar / <nav>', requiredIfPresent: false },
  { key: 'footer', label: 'Footer (Chân trang)', zkHint: '.z-south / <footer>', requiredIfPresent: false },
  { key: 'breadcrumb', label: 'Breadcrumb (Đường dẫn)', zkHint: '.z-breadcrumb', requiredIfPresent: false },
];

const DRIFT_THRESHOLD_PX = 8;
const DRIFT_ERROR_THRESHOLD_PX = 16;
const ACCENT_COLOR_DISTANCE_THRESHOLD = 60;

function computeGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 55) return 'D';
  return 'F';
}

/**
 * Normalize URL by origin + pathname + hash (stripping trailing slash on non-root paths).
 */
export function normalizePageUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return 'about:blank';
  try {
    const parsed = new URL(trimmed);
    const cleanPath =
      parsed.pathname.length > 1 && parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname;
    return `${parsed.origin}${cleanPath}${parsed.hash}`;
  } catch {
    return trimmed;
  }
}

/**
 * Upsert an AuditReport into a multi-page session list.
 * Matches by normalized URL (origin + pathname + hash); updates in place or appends (unlimited pages).
 */
export function upsertPageReport(pages: AuditReport[], nextReport: AuditReport): AuditReport[] {
  const targetKey = normalizePageUrl(nextReport.url);
  const existingIndex = pages.findIndex((p) => normalizePageUrl(p.url) === targetKey);
  if (existingIndex >= 0) {
    const updated = [...pages];
    updated[existingIndex] = nextReport;
    return updated;
  }
  return [...pages, nextReport];
}

function getRegionRect(page: AuditReport, key: LayoutRegionKey): RegionRect | null {
  const sig: PageLayoutSignature | undefined = page.layoutSignature;
  if (!sig) return null;
  return sig[key] ?? null;
}

function formatRectSummary(rect: RegionRect): string {
  const parts: string[] = [];
  if (rect.height > 0) parts.push(`height: ${rect.height}px`);
  if (rect.width > 0) parts.push(`width: ${rect.width}px`);
  if (rect.top > 0) parts.push(`top: ${rect.top}px`);
  if (rect.left > 0) parts.push(`left: ${rect.left}px`);
  return parts.length > 0 ? parts.join(', ') : `top: ${rect.top}px, left: ${rect.left}px`;
}

function pickBaselineRect(entries: Array<{ page: AuditReport; rect: RegionRect }>): {
  page: AuditReport;
  rect: RegionRect;
} {
  // Group by rounded (height, width, top, left) signature to pick the most common layout as baseline
  const counts = new Map<string, { count: number; first: { page: AuditReport; rect: RegionRect } }>();
  for (const entry of entries) {
    const r = entry.rect;
    const key = `${Math.round(r.height / 2) * 2}|${Math.round(r.width / 2) * 2}|${Math.round(r.top / 2) * 2}|${Math.round(r.left / 2) * 2}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count++;
    } else {
      counts.set(key, { count: 1, first: entry });
    }
  }

  let winner = entries[0];
  let bestCount = 0;
  for (const item of counts.values()) {
    if (item.count > bestCount) {
      bestCount = item.count;
      winner = item.first;
    }
  }
  return winner;
}

function detectCrossPageIssues(pages: AuditReport[]): CrossPageIssue[] {
  if (pages.length < 2) return [];

  const issues: CrossPageIssue[] = [];
  let seq = 1;
  const nextId = (prefix: string): string => `${prefix}-${seq++}`;

  // 1. UI_06.3 — Fixed layout region consistency (missing region & > 8px position/size drift)
  for (const regionMeta of LAYOUT_REGIONS) {
    const present: Array<{ page: AuditReport; rect: RegionRect }> = [];
    const missing: AuditReport[] = [];

    for (const page of pages) {
      const rect = getRegionRect(page, regionMeta.key);
      if (rect) {
        present.push({ page, rect });
      } else {
        missing.push(page);
      }
    }

    if (present.length === 0) continue;

    // 1a. Missing region check
    const shouldFlagMissing =
      missing.length > 0 &&
      (regionMeta.requiredIfPresent
        ? present.length >= 1
        : present.length >= Math.ceil(pages.length / 2));

    if (shouldFlagMissing) {
      const baseline = pickBaselineRect(present);
      const affectedPages: CrossPageAffectedPage[] = missing.map((p) => ({
        url: p.url,
        title: p.pageTitle,
        detail: `Thiếu vùng ${regionMeta.label}`,
      }));

      issues.push({
        id: nextId('cross-ui063-missing'),
        checklistGroup: 'UI_06',
        checklistCode: 'UI_06.3',
        verificationMode: 'auto',
        severity: regionMeta.requiredIfPresent ? 'error' : 'warning',
        region: regionMeta.key,
        title: `Thiếu vùng cố định ${regionMeta.label} trên một số trang`,
        message: `${present.length}/${pages.length} trang có ${regionMeta.label} (${formatRectSummary(baseline.rect)}), nhưng ${missing.length} trang bị thiếu hoàn toàn vùng này.`,
        expected: `Có ${regionMeta.label} đồng nhất (${formatRectSummary(baseline.rect)})`,
        actual: `Thiếu ${regionMeta.label} tại ${missing.map((p) => p.pageTitle).join(', ')}`,
        suggestion: `Đảm bảo mọi màn hình trong cùng ứng dụng dùng chung layout template (${regionMeta.zkHint}) để giữ cấu trúc điều hướng ổn định.`,
        affectedPages,
      });
    }

    // 1b. Position / dimension drift > 8px across pages that have the region
    if (present.length >= 2) {
      const baseline = pickBaselineRect(present);
      const baseRect = baseline.rect;
      const metrics: Array<'height' | 'width' | 'top' | 'left'> = ['height', 'width', 'top', 'left'];

      const driftedPages: CrossPageAffectedPage[] = [];
      let maxDrift = 0;

      for (const entry of present) {
        const diffs: string[] = [];
        for (const m of metrics) {
          const baseVal = baseRect[m];
          const currVal = entry.rect[m];
          if (baseVal === 0 && currVal === 0) continue;
          const delta = currVal - baseVal;
          const absDelta = Math.abs(delta);
          if (absDelta > DRIFT_THRESHOLD_PX) {
            if (absDelta > maxDrift) maxDrift = absDelta;
            const sign = delta > 0 ? '+' : '';
            diffs.push(`${m}: ${currVal}px (lệch ${sign}${delta}px)`);
          }
        }
        if (diffs.length > 0) {
          driftedPages.push({
            url: entry.page.url,
            title: entry.page.pageTitle,
            detail: diffs.join(', '),
          });
        }
      }

      if (driftedPages.length > 0) {
        issues.push({
          id: nextId('cross-ui063-drift'),
          checklistGroup: 'UI_06',
          checklistCode: 'UI_06.3',
          verificationMode: 'auto',
          severity: maxDrift > DRIFT_ERROR_THRESHOLD_PX ? 'error' : 'warning',
          region: regionMeta.key,
          title: `Vùng cố định ${regionMeta.label} bị lệch kích thước/vị trí giữa các trang`,
          message: `Phát hiện ${driftedPages.length} trang có ${regionMeta.label} lệch tối đa ${maxDrift}px (vượt ngưỡng ±${DRIFT_THRESHOLD_PX}px) so với mốc chuẩn "${baseline.page.pageTitle}".`,
          expected: `${formatRectSummary(baseRect)} (mốc chuẩn: ${baseline.page.pageTitle})`,
          actual: driftedPages.map((ap) => `${ap.title}: ${ap.detail}`).join(' | '),
          suggestion: `Đồng bộ kích thước và vị trí ${regionMeta.zkHint} trong CSS/template dùng chung để tránh nhảy bố cục khi chuyển màn hình.`,
          affectedPages: driftedPages,
        });
      }
    }
  }

  // 2. UI_06.1 — Cross-page primary font drift
  const pageFonts: Array<{ page: AuditReport; font: string; lower: string }> = [];
  for (const page of pages) {
    const font = (page.layoutSignature?.primaryFont ?? page.summary.fontUsage[0]?.family ?? '').trim();
    if (font) {
      pageFonts.push({ page, font, lower: font.toLowerCase() });
    }
  }

  if (pageFonts.length >= 2) {
    const fontFreq = new Map<string, { count: number; display: string }>();
    for (const pf of pageFonts) {
      const existing = fontFreq.get(pf.lower);
      if (existing) existing.count++;
      else fontFreq.set(pf.lower, { count: 1, display: pf.font });
    }

    let baseLower = pageFonts[0].lower;
    let baseDisplay = pageFonts[0].font;
    let bestCount = 0;
    for (const [lower, info] of fontFreq.entries()) {
      if (info.count > bestCount) {
        bestCount = info.count;
        baseLower = lower;
        baseDisplay = info.display;
      }
    }

    const driftedFonts = pageFonts.filter((pf) => pf.lower !== baseLower);
    if (driftedFonts.length > 0) {
      issues.push({
        id: nextId('cross-ui061-font'),
        checklistGroup: 'UI_06',
        checklistCode: 'UI_06.1',
        verificationMode: 'auto',
        severity: 'warning',
        region: 'typography',
        title: 'Font chữ chủ đạo không đồng nhất giữa các trang',
        message: `Mốc chuẩn dùng font "${baseDisplay}", nhưng ${driftedFonts.length} trang khác lại sử dụng họ font chủ đạo khác.`,
        expected: `Font chủ đạo thống nhất: ${baseDisplay}`,
        actual: driftedFonts.map((d) => `${d.page.pageTitle}: ${d.font}`).join(' | '),
        suggestion: `Khai báo @baseFontFamily / --font-family-base dùng chung '${baseDisplay}' trên toàn bộ ứng dụng và bỏ ghi đè font-family cục bộ.`,
        affectedPages: driftedFonts.map((d) => ({
          url: d.page.url,
          title: d.page.pageTitle,
          detail: `Font chủ đạo: ${d.font} (khác mốc chuẩn ${baseDisplay})`,
        })),
      });
    }
  }

  // 3. UI_01.1 — Cross-page accent color drift (colorDistance > 60)
  const pageAccents: Array<{ page: AuditReport; hex: string }> = [];
  for (const page of pages) {
    const accents = page.layoutSignature?.accentColors;
    const primaryAccent = accents && accents.length > 0 ? accents[0] : undefined;
    if (primaryAccent) {
      pageAccents.push({ page, hex: primaryAccent.toUpperCase() });
    }
  }

  if (pageAccents.length >= 2) {
    const accentFreq = new Map<string, number>();
    for (const pa of pageAccents) {
      accentFreq.set(pa.hex, (accentFreq.get(pa.hex) ?? 0) + 1);
    }

    let baseAccent = pageAccents[0].hex;
    let bestCount = 0;
    for (const [hex, count] of accentFreq.entries()) {
      if (count > bestCount) {
        bestCount = count;
        baseAccent = hex;
      }
    }

    const baseRgba = parseCssColor(baseAccent);
    if (baseRgba) {
      const driftedAccents: CrossPageAffectedPage[] = [];
      for (const pa of pageAccents) {
        if (pa.hex === baseAccent) continue;
        const currRgba = parseCssColor(pa.hex);
        if (!currRgba) continue;
        const dist = colorDistance(currRgba, baseRgba);
        if (dist > ACCENT_COLOR_DISTANCE_THRESHOLD) {
          driftedAccents.push({
            url: pa.page.url,
            title: pa.page.pageTitle,
            detail: `Màu nhấn ${pa.hex} (độ lệch màu Δ=${Math.round(dist)} > ${ACCENT_COLOR_DISTANCE_THRESHOLD})`,
          });
        }
      }

      if (driftedAccents.length > 0) {
        issues.push({
          id: nextId('cross-ui011-accent'),
          checklistGroup: 'UI_01',
          checklistCode: 'UI_01.1',
          verificationMode: 'semi-auto',
          severity: 'warning',
          region: 'brand-color',
          title: 'Màu nhấn thương hiệu (CTA) lệch nhau giữa các trang',
          message: `Phát hiện ${driftedAccents.length} trang dùng màu nút/nhấn khác biệt rõ rệt so với màu nhấn chuẩn ${baseAccent}.`,
          expected: `Màu nhấn đồng bộ: ${baseAccent}`,
          actual: driftedAccents.map((a) => `${a.title}: ${a.detail}`).join(' | '),
          suggestion: `Chuẩn hóa biến màu nhấn @baseButtonBackground / --color-accent về ${baseAccent} trên tất cả màn hình để nhất quán nhận diện thương hiệu.`,
          affectedPages: driftedAccents,
        });
      }
    }
  }

  return issues;
}

/**
 * Aggregate an unlimited list of AuditReports into a MultiPageAuditReport,
 * including Cross-Page consistency checks (UI_06.3, UI_06.1, UI_01.1).
 */
export function aggregateMultiPageReport(
  pages: AuditReport[],
  sessionName?: string,
): MultiPageAuditReport {
  const now = new Date().toISOString();
  const resolvedName =
    sessionName?.trim() ||
    (pages.length === 1
      ? pages[0].pageTitle
      : `Phiên kiểm định (${pages.length} trang)`);

  const crossPageIssues = detectCrossPageIssues(pages);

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
  let perPageIssueTotal = 0;

  const perPageStats: PerPageStat[] = pages.map((p) => {
    perPageIssueTotal += p.summary.totalIssues;
    errorCount += p.summary.errorCount;
    warningCount += p.summary.warningCount;
    for (const cat of Object.keys(byCategory) as IssueCategory[]) {
      byCategory[cat] += p.summary.byCategory[cat] ?? 0;
    }

    return {
      url: p.url,
      title: p.pageTitle,
      scannedAt: p.scannedAt,
      score: p.summary.score,
      grade: p.summary.grade,
      totalIssues: p.summary.totalIssues,
      errorCount: p.summary.errorCount,
      warningCount: p.summary.warningCount,
      isZk7: p.zk7.detected,
    };
  });

  for (const ci of crossPageIssues) {
    if (ci.severity === 'error') errorCount++;
    else warningCount++;

    if (ci.checklistGroup === 'UI_01') {
      byCategory.brand++;
    } else {
      byCategory.consistency++;
    }
  }

  // Build 8-group checklistSummary across all pages + crossPageIssues
  const groupAutoCounts: Record<ChecklistGroup, number> = {
    UI_01: 0,
    UI_02: 0,
    UI_03: 0,
    UI_04: 0,
    UI_05: 0,
    UI_06: 0,
    UI_07: 0,
    UI_08: 0,
  };
  const groupSemiCounts: Record<ChecklistGroup, number> = {
    UI_01: 0,
    UI_02: 0,
    UI_03: 0,
    UI_04: 0,
    UI_05: 0,
    UI_06: 0,
    UI_07: 0,
    UI_08: 0,
  };

  for (const p of pages) {
    for (const item of p.summary.checklistSummary) {
      groupAutoCounts[item.group] += item.autoIssues;
      groupSemiCounts[item.group] += item.semiAutoIssues;
    }
  }

  for (const ci of crossPageIssues) {
    if (ci.verificationMode === 'auto') {
      groupAutoCounts[ci.checklistGroup]++;
    } else {
      groupSemiCounts[ci.checklistGroup]++;
    }
  }

  const checklistSummary: ChecklistGroupSummary[] = ALL_CHECKLIST_GROUPS.map((group) => {
    const meta = CHECKLIST_GROUP_META[group];
    const autoIssues = groupAutoCounts[group];
    const semiAutoIssues = groupSemiCounts[group];
    let status: ChecklistGroupSummary['status'] = 'pass';
    if (autoIssues > 0) status = 'fail';
    else if (semiAutoIssues > 0) status = 'review';
    else if (meta.autoCodes === 0 && meta.manualCodes > 0) status = 'manual';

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

  // Compute average score with gentle penalty for cross-page issues
  const rawAvg =
    pages.length > 0
      ? pages.reduce((sum, p) => sum + p.summary.score, 0) / pages.length
      : 100;
  const crossPenalty = crossPageIssues.reduce(
    (sum, ci) => sum + (ci.severity === 'error' ? 2 : 1),
    0,
  );
  const averageScore = Math.max(0, Math.min(100, Math.round(rawAvg - crossPenalty)));
  const grade = computeGrade(averageScore);

  const timestamps = pages
    .map((p) => p.scannedAt)
    .filter(Boolean)
    .sort();
  const createdAt = timestamps[0] ?? now;
  const updatedAt = timestamps[timestamps.length - 1] ?? now;

  const brandProfile = pages.find((p) => p.config.brandProfile)?.config.brandProfile;

  return {
    id: `session-${Date.now()}`,
    sessionName: resolvedName,
    createdAt,
    updatedAt,
    brandProfile,
    pages,
    crossPageIssues,
    summary: {
      averageScore,
      grade,
      totalPages: pages.length,
      totalIssues: perPageIssueTotal + crossPageIssues.length,
      totalCrossPageIssues: crossPageIssues.length,
      errorCount,
      warningCount,
      byCategory,
      checklistSummary,
      perPageStats,
    },
  };
}

function mostFrequent(values: string[], fallback: string): string {
  const counts = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  let best = fallback;
  let max = 0;
  for (const [k, c] of counts.entries()) {
    if (c > max) {
      max = c;
      best = k;
    }
  }
  return best;
}

/**
 * Merge & deduplicate issues and palettes across all pages in a multi-page session,
 * then generate all 4 standard config files (_zkvariables.less, zk-audit-override.css, tokens.css, tokens.json).
 */
export function exportMultiPageConfigs(multiReport: MultiPageAuditReport): ExportedFile[] {
  const pages = multiReport.pages;
  const baseConfig = pages[0]?.config ?? DEFAULT_AUDIT_CONFIG;

  // Deduplicate issues by (targetSelector :: property :: recommendedValue)
  const seenKeys = new Set<string>();
  const mergedIssues: AuditIssue[] = [];
  for (const page of pages) {
    for (const issue of page.issues) {
      const target = issue.zkWidgetClass ?? issue.selector;
      const dedupKey = `${target}::${issue.property}::${issue.recommendedValue}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      mergedIssues.push(issue);
    }
  }

  const zkWidgetClassSet = new Set<string>();
  let totalZkWidgets = 0;
  let zkVersion: string | undefined;
  let zkDetected = false;

  for (const page of pages) {
    if (page.zk7.detected) zkDetected = true;
    if (!zkVersion && page.zk7.version) zkVersion = page.zk7.version;
    totalZkWidgets += page.zk7.widgetCount;
    for (const cls of page.zk7.widgetClasses) {
      zkWidgetClassSet.add(cls);
    }
  }

  const paletteDetected = {
    primaryText: mostFrequent(
      pages.map((p) => p.summary.paletteDetected.primaryText),
      '#0F172A',
    ),
    background: mostFrequent(
      pages.map((p) => p.summary.paletteDetected.background),
      '#FFFFFF',
    ),
    accent: mostFrequent(
      pages.map((p) => p.summary.paletteDetected.accent),
      '#1D4ED8',
    ),
    border: mostFrequent(
      pages.map((p) => p.summary.paletteDetected.border),
      '#E2E8F0',
    ),
  };

  const syntheticReport: AuditReport = {
    id: multiReport.id,
    url: `${multiReport.summary.totalPages} trang (${multiReport.sessionName})`,
    pageTitle: multiReport.sessionName,
    scannedAt: multiReport.updatedAt,
    viewport: pages[0]?.viewport ?? { width: 1280, height: 720 },
    config: baseConfig,
    zk7: {
      detected: zkDetected,
      version: zkVersion,
      widgetCount: totalZkWidgets,
      widgetClasses: Array.from(zkWidgetClassSet).sort(),
    },
    summary: {
      score: multiReport.summary.averageScore,
      grade: multiReport.summary.grade,
      totalElementsScanned: pages.reduce((acc, p) => acc + p.summary.totalElementsScanned, 0),
      totalIssues: multiReport.summary.totalIssues,
      errorCount: multiReport.summary.errorCount,
      warningCount: multiReport.summary.warningCount,
      byCategory: multiReport.summary.byCategory,
      checklistSummary: multiReport.summary.checklistSummary,
      fontUsage: pages[0]?.summary.fontUsage ?? [],
      spacingOffenders: [],
      paletteDetected,
    },
    brandEvidence: pages[0]?.brandEvidence ?? {
      logos: [],
      favicon: { href: null, hasAppleTouchIcon: false, valid: false },
      launcherIcon: { appleTouchIconHref: null, manifestHref: null, valid: false },
      fontLicenses: [],
      detectedFonts: [],
      neutralColorRatio: 100,
      textColorCount: 0,
      hasBctFooterLink: false,
    },
    manualChecklist: [...MANUAL_CHECKLIST_ITEMS],
    issues: mergedIssues,
  };

  return exportAllConfigs(syntheticReport);
}
