import React, { useMemo, useState } from 'react';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  type AuditIssue,
  type AuditReport,
  type ChecklistGroup,
  type ChecklistGroupSummary,
  type IssueCategory,
} from '@ui-audit/core';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  FilterX,
  Search,
  ShieldCheck,
} from 'lucide-react';

interface IssueInspectorProps {
  report: AuditReport | null;
  baselineScore: number | null;
  fixApplied: boolean;
  onToggleFix: () => void;
  selectedIssueId: string | null;
  onSelectIssue: (issueId: string) => void;
  onCopySnippet: (snippet: string, label: string) => void;
  isImportedMode: boolean;
}

const CATEGORY_META: Record<IssueCategory, { label: string; short: string; color: string }> = {
  wcag: { label: 'Tương phản WCAG', short: 'WCAG', color: '#dc2626' },
  font: { label: 'Sai lệch Font', short: 'Font', color: '#d97706' },
  spacing: { label: 'Lệch Spacing', short: 'Spacing', color: '#4f46e5' },
  brand: { label: 'Thương hiệu', short: 'Brand', color: '#1d4ed8' },
  style: { label: 'Phong cách', short: 'Style', color: '#7c3aed' },
  layout: { label: 'Bố cục', short: 'Layout', color: '#4f46e5' },
  color: { label: 'Màu sắc', short: 'Color', color: '#dc2626' },
  consistency: { label: 'Nhất quán', short: 'Nhất quán', color: '#0284c7' },
  hierarchy: { label: 'Phân cấp', short: 'Phân cấp', color: '#0d9488' },
  familiarity: { label: 'Quen thuộc', short: 'Quen thuộc', color: '#475569' },
};

const STATUS_DOT_COLOR: Record<ChecklistGroupSummary['status'], string> = {
  pass: '#059669',
  fail: '#dc2626',
  review: '#d97706',
  manual: '#64748b',
};

const STATUS_LABEL: Record<ChecklistGroupSummary['status'], string> = {
  pass: 'Đạt',
  fail: 'Cần sửa',
  review: 'Cần QA duyệt',
  manual: 'Thủ công',
};

export const IssueInspector: React.FC<IssueInspectorProps> = ({
  report,
  baselineScore,
  fixApplied,
  onToggleFix,
  selectedIssueId,
  onSelectIssue,
  onCopySnippet,
  isImportedMode,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [groupFilter, setGroupFilter] = useState<'all' | ChecklistGroup>('all');
  const [zkFilter, setZkFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const zkWidgets = useMemo(() => {
    if (!report) return [];
    const set = new Set<string>();
    for (const issue of report.issues) {
      if (issue.zkWidgetClass) set.add(issue.zkWidgetClass);
    }
    return Array.from(set).sort();
  }, [report]);

  const checklistSummaryMap = useMemo(() => {
    const map = new Map<ChecklistGroup, ChecklistGroupSummary>();
    if (report?.summary.checklistSummary) {
      for (const item of report.summary.checklistSummary) {
        map.set(item.group, item);
      }
    }
    return map;
  }, [report]);

  const filteredIssues = useMemo(() => {
    if (!report) return [];
    const q = searchTerm.trim().toLowerCase();
    return report.issues.filter((issue) => {
      if (groupFilter !== 'all' && issue.checklistGroup !== groupFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (zkFilter !== 'all' && issue.zkWidgetClass !== zkFilter) return false;
      if (q) {
        const hay =
          `${issue.checklistCode} ${issue.checklistGroup} ${issue.title} ${issue.message} ${issue.selector} ${issue.zkWidgetClass ?? ''} ${issue.textSnippet}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report, groupFilter, categoryFilter, zkFilter, searchTerm]);

  const score = report?.summary.score ?? 0;
  const grade = report?.summary.grade ?? 'F';
  const scoreDelta =
    fixApplied && baselineScore !== null && !isImportedMode ? score - baselineScore : null;

  const toggleCategoryChip = (cat: IssueCategory) => {
    setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
  };

  const toggleGroupTile = (group: ChecklistGroup) => {
    setGroupFilter((prev) => (prev === group ? 'all' : group));
  };

  // Brand evidence metrics
  const brandEvidence = report?.brandEvidence;
  const paidFonts = useMemo(() => {
    if (!brandEvidence) return [];
    return (brandEvidence.fontLicenses ?? brandEvidence.detectedFonts ?? []).filter(
      (f) => f.licenseStatus === 'paid-warning',
    );
  }, [brandEvidence]);

  const neutralRatio = Math.round(brandEvidence?.neutralColorRatio ?? 0);
  const textColorCount = brandEvidence?.textColorCount ?? 0;
  const hasLogo = Boolean(brandEvidence?.logo || (brandEvidence?.logos?.length ?? 0) > 0);
  const logoIssue = Boolean(brandEvidence?.logo?.distorted || brandEvidence?.logo?.blurry);
  const faviconValid = Boolean(brandEvidence?.favicon?.valid);

  return (
    <aside className="inspector-col">
      {/* Score & Fix Toggle Card */}
      <div className="card score-summary-card">
        <div className="score-header-row">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>
              Điểm Sức khỏe Giao diện (UI_01 → UI_08)
            </div>
            <div className="score-big-wrap">
              <span className="score-big tabular">{score}</span>
              <span className="score-denom">/ 100</span>
              {scoreDelta !== null && scoreDelta > 0 && (
                <span className="score-delta-badge">
                  {baselineScore} → {score} (+{scoreDelta})
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
              Đã quét <strong className="tabular">{report?.summary.totalElementsScanned ?? 0}</strong> phần tử ·{' '}
              <strong className="tabular">{report?.summary.totalIssues ?? 0}</strong> mục phát hiện
            </div>
          </div>

          <div className={`grade-badge grade-${grade}`} title={`Xếp loại ${grade}`}>
            {grade}
          </div>
        </div>

        {/* Toggle ZK 7 Override Fix */}
        {!isImportedMode && (
          <div className={`fix-toggle-box ${fixApplied ? 'active' : ''}`}>
            <div>
              <p className="fix-toggle-title">Áp dụng ZK 7 Override Fix</p>
              <p className="fix-toggle-desc">
                {fixApplied
                  ? 'Đã chuẩn hóa Font, WCAG, Spacing, Control ≥32px & CTA'
                  : 'Bật để kiểm chứng điểm nhảy tức thì từ <70 lên 90+'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={fixApplied}
              aria-label="Áp dụng ZK 7 Override Fix"
              className={`switch-btn ${fixApplied ? 'checked' : ''}`}
              onClick={onToggleFix}
            >
              <span className="switch-thumb" />
            </button>
          </div>
        )}

        {/* Quick Metric Counters (Sprint 1 Core Signals) */}
        <div className="metric-grid">
          {(['wcag', 'font', 'spacing'] as IssueCategory[]).map((cat) => {
            const count = report?.summary.byCategory[cat] ?? 0;
            const isActive = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                className={`metric-chip ${isActive ? `active-${cat}` : ''}`}
                onClick={() => toggleCategoryChip(cat)}
              >
                <div className="metric-label">
                  <span
                    className="metric-dot"
                    style={{ backgroundColor: CATEGORY_META[cat].color }}
                  />
                  {CATEGORY_META[cat].short}
                </div>
                <div className="metric-value tabular">{count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Checklist Matrix (UI_01 -> UI_08) */}
      <div className="card checklist-matrix-card">
        <div className="checklist-matrix-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="checklist-matrix-title">Ma trận Checklist UI_01 → UI_08</span>
          </div>
          {groupFilter !== 'all' && (
            <button
              type="button"
              className="btn-clear-filter"
              onClick={() => setGroupFilter('all')}
            >
              <FilterX size={12} />
              Bỏ lọc {groupFilter}
            </button>
          )}
        </div>

        <div className="checklist-matrix-grid">
          {ALL_CHECKLIST_GROUPS.map((group) => {
            const meta = CHECKLIST_GROUP_META[group];
            const summary = checklistSummaryMap.get(group);
            const issueCount = (summary?.autoIssues ?? 0) + (summary?.semiAutoIssues ?? 0);
            const status = summary?.status ?? 'pass';
            const dotColor = STATUS_DOT_COLOR[status];
            const isActive = groupFilter === group;

            return (
              <button
                key={group}
                type="button"
                className={`checklist-tile ${isActive ? 'active' : ''}`}
                style={
                  isActive
                    ? {
                        borderColor: meta.signalColor,
                        backgroundColor: meta.bgTint,
                        boxShadow: `0 0 0 1px ${meta.signalColor}`,
                      }
                    : undefined
                }
                onClick={() => toggleGroupTile(group)}
                title={`${group} — ${meta.label} (${STATUS_LABEL[status]} · ${issueCount} mục)`}
              >
                <div className="checklist-tile-top">
                  <span
                    className="checklist-tile-code mono"
                    style={{ color: isActive ? meta.signalColor : '#0f172a' }}
                  >
                    {group}
                  </span>
                  <span
                    className="checklist-tile-dot"
                    style={{ backgroundColor: dotColor }}
                    title={STATUS_LABEL[status]}
                  />
                </div>
                <div className="checklist-tile-name">{meta.shortLabel}</div>
                <div className="checklist-tile-foot">
                  <span
                    className="checklist-tile-count tabular mono"
                    style={{
                      color: issueCount > 0 ? meta.signalColor : '#059669',
                    }}
                  >
                    {issueCount > 0 ? `${issueCount} mục` : 'Đạt'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Brand Evidence Summary Strip */}
      {brandEvidence && (
        <div className="card brand-evidence-card">
          <div className="brand-evidence-header">
            <ShieldCheck size={14} color="#1d4ed8" />
            <span>Bằng chứng Thương hiệu &amp; Màu sắc</span>
          </div>
          <div className="brand-evidence-grid">
            <div className="be-item">
              <span className="be-label">Bản quyền Font</span>
              <span
                className={`be-value ${paidFonts.length > 0 ? 'be-warn' : 'be-ok'}`}
                title={
                  paidFonts.length > 0
                    ? `Cảnh báo: ${paidFonts.map((f) => f.family).join(', ')}`
                    : 'Tất cả font đang dùng thuộc nhóm miễn phí thương mại'
                }
              >
                {paidFonts.length > 0 ? (
                  <>
                    <AlertTriangle size={11} />
                    {paidFonts.length} cảnh báo
                  </>
                ) : (
                  'Miễn phí ✓'
                )}
              </span>
            </div>

            <div className="be-item">
              <span className="be-label">Màu trung tính</span>
              <span
                className={`be-value tabular mono ${neutralRatio >= 60 ? 'be-ok' : 'be-warn'}`}
                title="Chuẩn UI_04.4: >= 60% màu trung tính"
              >
                {neutralRatio}%
              </span>
            </div>

            <div className="be-item">
              <span className="be-label">Số màu chữ</span>
              <span
                className={`be-value tabular mono ${textColorCount <= 3 ? 'be-ok' : 'be-warn'}`}
                title="Chuẩn UI_04.4: tối đa 3 màu chữ chính"
              >
                {textColorCount}/3
              </span>
            </div>

            <div className="be-item">
              <span className="be-label">Logo / Favicon</span>
              <span
                className={`be-value ${faviconValid && !logoIssue ? 'be-ok' : 'be-warn'}`}
                title={`Logo: ${hasLogo ? (logoIssue ? 'Méo/Mờ' : 'Hợp lệ') : 'Không có trong Sandbox'} · Favicon: ${faviconValid ? 'Có' : 'Thiếu'}`}
              >
                {hasLogo ? (logoIssue ? 'Logo lỗi' : 'Logo ✓') : 'Logo —'} ·{' '}
                {faviconValid ? 'Icon ✓' : 'Thiếu'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Issue Inspector List Card */}
      <div className="card">
        <div className="filter-panel">
          <div className="pill-row">
            <button
              type="button"
              className={`filter-pill ${categoryFilter === 'all' && groupFilter === 'all' ? 'active' : ''}`}
              onClick={() => {
                setCategoryFilter('all');
                setGroupFilter('all');
              }}
            >
              Tất cả ({report?.summary.totalIssues ?? 0})
            </button>
            {(['wcag', 'font', 'spacing'] as IssueCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {CATEGORY_META[cat].short} ({report?.summary.byCategory[cat] ?? 0})
              </button>
            ))}
          </div>

          <div className="filter-controls">
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                color="#64748b"
                style={{ position: 'absolute', left: 9, top: 10, pointerEvents: 'none' }}
              />
              <input
                type="text"
                className="input-field"
                style={{ paddingLeft: 28 }}
                placeholder="Tìm UI_05, selector, .z-*..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="select-field mono"
              value={zkFilter}
              onChange={(e) => setZkFilter(e.target.value)}
              aria-label="Lọc theo ZK Widget"
            >
              <option value="all">Mọi .z-*</option>
              {zkWidgets.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="empty-pass-box">
            <CheckCircle2 size={28} color="#059669" style={{ margin: '0 auto' }} />
            <p className="empty-pass-title">
              {report && report.summary.totalIssues === 0
                ? 'Tuyệt vời! Giao diện đạt chuẩn'
                : 'Không có lỗi khớp bộ lọc'}
            </p>
            <p className="empty-pass-desc">
              {report && report.summary.totalIssues === 0
                ? 'Toàn bộ kiểm tra UI_01 → UI_08 đều đạt yêu cầu.'
                : 'Thử bấm "Tất cả" hoặc bỏ lọc nhóm checklist để xem toàn bộ.'}
            </p>
          </div>
        ) : (
          <div className="issue-list">
            {filteredIssues.map((issue: AuditIssue) => {
              const isSelected = issue.id === selectedIssueId;
              const groupMeta = CHECKLIST_GROUP_META[issue.checklistGroup];
              return (
                <article
                  key={issue.id}
                  className={`issue-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectIssue(issue.id)}
                >
                  <div className="issue-card-top">
                    <div className="issue-badges-left">
                      <span
                        className="code-badge mono"
                        style={{
                          color: groupMeta.signalColor,
                          backgroundColor: groupMeta.bgTint,
                          borderColor: `${groupMeta.signalColor}40`,
                        }}
                        title={`${issue.checklistGroup} — ${groupMeta.label}`}
                      >
                        {issue.checklistCode}
                      </span>

                      {issue.verificationMode === 'semi-auto' && (
                        <span className="qa-review-pill">
                          <Eye size={10} />
                          Cần QA duyệt
                        </span>
                      )}
                    </div>

                    {issue.zkWidgetClass && <span className="zk-tag">{issue.zkWidgetClass}</span>}
                  </div>

                  <h3 className="issue-title">{issue.title}</h3>
                  <p className="issue-message">{issue.message}</p>

                  {issue.contrast ? (
                    <div className="issue-diff-row">
                      <span className="swatch-pair">
                        <span
                          className="swatch-box"
                          style={{ backgroundColor: issue.contrast.foreground }}
                          title={`Màu chữ hiện tại: ${issue.contrast.foreground}`}
                        />
                        <span>{issue.contrast.foreground}</span>
                        <span style={{ color: '#dc2626', fontWeight: 700 }}>
                          ({issue.contrast.ratio.toFixed(2)}:1)
                        </span>
                      </span>
                      <ArrowRight size={12} color="#64748b" />
                      <span className="swatch-pair">
                        <span
                          className="swatch-box"
                          style={{ backgroundColor: issue.contrast.suggestedForeground }}
                          title={`Màu gợi ý: ${issue.contrast.suggestedForeground}`}
                        />
                        <span>{issue.contrast.suggestedForeground}</span>
                        <span style={{ color: '#059669', fontWeight: 700 }}>
                          ({issue.contrast.suggestedRatio.toFixed(2)}:1)
                        </span>
                      </span>
                    </div>
                  ) : (
                    <div className="issue-diff-row">
                      <span style={{ color: '#dc2626' }}>{issue.currentValue}</span>
                      <ArrowRight size={12} color="#64748b" />
                      <span style={{ color: '#059669', fontWeight: 700 }}>
                        {issue.recommendedValue}
                      </span>
                    </div>
                  )}

                  <div className="issue-card-footer">
                    <span className="issue-selector-text" title={issue.selector}>
                      {issue.selector}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopySnippet(issue.fixSnippet, 'Đã sao chép CSS sửa lỗi');
                      }}
                    >
                      <Copy size={12} />
                      Sao chép CSS
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
