import React, { useMemo, useState } from 'react';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  normalizePageUrl,
  type AuditIssue,
  type AuditReport,
  type ChecklistGroup,
  type ChecklistGroupSummary,
  type CrossPageIssue,
  type IssueCategory,
  type MultiPageAuditReport,
} from '@ui-audit/core';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  FilterX,
  GitCompareArrows,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

interface IssueInspectorProps {
  multiReport: MultiPageAuditReport | null;
  activeView: 'all' | string;
  onSelectView: (view: 'all' | string) => void;
  onRemovePage: (url: string) => void;
  onNewSession: () => void;
  baselineScore: number | null;
  fixApplied: boolean;
  onToggleFix: () => void;
  selectedIssueId: string | null;
  onSelectIssue: (issueId: string, pageUrl?: string) => void;
  onCopySnippet: (snippet: string, label: string) => void;
  isImportedMode: boolean;
}

interface TaggedIssue {
  issue: AuditIssue;
  pageTitle: string;
  pageUrl: string;
  uniqueKey: string;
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
  multiReport,
  activeView,
  onSelectView,
  onRemovePage,
  onNewSession,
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

  const pages = multiReport?.pages ?? [];
  const isAggregatedView = activeView === 'all' && pages.length > 1;

  const focusedPage: AuditReport | null = useMemo(() => {
    if (pages.length === 0) return null;
    if (isAggregatedView) return null;
    if (activeView === 'all') return pages[0];
    return pages.find((p) => normalizePageUrl(p.url) === activeView) ?? pages[0];
  }, [pages, isAggregatedView, activeView]);

  const allTaggedIssues: TaggedIssue[] = useMemo(() => {
    if (isAggregatedView && multiReport) {
      const list: TaggedIssue[] = [];
      for (const page of multiReport.pages) {
        const normUrl = normalizePageUrl(page.url);
        for (const issue of page.issues) {
          list.push({
            issue,
            pageTitle: page.pageTitle,
            pageUrl: normUrl,
            uniqueKey: `${normUrl}::${issue.id}`,
          });
        }
      }
      return list;
    }
    if (focusedPage) {
      const normUrl = normalizePageUrl(focusedPage.url);
      return focusedPage.issues.map((issue) => ({
        issue,
        pageTitle: focusedPage.pageTitle,
        pageUrl: normUrl,
        uniqueKey: `${normUrl}::${issue.id}`,
      }));
    }
    return [];
  }, [isAggregatedView, multiReport, focusedPage]);

  const zkWidgets = useMemo(() => {
    const set = new Set<string>();
    for (const item of allTaggedIssues) {
      if (item.issue.zkWidgetClass) set.add(item.issue.zkWidgetClass);
    }
    return Array.from(set).sort();
  }, [allTaggedIssues]);

  const checklistSummaryMap = useMemo(() => {
    const map = new Map<ChecklistGroup, ChecklistGroupSummary>();
    const list = isAggregatedView
      ? multiReport?.summary.checklistSummary
      : focusedPage?.summary.checklistSummary;
    if (list) {
      for (const item of list) {
        map.set(item.group, item);
      }
    }
    return map;
  }, [isAggregatedView, multiReport, focusedPage]);

  const filteredIssues = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allTaggedIssues.filter(({ issue, pageTitle }) => {
      if (groupFilter !== 'all' && issue.checklistGroup !== groupFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (zkFilter !== 'all' && issue.zkWidgetClass !== zkFilter) return false;
      if (q) {
        const hay =
          `${issue.checklistCode} ${issue.checklistGroup} ${issue.title} ${issue.message} ${issue.selector} ${issue.zkWidgetClass ?? ''} ${issue.textSnippet} ${pageTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allTaggedIssues, groupFilter, categoryFilter, zkFilter, searchTerm]);

  const score = isAggregatedView
    ? (multiReport?.summary.averageScore ?? 0)
    : (focusedPage?.summary.score ?? 0);
  const grade = isAggregatedView
    ? (multiReport?.summary.grade ?? 'F')
    : (focusedPage?.summary.grade ?? 'F');
  const totalIssuesCount = isAggregatedView
    ? (multiReport?.summary.totalIssues ?? 0)
    : (focusedPage?.summary.totalIssues ?? 0);
  const byCategoryCounts = isAggregatedView
    ? multiReport?.summary.byCategory
    : focusedPage?.summary.byCategory;
  const totalElementsScanned = isAggregatedView
    ? pages.reduce((acc, p) => acc + p.summary.totalElementsScanned, 0)
    : (focusedPage?.summary.totalElementsScanned ?? 0);

  const scoreDelta =
    fixApplied && baselineScore !== null && !isImportedMode ? score - baselineScore : null;

  const toggleCategoryChip = (cat: IssueCategory) => {
    setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
  };

  const toggleGroupTile = (group: ChecklistGroup) => {
    setGroupFilter((prev) => (prev === group ? 'all' : group));
  };

  // Brand evidence metrics (from focused page or primary page in session)
  const brandEvidence = focusedPage?.brandEvidence ?? pages[0]?.brandEvidence;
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

  const crossPageIssues: CrossPageIssue[] = multiReport?.crossPageIssues ?? [];

  return (
    <aside className="inspector-col">
      {/* Score & Fix Toggle Card */}
      <div className="card score-summary-card">
        <div className="score-header-row">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>
              {isAggregatedView
                ? `Điểm TB Toàn phiên (${pages.length} trang)`
                : 'Điểm Sức khỏe Giao diện (UI_01 → UI_08)'}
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
              Đã quét <strong className="tabular">{totalElementsScanned}</strong> phần tử ·{' '}
              <strong className="tabular">{totalIssuesCount}</strong> mục phát hiện
              {crossPageIssues.length > 0 && (
                <>
                  {' '}
                  ·{' '}
                  <strong style={{ color: '#0284c7' }}>
                    {crossPageIssues.length} đối chiếu chéo
                  </strong>
                </>
              )}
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
                  ? 'Đã đồng bộ Header 56px, Sidebar, Font, Màu & WCAG cả 3 trang'
                  : 'Bật để kiểm chứng điểm nhảy <70 → 90+ & xóa lỗi UI_06.3'}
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
            const count = byCategoryCounts?.[cat] ?? 0;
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

      {/* Multi-Page Session Per-Page Breakdown Card */}
      {multiReport && pages.length > 0 && (
        <div className="card session-pages-card">
          <div className="session-pages-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} color="#1d4ed8" />
              <span className="checklist-matrix-title">
                Phiên đa trang ({pages.length} trang)
              </span>
            </div>
            <button
              type="button"
              className="btn-clear-filter"
              onClick={onNewSession}
              title="Xóa phiên hiện tại và bắt đầu phiên kiểm định mới"
            >
              <RotateCcw size={11} />
              Phiên mới
            </button>
          </div>

          <div className="session-page-list">
            {pages.length > 1 && (
              <button
                type="button"
                className={`session-page-row ${isAggregatedView ? 'active' : ''}`}
                onClick={() => onSelectView('all')}
              >
                <div className="session-page-row-main">
                  <span className="session-page-name">
                    Tổng hợp ({pages.length} trang)
                  </span>
                  <span className="session-page-sub">
                    {crossPageIssues.length > 0
                      ? `${crossPageIssues.length} lỗi đối chiếu chéo UI_06.3/06.1/01.1`
                      : 'Đồng nhất giữa các trang'}
                  </span>
                </div>
                <div className="session-page-row-meta">
                  <span className={`mini-grade grade-${multiReport.summary.grade}`}>
                    {multiReport.summary.averageScore}
                  </span>
                  <span className="session-issue-count mono tabular">
                    {multiReport.summary.totalIssues} mục
                  </span>
                </div>
              </button>
            )}

            {multiReport.summary.perPageStats.map((stat) => {
              const normUrl = normalizePageUrl(stat.url);
              const isSelected = !isAggregatedView && focusedPage && normalizePageUrl(focusedPage.url) === normUrl;
              return (
                <div
                  key={normUrl}
                  className={`session-page-row ${isSelected ? 'active' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectView(normUrl)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectView(normUrl);
                    }
                  }}
                  title={stat.url}
                >
                  <div className="session-page-row-main">
                    <span className="session-page-name">{stat.title}</span>
                    <span className="session-page-sub mono">{stat.url.replace(/^https?:\/\/[^/]+/, '') || stat.url}</span>
                  </div>
                  <div className="session-page-row-meta">
                    {stat.isZk7 && <span className="mini-zk-pill mono">ZK7</span>}
                    <span className={`mini-grade grade-${stat.grade}`}>{stat.score}</span>
                    <span className="session-issue-count mono tabular">{stat.totalIssues}</span>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        className="session-remove-btn"
                        aria-label={`Xóa trang ${stat.title}`}
                        title={`Xóa "${stat.title}" khỏi phiên`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemovePage(normUrl);
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cross-Page Consistency Card (UI_06.3 / UI_06.1 / UI_01.1) */}
      {multiReport && crossPageIssues.length > 0 && (
        <div className="card cross-page-card">
          <div className="cross-page-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GitCompareArrows size={15} color="#0284c7" />
              <span className="cross-page-title">
                Đối chiếu chéo giữa các trang ({crossPageIssues.length})
              </span>
            </div>
            <span className="cross-page-pill mono">UI_06.3 · UI_06.1 · UI_01.1</span>
          </div>

          <div className="cross-page-list">
            {crossPageIssues.map((ci) => {
              const isErr = ci.severity === 'error';
              return (
                <div
                  key={ci.id}
                  className={`cross-issue-item ${isErr ? 'sev-error' : 'sev-warning'}`}
                >
                  <div className="cross-issue-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        className="code-badge mono"
                        style={{
                          color: isErr ? '#dc2626' : '#0284c7',
                          backgroundColor: isErr ? '#fef2f2' : '#f0f9ff',
                          borderColor: isErr ? '#fecaca' : '#bae6fd',
                        }}
                      >
                        {ci.checklistCode}
                      </span>
                      {ci.region && <span className="zk-tag">{ci.region}</span>}
                    </div>
                    <span className={`cross-sev-tag ${isErr ? 'err' : 'warn'}`}>
                      {isErr ? 'Nghiêm trọng' : 'Cảnh báo'}
                    </span>
                  </div>

                  <div className="cross-issue-title">{ci.title}</div>
                  <p className="cross-issue-msg">{ci.message}</p>

                  <div className="cross-compare-box mono">
                    <div>
                      <span style={{ color: '#059669', fontWeight: 700 }}>Chuẩn:</span>{' '}
                      {ci.expected}
                    </div>
                    <div>
                      <span style={{ color: '#dc2626', fontWeight: 700 }}>Lệch:</span>{' '}
                      {ci.actual}
                    </div>
                  </div>

                  <div className="cross-affected-list">
                    {ci.affectedPages.map((ap, idx) => (
                      <button
                        key={`${ap.url}-${idx}`}
                        type="button"
                        className="cross-affected-chip"
                        onClick={() => onSelectView(normalizePageUrl(ap.url))}
                        title={`Chuyển sang xem trang ${ap.title}`}
                      >
                        <strong>{ap.title}:</strong> {ap.detail}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
              Tất cả ({allTaggedIssues.length})
            </button>
            {(['wcag', 'font', 'spacing'] as IssueCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {CATEGORY_META[cat].short} ({byCategoryCounts?.[cat] ?? 0})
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
                placeholder="Tìm UI_05, trang, .z-*..."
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
              {allTaggedIssues.length === 0
                ? 'Tuyệt vời! Giao diện đạt chuẩn'
                : 'Không có lỗi khớp bộ lọc'}
            </p>
            <p className="empty-pass-desc">
              {allTaggedIssues.length === 0
                ? 'Toàn bộ kiểm tra UI_01 → UI_08 đều đạt yêu cầu.'
                : 'Thử bấm "Tất cả" hoặc bỏ lọc nhóm checklist để xem toàn bộ.'}
            </p>
          </div>
        ) : (
          <div className="issue-list">
            {filteredIssues.map(({ issue, pageTitle, pageUrl, uniqueKey }) => {
              const isSelected = issue.id === selectedIssueId;
              const groupMeta = CHECKLIST_GROUP_META[issue.checklistGroup];
              return (
                <article
                  key={uniqueKey}
                  className={`issue-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectIssue(issue.id, pageUrl)}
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

                      {isAggregatedView && (
                        <span className="page-origin-pill" title={pageUrl}>
                          {pageTitle}
                        </span>
                      )}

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
