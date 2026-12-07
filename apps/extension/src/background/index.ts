import type { BackgroundMessage } from '../shared/messages';

function getBadgeColor(score: number): string {
  if (score >= 85) return '#059669'; // Emerald
  if (score >= 65) return '#D97706'; // Amber
  return '#DC2626'; // Crimson
}

async function updateTabBadge(tabId: number, score: number | null): Promise<void> {
  try {
    if (score === null) {
      await chrome.action.setBadgeText({ tabId, text: '' });
      return;
    }

    const rounded = Math.max(0, Math.min(100, Math.round(score)));
    await chrome.action.setBadgeText({ tabId, text: String(rounded) });
    await chrome.action.setBadgeBackgroundColor({
      tabId,
      color: getBadgeColor(rounded),
    });

    if (typeof chrome.action.setBadgeTextColor === 'function') {
      await chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
    }
  } catch {
    // Tab may have been closed before badge update completed
  }
}

function configureSidePanel(): void {
  if (chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === 'function') {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: false })
      .catch(() => {
        // Ignore if not supported in current Chromium version
      });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  configureSidePanel();
});

chrome.runtime.onStartup.addListener(() => {
  configureSidePanel();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    void updateTabBadge(tabId, null);
  }
});

chrome.runtime.onMessage.addListener(
  (message: BackgroundMessage, sender, sendResponse) => {
    if (message?.type === 'UPDATE_BADGE') {
      const targetTabId = message.tabId ?? sender.tab?.id;
      if (typeof targetTabId === 'number') {
        void updateTabBadge(targetTabId, message.score).then(() => {
          sendResponse({ ok: true });
        });
        return true;
      }
      sendResponse({ ok: false, error: 'Missing tabId' });
    }
    return false;
  },
);
