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
  GitCompareArrows,
  Globe,
  Layers,
  Loader2,
  Palette,
  PanelRightOpen,
  Plus,
  RotateCcw,
  ScanSearch,
  Search,
  Settings2,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  DEFAULT_AUDIT_CONFIG,
  aggregateMultiPageReport,
  exportAllConfigs,
  exportMultiPageConfigs,
  generateHtmlReport,
  generateMultiPageHtmlReport,
  normalizePageUrl,
  upsertPageReport,
  type AuditIssue,
  type AuditReport,
  type AuditRuleConfig,
  type ChecklistGroup,
  type ExportFormat,
  type IssueCategory,
  type ProductType,
  type WcagLevel,
} from '@ui-audit/core';
import {
  STORAGE_KEY_CONFIG,
  STORAGE_KEY_SESSION_PAGES,
  type ContentMessage,
  type LastReportResponse,
  type RunAuditResponse,
} from '../shared/messages';

type ActiveTab = 'issues' | 'config' | 'report';
type CategoryFilter = 'all' | IssueCategory;
type GroupFilter = 'all' | ChecklistGroup;
type SessionView = 'all' | string;
type ConfigExportScope = 'session' | 'page';

interface FlattenedIssueItem {
  key: string;
  issue: AuditIssue;
  page: AuditReport;
  pageIndex: number;
  pageKey: string;
  pageShortLabel: string;
}

const PRODUCT_TYPE_OPTIONS: Array<{ value: ProductType; label: string }> = [
  { value: 'management-app', label: 'App quản lý' },
  { value: 'portal', label: 'Portal / Tạp chí' },
  { value: 'ecommerce', label: 'Thương mại điện tử' },
];

const DEFAULT_BRAND_COLORS = ['#1D4ED8', '#0F172A'];

function parseHexColors(raw: string): string[] {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  const valid: string[] = [];
  for (const token of tokens) {
    const normalized = token.startsWith('#') ? token.toUpperCase() : `#${token.toUpperCase()}`;
    if (/^#([0-9A-F]{3}|[0-9A-F]{6})$/.test(normalized) && !valid.includes(normalized)) {
      valid.push(normalized);
    }
  }
  return valid;
}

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
    case 'brand':
      return 'Thương hiệu';
    case 'style':
      return 'Phong cách';
    case 'layout':
      return 'Bố cục';
    case 'color':
      return 'Màu sắc';
    case 'consistency':
      return 'Nhất quán';
    case 'hierarchy':
      return 'Phân cấp';
    case 'familiarity':
      return 'Quen thuộc';
  }
}

function getShortPageLabel(page: AuditReport, maxLen = 18): string {
  const title = (page.pageTitle || '').trim();
  if (title) {
    return title.length > maxLen ? `${title.slice(0, maxLen - 1)}…` : title;
  }
  try {
    const parsed = new URL(page.url);
    const path = parsed.pathname === '/' ? parsed.hostname : parsed.pathname;
    return path.length > maxLen ? `${path.slice(0, maxLen - 1)}…` : path;
  } catch {
    return page.url.slice(0, maxLen);
  }
}

function getPagePathLabel(page: AuditReport): string {
  try {
    const parsed = new URL(page.url);
    return parsed.pathname === '/' ? parsed.hostname : parsed.pathname;
  } catch {
    return page.url;
  }
}

function compactReportForStorage(report: AuditReport): AuditReport {
  return {
    ...report,
    issues: report.issues.map((issue) => ({
      ...issue,
      textSnippet: issue.textSnippet.slice(0, 60),
      evidence: undefined,
      rect: undefined,
    })),
  };
}

async function persistSessionPages(pages: AuditReport[]): Promise<boolean> {
  try {
    await chrome.storage.local.set({ [STORAGE_KEY_SESSION_PAGES]: pages });
    return true;
  } catch {
    // Gracefully handle storage quota by compacting non-essential fields and retrying once
    try {
      const compacted = pages.map(compactReportForStorage);
      await chrome.storage.local.set({ [STORAGE_KEY_SESSION_PAGES]: compacted });
      return true;
    } catch {
      return false;
    }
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

  // Multi-page persistent session (unlimited pages)
  const [sessionPages, setSessionPages] = useState<AuditReport[]>([]);
  const [selectedView, setSelectedView] = useState<SessionView>('all');
  const [confirmClearSession, setConfirmClearSession] = useState(false);

  const [overlayVisible, setOverlayVisible] = useState(false);
  const [selectedIssueKey, setSelectedIssueKey] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [pageFilter, setPageFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [zkOnlyFilter, setZkOnlyFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Export tab
  const [configScope, setConfigScope] = useState<ConfigExportScope>('session');
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('zk7-less');
  const [copiedFormat, setCopiedFormat] = useState<ExportFormat | null>(null);

  // Persistent rule settings
  const [config, setConfig] = useState<AuditRuleConfig>(DEFAULT_AUDIT_CONFIG);
  const [fontsInput, setFontsInput] = useState(DEFAULT_AUDIT_CONFIG.allowedFonts.join(', '));
  const [brandNameInput, setBrandNameInput] = useState(
    DEFAULT_AUDIT_CONFIG.brandProfile?.brandName ?? '',
  );
  const [brandColorsInput, setBrandColorsInput] = useState(
    (DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? DEFAULT_BRAND_COLORS).join(', '),
  );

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
    }, 2600);
  }, []);

  // Derived multi-page report
  const multiReport = useMemo(
    () => (sessionPages.length > 0 ? aggregateMultiPageReport(sessionPages) : null),
    [sessionPages],
  );

  const isAggregatedView = sessionPages.length >= 2 && selectedView === 'all';

  const activePageReport = useMemo<AuditReport | null>(() => {
    if (sessionPages.length === 0) return null;
    if (sessionPages.length === 1) return sessionPages[0];
    if (selectedView === 'all') return null;
    return (
      sessionPages.find((p) => normalizePageUrl(p.url) === selectedView) ??
      sessionPages[sessionPages.length - 1]
    );
  }, [selectedView, sessionPages]);

  const currentTabNormalizedUrl = useMemo(
    () => (tabInfo?.url ? normalizePageUrl(tabInfo.url) : null),
    [tabInfo],
  );

  const singlePageForConfig = useMemo<AuditReport | null>(() => {
    if (activePageReport) return activePageReport;
    if (currentTabNormalizedUrl) {
      const matched = sessionPages.find((p) => normalizePageUrl(p.url) === currentTabNormalizedUrl);
      if (matched) return matched;
    }
    return sessionPages[sessionPages.length - 1] ?? null;
  }, [activePageReport, currentTabNormalizedUrl, sessionPages]);

  const hasAnyZk7 = useMemo(() => {
    if (isAggregatedView) {
      return sessionPages.some((p) => p.zk7.detected);
    }
    return Boolean(activePageReport?.zk7.detected);
  }, [activePageReport, isAggregatedView, sessionPages]);

  const zk7BadgeInfo = useMemo(() => {
    if (isAggregatedView) {
      const zkPages = sessionPages.filter((p) => p.zk7.detected);
      if (zkPages.length === 0) return null;
      const version = zkPages.find((p) => p.zk7.version)?.zk7.version;
      const totalWidgets = zkPages.reduce((sum, p) => sum + p.zk7.widgetCount, 0);
      return {
        label: version ? `ZK ${version}` : 'ZK 7',
        title: `Phát hiện ${totalWidgets} widget ZK 7 trên ${zkPages.length}/${sessionPages.length} trang`,
      };
    }
    if (!activePageReport?.zk7.detected) return null;
    return {
      label: activePageReport.zk7.version ? `ZK ${activePageReport.zk7.version}` : 'ZK 7',
      title: `Phát hiện ${activePageReport.zk7.widgetCount} widget ZK 7`,
    };
  }, [activePageReport, isAggregatedView, sessionPages]);

  // Detect Side Panel vs Popup layout
  useEffect(() => {
    const checkLayout = () => {
      setIsSidePanel(window.innerWidth > 460 || window.innerHeight > 640);
    };
    checkLayout();
    window.addEventListener('resize', checkLayout);
    return () => window.removeEventListener('resize', checkLayout);
  }, []);

  // Load saved config + persistent multi-page session + active tab state on mount
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      let restoredPages: AuditReport[] = [];

      try {
        const stored = await chrome.storage.local.get([
          STORAGE_KEY_CONFIG,
          STORAGE_KEY_SESSION_PAGES,
        ]);

        const saved = stored?.[STORAGE_KEY_CONFIG] as Partial<AuditRuleConfig> | undefined;
        if (mounted && saved) {
          const mergedBrandColors =
            saved.brandProfile?.brandColors && saved.brandProfile.brandColors.length > 0
              ? saved.brandProfile.brandColors
              : (DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? DEFAULT_BRAND_COLORS);
          const mergedProductType: ProductType =
            saved.productType ?? DEFAULT_AUDIT_CONFIG.productType ?? 'management-app';
          const mergedEcommerce =
            saved.ecommerceMode ?? mergedProductType === 'ecommerce';
          const merged: AuditRuleConfig = {
            ...DEFAULT_AUDIT_CONFIG,
            ...saved,
            productType: mergedProductType,
            ecommerceMode: mergedEcommerce,
            brandProfile: {
              ...(DEFAULT_AUDIT_CONFIG.brandProfile ?? { brandColors: DEFAULT_BRAND_COLORS }),
              ...(saved.brandProfile ?? {}),
              brandColors: mergedBrandColors,
            },
          };
          setConfig(merged);
          setFontsInput(merged.allowedFonts.join(', '));
          setBrandNameInput(merged.brandProfile?.brandName ?? '');
          setBrandColorsInput(mergedBrandColors.join(', '));
        }

        const savedPages = stored?.[STORAGE_KEY_SESSION_PAGES];
        if (Array.isArray(savedPages) && savedPages.length > 0) {
          restoredPages = savedPages as AuditReport[];
        }
      } catch {
        // Fallback to default config & empty session
      }

      if (mounted && restoredPages.length > 0) {
        setSessionPages(restoredPages);
        if (restoredPages.length >= 2) {
          setSelectedView('all');
          setConfigScope('session');
        } else {
          setSelectedView(normalizePageUrl(restoredPages[0].url));
          setConfigScope('page');
        }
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
            setOverlayVisible(res.overlayVisible);
            const mergedPages = upsertPageReport(restoredPages, res.report);
            setSessionPages(mergedPages);
            if (mergedPages.length >= 2) {
              setSelectedView('all');
              setConfigScope('session');
            } else {
              setSelectedView(normalizePageUrl(res.report.url));
              setConfigScope('page');
            }
            void persistSessionPages(mergedPages);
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

        const newReport = res.report;
        const nextPages = upsertPageReport(sessionPages, newReport);
        const wasExisting = sessionPages.some(
          (p) => normalizePageUrl(p.url) === normalizePageUrl(newReport.url),
        );

        setSessionPages(nextPages);
        setOverlayVisible(newReport.issues.length > 0);
        setSelectedIssueKey(null);
        setConfirmClearSession(false);

        if (nextPages.length === 1) {
          setSelectedView(normalizePageUrl(newReport.url));
          setConfigScope('page');
        } else if (sessionPages.length < 2 || selectedView === 'all') {
          setSelectedView('all');
          setConfigScope('session');
        } else {
          setSelectedView(normalizePageUrl(newReport.url));
        }

        const savedOk = await persistSessionPages(nextPages);

        chrome.runtime
          .sendMessage({
            type: 'UPDATE_BADGE',
            tabId: tab.id,
            score: newReport.summary.score,
            issueCount: newReport.summary.totalIssues,
          })
          .catch(() => {});

        if (!savedOk) {
          showToast(
            `Đã quét (${nextPages.length} trang) — bộ nhớ cục bộ gần đầy, hãy xuất JSON phiên.`,
          );
        } else if (newReport.issues.length === 0) {
          showToast(
            nextPages.length > 1
              ? `Hoàn tất trang #${nextPages.length} — 100% đạt chuẩn!`
              : 'Hoàn tất quét — 100% đạt chuẩn!',
          );
        } else if (wasExisting) {
          showToast(
            `Đã cập nhật trang: ${newReport.summary.score}/100 (${newReport.issues.length} lỗi)`,
          );
        } else {
          showToast(
            nextPages.length > 1
              ? `Đã thêm trang #${nextPages.length}: ${newReport.summary.score}/100 (${newReport.issues.length} lỗi)`
              : `Đã quét xong: ${newReport.summary.score}/100 (${newReport.issues.length} lỗi)`,
          );
        }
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
    [config, selectedView, sessionPages, showToast],
  );

  const handleSelectSessionView = useCallback((view: SessionView) => {
    setSelectedView(view);
    setSelectedIssueKey(null);
    setPageFilter('all');
    if (view === 'all') {
      setConfigScope('session');
    } else {
      setConfigScope('page');
    }
  }, []);

  const handleRemovePage = useCallback(
    async (pageUrlToRemove: string) => {
      const targetKey = normalizePageUrl(pageUrlToRemove);
      const nextPages = sessionPages.filter((p) => normalizePageUrl(p.url) !== targetKey);
      setSessionPages(nextPages);
      setSelectedIssueKey(null);

      if (pageFilter === targetKey) {
        setPageFilter('all');
      }

      if (nextPages.length === 0) {
        setSelectedView('all');
        setConfigScope('page');
      } else if (nextPages.length === 1) {
        setSelectedView(normalizePageUrl(nextPages[0].url));
        setConfigScope('page');
      } else if (selectedView === targetKey) {
        setSelectedView('all');
        setConfigScope('session');
      }

      await persistSessionPages(nextPages);
      showToast('Đã xóa trang khỏi phiên kiểm định');
    },
    [pageFilter, selectedView, sessionPages, showToast],
  );

  const handleClearSession = useCallback(async () => {
    setSessionPages([]);
    setSelectedView('all');
    setSelectedIssueKey(null);
    setConfirmClearSession(false);
    setPageFilter('all');
    setGroupFilter('all');
    setCategoryFilter('all');
    setZkOnlyFilter(false);
    setSearchQuery('');

    try {
      await chrome.storage.local.remove(STORAGE_KEY_SESSION_PAGES);
    } catch {
      // Ignore storage error
    }

    if (tabInfo && !restrictedPage) {
      try {
        await sendToTab(tabInfo.id, { type: 'CLEAR_OVERLAY' });
      } catch {
        // Ignore if content script not active
      }
      setOverlayVisible(false);
    }

    showToast('Đã bắt đầu phiên kiểm định mới');
  }, [restrictedPage, showToast, tabInfo]);

  const handleClearOverlay = useCallback(async () => {
    if (!tabInfo) return;
    try {
      await sendToTab(tabInfo.id, { type: 'CLEAR_OVERLAY' });
      setOverlayVisible(false);
      setSelectedIssueKey(null);
      showToast('Đã xóa highlight trên trang');
    } catch {
      setOverlayVisible(false);
      setSelectedIssueKey(null);
    }
  }, [showToast, tabInfo]);

  const handleToggleOverlay = useCallback(async () => {
    if (!tabInfo || sessionPages.length === 0) return;
    const nextVisible = !overlayVisible;
    try {
      await ensureContentScript(tabInfo.id);
      await sendToTab(tabInfo.id, { type: 'TOGGLE_OVERLAY', visible: nextVisible });
      setOverlayVisible(nextVisible);
      if (!nextVisible) setSelectedIssueKey(null);
      showToast(nextVisible ? 'Đã bật lớp phủ highlight' : 'Đã tạm ẩn lớp phủ highlight');
    } catch {
      showToast('Không thể cập nhật lớp phủ trên trang');
    }
  }, [overlayVisible, sessionPages.length, showToast, tabInfo]);

  const handleFocusIssue = useCallback(
    async (issue: AuditIssue, pageUrl: string, itemKey: string) => {
      const targetKey = normalizePageUrl(pageUrl);
      const tabMatches =
        Boolean(tabInfo) &&
        !restrictedPage &&
        currentTabNormalizedUrl !== null &&
        currentTabNormalizedUrl === targetKey;

      if (!tabMatches || !tabInfo) {
        showToast('Chuyển sang tab chứa trang đó để soi trực tiếp trên DOM');
        return;
      }

      setSelectedIssueKey(itemKey);
      try {
        await ensureContentScript(tabInfo.id);
        await sendToTab(tabInfo.id, { type: 'FOCUS_ISSUE', issueId: issue.id });
        setOverlayVisible(true);
      } catch {
        showToast('Không thể định vị phần tử trên trang');
      }
    },
    [currentTabNormalizedUrl, restrictedPage, showToast, tabInfo],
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

  const useMultiPageConfig = sessionPages.length > 1 && configScope === 'session' && multiReport !== null;

  const exportedFiles = useMemo(() => {
    if (useMultiPageConfig && multiReport) {
      return exportMultiPageConfigs(multiReport);
    }
    if (!singlePageForConfig) return [];
    return exportAllConfigs(singlePageForConfig);
  }, [multiReport, singlePageForConfig, useMultiPageConfig]);

  const currentExportFile = useMemo(() => {
    return (
      exportedFiles.find((file) => file.format === selectedFormat) ?? exportedFiles[0] ?? null
    );
  }, [exportedFiles, selectedFormat]);

  // Flatten issues for current view (either aggregated across all pages or single page)
  const scopedIssueItems = useMemo<FlattenedIssueItem[]>(() => {
    if (isAggregatedView) {
      const list: FlattenedIssueItem[] = [];
      sessionPages.forEach((page, pageIndex) => {
        const pageKey = normalizePageUrl(page.url);
        const pageShortLabel = getShortPageLabel(page, 20);
        for (const issue of page.issues) {
          list.push({
            key: `${pageKey}::${issue.id}`,
            issue,
            page,
            pageIndex,
            pageKey,
            pageShortLabel,
          });
        }
      });
      return list;
    }

    if (!activePageReport) return [];
    const pageIndex = Math.max(
      0,
      sessionPages.findIndex(
        (p) => normalizePageUrl(p.url) === normalizePageUrl(activePageReport.url),
      ),
    );
    const pageKey = normalizePageUrl(activePageReport.url);
    const pageShortLabel = getShortPageLabel(activePageReport, 20);
    return activePageReport.issues.map((issue) => ({
      key: `${pageKey}::${issue.id}`,
      issue,
      page: activePageReport,
      pageIndex,
      pageKey,
      pageShortLabel,
    }));
  }, [activePageReport, isAggregatedView, sessionPages]);

  const pageScopedItems = useMemo(() => {
    if (!isAggregatedView || pageFilter === 'all') return scopedIssueItems;
    return scopedIssueItems.filter((item) => item.pageKey === pageFilter);
  }, [isAggregatedView, pageFilter, scopedIssueItems]);

  const hasZkIssues = useMemo(() => {
    return hasAnyZk7 || pageScopedItems.some((item) => Boolean(item.issue.zkWidgetClass));
  }, [hasAnyZk7, pageScopedItems]);

  const groupIssueCounts = useMemo(() => {
    const counts: Record<ChecklistGroup, number> = {
      UI_01: 0,
      UI_02: 0,
      UI_03: 0,
      UI_04: 0,
      UI_05: 0,
      UI_06: 0,
      UI_07: 0,
      UI_08: 0,
    };
    for (const item of pageScopedItems) {
      const grp = item.issue.checklistGroup;
      if (grp && counts[grp] !== undefined) {
        counts[grp] += 1;
      }
    }
    return counts;
  }, [pageScopedItems]);

  const categoryCounts = useMemo(() => {
    let wcag = 0;
    let font = 0;
    let spacing = 0;
    for (const item of pageScopedItems) {
      if (item.issue.category === 'wcag') wcag += 1;
      else if (item.issue.category === 'font') font += 1;
      else if (item.issue.category === 'spacing') spacing += 1;
    }
    return { wcag, font, spacing };
  }, [pageScopedItems]);

  const parsedPreviewColors = useMemo(
    () => parseHexColors(brandColorsInput),
    [brandColorsInput],
  );

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pageScopedItems.filter(({ issue, page }) => {
      if (groupFilter !== 'all' && issue.checklistGroup !== groupFilter) return false;
      if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
      if (zkOnlyFilter && !issue.zkWidgetClass) return false;
      if (!q) return true;
      return (
        issue.selector.toLowerCase().includes(q) ||
        (issue.zkWidgetClass?.toLowerCase().includes(q) ?? false) ||
        (issue.checklistCode?.toLowerCase().includes(q) ?? false) ||
        (issue.checklistGroup?.toLowerCase().includes(q) ?? false) ||
        issue.title.toLowerCase().includes(q) ||
        issue.currentValue.toLowerCase().includes(q) ||
        issue.textSnippet.toLowerCase().includes(q) ||
        page.pageTitle.toLowerCase().includes(q) ||
        page.url.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, groupFilter, pageScopedItems, searchQuery, zkOnlyFilter]);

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
    if (sessionPages.length === 0 || !multiReport) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (sessionPages.length > 1) {
      const html = generateMultiPageHtmlReport(multiReport);
      const filename = `ui-audit-multipage-${sessionPages.length}-pages-${dateStamp}.html`;
      downloadBlob(html, filename, 'text/html;charset=utf-8');
      showToast(`Đã tải báo cáo đa trang (${sessionPages.length} trang)`);
    } else {
      const single = sessionPages[0];
      const html = generateHtmlReport(single);
      const filename = `ui-audit-report-${dateStamp}.html`;
      downloadBlob(html, filename, 'text/html;charset=utf-8');
      showToast(`Đã tải báo cáo ${filename}`);
    }
  }, [multiReport, sessionPages, showToast]);

  const handleDownloadSessionJson = useCallback(() => {
    if (sessionPages.length === 0 || !multiReport) return;
    const filename = `ui-audit-session-${sessionPages.length}-pages.json`;
    downloadBlob(
      JSON.stringify(multiReport, null, 2),
      filename,
      'application/json;charset=utf-8',
    );
    showToast(`Đã xuất ${filename}`);
  }, [multiReport, sessionPages.length, showToast]);

  const handleProductTypeChange = useCallback((productType: ProductType) => {
    const isEcommerce = productType === 'ecommerce';
    setConfig((prev) => ({
      ...prev,
      productType,
      ecommerceMode: isEcommerce,
      brandProfile: {
        ...(prev.brandProfile ?? { brandColors: DEFAULT_BRAND_COLORS }),
        requireBctFooter: isEcommerce,
      },
    }));
  }, []);

  const handleSaveSettings = useCallback(
    async (andRescan: boolean) => {
      const parsedFonts = fontsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const parsedColors = parseHexColors(brandColorsInput);
      const nextBrandColors =
        parsedColors.length > 0
          ? parsedColors
          : (DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? DEFAULT_BRAND_COLORS);
      const nextProductType: ProductType = config.productType ?? 'management-app';
      const isEcommerce = nextProductType === 'ecommerce';
      const trimmedBrandName = brandNameInput.trim();

      const nextConfig: AuditRuleConfig = {
        ...config,
        allowedFonts: parsedFonts.length > 0 ? parsedFonts : DEFAULT_AUDIT_CONFIG.allowedFonts,
        productType: nextProductType,
        ecommerceMode: isEcommerce,
        brandProfile: {
          ...(config.brandProfile ?? { brandColors: nextBrandColors }),
          brandName: trimmedBrandName || undefined,
          brandColors: nextBrandColors,
          requireBctFooter: isEcommerce,
        },
      };

      setConfig(nextConfig);
      setFontsInput(nextConfig.allowedFonts.join(', '));
      setBrandNameInput(trimmedBrandName);
      setBrandColorsInput(nextBrandColors.join(', '));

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
    [brandColorsInput, brandNameInput, config, fontsInput, restrictedPage, runScan, showToast],
  );

  const handleResetSettings = useCallback(async () => {
    const defaultColors = DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? DEFAULT_BRAND_COLORS;
    setConfig(DEFAULT_AUDIT_CONFIG);
    setFontsInput(DEFAULT_AUDIT_CONFIG.allowedFonts.join(', '));
    setBrandNameInput(DEFAULT_AUDIT_CONFIG.brandProfile?.brandName ?? '');
    setBrandColorsInput(defaultColors.join(', '));
    try {
      await chrome.storage.local.set({ [STORAGE_KEY_CONFIG]: DEFAULT_AUDIT_CONFIG });
    } catch {
      // Ignore
    }
    showToast('Đã khôi phục quy tắc mặc định');
  }, [showToast]);

  const jumpToCategory = (cat: IssueCategory) => {
    setGroupFilter('all');
    setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
    setActiveTab('issues');
  };

  const hasSessionData = sessionPages.length > 0 && multiReport !== null;
  const showRestrictedOnly = restrictedPage && !hasSessionData;

  // Score strip metrics (aggregated vs single page)
  const scoreDisplay = useMemo(() => {
    if (!hasSessionData || !multiReport) return null;
    if (isAggregatedView) {
      return {
        score: multiReport.summary.averageScore,
        grade: multiReport.summary.grade,
        sub: `TB ${multiReport.summary.totalPages} trang · ${multiReport.summary.totalIssues} lỗi`,
        wcag: multiReport.summary.byCategory.wcag,
        font: multiReport.summary.byCategory.font,
        spacing: multiReport.summary.byCategory.spacing,
      };
    }
    const page = activePageReport ?? sessionPages[0];
    if (!page) return null;
    return {
      score: page.summary.score,
      grade: page.summary.grade,
      sub: `${page.summary.totalElementsScanned} phần tử · ${config.wcagLevel}`,
      wcag: page.summary.byCategory.wcag,
      font: page.summary.byCategory.font,
      spacing: page.summary.byCategory.spacing,
    };
  }, [activePageReport, config.wcagLevel, hasSessionData, isAggregatedView, multiReport, sessionPages]);

  const tabIssueCount = useMemo(() => {
    if (!hasSessionData || !multiReport) return null;
    if (isAggregatedView) {
      return multiReport.summary.totalIssues;
    }
    return activePageReport?.issues.length ?? 0;
  }, [activePageReport, hasSessionData, isAggregatedView, multiReport]);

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
            {zk7BadgeInfo && (
              <span className="zk-badge" title={zk7BadgeInfo.title}>
                {zk7BadgeInfo.label}
              </span>
            )}
          </div>

          <div className="header-actions-top">
            {hasSessionData && !restrictedPage && (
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
      {scoreDisplay && (
        <section className="score-strip" aria-label="Điểm sức khỏe giao diện">
          <div className="score-main">
            <span className={`score-grade ${getGradeClass(scoreDisplay.score)}`}>
              {scoreDisplay.grade}
            </span>
            <div className="score-meta">
              <span className="score-value">{scoreDisplay.score}/100</span>
              <span className="score-sub">{scoreDisplay.sub}</span>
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
              <span className="counter-num">{scoreDisplay.wcag}</span>
            </button>
            <button
              type="button"
              className="counter-chip chip-font"
              onClick={() => jumpToCategory('font')}
              title="Lọc lỗi sai lệch Font"
            >
              <span>Font</span>
              <span className="counter-num">{scoreDisplay.font}</span>
            </button>
            <button
              type="button"
              className="counter-chip chip-spacing"
              onClick={() => jumpToCategory('spacing')}
              title="Lọc lỗi lệch lưới Spacing"
            >
              <span>Spc</span>
              <span className="counter-num">{scoreDisplay.spacing}</span>
            </button>
          </div>
        </section>
      )}

      {/* Session Strip / Page Switcher (Multi-Page Audit Session — Sprint 3) */}
      {hasSessionData && multiReport && (
        <section className="session-strip" aria-label="Phiên kiểm định đa trang">
          <div className="session-strip-head">
            <div className="session-strip-title">
              <Layers size={12} />
              <span>Phiên: {sessionPages.length} trang</span>
              {multiReport.crossPageIssues.length > 0 && (
                <span
                  className="session-cross-pill"
                  title={`Phát hiện ${multiReport.crossPageIssues.length} sai lệch đối chiếu chéo giữa các trang`}
                >
                  <GitCompareArrows size={10} />
                  <span>{multiReport.crossPageIssues.length} chéo</span>
                </span>
              )}
            </div>

            {confirmClearSession ? (
              <div className="session-confirm-row">
                <span className="session-confirm-text">Xóa {sessionPages.length} trang?</span>
                <button
                  type="button"
                  className="session-action-btn is-danger"
                  onClick={() => void handleClearSession()}
                >
                  Xóa hết
                </button>
                <button
                  type="button"
                  className="session-action-btn"
                  onClick={() => setConfirmClearSession(false)}
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="session-action-btn"
                onClick={() => setConfirmClearSession(true)}
                title="Xóa toàn bộ trang trong phiên hiện tại để bắt đầu phiên mới"
              >
                <Plus size={11} />
                <span>Phiên mới</span>
              </button>
            )}
          </div>

          <div className="session-pills-row" role="tablist" aria-label="Chọn phạm vi xem phiên">
            {sessionPages.length >= 2 && (
              <button
                type="button"
                role="tab"
                aria-selected={isAggregatedView}
                className={`session-pill session-pill-all ${isAggregatedView ? 'is-active' : ''}`}
                onClick={() => handleSelectSessionView('all')}
              >
                <span>Tổng hợp ({sessionPages.length} trang)</span>
              </button>
            )}

            {sessionPages.map((page, index) => {
              const pageKey = normalizePageUrl(page.url);
              const isSelected =
                !isAggregatedView &&
                activePageReport !== null &&
                normalizePageUrl(activePageReport.url) === pageKey;
              const isCurrentTab = currentTabNormalizedUrl === pageKey;

              return (
                <div
                  key={pageKey}
                  className={`session-pill-item ${isSelected ? 'is-active' : ''}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className="session-pill-btn"
                    onClick={() => handleSelectSessionView(pageKey)}
                    title={`Trang ${index + 1}: ${page.pageTitle || page.url}\n${page.url}\nĐiểm: ${page.summary.score}/100 (${page.issues.length} lỗi)`}
                  >
                    {isCurrentTab && <span className="session-live-dot" title="Tab đang mở" />}
                    <span className="session-pill-idx">T{index + 1}:</span>
                    <span className="session-pill-name">{getShortPageLabel(page, 16)}</span>
                    <span className="session-pill-score">{page.summary.score}</span>
                  </button>
                  <button
                    type="button"
                    className="session-pill-remove"
                    aria-label={`Xóa trang ${index + 1} khỏi phiên`}
                    title="Xóa trang này khỏi phiên"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleRemovePage(page.url);
                    }}
                  >
                    <X size={10} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Navigation Tabs */}
      {!showRestrictedOnly && (
        <nav className="tabs-nav" aria-label="Điều hướng chính">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'issues' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('issues')}
          >
            <span>Lỗi</span>
            {tabIssueCount !== null && <span className="tab-count">{tabIssueCount}</span>}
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

        {restrictedPage && hasSessionData && (
          <div className="info-banner">
            <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Tab hiện tại bị trình duyệt hạn chế quét — bạn vẫn có thể xem & xuất báo cáo cho phiên{' '}
              <strong>{sessionPages.length} trang</strong> đã lưu.
            </span>
          </div>
        )}

        {/* Restricted Page Empty State */}
        {showRestrictedOnly ? (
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
          !hasSessionData || !multiReport ? (
            /* Not Scanned Yet Empty State */
            <section className="empty-state">
              <div className="empty-icon icon-neutral">
                <ScanSearch size={22} />
              </div>
              <h2 className="empty-title">Sẵn sàng kiểm định giao diện 100% Local</h2>
              <p className="empty-desc">
                Quét trực tiếp DOM thật trên nhiều trang liên tiếp — không giới hạn số trang, không
                gửi dữ liệu ra ngoài.
              </p>
              <ul className="benefit-list">
                <li>
                  <span className="benefit-dot" />
                  <span>Phát hiện lệch Font, độ tương phản WCAG 2.1 & lưới Spacing</span>
                </li>
                <li>
                  <span className="benefit-dot" />
                  <span>Đối chiếu chéo đa trang (UI_06.3 Header/Sidebar, UI_06.1, UI_01.1)</span>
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
          ) : (
            <>
              {/* Cross-Page Issues Block (when in Aggregated View & crossPageIssues > 0) */}
              {isAggregatedView && multiReport.crossPageIssues.length > 0 && (
                <section className="cross-page-panel" aria-label="Đối chiếu chéo liên trang">
                  <div className="cross-page-header">
                    <div className="cross-page-title">
                      <GitCompareArrows size={14} />
                      <span>Đối chiếu chéo liên trang ({multiReport.crossPageIssues.length})</span>
                    </div>
                    <span className="cross-page-sub">UI_06.3 · UI_06.1 · UI_01.1</span>
                  </div>

                  <div className="cross-page-list">
                    {multiReport.crossPageIssues.map((cp) => (
                      <div
                        key={cp.id}
                        className={`cross-card ${
                          cp.severity === 'error' ? 'sev-error' : 'sev-warning'
                        }`}
                      >
                        <div className="cross-card-top">
                          <div className="issue-tags">
                            <span className="cross-code-badge">{cp.checklistCode}</span>
                            <span
                              className={`cross-sev-badge ${
                                cp.severity === 'error' ? 'sev-error' : 'sev-warning'
                              }`}
                            >
                              {cp.severity === 'error' ? 'Lỗi nghiêm trọng' : 'Cảnh báo'}
                            </span>
                            {cp.region && <span className="cross-region-pill">{cp.region}</span>}
                          </div>
                        </div>

                        <p className="cross-card-title">{cp.title}</p>
                        <p className="cross-card-msg">{cp.message}</p>

                        <div className="issue-diff-line">
                          <span className="val-rec" title="Mốc chuẩn">
                            Chuẩn: {cp.expected}
                          </span>
                          <span>≠</span>
                          <span className="val-cur" title="Thực tế sai lệch">
                            {cp.actual}
                          </span>
                        </div>

                        {cp.affectedPages.length > 0 && (
                          <div className="cross-affected-row">
                            {cp.affectedPages.map((ap, idx) => (
                              <button
                                key={`${cp.id}-${idx}`}
                                type="button"
                                className="cross-page-chip"
                                title={`Nhấn để mở chi tiết: ${ap.url}`}
                                onClick={() => handleSelectSessionView(normalizePageUrl(ap.url))}
                              >
                                <span className="cross-chip-title">{ap.title}</span>
                                <span className="cross-chip-detail">{ap.detail}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Empty 100% Pass State */}
              {scopedIssueItems.length === 0 &&
              (!isAggregatedView || multiReport.crossPageIssues.length === 0) ? (
                <section className="empty-state">
                  <div className="empty-icon icon-pass">
                    <CheckCircle2 size={24} />
                  </div>
                  <h2 className="empty-title" style={{ color: '#059669' }}>
                    Tuyệt vời! Không phát hiện lỗi giao diện
                  </h2>
                  <p className="empty-desc">
                    {isAggregatedView ? (
                      <>
                        Toàn phiên <strong>{sessionPages.length} trang</strong> đạt trung bình{' '}
                        <strong>{multiReport.summary.averageScore}/100</strong> (
                        {multiReport.summary.grade}).
                      </>
                    ) : (
                      <>
                        Trang đạt <strong>{activePageReport?.summary.score}/100</strong> (
                        {activePageReport?.summary.grade}) trên{' '}
                        {activePageReport?.summary.totalElementsScanned} phần tử theo chuẩn WCAG{' '}
                        {config.wcagLevel} & lưới {config.spacingBaseUnit}px.
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setActiveTab('report')}
                  >
                    <FileText size={14} />
                    <span>
                      {sessionPages.length > 1
                        ? `Tải Báo cáo Đa trang (${sessionPages.length} trang)`
                        : 'Tải Báo cáo HTML (In / Lưu PDF)'}
                    </span>
                  </button>
                </section>
              ) : (
                /* Issues Filter + List */
                <>
                  <div className="filter-bar">
                    {/* Aggregated View: Filter by Page */}
                    {isAggregatedView && (
                      <div className="page-filter-row">
                        <Globe size={12} className="page-filter-icon" />
                        <select
                          className="page-filter-select"
                          aria-label="Lọc lỗi theo trang"
                          value={pageFilter}
                          onChange={(e) => setPageFilter(e.target.value)}
                        >
                          <option value="all">
                            Tất cả trang ({sessionPages.length} trang · {scopedIssueItems.length}{' '}
                            lỗi)
                          </option>
                          {sessionPages.map((p, idx) => {
                            const key = normalizePageUrl(p.url);
                            return (
                              <option key={key} value={key}>
                                Trang {idx + 1}: {getShortPageLabel(p, 28)} ({p.issues.length} lỗi)
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}

                    {/* 8 Checklist Group Filter Pills (UI_01..UI_08) */}
                    <div
                      className="group-pills"
                      role="group"
                      aria-label="Lọc theo nhóm tiêu chí UI_01 đến UI_08"
                    >
                      <button
                        type="button"
                        className={`group-pill ${groupFilter === 'all' ? 'is-active' : ''}`}
                        onClick={() => setGroupFilter('all')}
                      >
                        <span>Tất cả</span>
                        <span className="group-pill-count">{pageScopedItems.length}</span>
                      </button>
                      {ALL_CHECKLIST_GROUPS.map((group) => {
                        const meta = CHECKLIST_GROUP_META[group];
                        const count = groupIssueCounts[group] ?? 0;
                        const isActive = groupFilter === group;
                        return (
                          <button
                            key={group}
                            type="button"
                            className={`group-pill ${count > 0 ? 'has-issues' : 'is-zero'} ${
                              isActive ? 'is-active' : ''
                            }`}
                            style={
                              {
                                '--group-color': meta.signalColor,
                                '--group-bg': meta.bgTint,
                              } as React.CSSProperties
                            }
                            title={`${group} — ${meta.label} (${count} mục)`}
                            onClick={() =>
                              setGroupFilter((prev) => (prev === group ? 'all' : group))
                            }
                          >
                            <span className="group-pill-code">{group}</span>
                            <span className="group-pill-count">{count}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Quick Category + ZK 7 Filters */}
                    <div className="filter-pills">
                      <button
                        type="button"
                        className={`pill-btn pill-wcag ${categoryFilter === 'wcag' ? 'is-active' : ''}`}
                        onClick={() =>
                          setCategoryFilter((prev) => (prev === 'wcag' ? 'all' : 'wcag'))
                        }
                      >
                        WCAG ({categoryCounts.wcag})
                      </button>
                      <button
                        type="button"
                        className={`pill-btn pill-font ${categoryFilter === 'font' ? 'is-active' : ''}`}
                        onClick={() =>
                          setCategoryFilter((prev) => (prev === 'font' ? 'all' : 'font'))
                        }
                      >
                        Font ({categoryCounts.font})
                      </button>
                      <button
                        type="button"
                        className={`pill-btn pill-spacing ${
                          categoryFilter === 'spacing' ? 'is-active' : ''
                        }`}
                        onClick={() =>
                          setCategoryFilter((prev) => (prev === 'spacing' ? 'all' : 'spacing'))
                        }
                      >
                        Spacing ({categoryCounts.spacing})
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
                        placeholder={
                          isAggregatedView
                            ? 'Tìm trang, .z-button, UI_04.2, selector...'
                            : 'Tìm .z-button, UI_04.2, tiêu đề, selector...'
                        }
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
                          setPageFilter('all');
                          setGroupFilter('all');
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
                      {filteredIssues.map((item) => {
                        const { issue, page, pageIndex, pageKey, pageShortLabel } = item;
                        const isSelected = item.key === selectedIssueKey;
                        const groupMeta = CHECKLIST_GROUP_META[issue.checklistGroup];
                        const accentColor = groupMeta?.signalColor ?? '#1D4ED8';
                        const accentBg = groupMeta?.bgTint ?? '#EFF6FF';
                        const canHighlightOnTab =
                          !restrictedPage &&
                          currentTabNormalizedUrl !== null &&
                          currentTabNormalizedUrl === pageKey;

                        return (
                          <button
                            key={item.key}
                            type="button"
                            className={`issue-card ${isSelected ? 'is-selected' : ''}`}
                            style={{ '--issue-accent': accentColor } as React.CSSProperties}
                            onClick={() => void handleFocusIssue(issue, page.url, item.key)}
                          >
                            <div className="issue-card-top">
                              <div className="issue-tags">
                                <span
                                  className="code-badge"
                                  style={{
                                    background: accentBg,
                                    color: accentColor,
                                    borderColor: `${accentColor}33`,
                                  }}
                                  title={
                                    groupMeta
                                      ? `${issue.checklistCode} · ${groupMeta.label}`
                                      : formatCategoryLabel(issue.category)
                                  }
                                >
                                  {issue.checklistCode || formatCategoryLabel(issue.category)}
                                </span>
                                {isAggregatedView && (
                                  <span
                                    className="page-source-pill"
                                    title={`Trang ${pageIndex + 1}: ${page.pageTitle || page.url}\n${page.url}`}
                                  >
                                    T{pageIndex + 1} · {pageShortLabel}
                                  </span>
                                )}
                                {issue.verificationMode === 'semi-auto' && (
                                  <span
                                    className="qa-review-badge"
                                    title="Tiêu chí bán tự động — cần QA xác nhận thêm"
                                  >
                                    Cần QA duyệt
                                  </span>
                                )}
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

                              <span
                                className={`locate-cue ${!canHighlightOnTab ? 'is-other-tab' : ''}`}
                                title={
                                  canHighlightOnTab
                                    ? 'Nhấn để cuộn & highlight trong Shadow DOM'
                                    : `Trang nguồn: ${getPagePathLabel(page)}`
                                }
                              >
                                <Crosshair size={12} />
                                <span>
                                  {canHighlightOnTab
                                    ? isSelected
                                      ? 'Đang soi'
                                      : 'Soi trên trang'
                                    : 'Tab khác'}
                                </span>
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </>
          )
        ) : activeTab === 'config' ? (
          /* Tab 2: Export Config (4 formats, single or aggregated multi-page) */
          !hasSessionData ? (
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
                disabled={scanning || restrictedPage}
                onClick={() => void runScan()}
              >
                <ScanSearch size={15} />
                <span>Quét trang hiện tại</span>
              </button>
            </section>
          ) : (
            <>
              {sessionPages.length > 1 && (
                <div className="config-scope-card">
                  <div className="segmented">
                    <button
                      type="button"
                      className={`seg-btn ${configScope === 'session' ? 'is-active' : ''}`}
                      onClick={() => setConfigScope('session')}
                    >
                      Toàn phiên ({sessionPages.length} trang)
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${configScope === 'page' ? 'is-active' : ''}`}
                      onClick={() => setConfigScope('page')}
                    >
                      Trang đang chọn
                    </button>
                  </div>
                  <p className="config-scope-note">
                    {useMultiPageConfig
                      ? `Đang gộp & khử trùng lặp quy tắc .z-* / CSS từ tất cả ${sessionPages.length} trang.`
                      : `Đang xuất riêng cho: ${singlePageForConfig ? getShortPageLabel(singlePageForConfig, 32) : 'Trang hiện tại'}.`}
                  </p>
                </div>
              )}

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
                        Đường dẫn gợi ý:{' '}
                        <code>{FORMAT_INTEGRATION_HINTS[currentExportFile.format].path}</code>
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
                <span>
                  {sessionPages.length > 1
                    ? `Báo cáo Đa trang (${sessionPages.length} trang)`
                    : 'Báo cáo cho Khách hàng & PM'}
                </span>
              </h3>
              <p className="card-desc">
                {sessionPages.length > 1 ? (
                  <>
                    Gồm Executive Summary toàn phiên, bảng điểm {sessionPages.length} trang, đối
                    chiếu chéo <code>UI_06.3</code> và bộ lọc kép — sẵn sàng{' '}
                    <strong>In / Lưu PDF</strong> khổ A4.
                  </>
                ) : (
                  <>
                    Mở file HTML độc lập trên trình duyệt để lọc lỗi trực quan hoặc bấm{' '}
                    <strong>In / Lưu PDF</strong> khổ A4.
                  </>
                )}
              </p>

              <button
                type="button"
                className="btn-primary"
                disabled={!hasSessionData}
                onClick={handleDownloadHtmlReport}
              >
                <Download size={15} />
                <span>
                  {sessionPages.length > 1
                    ? `Tải Báo cáo HTML Đa trang (${sessionPages.length} trang — In/Lưu PDF)`
                    : 'Tải Báo cáo HTML (In / Lưu PDF)'}
                </span>
              </button>

              <button
                type="button"
                className="btn-secondary"
                disabled={!hasSessionData}
                onClick={handleDownloadSessionJson}
              >
                <FileJson size={14} />
                <span>Xuất JSON phiên (mở trên Dashboard)</span>
              </button>
            </section>

            <section className="studio-card">
              <h3 className="card-title">
                <Palette size={15} color="#1D4ED8" />
                <span>Thương hiệu & Loại sản phẩm</span>
              </h3>

              <div className="field-group">
                <label className="field-label">Loại sản phẩm</label>
                <div className="segmented segmented-3">
                  {PRODUCT_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`seg-btn seg-btn-compact ${
                        (config.productType ?? 'management-app') === opt.value ? 'is-active' : ''
                      }`}
                      onClick={() => handleProductTypeChange(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {(config.productType ?? 'management-app') === 'ecommerce' && (
                  <p className="field-hint">
                    Tự động bật kiểm tra liên kết Bộ Công Thương (<code>online.gov.vn</code> — UI_01.4).
                  </p>
                )}
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="brand-name-input">
                  Tên thương hiệu (tùy chọn)
                </label>
                <input
                  id="brand-name-input"
                  type="text"
                  className="text-input text-input-sans"
                  value={brandNameInput}
                  onChange={(e) => setBrandNameInput(e.target.value)}
                  placeholder="VD: VietERP, Cổng dịch vụ công..."
                />
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label className="field-label" htmlFor="brand-colors-input">
                    Màu thương hiệu (Hex, phẩy cách)
                  </label>
                  {parsedPreviewColors.length > 0 && (
                    <span className="brand-swatches" aria-label="Xem trước màu thương hiệu">
                      {parsedPreviewColors.slice(0, 6).map((hex) => (
                        <span
                          key={hex}
                          className="brand-swatch-dot"
                          style={{ background: hex }}
                          title={hex}
                        />
                      ))}
                    </span>
                  )}
                </div>
                <input
                  id="brand-colors-input"
                  type="text"
                  className="text-input"
                  value={brandColorsInput}
                  onChange={(e) => setBrandColorsInput(e.target.value)}
                  placeholder="#1D4ED8, #0F172A, #DC2626"
                />
              </div>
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
