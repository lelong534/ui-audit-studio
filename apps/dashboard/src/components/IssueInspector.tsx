import React, { useMemo, useState } from 'react';
import type { AuditIssue, AuditReport, IssueCategory } from '@ui-audit/core';
import { ArrowRight, CheckCircle2, Copy, Search } from 'lucide-react';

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

  const filteredIssues = useMemo(() => {
    if (!report) return [];
    const q = searchTerm.trim().toLowerCase();
    return report.issues.filter((issue) => {
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (zkFilter !== 'all' && issue.zkWidgetClass !== zkFilter) return false;
      if (q) {
        const hay = `${issue.title} ${issue.message} ${issue.selector} ${issue.zkWidgetClass ?? ''} ${issue.textSnippet}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report, categoryFilter, zkFilter, searchTerm]);

  const score = report?.summary.score ?? 0;
  const grade = report?.summary.grade ?? 'F';
  const scoreDelta =
    fixApplied && baselineScore !== null && !isImportedMode ? score - baselineScore : null;

  const toggleCategoryChip = (cat: IssueCategory) => {
    setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
  };

  return (
    <aside className="inspector-col">
      {/* Score & Fix Toggle Card */}
      <div className="card score-summary-card">
        <div className="score-header-row">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>
              Điểm Sức khỏe Giao diện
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
              <strong className="tabular">{report?.summary.totalIssues ?? 0}</strong> lỗi phát hiện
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
                  ? 'Đã áp dụng chuẩn hóa Font, WCAG & Spacing lên Sandbox'
                  : 'Bật để kiểm chứng điểm tăng tức thì lên 95+'}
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

        {/* Quick Metric Counters */}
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

      {/* Issue Inspector List Card */}
      <div className="card">
        <div className="filter-panel">
          <div className="pill-row">
            <button
              type="button"
              className={`filter-pill ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setCategoryFilter('all')}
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
                placeholder="Tìm selector, widget, nội dung..."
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
                ? 'Toàn bộ kiểm tra Font, độ tương phản WCAG và hệ lưới Spacing đều đạt yêu cầu.'
                : 'Thử chọn lại bộ lọc "Tất cả" hoặc xóa từ khóa tìm kiếm.'}
            </p>
          </div>
        ) : (
          <div className="issue-list">
            {filteredIssues.map((issue: AuditIssue) => {
              const isSelected = issue.id === selectedIssueId;
              return (
                <article
                  key={issue.id}
                  className={`issue-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectIssue(issue.id)}
                >
                  <div className="issue-card-top">
                    <span className={`cat-badge cat-${issue.category}`}>
                      {CATEGORY_META[issue.category].short}
                    </span>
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
