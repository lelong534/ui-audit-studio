import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  type AuditIssue,
  type AuditReport,
  type ChecklistGroup,
  type ChecklistGroupSummary,
  type IssueCategory,
} from './types.js';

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
    case 'brand':
      return { label: 'Thương hiệu', color: '#1D4ED8', bg: '#EFF6FF' };
    case 'style':
      return { label: 'Phong cách', color: '#7C3AED', bg: '#F5F3FF' };
    case 'layout':
      return { label: 'Bố cục', color: '#4F46E5', bg: '#EEF2FF' };
    case 'color':
      return { label: 'Màu sắc', color: '#DC2626', bg: '#FEF2F2' };
    case 'consistency':
      return { label: 'Nhất quán', color: '#0284C7', bg: '#F0F9FF' };
    case 'hierarchy':
      return { label: 'Phân cấp', color: '#0D9488', bg: '#F0FDFA' };
    case 'familiarity':
      return { label: 'Quen thuộc', color: '#475569', bg: '#F8FAFC' };
  }
}

function getChecklistStatusMeta(status: ChecklistGroupSummary['status']): {
  label: string;
  color: string;
  bg: string;
} {
  switch (status) {
    case 'pass':
      return { label: 'Đạt', color: '#059669', bg: '#ECFDF5' };
    case 'fail':
      return { label: 'Cần sửa', color: '#DC2626', bg: '#FEF2F2' };
    case 'review':
      return { label: 'Cần QA duyệt', color: '#D97706', bg: '#FFFBEB' };
    case 'manual':
      return { label: 'Kiểm tra thủ công', color: '#475569', bg: '#F1F5F9' };
  }
}

function getProductTypeLabel(type?: string): string {
  switch (type) {
    case 'ecommerce':
      return 'Thương mại điện tử';
    case 'portal':
      return 'Cổng thông tin / Portal';
    default:
      return 'Ứng dụng quản lý';
  }
}

function buildExecutiveSummary(report: AuditReport): string {
  const { totalIssues, byCategory, score } = report.summary;
  if (totalIssues === 0) {
    return `Trang đạt điểm tối đa 100/100 theo bộ tiêu chí UI_01 → UI_08 (WCAG ${report.config.wcagLevel}, Typography, Bố cục & Nhận diện). Giao diện sẵn sàng nghiệm thu và bàn giao cho khách hàng.`;
  }

  const autoCount = report.issues.filter((i) => i.verificationMode === 'auto').length;
  const semiCount = report.issues.filter((i) => i.verificationMode === 'semi-auto').length;
  const parts: string[] = [];
  parts.push(
    `Phát hiện <strong>${totalIssues} điểm cần lưu ý</strong> (${autoCount} lỗi tự động, ${semiCount} mục cần QA duyệt) trên ${report.summary.totalElementsScanned} phần tử được quét theo bộ chuẩn <strong>UI_01 → UI_08</strong>.`,
  );

  if (byCategory.wcag > 0) {
    parts.push(
      `Có <strong>${byCategory.wcag} lỗi tương phản (WCAG ${report.config.wcagLevel})</strong> ảnh hưởng trực tiếp khả năng đọc.`,
    );
  }
  if (byCategory.font > 0) {
    parts.push(
      `Có <strong>${byCategory.font} lỗi Typography/Font</strong> cần chuẩn hóa.`,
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
        ? `Áp dụng bộ cấu hình <code>_zkvariables.less</code> / <code>zk-audit-override.css</code> sinh tự động sẽ giúp nâng điểm sức khỏe giao diện lên mức tối ưu.`
        : `Áp dụng các đoạn mã gợi ý bên dưới sẽ giúp nâng điểm sức khỏe giao diện lên mức tối ưu.`,
    );
  }

  return parts.join(' ');
}

interface ZkWidgetRow {
  widgetClass: string;
  wcag: number;
  font: number;
  spacing: number;
  other: number;
  total: number;
  priority: { label: string; color: string; bg: string };
}

function buildZkWidgetRows(issues: AuditIssue[]): ZkWidgetRow[] {
  const map = new Map<string, { wcag: number; font: number; spacing: number; other: number }>();
  for (const issue of issues) {
    if (!issue.zkWidgetClass) continue;
    let row = map.get(issue.zkWidgetClass);
    if (!row) {
      row = { wcag: 0, font: 0, spacing: 0, other: 0 };
      map.set(issue.zkWidgetClass, row);
    }
    if (issue.category === 'wcag') row.wcag++;
    else if (issue.category === 'font') row.font++;
    else if (issue.category === 'spacing') row.spacing++;
    else row.other++;
  }

  return Array.from(map.entries())
    .map(([widgetClass, counts]) => {
      const total = counts.wcag + counts.font + counts.spacing + counts.other;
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
        other: counts.other,
        total,
        priority,
      };
    })
    .sort((a, b) => b.wcag - a.wcag || b.total - a.total);
}

function renderChecklistSummarySection(report: AuditReport): string {
  const rows = report.summary.checklistSummary
    .map((item) => {
      const meta = CHECKLIST_GROUP_META[item.group];
      const st = getChecklistStatusMeta(item.status);
      return `
        <tr class="checklist-row" data-group-jump="${item.group}" title="Bấm để lọc các lỗi thuộc nhóm ${item.group}">
          <td>
            <span class="group-code-pill" style="color:${meta.signalColor};background:${meta.bgTint};border-color:${meta.signalColor}33">${item.group}</span>
          </td>
          <td><strong>${escapeHtml(item.label)}</strong></td>
          <td>${item.autoIssues > 0 ? `<strong style="color:#DC2626">${item.autoIssues}</strong>` : '<span class="muted-num">0</span>'}</td>
          <td>${item.semiAutoIssues > 0 ? `<strong style="color:#D97706">${item.semiAutoIssues}</strong>` : '<span class="muted-num">0</span>'}</td>
          <td>${item.manualItems}</td>
          <td><span class="prio-pill" style="color:${st.color};background:${st.bg}">${st.label}</span></td>
        </tr>
      `;
    })
    .join('');

  return `
    <section class="card section-block">
      <div class="section-header">
        <h2>Bảng tổng hợp Checklist UI_01 → UI_08</h2>
        <span class="zk-pill">8 nhóm tiêu chí · 37 mã kiểm định</span>
      </div>
      <div class="table-wrap">
        <table class="zk-table checklist-table">
          <thead>
            <tr>
              <th>Mã nhóm</th>
              <th>Nhóm tiêu chí</th>
              <th>Lỗi Tự động</th>
              <th>Cần QA duyệt</th>
              <th>Thủ công</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderBrandEvidenceSection(report: AuditReport): string {
  const ev = report.brandEvidence;
  const ecommerceActive = Boolean(
    report.config.ecommerceMode ||
      report.config.productType === 'ecommerce' ||
      report.config.brandProfile?.requireBctFooter,
  );

  const logoBlock =
    ev.logos.length > 0
      ? ev.logos
          .slice(0, 2)
          .map((logo) => {
            const flags: string[] = [];
            if (logo.broken) flags.push('<span class="ev-badge ev-fail">Lỗi tải ảnh</span>');
            if (logo.distorted) flags.push('<span class="ev-badge ev-warn">Méo tỉ lệ</span>');
            if (logo.blurry) flags.push('<span class="ev-badge ev-warn">Bị mờ/phóng to</span>');
            if (flags.length === 0) flags.push('<span class="ev-badge ev-pass">Hiển thị ổn định</span>');
            const imgTag = logo.src
              ? `<img src="${escapeHtml(logo.src)}" alt="${escapeHtml(logo.alt ?? 'Logo')}" class="logo-thumb" />`
              : `<div class="logo-placeholder">SVG / Inline</div>`;
            return `
              <div class="logo-card">
                ${imgTag}
                <div class="logo-meta">
                  <div><code>${escapeHtml(logo.selector)}</code></div>
                  <div class="muted-small">Hiển thị: ${logo.renderedWidth}×${logo.renderedHeight}px · Gốc: ${logo.naturalWidth}×${logo.naturalHeight}px</div>
                  <div class="ev-flag-row">${flags.join(' ')}</div>
                </div>
              </div>
            `;
          })
          .join('')
      : `<div class="muted-small">Chưa phát hiện ảnh logo trong vùng Header/Navbar.</div>`;

  const fontRows =
    ev.fontLicenses.length > 0
      ? ev.fontLicenses
          .map((fl) => {
            const badge =
              fl.licenseStatus === 'free-commercial'
                ? '<span class="ev-badge ev-pass">Miễn phí thương mại</span>'
                : fl.licenseStatus === 'paid-warning'
                  ? '<span class="ev-badge ev-warn">Cảnh báo bản quyền</span>'
                  : '<span class="ev-badge ev-neutral">Cần xác minh</span>';
            return `
              <tr>
                <td><code>${escapeHtml(fl.family)}</code></td>
                <td>${fl.usageCount}</td>
                <td>${badge}</td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="3" class="muted-small">Không ghi nhận font chữ cụ thể.</td></tr>`;

  const neutralOk = ev.neutralColorRatio >= 60;
  const textColorsOk = ev.textColorCount <= 3;
  const bctBadge = !ecommerceActive
    ? '<span class="ev-badge ev-neutral">N/A (Không phải TMĐT)</span>'
    : ev.hasBctFooterLink
      ? '<span class="ev-badge ev-pass">Đã có liên kết online.gov.vn</span>'
      : '<span class="ev-badge ev-fail">Thiếu dấu online.gov.vn</span>';

  return `
    <section class="card section-block">
      <div class="section-header">
        <h2>Bằng chứng Nhận diện Thương hiệu &amp; Màu sắc (Brand Evidence)</h2>
        <span class="zk-pill">UI_01 &amp; UI_04</span>
      </div>
      <div class="evidence-grid">
        <div class="ev-box">
          <h3>Logo thương hiệu (UI_01.2)</h3>
          ${logoBlock}
        </div>
        <div class="ev-box">
          <h3>Favicon &amp; Launcher Icon (UI_01.6)</h3>
          <div class="ev-kv">
            <span>Favicon:</span>
            ${
              ev.favicon.valid
                ? `<span class="ev-badge ev-pass">Có</span> <code>${escapeHtml(ev.favicon.href ?? '')}</code>`
                : `<span class="ev-badge ev-fail">Thiếu</span>`
            }
          </div>
          <div class="ev-kv">
            <span>Apple Touch Icon:</span>
            ${
              ev.favicon.hasAppleTouchIcon
                ? `<span class="ev-badge ev-pass">Có</span>`
                : `<span class="ev-badge ev-warn">Thiếu</span>`
            }
          </div>
          <div class="ev-kv">
            <span>Bộ Công Thương (UI_01.4):</span>
            ${bctBadge}
          </div>
        </div>
        <div class="ev-box">
          <h3>Phân bổ màu sắc (UI_04.4)</h3>
          <div class="ev-kv">
            <span>Tỉ lệ màu trung tính (chuẩn ≥ 60%):</span>
            <strong style="color:${neutralOk ? '#059669' : '#D97706'}">${ev.neutralColorRatio}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.min(100, Math.max(0, ev.neutralColorRatio))}%;background:${neutralOk ? '#059669' : '#D97706'}"></div>
          </div>
          <div class="ev-kv" style="margin-top:8px">
            <span>Số màu chữ chính (chuẩn ≤ 3):</span>
            <strong style="color:${textColorsOk ? '#059669' : '#D97706'}">${ev.textColorCount} màu</strong>
          </div>
        </div>
        <div class="ev-box">
          <h3>Bản quyền Font chữ (UI_01.3)</h3>
          <table class="mini-table">
            <thead>
              <tr>
                <th>Họ Font</th>
                <th>Lượt dùng</th>
                <th>Bản quyền</th>
              </tr>
            </thead>
            <tbody>
              ${fontRows}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}

function renderManualChecklistSection(report: AuditReport): string {
  const semiAutoIssues = report.issues.filter((i) => i.verificationMode === 'semi-auto');

  const manualRows = report.manualChecklist
    .map((item) => {
      const meta = CHECKLIST_GROUP_META[item.checklistGroup];
      return `
        <tr class="manual-item-row" data-manual-code="${item.checklistCode}">
          <td>
            <span class="group-code-pill" style="color:${meta.signalColor};background:${meta.bgTint};border-color:${meta.signalColor}33">${item.checklistCode}</span>
          </td>
          <td>
            <div class="manual-title">${escapeHtml(item.title)}</div>
            <div class="muted-small">${escapeHtml(item.guidance)}</div>
          </td>
          <td>
            <div class="manual-status-group no-print" role="group" aria-label="Trạng thái ${item.checklistCode}">
              <button type="button" class="manual-btn" data-status="pass">Đạt</button>
              <button type="button" class="manual-btn" data-status="fail">Không đạt</button>
              <button type="button" class="manual-btn" data-status="na">N/A</button>
            </div>
            <span class="manual-print-result" data-print-status="pending">Chưa kiểm tra</span>
          </td>
          <td>
            <input type="text" class="manual-note-input no-print" placeholder="Ghi chú QA..." />
            <span class="manual-print-note"></span>
          </td>
        </tr>
      `;
    })
    .join('');

  const semiNote =
    semiAutoIssues.length > 0
      ? `<p class="muted-small" style="margin-top:10px">Ngoài 5 mục thủ công trên, báo cáo có <strong>${semiAutoIssues.length} mục Bán tự động (Semi-auto)</strong> đã được trích xuất bằng chứng ở phần Chi tiết bên dưới để QA duyệt nhanh.</p>`
      : '';

  return `
    <section class="card section-block">
      <div class="section-header">
        <h2>Checklist Thủ công tương tác (Manual QA)</h2>
        <span class="zk-pill" id="manual-progress-badge">Đã kiểm tra 0/${report.manualChecklist.length} mục thủ công</span>
      </div>
      <div class="table-wrap">
        <table class="zk-table manual-table">
          <thead>
            <tr>
              <th style="width:92px">Mã</th>
              <th>Tiêu chí &amp; Hướng dẫn kiểm tra</th>
              <th style="width:210px">Đánh giá QA</th>
              <th style="width:200px">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            ${manualRows}
          </tbody>
        </table>
      </div>
      ${semiNote}
    </section>
  `;
}

function renderIssueCard(issue: AuditIssue, index: number, wcagLevel: string): string {
  const meta = getCategoryMeta(issue.category);
  const groupMeta = CHECKLIST_GROUP_META[issue.checklistGroup];
  const widgetBadge = issue.zkWidgetClass
    ? `<span class="mono-badge zk-badge">${escapeHtml(issue.zkWidgetClass)}</span>`
    : '';
  const modeBadge =
    issue.verificationMode === 'semi-auto'
      ? `<span class="mode-badge mode-semi">Cần QA duyệt</span>`
      : `<span class="mode-badge mode-auto">Tự động</span>`;

  const evidenceBlock =
    issue.evidence && Object.keys(issue.evidence).length > 0
      ? `
        <div class="evidence-line">
          ${Object.entries(issue.evidence)
            .map(
              ([k, v]) =>
                `<span class="ev-chip"><strong>${escapeHtml(k)}:</strong> ${escapeHtml(String(v))}</span>`,
            )
            .join('')}
        </div>
      `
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
    <article class="issue-card" data-category="${issue.category}" data-group="${issue.checklistGroup}" data-search="${escapeHtml(issue.checklistCode + ' ' + issue.checklistGroup + ' ' + (issue.zkWidgetClass ?? '') + ' ' + issue.selector + ' ' + issue.title + ' ' + issue.textSnippet).toLowerCase()}">
      <div class="issue-head">
        <div class="issue-title-group">
          <span class="issue-index">#${index + 1}</span>
          <span class="group-code-pill" style="color:${groupMeta.signalColor};background:${groupMeta.bgTint};border-color:${groupMeta.signalColor}33">${escapeHtml(issue.checklistCode)}</span>
          <span class="cat-badge" style="color:${meta.color};background:${meta.bg};border-color:${meta.color}33">${meta.label}</span>
          ${modeBadge}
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
      ${evidenceBlock}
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

  const circumference = 276.46;
  const dashOffset = Number((circumference * (1 - report.summary.score / 100)).toFixed(2));

  const groupIssueCounts: Record<ChecklistGroup, number> = {
    UI_01: 0,
    UI_02: 0,
    UI_03: 0,
    UI_04: 0,
    UI_05: 0,
    UI_06: 0,
    UI_07: 0,
    UI_08: 0,
  };
  for (const issue of report.issues) {
    groupIssueCounts[issue.checklistGroup]++;
  }

  const groupFilterPills = ALL_CHECKLIST_GROUPS.map((grp) => {
    const count = groupIssueCounts[grp];
    const hasErr = count > 0 ? ' has-issues' : '';
    return `<button type="button" class="filter-btn group-filter-btn${hasErr}" data-filter-group="${grp}">${grp} (${count})</button>`;
  }).join('\n          ');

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
                  <th>Khác</th>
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
                    <td>${row.other}</td>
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
    code, pre, .mono-badge, .mono-prop, .group-code-pill {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .container { max-width: 980px; margin: 0 auto; }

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
    .report-header h1 { margin: 0 0 8px 0; font-size: 20px; font-weight: 700; }
    .meta-line { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12.5px; color: var(--text-secondary); }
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
    }
    .print-btn:hover { background: var(--accent-cobalt-hover); }

    .card {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .exec-grid { display: grid; grid-template-columns: 120px 1fr; gap: 24px; align-items: center; }
    .score-ring-wrap { position: relative; width: 112px; height: 112px; display: flex; align-items: center; justify-content: center; }
    .score-ring-wrap svg { transform: rotate(-90deg); width: 112px; height: 112px; }
    .score-ring-center { position: absolute; text-align: center; }
    .score-num { font-size: 28px; font-weight: 800; line-height: 1; }
    .score-den { font-size: 11px; color: var(--text-secondary); }
    .grade-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
    .grade-pill { display: inline-flex; align-items: center; padding: 4px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 700; }
    .exec-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary); margin: 0 0 6px 0; }
    .exec-text { margin: 0; font-size: 14px; }

    .cat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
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
    .cat-card-label { font-size: 12.5px; font-weight: 600; color: var(--text-secondary); margin-bottom: 6px; }
    .cat-card-value { font-size: 26px; font-weight: 800; line-height: 1.1; }
    .cat-card.wcag .cat-card-value { color: var(--wcag-color); }
    .cat-card.font .cat-card-value { color: var(--font-color); }
    .cat-card.spacing .cat-card-value { color: var(--spacing-color); }
    .cat-card-sub { font-size: 12px; color: var(--text-secondary); margin-top: 4px; }

    .section-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .section-header h2 { margin: 0; font-size: 16px; font-weight: 700; }
    .zk-pill { font-size: 12px; font-weight: 600; color: var(--accent-cobalt); background: #EFF6FF; border: 1px solid #BFDBFE; padding: 3px 10px; border-radius: 999px; }
    .table-wrap { overflow-x: auto; }
    .zk-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .zk-table th, .zk-table td { text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--border-hairline); vertical-align: top; }
    .zk-table th { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-secondary); background: #F8FAFC; }
    .checklist-row { cursor: pointer; }
    .checklist-row:hover { background: #F8FAFC; }
    .prio-pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
    .group-code-pill { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 7px; border-radius: 6px; border: 1px solid transparent; }
    .muted-num { color: #94A3B8; }
    .muted-small { font-size: 12px; color: var(--text-secondary); }

    /* Brand Evidence Grid */
    .evidence-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .ev-box { background: #F8FAFC; border: 1px solid var(--border-hairline); border-radius: 10px; padding: 14px; break-inside: avoid; }
    .ev-box h3 { margin: 0 0 10px 0; font-size: 13px; font-weight: 700; color: var(--text-primary); }
    .ev-kv { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; margin-bottom: 6px; }
    .ev-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .ev-pass { background: var(--pass-bg); color: var(--pass-color); }
    .ev-warn { background: var(--font-bg); color: var(--font-color); }
    .ev-fail { background: var(--wcag-bg); color: var(--wcag-color); }
    .ev-neutral { background: #E2E8F0; color: #475569; }
    .logo-card { display: flex; gap: 10px; align-items: center; margin-bottom: 8px; }
    .logo-thumb { max-width: 72px; max-height: 44px; object-fit: contain; background: #FFFFFF; border: 1px solid var(--border-hairline); border-radius: 6px; padding: 4px; }
    .logo-placeholder { width: 72px; height: 44px; display: flex; align-items: center; justify-content: center; background: #FFFFFF; border: 1px dashed var(--border-hairline); border-radius: 6px; font-size: 10px; color: var(--text-secondary); }
    .ev-flag-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    .progress-track { width: 100%; height: 8px; background: #E2E8F0; border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; border-radius: 999px; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .mini-table th, .mini-table td { text-align: left; padding: 5px 6px; border-bottom: 1px solid var(--border-hairline); }
    .mini-table th { font-size: 11px; color: var(--text-secondary); }

    /* Manual Checklist */
    .manual-title { font-weight: 700; font-size: 13px; margin-bottom: 2px; }
    .manual-status-group { display: flex; gap: 4px; }
    .manual-btn {
      border: 1px solid var(--border-hairline);
      background: #FFFFFF;
      color: var(--text-secondary);
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .manual-btn.selected-pass { background: var(--pass-bg); color: var(--pass-color); border-color: #6EE7B7; }
    .manual-btn.selected-fail { background: var(--wcag-bg); color: var(--wcag-color); border-color: #FCA5A5; }
    .manual-btn.selected-na { background: #E2E8F0; color: #334155; border-color: #CBD5E1; }
    .manual-note-input {
      width: 100%;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 5px 8px;
      font-size: 12px;
      color: var(--text-primary);
    }
    .manual-print-result, .manual-print-note { display: none; font-size: 12px; font-weight: 600; }

    /* Filter Bar */
    .filter-bar { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
    .filter-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .filter-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .filter-btn {
      background: var(--bg-surface);
      border: 1px solid var(--border-hairline);
      color: var(--text-secondary);
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .filter-btn.has-issues { border-color: #93C5FD; color: var(--text-primary); }
    .filter-btn.active { background: var(--accent-cobalt); border-color: var(--accent-cobalt); color: #FFFFFF; }
    .search-input {
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
      padding: 6px 12px;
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
    .issue-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; }
    .issue-title-group { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
    .issue-index { font-size: 12px; font-weight: 700; color: var(--text-secondary); }
    .cat-badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; border: 1px solid transparent; }
    .mode-badge { font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }
    .mode-auto { background: #F1F5F9; color: #334155; }
    .mode-semi { background: #FEF3C7; color: #92400E; }
    .issue-title { margin: 0; font-size: 14.5px; font-weight: 700; }
    .zk-badge { font-size: 11.5px; background: #EFF6FF; color: var(--accent-cobalt); border: 1px solid #BFDBFE; padding: 2px 7px; border-radius: 6px; }
    .mono-prop { font-size: 11.5px; color: var(--text-secondary); background: #F1F5F9; padding: 2px 7px; border-radius: 6px; }
    .issue-msg { margin: 0 0 8px 0; font-size: 13.5px; }
    .issue-meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; }
    .issue-meta code { background: #F1F5F9; padding: 1px 5px; border-radius: 4px; color: var(--text-primary); }
    .evidence-line { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .ev-chip { font-size: 11.5px; background: #F8FAFC; border: 1px solid var(--border-hairline); border-radius: 6px; padding: 2px 7px; color: var(--text-secondary); }

    .swatch-compare { background: #F8FAFC; border: 1px solid var(--border-hairline); border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 6px; }
    .swatch-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; }
    .swatch-label { min-width: 92px; font-weight: 600; color: var(--text-secondary); }
    .swatch-chip { display: inline-flex; align-items: center; gap: 5px; background: #FFFFFF; border: 1px solid var(--border-hairline); padding: 2px 7px; border-radius: 6px; }
    .swatch-dot { width: 14px; height: 14px; border-radius: 3px; border: 1px solid #CBD5E1; display: inline-block; }
    .swatch-on { color: var(--text-secondary); font-size: 12px; }
    .ratio-pill { font-size: 11.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; font-family: 'JetBrains Mono', monospace; }
    .ratio-fail { background: var(--wcag-bg); color: var(--wcag-color); }
    .ratio-pass { background: var(--pass-bg); color: var(--pass-color); }

    .kv-compare { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 13px; margin-bottom: 10px; background: #F8FAFC; border: 1px solid var(--border-hairline); border-radius: 8px; padding: 8px 12px; }
    .kv-compare code { background: #FFFFFF; border: 1px solid var(--border-hairline); padding: 1px 6px; border-radius: 4px; }
    .kv-compare .rec-code { color: var(--pass-color); border-color: #A7F3D0; background: var(--pass-bg); font-weight: 600; }

    .fix-box { border: 1px solid var(--border-hairline); border-radius: 8px; overflow: hidden; }
    .fix-header { background: #F8FAFC; padding: 5px 10px; font-size: 11.5px; font-weight: 600; color: var(--text-secondary); display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-hairline); }
    .copy-btn { background: #FFFFFF; border: 1px solid var(--border-hairline); color: var(--text-primary); border-radius: 5px; padding: 2px 8px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .copy-btn:hover { border-color: var(--accent-cobalt); color: var(--accent-cobalt); }
    .fix-box pre { margin: 0; padding: 10px 12px; background: #0F172A; color: #E2E8F0; font-size: 12px; overflow-x: auto; }

    .empty-pass { background: var(--pass-bg); color: var(--pass-color); border: 1px solid #A7F3D0; border-radius: 10px; padding: 20px; text-align: center; font-size: 14.5px; }
    .muted-note { color: var(--text-secondary); margin: 0; }
    .report-footer { text-align: center; font-size: 12px; color: var(--text-secondary); margin-top: 20px; }

    @media (max-width: 720px) {
      body { padding: 12px; }
      .exec-grid, .cat-grid, .evidence-grid { grid-template-columns: 1fr; }
      .report-header { flex-direction: column; }
    }

    @page { size: A4; margin: 14mm; }
    @media print {
      * {
        print-color-adjust: exact !important;
        -webkit-print-color-adjust: exact !important;
      }
      body { background: #FFFFFF; padding: 0; font-size: 12px; }
      .no-print { display: none !important; }
      .manual-print-result, .manual-print-note { display: inline-block !important; }
      .card, .cat-card, .issue-card, .ev-box, .zk-table tr {
        break-inside: avoid;
        page-break-inside: avoid;
      }
      .report-header, .card, .issue-card { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header class="report-header">
      <div>
        <div class="brand-kicker">UI Audit Studio · Báo cáo Kiểm định Giao diện (UI_01 → UI_08)</div>
        <h1>${escapeHtml(report.pageTitle)}</h1>
        <div class="meta-line">
          <span><strong>Trang:</strong> ${escapeHtml(report.url)}</span>
          <span><strong>Ngày quét:</strong> ${escapeHtml(formatDateVi(report.scannedAt))}</span>
          <span><strong>Loại SP:</strong> ${escapeHtml(getProductTypeLabel(report.config.productType))}</span>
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
        <div class="cat-card-sub">Text &amp; Non-text contrast (UI_04.2)</div>
      </div>
      <div class="cat-card font">
        <div class="cat-card-label">Typography &amp; Font chữ</div>
        <div class="cat-card-value">${report.summary.byCategory.font} lỗi</div>
        <div class="cat-card-sub">${report.summary.fontUsage.length} họ font đang sử dụng (UI_05)</div>
      </div>
      <div class="cat-card spacing">
        <div class="cat-card-label">Khoảng cách lệch hệ lưới</div>
        <div class="cat-card-value">${report.summary.byCategory.spacing} lỗi</div>
        <div class="cat-card-sub">Hệ lưới chuẩn ${report.config.spacingBaseUnit}px (UI_03.4)</div>
      </div>
    </section>

    ${renderChecklistSummarySection(report)}
    ${renderBrandEvidenceSection(report)}
    ${zkTableHtml}
    ${renderManualChecklistSection(report)}

    <section id="issues-section">
      <div class="section-header">
        <h2>Chi tiết các điểm cần khắc phục (<span id="visible-count">${report.issues.length}</span>/${report.issues.length})</h2>
      </div>
      <div class="filter-bar no-print">
        <div class="filter-row">
          <div class="filter-pills" role="tablist" aria-label="Lọc theo loại lỗi">
            <button type="button" class="filter-btn cat-filter-btn active" data-filter="all">Tất cả (${report.issues.length})</button>
            <button type="button" class="filter-btn cat-filter-btn" data-filter="wcag">WCAG (${report.summary.byCategory.wcag})</button>
            <button type="button" class="filter-btn cat-filter-btn" data-filter="font">Font (${report.summary.byCategory.font})</button>
            <button type="button" class="filter-btn cat-filter-btn" data-filter="spacing">Spacing (${report.summary.byCategory.spacing})</button>
          </div>
          <input type="search" id="issue-search" class="search-input" placeholder="Tìm UI_05, .z-*, selector..." />
        </div>
        <div class="filter-pills" role="tablist" aria-label="Lọc theo nhóm UI_01 đến UI_08">
          <button type="button" class="filter-btn group-filter-btn active" data-filter-group="all">Tất cả nhóm</button>
          ${groupFilterPills}
        </div>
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
      var activeCat = 'all';
      var activeGroup = 'all';
      var catButtons = document.querySelectorAll('.cat-filter-btn');
      var groupButtons = document.querySelectorAll('.group-filter-btn');
      var checklistRows = document.querySelectorAll('.checklist-row');
      var searchInput = document.getElementById('issue-search');
      var cards = document.querySelectorAll('.issue-card');
      var countEl = document.getElementById('visible-count');

      function applyFilters() {
        var query = (searchInput && searchInput.value ? searchInput.value : '').trim().toLowerCase();
        var visible = 0;
        for (var i = 0; i < cards.length; i++) {
          var card = cards[i];
          var cat = card.getAttribute('data-category');
          var grp = card.getAttribute('data-group');
          var haystack = card.getAttribute('data-search') || '';
          var matchCat = activeCat === 'all' || cat === activeCat;
          var matchGrp = activeGroup === 'all' || grp === activeGroup;
          var matchQuery = !query || haystack.indexOf(query) !== -1;
          if (matchCat && matchGrp && matchQuery) {
            card.style.display = '';
            visible++;
          } else {
            card.style.display = 'none';
          }
        }
        if (countEl) countEl.textContent = String(visible);
      }

      function setGroupFilter(grp) {
        activeGroup = grp || 'all';
        for (var j = 0; j < groupButtons.length; j++) {
          var b = groupButtons[j];
          if ((b.getAttribute('data-filter-group') || 'all') === activeGroup) {
            b.classList.add('active');
          } else {
            b.classList.remove('active');
          }
        }
        applyFilters();
      }

      for (var i = 0; i < catButtons.length; i++) {
        catButtons[i].addEventListener('click', function (e) {
          var btn = e.currentTarget;
          activeCat = btn.getAttribute('data-filter') || 'all';
          for (var j = 0; j < catButtons.length; j++) {
            catButtons[j].classList.remove('active');
          }
          btn.classList.add('active');
          applyFilters();
        });
      }

      for (var g = 0; g < groupButtons.length; g++) {
        groupButtons[g].addEventListener('click', function (e) {
          setGroupFilter(e.currentTarget.getAttribute('data-filter-group') || 'all');
        });
      }

      for (var r = 0; r < checklistRows.length; r++) {
        checklistRows[r].addEventListener('click', function (e) {
          var grp = e.currentTarget.getAttribute('data-group-jump') || 'all';
          setGroupFilter(grp);
          var target = document.getElementById('issues-section');
          if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth' });
        });
      }

      if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
      }

      // Interactive Manual Checklist
      var manualRows = document.querySelectorAll('.manual-item-row');
      var progressBadge = document.getElementById('manual-progress-badge');
      function updateManualProgress() {
        var checked = 0;
        for (var m = 0; m < manualRows.length; m++) {
          var st = manualRows[m].getAttribute('data-checked-status');
          if (st) checked++;
        }
        if (progressBadge) {
          progressBadge.textContent = 'Đã kiểm tra ' + checked + '/' + manualRows.length + ' mục thủ công';
        }
      }

      for (var m = 0; m < manualRows.length; m++) {
        (function (row) {
          var btns = row.querySelectorAll('.manual-btn');
          var printRes = row.querySelector('.manual-print-result');
          var noteInput = row.querySelector('.manual-note-input');
          var printNote = row.querySelector('.manual-print-note');

          for (var b = 0; b < btns.length; b++) {
            btns[b].addEventListener('click', function (e) {
              var btn = e.currentTarget;
              var status = btn.getAttribute('data-status');
              for (var x = 0; x < btns.length; x++) {
                btns[x].classList.remove('selected-pass', 'selected-fail', 'selected-na');
              }
              btn.classList.add('selected-' + status);
              row.setAttribute('data-checked-status', status);
              if (printRes) {
                printRes.textContent = status === 'pass' ? 'Đạt' : status === 'fail' ? 'Không đạt' : 'N/A';
              }
              updateManualProgress();
            });
          }

          if (noteInput && printNote) {
            noteInput.addEventListener('input', function () {
              printNote.textContent = noteInput.value;
            });
          }
        })(manualRows[m]);
      }

      // Copy buttons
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
