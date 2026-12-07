import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_AUDIT_CONFIG,
  scanDocument,
  type AuditReport,
  type AuditRuleConfig,
} from '@ui-audit/core';
import {
  CheckCircle2,
  Chrome,
  Code2,
  FileText,
  RotateCcw,
  ScanSearch,
  Upload,
} from 'lucide-react';
import { Zk7Sandbox } from './components/Zk7Sandbox';
import { IssueInspector } from './components/IssueInspector';
import { ConfigStudio } from './components/ConfigStudio';
import { ReportPreview } from './components/ReportPreview';
import { ExtensionGuide } from './components/ExtensionGuide';

type ActiveTab = 'audit' | 'config' | 'report' | 'extension';

export const App: React.FC = () => {
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [config, setConfig] = useState<AuditRuleConfig>(DEFAULT_AUDIT_CONFIG);
  const [fixApplied, setFixApplied] = useState(false);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [baselineScore, setBaselineScore] = useState<number | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [importedReport, setImportedReport] = useState<AuditReport | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2500);
  }, []);

  const runSandboxScan = useCallback(
    (overrideConfig?: AuditRuleConfig, nextFixState?: boolean) => {
      const rootEl = sandboxRef.current;
      if (!rootEl) return;

      const activeCfg = overrideConfig ?? config;
      const isFixed = nextFixState ?? fixApplied;

      const scanned = scanDocument(rootEl, activeCfg);
      const patchedReport: AuditReport = {
        ...scanned,
        url: 'https://erp.internal/zk7/orders-sandbox',
        pageTitle: isFixed
          ? 'ZK 7 Enterprise ERP — Đã áp dụng Override Fix'
          : 'ZK 7 Enterprise ERP — Bản mô phỏng gốc',
      };

      setReport(patchedReport);
      if (!isFixed) {
        setBaselineScore(patchedReport.summary.score);
      }

      if (patchedReport.issues.length > 0) {
        setSelectedIssueId((prev) =>
          patchedReport.issues.some((i) => i.id === prev) ? prev : patchedReport.issues[0].id,
        );
      } else {
        setSelectedIssueId(null);
      }
    },
    [config, fixApplied],
  );

  // Auto-scan sandbox on initial mount and whenever fixApplied or config changes
  useEffect(() => {
    if (importedReport) return;
    if (activeTab !== 'audit' && report) return;

    const raf = requestAnimationFrame(() => {
      runSandboxScan();
    });
    return () => cancelAnimationFrame(raf);
  }, [fixApplied, config, importedReport, activeTab, runSandboxScan]);

  const handleToggleFix = () => {
    if (importedReport) return;
    const next = !fixApplied;
    setFixApplied(next);
    showToast(
      next
        ? 'Đã bật ZK 7 Override Fix — Đang quét lại Sandbox...'
        : 'Đã tắt Override Fix — Quay về trạng thái gốc ZK 7',
    );
  };

  const handleManualScan = () => {
    if (importedReport) {
      setImportedReport(null);
    }
    setActiveTab('audit');
    requestAnimationFrame(() => {
      runSandboxScan();
      showToast('Đã hoàn tất quét DOM Sandbox ZK 7');
    });
  };

  const handleApplyConfig = (nextCfg: AuditRuleConfig) => {
    setConfig(nextCfg);
    if (!importedReport && sandboxRef.current) {
      requestAnimationFrame(() => {
        runSandboxScan(nextCfg, fixApplied);
      });
    }
  };

  const handleCopySnippet = async (snippet: string, label: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      showToast(label);
    } catch {
      showToast('Không thể sao chép vào clipboard');
    }
  };

  const handleImportJsonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AuditReport;
      if (!parsed || !parsed.summary || !Array.isArray(parsed.issues)) {
        showToast('File JSON không đúng định dạng AuditReport của UI Audit Studio');
        return;
      }
      setImportedReport(parsed);
      setSelectedIssueId(parsed.issues[0]?.id ?? null);
      showToast(`Đã nhập báo cáo từ ${parsed.pageTitle || file.name}`);
    } catch {
      showToast('Không thể đọc file JSON snapshot');
    }
  };

  const activeReport = importedReport ?? report;
  const score = activeReport?.summary.score ?? 0;
  const grade = activeReport?.summary.grade ?? 'F';
  const scoreColor =
    score >= 90 ? '#059669' : score >= 75 ? '#1d4ed8' : score >= 60 ? '#d97706' : '#dc2626';

  return (
    <div className="studio-shell">
      {/* Hidden JSON File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Top Bar */}
      <header className="studio-topbar">
        <div className="studio-topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              UA
            </div>
            <div>
              <h1 className="brand-title">UI Audit Studio</h1>
              <p className="brand-subtitle">Chạy 100% Local — Kiểm định 8 nhóm UI_01→UI_08, WCAG 2.1 &amp; ZK 7</p>
            </div>
          </div>

          <div className="topbar-meta">
            {activeReport && (
              <div className="score-pill tabular" title="Điểm sức khỏe giao diện hiện tại">
                <span className="score-pill-dot" style={{ backgroundColor: scoreColor }} />
                <span>Điểm UI: {score}/100</span>
                <span
                  className="score-pill-grade"
                  style={{
                    backgroundColor: `${scoreColor}18`,
                    color: scoreColor,
                  }}
                >
                  {grade}
                </span>
              </div>
            )}

            {activeReport?.zk7.detected && (
              <span className="zk-badge">
                ZK 7 · {activeReport.zk7.widgetCount} widgets
              </span>
            )}

            <button type="button" className="btn btn-secondary" onClick={handleImportJsonClick}>
              <Upload size={15} />
              Nhập JSON từ Extension
            </button>

            <button type="button" className="btn btn-primary" onClick={handleManualScan}>
              <ScanSearch size={15} />
              Quét Sandbox ZK 7
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="studio-nav" aria-label="Điều hướng chính">
        <div className="studio-nav-inner">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <ScanSearch size={15} />
            1. Kiểm định &amp; Sandbox ZK 7
            {activeReport && <span className="nav-tab-count">{activeReport.summary.totalIssues}</span>}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'config' ? 'active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            <Code2 size={15} />
            2. Cài đặt &amp; Xuất Config
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'report' ? 'active' : ''}`}
            onClick={() => setActiveTab('report')}
          >
            <FileText size={15} />
            3. Báo cáo Khách hàng / PM
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'extension' ? 'active' : ''}`}
            onClick={() => setActiveTab('extension')}
          >
            <Chrome size={15} />
            4. Hướng dẫn cài Extension
          </button>
        </div>
      </nav>

      {/* Imported Snapshot Banner */}
      {importedReport && (
        <div className="imported-banner">
          <div className="imported-banner-inner">
            <div>
              Đang xem báo cáo JSON nhập từ Extension:{' '}
              <strong>{importedReport.pageTitle || importedReport.url}</strong>{' '}
              <span className="mono" style={{ fontSize: 12, color: '#475569' }}>
                ({importedReport.url})
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setImportedReport(null);
                showToast('Đã quay lại Sandbox ZK 7 trực tiếp');
              }}
            >
              <RotateCcw size={13} />
              Quay lại Sandbox ZK 7
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="studio-main">
        {activeTab === 'audit' && (
          <div className="audit-split">
            <IssueInspector
              report={activeReport}
              baselineScore={baselineScore}
              fixApplied={fixApplied}
              onToggleFix={handleToggleFix}
              selectedIssueId={selectedIssueId}
              onSelectIssue={setSelectedIssueId}
              onCopySnippet={handleCopySnippet}
              isImportedMode={Boolean(importedReport)}
            />

            <Zk7Sandbox
              sandboxRef={sandboxRef}
              issues={activeReport?.issues ?? []}
              selectedIssueId={selectedIssueId}
              onSelectIssue={setSelectedIssueId}
              fixApplied={fixApplied}
              onToggleFix={handleToggleFix}
              isImportedMode={Boolean(importedReport)}
            />
          </div>
        )}

        {activeTab === 'config' && (
          <ConfigStudio
            report={activeReport}
            config={config}
            onApplyConfig={handleApplyConfig}
            onToast={showToast}
          />
        )}

        {activeTab === 'report' && (
          <ReportPreview
            report={activeReport}
            onImportJsonClick={handleImportJsonClick}
            onToast={showToast}
          />
        )}

        {activeTab === 'extension' && <ExtensionGuide />}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="toast-float" role="status" aria-live="polite">
          <CheckCircle2 size={15} color="#34d399" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
