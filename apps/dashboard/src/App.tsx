import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_AUDIT_CONFIG,
  aggregateMultiPageReport,
  normalizePageUrl,
  scanDocument,
  upsertPageReport,
  type AuditReport,
  type AuditRuleConfig,
  type MultiPageAuditReport,
} from '@ui-audit/core';
import {
  CheckCircle2,
  Chrome,
  Code2,
  FileText,
  Layers,
  RotateCcw,
  ScanSearch,
  Upload,
} from 'lucide-react';
import {
  SANDBOX_SCREENS,
  Zk7Sandbox,
  type SandboxScreenId,
} from './components/Zk7Sandbox';
import { IssueInspector } from './components/IssueInspector';
import { ConfigStudio } from './components/ConfigStudio';
import { ReportPreview } from './components/ReportPreview';
import { ExtensionGuide } from './components/ExtensionGuide';

type ActiveTab = 'audit' | 'config' | 'report' | 'extension';

function waitTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function isValidAuditReport(value: unknown): value is AuditReport {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return Boolean(obj.summary && Array.isArray(obj.issues) && typeof obj.url === 'string');
}

export const App: React.FC = () => {
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const scanSequenceRef = useRef(0);

  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [activeScreen, setActiveScreen] = useState<SandboxScreenId>('contracts');
  const [config, setConfig] = useState<AuditRuleConfig>(DEFAULT_AUDIT_CONFIG);
  const [fixApplied, setFixApplied] = useState(false);

  // Multi-page session state (unlimited pages)
  const [sessionPages, setSessionPages] = useState<AuditReport[]>([]);
  const [activeView, setActiveView] = useState<'all' | string>('all');
  const [isImportedSession, setIsImportedSession] = useState(false);
  const [importedSessionName, setImportedSessionName] = useState<string | undefined>(undefined);
  const [isScanningAll, setIsScanningAll] = useState(false);

  const [baselineScore, setBaselineScore] = useState<number | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  const multiReport: MultiPageAuditReport | null = useMemo(() => {
    if (sessionPages.length === 0) return null;
    const defaultName =
      importedSessionName ??
      (sessionPages.length > 1
        ? `Phiên kiểm định ZK 7 (${sessionPages.length} trang)`
        : sessionPages[0].pageTitle);
    return aggregateMultiPageReport(sessionPages, defaultName);
  }, [sessionPages, importedSessionName]);

  const activeSingleReport: AuditReport | null = useMemo(() => {
    if (sessionPages.length === 0) return null;
    if (activeView === 'all') return sessionPages[0];
    return sessionPages.find((p) => normalizePageUrl(p.url) === activeView) ?? sessionPages[0];
  }, [sessionPages, activeView]);

  const scanCurrentDomForScreen = useCallback(
    (screenId: SandboxScreenId, overrideConfig?: AuditRuleConfig): AuditReport | null => {
      const rootEl = sandboxRef.current;
      if (!rootEl) return null;

      const screenMeta =
        SANDBOX_SCREENS.find((s) => s.id === screenId) ?? SANDBOX_SCREENS[0];
      const activeCfg = overrideConfig ?? config;
      const scanned = scanDocument(rootEl, activeCfg);

      return {
        ...scanned,
        url: screenMeta.url,
        pageTitle: screenMeta.title,
      };
    },
    [config],
  );

  // Scan all 3 ZK 7 Sandbox screens sequentially into sessionPages
  const runScanAllSandboxScreens = useCallback(
    async (
      overrideConfig?: AuditRuleConfig,
      isFixedState?: boolean,
      silent?: boolean,
    ) => {
      const seq = ++scanSequenceRef.current;
      setIsImportedSession(false);
      setImportedSessionName(undefined);
      setIsScanningAll(true);
      setActiveTab('audit');

      await waitTwoFrames();

      let collected: AuditReport[] = [];
      for (const screen of SANDBOX_SCREENS) {
        if (seq !== scanSequenceRef.current) return;
        setActiveScreen(screen.id);
        await waitTwoFrames();

        if (seq !== scanSequenceRef.current) return;
        const pageReport = scanCurrentDomForScreen(screen.id, overrideConfig);
        if (pageReport) {
          collected = upsertPageReport(collected, pageReport);
        }
      }

      if (seq !== scanSequenceRef.current) return;

      setActiveScreen('contracts');
      setSessionPages(collected);
      setActiveView(collected.length > 1 ? 'all' : normalizePageUrl(collected[0]?.url ?? ''));
      setIsScanningAll(false);

      if (collected.length > 0) {
        const agg = aggregateMultiPageReport(collected);
        const fixed = isFixedState ?? fixApplied;
        if (!fixed) {
          setBaselineScore(agg.summary.averageScore);
        }
        const firstIssue = collected.find((p) => p.issues.length > 0)?.issues[0]?.id ?? null;
        setSelectedIssueId(firstIssue);

        if (!silent) {
          showToast(
            `Đã quét ${collected.length} trang · Điểm TB ${agg.summary.averageScore}/100 · ${agg.crossPageIssues.length} lỗi đối chiếu chéo`,
          );
        }
      }
    },
    [fixApplied, scanCurrentDomForScreen, showToast],
  );

  // Scan the currently active Sandbox screen and upsert into sessionPages
  const handleScanCurrentPage = useCallback(async () => {
    setIsImportedSession(false);
    setImportedSessionName(undefined);
    if (activeTab !== 'audit') {
      setActiveTab('audit');
      await waitTwoFrames();
    } else {
      await waitTwoFrames();
    }

    const pageReport = scanCurrentDomForScreen(activeScreen);
    if (!pageReport) return;

    setSessionPages((prev) => {
      const base = isImportedSession ? [] : prev;
      const next = upsertPageReport(base, pageReport);
      if (!fixApplied) {
        const agg = aggregateMultiPageReport(next);
        setBaselineScore(agg.summary.averageScore);
      }
      return next;
    });

    const normUrl = normalizePageUrl(pageReport.url);
    setActiveView((prev) => (prev === 'all' && sessionPages.length >= 1 ? 'all' : normUrl));
    setSelectedIssueId(pageReport.issues[0]?.id ?? null);
    showToast(`Đã quét "${pageReport.pageTitle}" (${pageReport.summary.score}/100)`);
  }, [
    activeScreen,
    activeTab,
    fixApplied,
    isImportedSession,
    scanCurrentDomForScreen,
    sessionPages.length,
    showToast,
  ]);

  // Initial mount scan of screen 1
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    const raf = requestAnimationFrame(() => {
      const initial = scanCurrentDomForScreen('contracts');
      if (initial) {
        setSessionPages([initial]);
        setActiveView(normalizePageUrl(initial.url));
        setBaselineScore(initial.summary.score);
        setSelectedIssueId(initial.issues[0]?.id ?? null);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [scanCurrentDomForScreen]);

  // Re-scan when fixApplied toggles in live Sandbox mode
  const handleToggleFix = () => {
    if (isImportedSession || isScanningAll) return;
    const nextFix = !fixApplied;
    setFixApplied(nextFix);

    if (sessionPages.length > 1) {
      showToast(
        nextFix
          ? 'Đang bật ZK 7 Override Fix & quét lại cả 3 trang...'
          : 'Đang tắt Override Fix & quét lại cả 3 trang...',
      );
      window.setTimeout(() => {
        void runScanAllSandboxScreens(config, nextFix, false);
      }, 30);
    } else {
      window.setTimeout(async () => {
        await waitTwoFrames();
        const rescanned = scanCurrentDomForScreen(activeScreen);
        if (rescanned) {
          setSessionPages([rescanned]);
          setActiveView(normalizePageUrl(rescanned.url));
          if (!nextFix) {
            setBaselineScore(rescanned.summary.score);
          }
          setSelectedIssueId(rescanned.issues[0]?.id ?? null);
          showToast(
            nextFix
              ? `Đã bật ZK 7 Override Fix — Điểm: ${rescanned.summary.score}/100`
              : `Đã tắt Override Fix — Điểm: ${rescanned.summary.score}/100`,
          );
        }
      }, 30);
    }
  };

  const handleApplyConfig = (nextCfg: AuditRuleConfig) => {
    setConfig(nextCfg);
    if (isImportedSession) return;
    if (sessionPages.length > 1) {
      window.setTimeout(() => {
        void runScanAllSandboxScreens(nextCfg, fixApplied, true);
      }, 30);
    } else {
      window.setTimeout(async () => {
        await waitTwoFrames();
        const rescanned = scanCurrentDomForScreen(activeScreen, nextCfg);
        if (rescanned) {
          setSessionPages([rescanned]);
          setActiveView(normalizePageUrl(rescanned.url));
        }
      }, 30);
    }
  };

  const handleSelectScreen = (screenId: SandboxScreenId) => {
    if (isImportedSession || isScanningAll) return;
    setActiveScreen(screenId);

    const screenMeta = SANDBOX_SCREENS.find((s) => s.id === screenId);
    if (!screenMeta) return;

    const existing = sessionPages.find(
      (p) => normalizePageUrl(p.url) === normalizePageUrl(screenMeta.url),
    );
    if (existing && activeView !== 'all') {
      setActiveView(normalizePageUrl(existing.url));
      setSelectedIssueId(existing.issues[0]?.id ?? null);
    }
  };

  const handleSelectView = (view: 'all' | string) => {
    setActiveView(view);
    if (view !== 'all' && !isImportedSession) {
      const matchedScreen = SANDBOX_SCREENS.find(
        (s) => normalizePageUrl(s.url) === view,
      );
      if (matchedScreen) {
        setActiveScreen(matchedScreen.id);
      }
    }
  };

  const handleSelectIssue = (issueId: string, pageUrl?: string) => {
    setSelectedIssueId(issueId);
    if (pageUrl && !isImportedSession) {
      const matchedScreen = SANDBOX_SCREENS.find(
        (s) => normalizePageUrl(s.url) === normalizePageUrl(pageUrl),
      );
      if (matchedScreen && matchedScreen.id !== activeScreen) {
        setActiveScreen(matchedScreen.id);
      }
    }
  };

  const handleRemovePage = (urlToRemove: string) => {
    const targetNorm = normalizePageUrl(urlToRemove);
    setSessionPages((prev) => {
      const next = prev.filter((p) => normalizePageUrl(p.url) !== targetNorm);
      if (next.length === 0) {
        setActiveView('all');
        setSelectedIssueId(null);
      } else if (activeView === targetNorm) {
        setActiveView(next.length > 1 ? 'all' : normalizePageUrl(next[0].url));
      } else if (next.length === 1 && activeView === 'all') {
        setActiveView(normalizePageUrl(next[0].url));
      }
      return next;
    });
    showToast('Đã xóa trang khỏi phiên kiểm định');
  };

  const handleNewSession = async () => {
    setIsImportedSession(false);
    setImportedSessionName(undefined);
    setActiveTab('audit');
    await waitTwoFrames();
    const fresh = scanCurrentDomForScreen(activeScreen);
    if (fresh) {
      setSessionPages([fresh]);
      setActiveView(normalizePageUrl(fresh.url));
      if (!fixApplied) setBaselineScore(fresh.summary.score);
      setSelectedIssueId(fresh.issues[0]?.id ?? null);
    } else {
      setSessionPages([]);
      setActiveView('all');
      setSelectedIssueId(null);
    }
    showToast('Đã tạo phiên kiểm định mới');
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
      const parsed = JSON.parse(text) as unknown;

      let importedPages: AuditReport[] = [];
      let sessionLabel: string | undefined;

      if (Array.isArray(parsed)) {
        importedPages = parsed.filter(isValidAuditReport);
      } else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (Array.isArray(obj.pages)) {
          importedPages = obj.pages.filter(isValidAuditReport);
          if (typeof obj.sessionName === 'string' && obj.sessionName.trim()) {
            sessionLabel = obj.sessionName.trim();
          }
        } else if (isValidAuditReport(parsed)) {
          importedPages = [parsed];
          sessionLabel = parsed.pageTitle || file.name;
        }
      }

      if (importedPages.length === 0) {
        showToast('File JSON không đúng định dạng AuditReport hoặc MultiPageAuditReport');
        return;
      }

      // Deduplicate by URL via upsertPageReport
      let normalizedPages: AuditReport[] = [];
      for (const p of importedPages) {
        normalizedPages = upsertPageReport(normalizedPages, p);
      }

      setSessionPages(normalizedPages);
      setIsImportedSession(true);
      setImportedSessionName(sessionLabel ?? `Phiên nhập từ Extension (${normalizedPages.length} trang)`);
      setActiveView(
        normalizedPages.length > 1
          ? 'all'
          : normalizePageUrl(normalizedPages[0].url),
      );
      setSelectedIssueId(normalizedPages[0].issues[0]?.id ?? null);
      showToast(
        normalizedPages.length > 1
          ? `Đã nhập phiên đa trang (${normalizedPages.length} trang) từ Extension`
          : `Đã nhập báo cáo từ ${normalizedPages[0].pageTitle || file.name}`,
      );
    } catch {
      showToast('Không thể đọc file JSON phiên kiểm định');
    }
  };

  // Overlay issues for whichever Sandbox screen is currently visible
  const currentScreenMeta =
    SANDBOX_SCREENS.find((s) => s.id === activeScreen) ?? SANDBOX_SCREENS[0];
  const currentScreenReport = useMemo(
    () =>
      sessionPages.find(
        (p) => normalizePageUrl(p.url) === normalizePageUrl(currentScreenMeta.url),
      ) ?? null,
    [sessionPages, currentScreenMeta.url],
  );

  const scannedUrls = useMemo(() => sessionPages.map((p) => p.url), [sessionPages]);

  const topbarScore =
    multiReport && sessionPages.length > 1 && activeView === 'all'
      ? multiReport.summary.averageScore
      : (activeSingleReport?.summary.score ?? 0);
  const topbarGrade =
    multiReport && sessionPages.length > 1 && activeView === 'all'
      ? multiReport.summary.grade
      : (activeSingleReport?.summary.grade ?? 'F');
  const totalIssuesBadge =
    multiReport && sessionPages.length > 1
      ? multiReport.summary.totalIssues
      : (activeSingleReport?.summary.totalIssues ?? 0);

  const scoreColor =
    topbarScore >= 90
      ? '#059669'
      : topbarScore >= 75
        ? '#1d4ed8'
        : topbarScore >= 60
          ? '#d97706'
          : '#dc2626';

  const anyZk7Detected = sessionPages.some((p) => p.zk7.detected);
  const totalZkWidgets = sessionPages.reduce((sum, p) => sum + p.zk7.widgetCount, 0);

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
              <p className="brand-subtitle">
                Chạy 100% Local — Kiểm định Đa trang, Đối chiếu chéo UI_06.3 &amp; ZK 7
              </p>
            </div>
          </div>

          <div className="topbar-meta">
            {multiReport && (
              <div className="score-pill tabular" title="Điểm sức khỏe giao diện hiện tại">
                <span className="score-pill-dot" style={{ backgroundColor: scoreColor }} />
                <span>
                  {sessionPages.length > 1 && activeView === 'all'
                    ? `TB (${sessionPages.length} trang): ${topbarScore}/100`
                    : `Điểm UI: ${topbarScore}/100`}
                </span>
                <span
                  className="score-pill-grade"
                  style={{
                    backgroundColor: `${scoreColor}18`,
                    color: scoreColor,
                  }}
                >
                  {topbarGrade}
                </span>
              </div>
            )}

            {anyZk7Detected && (
              <span className="zk-badge">
                ZK 7 · {totalZkWidgets} widgets
              </span>
            )}

            <button type="button" className="btn btn-secondary" onClick={handleImportJsonClick}>
              <Upload size={15} />
              Nhập JSON từ Extension
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleScanCurrentPage()}
              disabled={isScanningAll}
            >
              <ScanSearch size={15} />
              Quét trang hiện tại
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void runScanAllSandboxScreens(config, fixApplied, false)}
              disabled={isScanningAll}
            >
              <Layers size={15} />
              {isScanningAll ? 'Đang quét 3 trang...' : 'Quét toàn bộ (3 trang)'}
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
            {multiReport && <span className="nav-tab-count">{totalIssuesBadge}</span>}
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === 'config' ? 'active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            <Code2 size={15} />
            2. Cài đặt &amp; Xuất Config
            {sessionPages.length > 1 && (
              <span className="nav-tab-count">{sessionPages.length} trang</span>
            )}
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

      {/* Imported Session Banner */}
      {isImportedSession && multiReport && (
        <div className="imported-banner">
          <div className="imported-banner-inner">
            <div>
              Đang xem phiên JSON nhập từ Extension:{' '}
              <strong>{multiReport.sessionName}</strong>{' '}
              <span className="mono" style={{ fontSize: 12, color: '#475569' }}>
                ({multiReport.summary.totalPages} trang · {multiReport.crossPageIssues.length} lỗi đối chiếu chéo)
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleNewSession()}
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
              multiReport={multiReport}
              activeView={activeView}
              onSelectView={handleSelectView}
              onRemovePage={handleRemovePage}
              onNewSession={() => void handleNewSession()}
              baselineScore={baselineScore}
              fixApplied={fixApplied}
              onToggleFix={handleToggleFix}
              selectedIssueId={selectedIssueId}
              onSelectIssue={handleSelectIssue}
              onCopySnippet={handleCopySnippet}
              isImportedMode={isImportedSession}
            />

            <Zk7Sandbox
              sandboxRef={sandboxRef}
              activeScreen={activeScreen}
              onSelectScreen={handleSelectScreen}
              issues={currentScreenReport?.issues ?? []}
              selectedIssueId={selectedIssueId}
              onSelectIssue={(id) => setSelectedIssueId(id)}
              fixApplied={fixApplied}
              onToggleFix={handleToggleFix}
              isImportedMode={isImportedSession}
              scannedUrls={scannedUrls}
            />
          </div>
        )}

        {activeTab === 'config' && (
          <ConfigStudio
            report={activeSingleReport}
            multiReport={multiReport}
            config={config}
            onApplyConfig={handleApplyConfig}
            onToast={showToast}
          />
        )}

        {activeTab === 'report' && (
          <ReportPreview
            report={activeSingleReport}
            multiReport={multiReport}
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
