import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crosshair,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileJson,
  FileText,
  Loader2,
  PanelRightOpen,
  RotateCcw,
  ScanSearch,
  Search,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import {
  DEFAULT_AUDIT_CONFIG,
  exportAllConfigs,
  generateHtmlReport,
  type AuditIssue,
  type AuditReport,
  type AuditRuleConfig,
  type ExportFormat,
  type IssueCategory,
  type WcagLevel,
} from '@ui-audit/core';
import {
  STORAGE_KEY_CONFIG,
  type ContentMessage,
  type LastReportResponse,
  type RunAuditResponse,
} from '../shared/messages';

type ActiveTab = 'issues' | 'config' | 'report';
type CategoryFilter = 'all' | IssueCategory;

const RESTRICTED_PREFIXES = [
  'chrome://',
  'edge://',
  'about:',
  'chrome-extension://',
  'devtools://',
  'view-source:',
  'https://chrome.google.com/webstore',
  'https://chromewebstore.google.com',
];

const FORMAT_INTEGRATION_HINTS: Record<ExportFormat, { path: string; note: string }> = {
  'zk7-less': {
    path: 'src/archive/web/zul/less/_zkvariables.less',
    note: 'Nhúng biến LESS vào theme ZK 7 để đồng bộ toàn bộ widget .z-*.',
  },
  'zk7-css-override': {
    path: 'WEB-INF/zk.xml (<theme-uri>)',
    note: 'Nạp trực tiếp file CSS override hoặc dán vào thẻ <style> trong file .zul.',
  },
  'css-variables': {
    path: 'styles/tokens.css',
    note: 'Khai báo biến :root CSS Custom Properties cho dự án web hiện đại.',
  },
  'design-tokens-json': {
    path: 'design-tokens/tokens.json',
    note: 'Chuẩn W3C Design Tokens (DTCG) dùng cho Figma Tokens hoặc Style Dictionary.',
  },
};

function isRestrictedUrl(url?: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return RESTRICTED_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function getGradeClass(score: number): string {
  if (score >= 85) return 'grade-pass';
  if (score >= 65) return 'grade-warn';
  return 'grade-fail';
}

function formatCategoryLabel(category: IssueCategory): string {
  switch (category) {
    case 'wcag':
      return 'WCAG';
    case 'font':
      return 'Font';
    case 'spacing':
      return 'Spacing';
  }
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function queryActiveTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ?? null;
}

async function sendToTab<T>(tabId: number, message: ContentMessage): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response as T);
    });
  });
}

async function ensureContentScript(tabId: number): Promise<void> {
  try {
    await sendToTab(tabId, { type: 'PING' });
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
  }
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('issues');
  const [tabInfo, setTabInfo] = useState<{ id: number; url: string; windowId: number } | null>(null);
  const [restrictedPage, setRestrictedPage] = useState(false);
  const [isSidePanel, setIsSidePanel] = useState(false);

  const [report, setReport] = useState<AuditReport | null>(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [zkOnlyFilter, setZkOnlyFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Export tab
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('zk7-less');
  const [copiedFormat, setCopiedFormat] = useState<ExportFormat | null>(null);

  // Persistent rule settings
  const [config, setConfig] = useState<AuditRuleConfig>(DEFAULT_AUDIT_CONFIG);
  const [fontsInput, setFontsInput] = useState(DEFAULT_AUDIT_CONFIG.allowedFonts.join(', '));

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  // Detect Side Panel vs Popup layout
  useEffect(() => {
    const checkLayout = () => {
      setIsSidePanel(window.innerWidth > 460 || window.innerHeight > 640);
    };
    checkLayout();
    window.addEventListener('resize', checkLayout);
    return () => window.removeEventListener('resize', checkLayout);
  }, []);

  // Load saved config + active tab state on mount
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const stored = await chrome.storage.local.get(STORAGE_KEY_CONFIG);
        const saved = stored?.[STORAGE_KEY_CONFIG] as Partial<AuditRuleConfig> | undefined;
        if (mounted && saved) {
          const merged: AuditRuleConfig = {
            ...DEFAULT_AUDIT_CONFIG,
            ...saved,
          };
          setConfig(merged);
          setFontsInput(merged.allowedFonts.join(', '));
        }
      } catch {
        // Fallback to default config
      }

      try {
        const tab = await queryActiveTab();
        if (!mounted || !tab || typeof tab.id !== 'number') {
          if (mounted) setRestrictedPage(true);
          return;
        }

        const url = tab.url ?? '';
        setTabInfo({ id: tab.id, url, windowId: tab.windowId });

        if (isRestrictedUrl(url)) {
          setRestrictedPage(true);
          return;
        }

        setRestrictedPage(false);

        // Try restoring last scan result if content script is already active
        try {
          const res = await sendToTab<LastReportResponse>(tab.id, { type: 'GET_LAST_REPORT' });
          if (mounted && res?.ok && res.report) {
            setReport(res.report);
            setOverlayVisible(res.overlayVisible);
          }
        } catch {
          // Content script not yet injected on this tab
        }
      } catch {
        if (mounted) setRestrictedPage(true);
      }
    };

    void init();
    return () => {
      mounted = false;
    };
  }, []);

  const runScan = useCallback(
    async (overrideConfig?: AuditRuleConfig) => {
      setErrorMsg(null);
      setScanning(true);

      try {
        const tab = await queryActiveTab();
        if (!tab || typeof tab.id !== 'number' || isRestrictedUrl(tab.url)) {
          setRestrictedPage(true);
          setScanning(false);
          return;
        }

        setRestrictedPage(false);
        setTabInfo({ id: tab.id, url: tab.url ?? '', windowId: tab.windowId });

        await ensureContentScript(tab.id);
        const activeConfig = overrideConfig ?? config;

        const res = await sendToTab<RunAuditResponse | { ok: false; error: string }>(tab.id, {
          type: 'RUN_AUDIT',
          config: activeConfig,
          showOverlay: true,
        });

        if (!res || !res.ok) {
          throw new Error((res as { error?: string })?.error || 'Không thể quét DOM trang hiện tại.');
        }

        setReport(res.report);
        setOverlayVisible(res.report.issues.length > 0);
        setSelectedIssueId(null);

        chrome.runtime
          .sendMessage({
            type: 'UPDATE_BADGE',
            tabId: tab.id,
            score: res.report.summary.score,
            issueCount: res.report.summary.totalIssues,
          })
          .catch(() => {});

        showToast(
          res.report.issues.length === 0
            ? 'Hoàn tất quét — 100% đạt chuẩn!'
            : `Đã quét xong: ${res.report.summary.score}/100 (${res.report.issues.length} lỗi)`,
        );
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Không thể kết nối tới trang hiện tại. Hãy tải lại tab rồi thử lại.',
        );
      } finally {
        setScanning(false);
      }
    },
    [config, showToast],
  );

  const handleClearOverlay = useCallback(async () => {
    if (!tabInfo) return;
    try {
      await sendToTab(tabInfo.id, { type: 'CLEAR_OVERLAY' });
      setOverlayVisible(false);
      setSelectedIssueId(null);
      showToast('Đã xóa highlight trên trang');
    } catch {
      setOverlayVisible(false);
      setSelectedIssueId(null);
    }
  }, [showToast, tabInfo]);

  const handleToggleOverlay = useCallback(async () => {
    if (!tabInfo || !report) return;
    const nextVisible = !overlayVisible;
    try {
      await ensureContentScript(tabInfo.id);
      await sendToTab(tabInfo.id, { type: 'TOGGLE_OVERLAY', visible: nextVisible });
      setOverlayVisible(nextVisible);
      if (!nextVisible) setSelectedIssueId(null);
      showToast(nextVisible ? 'Đã bật lớp phủ highlight' : 'Đã tạm ẩn lớp phủ highlight');
    } catch {
      showToast('Không thể cập nhật lớp phủ trên trang');
    }
  }, [overlayVisible, report, showToast, tabInfo]);

  const handleFocusIssue = useCallback(
    async (issue: AuditIssue) => {
      if (!tabInfo) return;
      setSelectedIssueId(issue.id);
      try {
        await ensureContentScript(tabInfo.id);
        await sendToTab(tabInfo.id, { type: 'FOCUS_ISSUE', issueId: issue.id });
        setOverlayVisible(true);
      } catch {
        showToast('Không thể định vị phần tử trên trang');
      }
    },
    [showToast, tabInfo],
  );

  const handleOpenSidePanel = useCallback(async () => {
    try {
      const tab = await queryActiveTab();
      const windowId = tab?.windowId ?? tabInfo?.windowId;
      if (typeof windowId === 'number' && chrome.sidePanel?.open) {
        await chrome.sidePanel.open({ windowId });
        window.close();
      } else {
        showToast('Trình duyệt hiện tại không hỗ trợ Side Panel');
      }
    } catch {
      showToast('Không thể mở Side Panel trên cửa sổ này');
    }
  }, [showToast, tabInfo]);

  const exportedFiles = useMemo(() => {
    if (!report) return [];
    return exportAllConfigs(report);
  }, [report]);

  const currentExportFile = useMemo(() => {
    return (
      exportedFiles.find((file) => file.format === selectedFormat) ?? exportedFiles[0] ?? null
    );
  }, [exportedFiles, selectedFormat]);

  const hasZkIssues = useMemo(() => {
    return Boolean(report?.zk7.detected || report?.issues.some((i) => Boolean(i.zkWidgetClass)));
  }, [report]);

  const filteredIssues = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toLowerCase();
    return report.issues.filter((issue) => {
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (zkOnlyFilter && !issue.zkWidgetClass) return false;
      if (!q) return true;
      return (
        issue.selector.toLowerCase().includes(q) ||
        (issue.zkWidgetClass?.toLowerCase().includes(q) ?? false) ||
        issue.title.toLowerCase().includes(q) ||
        issue.currentValue.toLowerCase().includes(q) ||
        issue.textSnippet.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, report, searchQuery, zkOnlyFilter]);

  const handleCopyConfig = useCallback(async () => {
    if (!currentExportFile) return;
    try {
      await navigator.clipboard.writeText(currentExportFile.content);
      setCopiedFormat(currentExportFile.format);
      showToast(`Đã sao chép ${currentExportFile.filename}`);
      window.setTimeout(() => setCopiedFormat(null), 1800);
    } catch {
      showToast('Không thể truy cập clipboard');
    }
  }, [currentExportFile, showToast]);

  const handleDownloadConfig = useCallback(() => {
    if (!currentExportFile) return;
    downloadBlob(currentExportFile.content, currentExportFile.filename, currentExportFile.mimeType);
    showToast(`Đã tải xuống ${currentExportFile.filename}`);
  }, [currentExportFile, showToast]);

  const handleDownloadHtmlReport = useCallback(() => {
    if (!report) return;
    const html = generateHtmlReport(report);
    const dateStamp = new Date(report.scannedAt).toISOString().slice(0, 10);
    const filename = `ui-audit-report-${dateStamp}.html`;
    downloadBlob(html, filename, 'text/html;charset=utf-8');
    showToast(`Đã tải báo cáo ${filename}`);
  }, [report, showToast]);

  const handleDownloadJsonSnapshot = useCallback(() => {
    if (!report) return;
    const dateStamp = new Date(report.scannedAt).toISOString().slice(0, 10);
    const filename = `ui-audit-snapshot-${dateStamp}.json`;
    downloadBlob(JSON.stringify(report, null, 2), filename, 'application/json;charset=utf-8');
    showToast(`Đã tải ${filename}`);
  }, [report, showToast]);

  const handleSaveSettings = useCallback(
    async (andRescan: boolean) => {
      const parsedFonts = fontsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const nextConfig: AuditRuleConfig = {
        ...config,
        allowedFonts: parsedFonts.length > 0 ? parsedFonts : DEFAULT_AUDIT_CONFIG.allowedFonts,
      };

      setConfig(nextConfig);
      setFontsInput(nextConfig.allowedFonts.join(', '));

      try {
        await chrome.storage.local.set({ [STORAGE_KEY_CONFIG]: nextConfig });
      } catch {
        // Continue even if storage fails
      }

      if (andRescan && !restrictedPage) {
        await runScan(nextConfig);
      } else {
        showToast('Đã lưu cài đặt kiểm định');
      }
    },
    [config, fontsInput, restrictedPage, runScan, showToast],
  );

  const handleResetSettings = useCallback(async () => {
    setConfig(DEFAULT_AUDIT_CONFIG);
    setFontsInput(DEFAULT_AUDIT_CONFIG.allowedFonts.join(', '));
    try {
      await chrome.storage.local.set({ [STORAGE_KEY_CONFIG]: DEFAULT_AUDIT_CONFIG });
    } catch {
      // Ignore
    }
    showToast('Đã khôi phục quy tắc mặc định');
  }, [showToast]);

  const jumpToCategory = (cat: IssueCategory) => {
    setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
    setActiveTab('issues');
  };

  return (
    <div className={`studio-shell ${isSidePanel ? 'is-sidepanel' : ''}`}>
      {/* Header */}
      <header className="studio-header">
        <div className="header-top">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <ScanSearch size={15} strokeWidth={2.3} />
            </span>
            <span className="brand-title">UI Audit Studio</span>
            {report?.zk7.detected && (
              <span
                className="zk-badge"
                title={`Phát hiện ${report.zk7.widgetCount} widget ZK 7`}
              >
                {report.zk7.version ? `ZK ${report.zk7.version}` : 'ZK 7'}
              </span>
            )}
          </div>

          <div className="header-actions-top">
            {report && (
              <button
                type="button"
                className={`icon-btn ${overlayVisible ? 'is-active' : ''}`}
                onClick={handleToggleOverlay}
                title={overlayVisible ? 'Ẩn lớp phủ highlight' : 'Hiện lớp phủ highlight'}
              >
                {overlayVisible ? <Eye size={13} /> : <EyeOff size={13} />}
              </button>
            )}
            {!isSidePanel && (
              <button
                type="button"
                className="icon-btn"
                onClick={handleOpenSidePanel}
                title="Mở trong Chrome Side Panel"
              >
                <PanelRightOpen size={13} />
                <span>Side Panel</span>
              </button>
            )}
          </div>
        </div>

        <div className="header-cta-row">
          <button
            type="button"
            className="btn-primary"
            disabled={scanning || restrictedPage}
            onClick={() => void runScan()}
          >
            {scanning ? (
              <>
                <Loader2 size={15} className="spin" />
                <span>Đang quét DOM...</span>
              </>
            ) : (
              <>
                <ScanSearch size={15} />
                <span>Quét trang hiện tại</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn-secondary"
            disabled={!overlayVisible}
            onClick={() => void handleClearOverlay()}
            title="Xóa toàn bộ khung highlight trên trang"
          >
            <Eraser size={14} />
            <span>Xóa highlight</span>
          </button>
        </div>
      </header>

      {/* Score Strip */}
      {report && !restrictedPage && (
        <section className="score-strip" aria-label="Điểm sức khỏe giao diện">
          <div className="score-main">
            <span className={`score-grade ${getGradeClass(report.summary.score)}`}>
              {report.summary.grade}
            </span>
            <div className="score-meta">
              <span className="score-value">{report.summary.score}/100</span>
              <span className="score-sub">
                {report.summary.totalElementsScanned} phần tử · {config.wcagLevel}
              </span>
            </div>
          </div>

          <div className="score-counters">
            <button
              type="button"
              className="counter-chip chip-wcag"
              onClick={() => jumpToCategory('wcag')}
              title="Lọc lỗi tương phản WCAG"
            >
              <span>WCAG</span>
              <span className="counter-num">{report.summary.byCategory.wcag}</span>
            </button>
            <button
              type="button"
              className="counter-chip chip-font"
              onClick={() => jumpToCategory('font')}
              title="Lọc lỗi sai lệch Font"
            >
              <span>Font</span>
              <span className="counter-num">{report.summary.byCategory.font}</span>
            </button>
            <button
              type="button"
              className="counter-chip chip-spacing"
              onClick={() => jumpToCategory('spacing')}
              title="Lọc lỗi lệch lưới Spacing"
            >
              <span>Spc</span>
              <span className="counter-num">{report.summary.byCategory.spacing}</span>
            </button>
          </div>
        </section>
      )}

      {/* Navigation Tabs */}
      {!restrictedPage && (
        <nav className="tabs-nav" aria-label="Điều hướng chính">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'issues' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('issues')}
          >
            <span>Lỗi</span>
            {report && <span className="tab-count">{report.issues.length}</span>}
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'config' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            <Code2 size={13} />
            <span>Xuất Config</span>
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'report' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('report')}
          >
            <Settings2 size={13} />
            <span>Báo cáo & CĐ</span>
          </button>
        </nav>
      )}

      {/* Main Content */}
      <main className="studio-body">
        {errorMsg && (
          <div className="error-banner" role="alert">
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Restricted Page Empty State */}
        {restrictedPage ? (
          <section className="empty-state">
            <div className="empty-icon icon-warn">
              <ShieldAlert size={22} />
            </div>
            <h2 className="empty-title">Trang hệ thống bị trình duyệt hạn chế</h2>
            <p className="empty-desc">
              Chrome không cho phép tiện ích đọc DOM trên các trang nội bộ như{' '}
              <code>chrome://</code>, <code>edge://</code> hoặc Chrome Web Store.
            </p>
            <p className="empty-desc">
              Hãy chuyển sang tab ứng dụng web, <code>localhost</code> hoặc hệ thống ZK 7 nội bộ
              rồi mở lại UI Audit Studio.
            </p>
          </section>
        ) : activeTab === 'issues' ? (
          !report ? (
            /* Not Scanned Yet Empty State */
            <section className="empty-state">
              <div className="empty-icon icon-neutral">
                <ScanSearch size={22} />
              </div>
              <h2 className="empty-title">Sẵn sàng kiểm định giao diện 100% Local</h2>
              <p className="empty-desc">
                Quét trực tiếp DOM thật trên tab đang mở — không gửi dữ liệu ra ngoài.
              </p>
              <ul className="benefit-list">
                <li>
                  <span className="benefit-dot" />
                  <span>Phát hiện lệch Font, độ tương phản WCAG 2.1 & lưới Spacing</span>
                </li>
                <li>
                  <span className="benefit-dot" />
                  <span>Tự động gắn nhãn widget ZK 7 (.z-button, .z-window, .z-label...)</span>
                </li>
                <li>
                  <span className="benefit-dot" />
                  <span>Xuất 1-click _zkvariables.less, CSS Override & Báo cáo HTML/PDF</span>
                </li>
              </ul>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', maxWidth: 260 }}
                disabled={scanning}
                onClick={() => void runScan()}
              >
                <ScanSearch size={15} />
                <span>Quét trang hiện tại</span>
              </button>
            </section>
          ) : report.issues.length === 0 ? (
            /* 100% Pass Empty State */
            <section className="empty-state">
              <div className="empty-icon icon-pass">
                <CheckCircle2 size={24} />
              </div>
              <h2 className="empty-title" style={{ color: '#059669' }}>
                Tuyệt vời! Không phát hiện lỗi giao diện
              </h2>
              <p className="empty-desc">
                Trang đạt <strong>{report.summary.score}/100</strong> ({report.summary.grade}) trên{' '}
                {report.summary.totalElementsScanned} phần tử theo chuẩn WCAG {config.wcagLevel} &
                lưới {config.spacingBaseUnit}px.
              </p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setActiveTab('report')}
              >
                <FileText size={14} />
                <span>Tải Báo cáo HTML (In / Lưu PDF)</span>
              </button>
            </section>
          ) : (
            /* Issues Filter + List */
            <>
              <div className="filter-bar">
                <div className="filter-pills">
                  <button
                    type="button"
                    className={`pill-btn ${categoryFilter === 'all' ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter('all')}
                  >
                    Tất cả ({report.issues.length})
                  </button>
                  <button
                    type="button"
                    className={`pill-btn pill-wcag ${categoryFilter === 'wcag' ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter('wcag')}
                  >
                    WCAG ({report.summary.byCategory.wcag})
                  </button>
                  <button
                    type="button"
                    className={`pill-btn pill-font ${categoryFilter === 'font' ? 'is-active' : ''}`}
                    onClick={() => setCategoryFilter('font')}
                  >
                    Font ({report.summary.byCategory.font})
                  </button>
                  <button
                    type="button"
                    className={`pill-btn pill-spacing ${
                      categoryFilter === 'spacing' ? 'is-active' : ''
                    }`}
                    onClick={() => setCategoryFilter('spacing')}
                  >
                    Spacing ({report.summary.byCategory.spacing})
                  </button>
                  {hasZkIssues && (
                    <button
                      type="button"
                      className={`pill-btn pill-zk ${zkOnlyFilter ? 'is-active' : ''}`}
                      onClick={() => setZkOnlyFilter((v) => !v)}
                    >
                      ZK 7 (.z-*)
                    </button>
                  )}
                </div>

                <div className="search-wrap">
                  <Search size={13} className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm .z-button, selector hoặc giá trị..."
                  />
                </div>
              </div>

              {filteredIssues.length === 0 ? (
                <section className="empty-state" style={{ padding: '18px 14px' }}>
                  <p className="empty-desc">Không có lỗi nào khớp bộ lọc hiện tại.</p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setCategoryFilter('all');
                      setZkOnlyFilter(false);
                      setSearchQuery('');
                    }}
                  >
                    Đặt lại bộ lọc
                  </button>
                </section>
              ) : (
                <div className="issues-list">
                  {filteredIssues.map((issue) => {
                    const isSelected = issue.id === selectedIssueId;
                    return (
                      <button
                        key={issue.id}
                        type="button"
                        className={`issue-card cat-${issue.category} ${
                          isSelected ? 'is-selected' : ''
                        }`}
                        onClick={() => void handleFocusIssue(issue)}
                      >
                        <div className="issue-card-top">
                          <div className="issue-tags">
                            <span className={`cat-badge cat-${issue.category}`}>
                              {formatCategoryLabel(issue.category)}
                            </span>
                            {issue.zkWidgetClass && (
                              <span className="zk-widget-pill" title={issue.zkWidgetClass}>
                                {issue.zkWidgetClass}
                              </span>
                            )}
                          </div>
                          {issue.contrast && (
                            <span className="issue-ratio">
                              {issue.contrast.ratio.toFixed(2)}:1
                            </span>
                          )}
                        </div>

                        <p className="issue-title">{issue.title}</p>

                        <div className="issue-diff-line">
                          <span className="val-cur">{issue.currentValue}</span>
                          <span>→</span>
                          <span className="val-rec">{issue.recommendedValue}</span>
                        </div>

                        <div className="issue-card-foot">
                          {issue.contrast ? (
                            <span className="swatch-pair">
                              <span
                                className="swatch-box"
                                style={{
                                  background: issue.contrast.background,
                                  color: issue.contrast.foreground,
                                }}
                              >
                                Aa
                              </span>
                              <span>→</span>
                              <span
                                className="swatch-box"
                                style={{
                                  background: issue.contrast.background,
                                  color: issue.contrast.suggestedForeground,
                                }}
                              >
                                Aa
                              </span>
                              <span style={{ color: '#059669', fontWeight: 700 }}>
                                {issue.contrast.suggestedRatio.toFixed(2)}:1 {config.wcagLevel}
                              </span>
                            </span>
                          ) : (
                            <span className="selector-text" title={issue.selector}>
                              {issue.selector}
                            </span>
                          )}

                          <span className="locate-cue">
                            <Crosshair size={12} />
                            <span>{isSelected ? 'Đang soi' : 'Soi trên trang'}</span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )
        ) : activeTab === 'config' ? (
          /* Tab 2: Export Config (4 formats) */
          !report ? (
            <section className="empty-state">
              <div className="empty-icon icon-neutral">
                <FileCode2 size={22} />
              </div>
              <h2 className="empty-title">Chưa có dữ liệu để xuất Config</h2>
              <p className="empty-desc">
                Hãy quét trang hiện tại trước để sinh file <code>_zkvariables.less</code>,{' '}
                <code>zk-audit-override.css</code>, <code>tokens.css</code> và{' '}
                <code>tokens.json</code>.
              </p>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', maxWidth: 240 }}
                disabled={scanning}
                onClick={() => void runScan()}
              >
                <ScanSearch size={15} />
                <span>Quét trang hiện tại</span>
              </button>
            </section>
          ) : (
            <>
              <div className="format-grid">
                {exportedFiles.map((file) => (
                  <button
                    key={file.format}
                    type="button"
                    className={`format-btn ${selectedFormat === file.format ? 'is-active' : ''}`}
                    onClick={() => setSelectedFormat(file.format)}
                  >
                    <span className="format-name">{file.filename}</span>
                    <span className="format-label">{file.label}</span>
                  </button>
                ))}
              </div>

              {currentExportFile && (
                <>
                  <div className="hint-banner">
                    <FileCode2 size={14} style={{ flexShrink: 0, marginTop: 2, color: '#1D4ED8' }} />
                    <div>
                      <div>
                        Đường dẫn gợi ý: <code>{FORMAT_INTEGRATION_HINTS[currentExportFile.format].path}</code>
                      </div>
                      <div style={{ marginTop: 2 }}>
                        {FORMAT_INTEGRATION_HINTS[currentExportFile.format].note}
                      </div>
                    </div>
                  </div>

                  <pre className="code-preview">{currentExportFile.content}</pre>

                  <div className="action-row">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => void handleCopyConfig()}
                    >
                      {copiedFormat === currentExportFile.format ? (
                        <>
                          <Check size={14} />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy size={14} />
                          <span>Sao chép mã</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleDownloadConfig}
                    >
                      <Download size={14} />
                      <span>Tải file</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )
        ) : (
          /* Tab 3: Report & Settings */
          <>
            <section className="studio-card">
              <h3 className="card-title">
                <FileText size={15} color="#1D4ED8" />
                <span>Báo cáo cho Khách hàng & PM</span>
              </h3>
              <p className="card-desc">
                Mở file HTML độc lập trên trình duyệt để lọc lỗi trực quan hoặc bấm{' '}
                <strong>In / Lưu PDF</strong> khổ A4.
              </p>

              <button
                type="button"
                className="btn-primary"
                disabled={!report}
                onClick={handleDownloadHtmlReport}
              >
                <Download size={15} />
                <span>Tải Báo cáo HTML (In / Lưu PDF)</span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                disabled={!report}
                onClick={handleDownloadJsonSnapshot}
              >
                <FileJson size={14} />
                <span>Tải JSON Snapshot</span>
              </button>
            </section>

            <section className="studio-card">
              <h3 className="card-title">
                <Settings2 size={15} color="#1D4ED8" />
                <span>Quy tắc Kiểm định</span>
              </h3>

              <div className="field-group">
                <label className="field-label">Chuẩn tương phản WCAG 2.1</label>
                <div className="segmented">
                  {(['AA', 'AAA'] as WcagLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={`seg-btn ${config.wcagLevel === level ? 'is-active' : ''}`}
                      onClick={() => setConfig((prev) => ({ ...prev, wcagLevel: level }))}
                    >
                      {level === 'AA' ? 'WCAG AA (4.5:1)' : 'WCAG AAA (7.0:1)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Hệ lưới khoảng cách (Spacing Grid)</label>
                <div className="segmented">
                  {[4, 8].map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      className={`seg-btn ${config.spacingBaseUnit === unit ? 'is-active' : ''}`}
                      onClick={() => setConfig((prev) => ({ ...prev, spacingBaseUnit: unit }))}
                    >
                      Lưới {unit}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="allowed-fonts-input">
                  Danh sách Font cho phép (phẩy cách)
                </label>
                <input
                  id="allowed-fonts-input"
                  type="text"
                  className="text-input"
                  value={fontsInput}
                  onChange={(e) => setFontsInput(e.target.value)}
                  placeholder="Inter, Plus Jakarta Sans, Roboto, Segoe UI"
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={config.zk7Mode}
                  onChange={(e) => setConfig((prev) => ({ ...prev, zk7Mode: e.target.checked }))}
                />
                <span>Nhận diện & gắn nhãn widget ZK 7 (.z-*)</span>
              </label>

              <div className="action-row">
                <button
                  type="button"
                  className="btn-primary"
                  disabled={scanning}
                  onClick={() => void handleSaveSettings(true)}
                >
                  <Check size={14} />
                  <span>Lưu & Quét lại</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleResetSettings()}
                >
                  <RotateCcw size={13} />
                  <span>Mặc định</span>
                </button>
              </div>
            </section>
          </>
        )}
      </main>

      {toast && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};
