import type { AuditIssue, AuditReport, IssueCategory } from './types.js';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getGradeLabel(grade: AuditReport['summary']['grade']): { text: string; color: string; bg: string } {
  switch (grade) {
    case 'A':
      return { text: 'Xuất sắc — Sẵn sàng bàn giao', color: '#059669', bg: '#ECFDF5' };
    case 'B':
      return { text: 'Tốt — Cần tinh chỉnh nhẹ', color: '#059669', bg: '#ECFDF5' };
    case 'C':
      return { text: 'Trung bình — Nên chuẩn hóa trước UAT', color: '#D97706', bg: '#FFFBEB' };
    case 'D':
      return { text: 'Cần ưu tiên khắc phục', color: '#DC2626', bg: '#FEF2F2' };
    case 'F':
      return { text: 'Cần khắc phục khẩn cấp', color: '#DC2626', bg: '#FEF2F2' };
  }
}

function getCategoryMeta(cat: IssueCategory): { label: string; color: string; bg: string } {
  switch (cat) {
    case 'wcag':
      return { label: 'WCAG', color: '#DC2626', bg: '#FEF2F2' };
    case 'font':
      return { label: 'Font', color: '#D97706', bg: '#FFFBEB' };
    case 'spacing':
      return { label: 'Spacing', color: '#4F46E5', bg: '#EEF2FF' };
  }
}

function buildExecutiveSummary(report: AuditReport): string {
  const { totalIssues, byCategory, score } = report.summary;
  if (totalIssues === 0) {
    return `Trang đạt điểm tối đa 100/100 và không phát hiện lỗi tương phản màu WCAG ${report.config.wcagLevel}, sai lệch font chữ hay lệch hệ lưới khoảng cách. Giao diện sẵn sàng nghiệm thu và bàn giao cho khách hàng.`;
  }

  const parts: string[] = [];
  parts.push(
    `Phát hiện <strong>${totalIssues} điểm cần chuẩn hóa</strong> trên ${report.summary.totalElementsScanned} phần tử được quét.`,
  );

  if (byCategory.wcag > 0) {
    parts.push(
      `Trong đó có <strong>${byCategory.wcag} lỗi độ tương phản chữ (WCAG ${report.config.wcagLevel})</strong> ảnh hưởng trực tiếp tới khả năng đọc của người dùng.`,
    );
  }
  if (byCategory.font > 0) {
    parts.push(
      `Có <strong>${byCategory.font} vị trí sai lệch font/cỡ chữ</strong> làm giảm tính đồng nhất thương hiệu.`,
    );
  }
  if (byCategory.spacing > 0) {
    parts.push(
      `Ghi nhận <strong>${byCategory.spacing} khoảng cách lệch hệ lưới ${report.config.spacingBaseUnit}px</strong>.`,
    );
  }

  if (score < 95) {
    parts.push(
      report.zk7.detected
        ? `Áp dụng bộ cấu hình <code>_zkvariables.less</code> / <code>zk-audit-override.css</code> sinh tự động sẽ giúp nâng điểm sức khỏe giao diện lên trên <strong>95/100</strong>.`
        : `Áp dụng bộ mã gợi ý bên dưới sẽ giúp nâng điểm sức khỏe giao diện lên trên <strong>95/100</strong>.`,
    );
  }

  return parts.join(' ');
}

interface ZkWidgetRow {
  widgetClass: string;
  wcag: number;
  font: number;
  spacing: number;
  total: number;
  priority: { label: string; color: string; bg: string };
}

function buildZkWidgetRows(issues: AuditIssue[]): ZkWidgetRow[] {
  const map = new Map<string, { wcag: number; font: number; spacing: number }>();
  for (const issue of issues) {
    if (!issue.zkWidgetClass) continue;
    let row = map.get(issue.zkWidgetClass);
    if (!row) {
      row = { wcag: 0, font: 0, spacing: 0 };
      map.set(issue.zkWidgetClass, row);
    }
    row[issue.category]++;
  }

  return Array.from(map.entries())
    .map(([widgetClass, counts]) => {
      const total = counts.wcag + counts.font + counts.spacing;
      const priority =
        counts.wcag > 0 || total >= 4
          ? { label: 'Cao', color: '#DC2626', bg: '#FEF2F2' }
          : total >= 2
            ? { label: 'Trung bình', color: '#D97706', bg: '#FFFBEB' }
            : { label: 'Thấp', color: '#475569', bg: '#F1F5F9' };
      return {
        widgetClass,
        wcag: counts.wcag,
        font: counts.font,
        spacing: counts.spacing,
        total,
        priority,
      };
    })
    .sort((a, b) => b.wcag - a.wcag || b.total - a.total);
}

function renderIssueCard(issue: AuditIssue, index: number, wcagLevel: string): string {
  const meta = getCategoryMeta(issue.category);
  const widgetBadge = issue.zkWidgetClass
    ? `<span class="mono-badge zk-badge">${escapeHtml(issue.zkWidgetClass)}</span>`
    : '';

  const contrastBlock = issue.contrast
    ? `
      <div class="swatch-compare">
        <div class="swatch-row">
          <span class="swatch-label">Màu hiện tại:</span>
          <span class="swatch-chip">
            <span class="swatch-dot" style="background:${escapeHtml(issue.contrast.foreground)}"></span>
            <code>${escapeHtml(issue.contrast.foreground)}</code>
          </span>
          <span class="swatch-on">trên</span>
          <span class="swatch-chip">
            <span class="swatch-dot" style="background:${escapeHtml(issue.contrast.background)}"></span>
            <code>${escapeHtml(issue.contrast.background)}</code>
          </span>
          <span class="ratio-pill ratio-fail">${issue.contrast.ratio}:1 &lt; ${issue.contrast.requiredRatio}:1 ${escapeHtml(wcagLevel)}</span>
        </div>
        <div class="swatch-row">
          <span class="swatch-label">Gợi ý chuẩn:</span>
          <span class="swatch-chip">
            <span class="swatch-dot" style="background:${escapeHtml(issue.contrast.suggestedForeground)}"></span>
            <code>${escapeHtml(issue.contrast.suggestedForeground)}</code>
          </span>
          <span class="swatch-on">trên</span>
          <span class="swatch-chip">
            <span class="swatch-dot" style="background:${escapeHtml(issue.contrast.background)}"></span>
            <code>${escapeHtml(issue.contrast.background)}</code>
          </span>
          <span class="ratio-pill ratio-pass">${issue.contrast.suggestedRatio}:1 ${escapeHtml(wcagLevel)} ✓</span>
        </div>
      </div>
    `
    : `
      <div class="kv-compare">
        <span>Hiện tại: <code>${escapeHtml(issue.currentValue)}</code></span>
        <span class="arrow">→</span>
        <span>Gợi ý: <code class="rec-code">${escapeHtml(issue.recommendedValue)}</code></span>
      </div>
    `;

  return `
    <article class="issue-card" data-category="${issue.category}" data-search="${escapeHtml((issue.zkWidgetClass ?? '') + ' ' + issue.selector + ' ' + issue.title + ' ' + issue.textSnippet).toLowerCase()}">
      <div class="issue-head">
        <div class="issue-title-group">
          <span class="issue-index">#${index + 1}</span>
          <span class="cat-badge" style="color:${meta.color};background:${meta.bg};border-color:${meta.color}33">${meta.label}</span>
          <h3 class="issue-title">${escapeHtml(issue.title)}</h3>
          ${widgetBadge}
        </div>
        <span class="mono-prop">${escapeHtml(issue.property)}</span>
      </div>
      <p class="issue-msg">${escapeHtml(issue.message)}</p>
      <div class="issue-meta">
        <span>Selector: <code>${escapeHtml(issue.selector)}</code></span>
        ${issue.textSnippet ? `<span>Nội dung: <em>"${escapeHtml(issue.textSnippet)}"</em></span>` : ''}
      </div>
      ${contrastBlock}
      <div class="fix-box">
        <div class="fix-header">
          <span>Đoạn mã khắc phục gợi ý</span>
          <button type="button" class="copy-btn no-print" data-copy="${escapeHtml(issue.fixSnippet)}">Sao chép</button>
        </div>
        <pre><code>${escapeHtml(issue.fixSnippet)}</code></pre>
      </div>
    </article>
  `;
}

export function generateHtmlReport(report: AuditReport): string {
  const gradeMeta = getGradeLabel(report.summary.grade);
  const execSummary = buildExecutiveSummary(report);
  const zkRows = buildZkWidgetRows(report.issues);
  const showZkTable = report.zk7.detected || zkRows.length > 0;

  // SVG Ring calculation (r = 44, circumference = 2 * PI * 44 ≈ 276.46)
  const circumference = 276.46;
  const dashOffset = Number((circumference * (1 - report.summary.score / 100)).toFixed(2));

  const zkTableHtml = showZkTable
    ? `
      <section class="card section-block">
        <div class="section-header">
          <h2>Tổng hợp Widget ZK 7 bị ảnh hưởng</h2>
          <span class="zk-pill">ZK 7${report.zk7.version ? ` v${escapeHtml(report.zk7.version)}` : ''} · ${report.zk7.widgetCount} widget</span>
        </div>
        ${
          zkRows.length > 0
            ? `
          <div class="table-wrap">
            <table class="zk-table">
              <thead>
                <tr>
                  <th>Widget Class</th>
                  <th>WCAG</th>
                  <th>Font</th>
                  <th>Spacing</th>
                  <th>Tổng</th>
                  <th>Mức ưu tiên</th>
                </tr>
              </thead>
              <tbody>
                ${zkRows
                  .map(
                    (row) => `
                  <tr>
                    <td><code>${escapeHtml(row.widgetClass)}</code></td>
                    <td>${row.wcag}</td>
                    <td>${row.font}</td>
                    <td>${row.spacing}</td>
                    <td><strong>${row.total}</strong></td>
                    <td><span class="prio-pill" style="color:${row.priority.color};background:${row.priority.bg}">${row.priority.label}</span></td>
                  </tr>
                `,
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `
            : `<p class="muted-note">Phát hiện môi trường ZK 7 nhưng không có widget nào vi phạm chuẩn kiểm định.</p>`
        }
      </section>
    `
    : '';

  const issuesHtml =
    report.issues.length > 0
      ? report.issues.map((issue, idx) => renderIssueCard(issue, idx, report.config.wcagLevel)).join('\n')
      : `<div class="empty-pass"><strong>Tuyệt vời!</strong> Không phát hiện lỗi giao diện nào trên trang này.</div>`;

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Báo cáo Kiểm định Giao diện — ${escapeHtml(report.pageTitle)}</title>
  <style>
    :root {
      --bg-canvas: #F9FAFB;
      --bg-surface: #FFFFFF;
      --border-hairline: #E2E8F0;
      --text-primary: #0F172A;
      --text-secondary: #475569;
      --accent-cobalt: #1D4ED8;
      --accent-cobalt-hover: #1E40AF;
      --wcag-color: #DC2626;
      --wcag-bg: #FEF2F2;
      --font-color: #D97706;
      --font-bg: #FFFBEB;
      --spacing-color: #4F46E5;
      --spacing-bg: #EEF2FF;
      --pass-color: #059669;
      --pass-bg: #ECFDF5;
    }

    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: var(--bg-canvas);
      color: var(--text-primary);
      font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    code, pre, .mono-badge, .mono-prop {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .container {
      max-width: 960px;
      margin: 0 auto;
    }

    /* Header */
    .report-header {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 12px;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 16px;
    }
    .brand-kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--accent-cobalt);
      margin-bottom: 4px;
    }
    .report-header h1 {
      margin: 0 0 8px 0;
      font-size: 20px;
      font-weight: 700;
      color: var(--text-primary);
    }
    .meta-line {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 12.5px;
      color: var(--text-secondary);
    }
    .meta-line strong { color: var(--text-primary); font-weight: 600; }
    .print-btn {
      background: var(--accent-cobalt);
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      padding: 10px 16px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease;
    }
    .print-btn:hover { background: var(--accent-cobalt-hover); }

    /* Cards */
    .card {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    /* Executive Summary */
    .exec-grid {
      display: grid;
      grid-template-columns: 120px 1fr;
      gap: 24px;
      align-items: center;
    }
    .score-ring-wrap {
      position: relative;
      width: 112px;
      height: 112px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .score-ring-wrap svg {
      transform: rotate(-90deg);
      width: 112px;
      height: 112px;
    }
    .score-ring-center {
      position: absolute;
      text-align: center;
    }
    .score-num {
      font-size: 28px;
      font-weight: 800;
      line-height: 1;
      color: var(--text-primary);
    }
    .score-den {
      font-size: 11px;
      color: var(--text-secondary);
    }
    .grade-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .grade-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 700;
    }
    .exec-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-secondary);
      margin: 0 0 6px 0;
    }
    .exec-text {
      margin: 0;
      color: var(--text-primary);
      font-size: 14px;
    }

    /* 3 Category Summary Cards */
    .cat-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .cat-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-top-width: 3px;
      border-radius: 10px;
      padding: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .cat-card.wcag { border-top-color: var(--wcag-color); }
    .cat-card.font { border-top-color: var(--font-color); }
    .cat-card.spacing { border-top-color: var(--spacing-color); }
    .cat-card-label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-secondary);
      margin-bottom: 6px;
    }
    .cat-card-value {
      font-size: 26px;
      font-weight: 800;
      line-height: 1.1;
    }
    .cat-card.wcag .cat-card-value { color: var(--wcag-color); }
    .cat-card.font .cat-card-value { color: var(--font-color); }
    .cat-card.spacing .cat-card-value { color: var(--spacing-color); }
    .cat-card-sub {
      font-size: 12px;
      color: var(--text-secondary);
      margin-top: 4px;
    }

    /* ZK 7 Table */
    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    .section-header h2 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
    }
    .zk-pill {
      font-size: 12px;
      font-weight: 600;
      color: var(--accent-cobalt);
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      padding: 3px 10px;
      border-radius: 999px;
    }
    .table-wrap { overflow-x: auto; }
    .zk-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    .zk-table th, .zk-table td {
      text-align: left;
      padding: 9px 12px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .zk-table th {
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-secondary);
      background: #F8FAFC;
    }
    .prio-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
    }

    /* Filter Bar */
    .filter-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .filter-pills {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .filter-btn {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      color: var(--text-secondary);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .filter-btn.active {
      background: var(--accent-cobalt);
      border-color: var(--accent-cobalt);
      color: #FFFFFF;
    }
    .search-input {
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 7px 12px;
      font-size: 13px;
      min-width: 220px;
      color: var(--text-primary);
      background: var(--bg-surface);
    }

    /* Issue Cards */
    .issue-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 10px;
      padding: 16px 18px;
      margin-bottom: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .issue-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 6px;
    }
    .issue-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .issue-index {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-secondary);
    }
    .cat-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid transparent;
    }
    .issue-title {
      margin: 0;
      font-size: 14.5px;
      font-weight: 700;
    }
    .zk-badge {
      font-size: 11.5px;
      background: #EFF6FF;
      color: var(--accent-cobalt);
      border: 1px solid #BFDBFE;
      padding: 2px 7px;
      border-radius: 6px;
    }
    .mono-prop {
      font-size: 11.5px;
      color: var(--text-secondary);
      background: #F1F5F9;
      padding: 2px 7px;
      border-radius: 6px;
    }
    .issue-msg {
      margin: 0 0 8px 0;
      font-size: 13.5px;
      color: var(--text-primary);
    }
    .issue-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 12px;
      color: var(--text-secondary);
      margin-bottom: 10px;
    }
    .issue-meta code {
      background: #F1F5F9;
      padding: 1px 5px;
      border-radius: 4px;
      color: var(--text-primary);
    }

    /* WCAG Swatches */
    .swatch-compare {
      background: #F8FAFC;
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .swatch-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 12.5px;
    }
    .swatch-label {
      min-width: 92px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .swatch-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      padding: 2px 7px;
      border-radius: 6px;
    }
    .swatch-dot {
      width: 14px;
      height: 14px;
      border-radius: 3px;
      border: 1px solid #CBD5E1;
      display: inline-block;
    }
    .swatch-on { color: var(--text-secondary); font-size: 12px; }
    .ratio-pill {
      font-size: 11.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      font-family: 'JetBrains Mono', monospace;
    }
    .ratio-fail { background: var(--wcag-bg); color: var(--wcag-color); }
    .ratio-pass { background: var(--pass-bg); color: var(--pass-color); }

    .kv-compare {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 13px;
      margin-bottom: 10px;
      background: #F8FAFC;
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 8px 12px;
    }
    .kv-compare code {
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      padding: 1px 6px;
      border-radius: 4px;
    }
    .kv-compare .rec-code {
      color: var(--pass-color);
      border-color: #A7F3D0;
      background: var(--pass-bg);
      font-weight: 600;
    }

    /* Fix snippet */
    .fix-box {
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      overflow: hidden;
    }
    .fix-header {
      background: #F8FAFC;
      padding: 5px 10px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-secondary);
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-hairline);
    }
    .copy-btn {
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      color: var(--text-primary);
      border-radius: 5px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .copy-btn:hover { border-color: var(--accent-cobalt); color: var(--accent-cobalt); }
    .fix-box pre {
      margin: 0;
      padding: 10px 12px;
      background: #0F172A;
      color: #E2E8F0;
      font-size: 12px;
      overflow-x: auto;
    }

    .empty-pass {
      background: var(--pass-bg);
      color: var(--pass-color);
      border: 1px solid #A7F3D0;
      border-radius: 10px;
      padding: 20px;
      text-align: center;
      font-size: 14.5px;
    }
    .muted-note { color: var(--text-secondary); margin: 0; }
    .report-footer {
      text-align: center;
      font-size: 12px;
      color: var(--text-secondary);
      margin-top: 20px;
    }

    @media (max-width: 680px) {
      body { padding: 12px; }
      .exec-grid { grid-template-columns: 1fr; }
      .cat-grid { grid-template-columns: 1fr; }
      .report-header { flex-direction: column; }
    }

    @page {
      size: A4;
      margin: 14mm;
    }
    @media print {
      * {
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
      }
      body {
        background: #FFFFFF;
        padding: 0;
        font-size: 12px;
      }
      .no-print { display: none !important; }
      .card, .cat-card, .issue-card, .zk-table tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }
      .report-header, .card, .issue-card {
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="report-header">
      <div>
        <div class="brand-kicker">UI Audit Studio · Báo cáo Kiểm định Giao diện</div>
        <h1>${escapeHtml(report.pageTitle)}</h1>
        <div class="meta-line">
          <span><strong>Trang:</strong> ${escapeHtml(report.url)}</span>
          <span><strong>Ngày quét:</strong> ${escapeHtml(formatDateVi(report.scannedAt))}</span>
          <span><strong>Chuẩn:</strong> WCAG ${escapeHtml(report.config.wcagLevel)} · Lưới ${report.config.spacingBaseUnit}px</span>
          ${report.zk7.detected ? `<span><strong>Nền tảng:</strong> ZK 7${report.zk7.version ? ` (${escapeHtml(report.zk7.version)})` : ''}</span>` : ''}
        </div>
      </div>
      <button type="button" class="print-btn no-print" onclick="window.print()">In / Lưu PDF</button>
    </header>

    <section class="card">
      <div class="exec-grid">
        <div class="score-ring-wrap" aria-label="Điểm sức khỏe UI ${report.summary.score} trên 100">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#E2E8F0" stroke-width="8" />
            <circle cx="50" cy="50" r="44" fill="none" stroke="${gradeMeta.color}" stroke-width="8"
              stroke-linecap="round"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${dashOffset}" />
          </svg>
          <div class="score-ring-center">
            <div class="score-num">${report.summary.score}</div>
            <div class="score-den">/ 100</div>
          </div>
        </div>
        <div>
          <p class="exec-title">Tóm tắt điều hành (Executive Summary)</p>
          <div class="grade-row">
            <span class="grade-pill" style="color:${gradeMeta.color};background:${gradeMeta.bg}">
              Xếp loại: ${report.summary.grade} — ${gradeMeta.text}
            </span>
          </div>
          <p class="exec-text">${execSummary}</p>
        </div>
      </div>
    </section>

    <section class="cat-grid">
      <div class="cat-card wcag">
        <div class="cat-card-label">Độ tương phản chữ (WCAG ${escapeHtml(report.config.wcagLevel)})</div>
        <div class="cat-card-value">${report.summary.byCategory.wcag} lỗi</div>
        <div class="cat-card-sub">Ảnh hưởng trực tiếp khả năng đọc</div>
      </div>
      <div class="cat-card font">
        <div class="cat-card-label">Font chữ lệch chuẩn</div>
        <div class="cat-card-value">${report.summary.byCategory.font} lỗi</div>
        <div class="cat-card-sub">${report.summary.fontUsage.length} họ font đang sử dụng</div>
      </div>
      <div class="cat-card spacing">
        <div class="cat-card-label">Khoảng cách lệch hệ lưới</div>
        <div class="cat-card-value">${report.summary.byCategory.spacing} lỗi</div>
        <div class="cat-card-sub">Hệ lưới chuẩn ${report.config.spacingBaseUnit}px</div>
      </div>
    </section>

    ${zkTableHtml}

    <section>
      <div class="section-header">
        <h2>Chi tiết các điểm cần khắc phục (<span id="visible-count">${report.issues.length}</span>/${report.issues.length})</h2>
      </div>
      <div class="filter-bar no-print">
        <div class="filter-pills" role="tablist" aria-label="Lọc theo nhóm lỗi">
          <button type="button" class="filter-btn active" data-filter="all">Tất cả (${report.issues.length})</button>
          <button type="button" class="filter-btn" data-filter="wcag">WCAG (${report.summary.byCategory.wcag})</button>
          <button type="button" class="filter-btn" data-filter="font">Font (${report.summary.byCategory.font})</button>
          <button type="button" class="filter-btn" data-filter="spacing">Spacing (${report.summary.byCategory.spacing})</button>
        </div>
        <input type="search" id="issue-search" class="search-input" placeholder="Tìm .z-*, selector hoặc nội dung..." />
      </div>
      <div id="issues-list">
        ${issuesHtml}
      </div>
    </section>

    <footer class="report-footer">
      Báo cáo được tạo tự động 100% offline bởi UI Audit Studio · Không gửi dữ liệu ra ngoài.
    </footer>
  </div>

  <script>
    (function () {
      var activeFilter = 'all';
      var filterButtons = document.querySelectorAll('.filter-btn');
      var searchInput = document.getElementById('issue-search');
      var cards = document.querySelectorAll('.issue-card');
      var countEl = document.getElementById('visible-count');

      function applyFilters() {
        var query = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase();
        var visible = 0;
        for (var i = 0; i < cards.length; i++) {
          var card = cards[i];
          var cat = card.getAttribute('data-category');
          var haystack = card.getAttribute('data-search') || '';
          var matchCat = activeFilter === 'all' || cat === activeFilter;
          var matchQuery = !query || haystack.indexOf(query) !== -1;
          if (matchCat && matchQuery) {
            card.style.display = '';
            visible++;
          } else {
            card.style.display = 'none';
          }
        }
        if (countEl) countEl.textContent = String(visible);
      }

      for (var i = 0; i < filterButtons.length; i++) {
        filterButtons[i].addEventListener('click', function (e) {
          var btn = e.currentTarget;
          activeFilter = btn.getAttribute('data-filter') || 'all';
          for (var j = 0; j < filterButtons.length; j++) {
            filterButtons[j].classList.remove('active');
          }
          btn.classList.add('active');
          applyFilters();
        });
      }

      if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
      }

      var copyButtons = document.querySelectorAll('.copy-btn');
      for (var k = 0; k < copyButtons.length; k++) {
        copyButtons[k].addEventListener('click', function (e) {
          var btn = e.currentTarget;
          var text = btn.getAttribute('data-copy') || '';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              var old = btn.textContent;
              btn.textContent = 'Đã sao chép ✓';
              setTimeout(function () { btn.textContent = old; }, 1800);
            });
          }
        });
      }
    })();
  </script>
</body>
</html>
`;
}
