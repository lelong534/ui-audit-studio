import {
  CHECKLIST_GROUP_META,
  DEFAULT_AUDIT_CONFIG,
  scanDocument,
  type AuditIssue,
  type AuditReport,
  type AuditRuleConfig,
  type IssueCategory,
} from '@ui-audit/core';
import type { ContentMessage } from '../shared/messages';

const OVERLAY_ROOT_ID = 'ui-audit-overlay-root';
const EXTENSION_VERSION = '1.1.0';

interface OverlayPalette {
  stroke: string;
  fill: string;
  focusFill: string;
  label: string;
  bgLight: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(29, 78, 216, ${alpha})`;
}

const CATEGORY_COLORS: Record<IssueCategory, OverlayPalette> = {
  wcag: {
    stroke: '#DC2626',
    fill: 'rgba(220, 38, 38, 0.08)',
    focusFill: 'rgba(220, 38, 38, 0.16)',
    label: 'WCAG',
    bgLight: '#FEF2F2',
  },
  font: {
    stroke: '#D97706',
    fill: 'rgba(217, 119, 6, 0.08)',
    focusFill: 'rgba(217, 119, 6, 0.16)',
    label: 'FONT',
    bgLight: '#FFFBEB',
  },
  spacing: {
    stroke: '#4F46E5',
    fill: 'rgba(79, 70, 229, 0.08)',
    focusFill: 'rgba(79, 70, 229, 0.16)',
    label: 'SPACING',
    bgLight: '#EEF2FF',
  },
  brand: {
    stroke: '#1D4ED8',
    fill: 'rgba(29, 78, 216, 0.08)',
    focusFill: 'rgba(29, 78, 216, 0.16)',
    label: 'BRAND',
    bgLight: '#EFF6FF',
  },
  style: {
    stroke: '#7C3AED',
    fill: 'rgba(124, 58, 237, 0.08)',
    focusFill: 'rgba(124, 58, 237, 0.16)',
    label: 'STYLE',
    bgLight: '#F5F3FF',
  },
  layout: {
    stroke: '#4F46E5',
    fill: 'rgba(79, 70, 229, 0.08)',
    focusFill: 'rgba(79, 70, 229, 0.16)',
    label: 'LAYOUT',
    bgLight: '#EEF2FF',
  },
  color: {
    stroke: '#DC2626',
    fill: 'rgba(220, 38, 38, 0.08)',
    focusFill: 'rgba(220, 38, 38, 0.16)',
    label: 'COLOR',
    bgLight: '#FEF2F2',
  },
  consistency: {
    stroke: '#0284C7',
    fill: 'rgba(2, 132, 199, 0.08)',
    focusFill: 'rgba(2, 132, 199, 0.16)',
    label: 'CONSISTENCY',
    bgLight: '#F0F9FF',
  },
  hierarchy: {
    stroke: '#0D9488',
    fill: 'rgba(13, 148, 136, 0.08)',
    focusFill: 'rgba(13, 148, 136, 0.16)',
    label: 'HIERARCHY',
    bgLight: '#F0FDFA',
  },
  familiarity: {
    stroke: '#475569',
    fill: 'rgba(71, 85, 105, 0.08)',
    focusFill: 'rgba(71, 85, 105, 0.16)',
    label: 'FAMILIARITY',
    bgLight: '#F8FAFC',
  },
};

function getIssuePalette(issue: AuditIssue): OverlayPalette {
  const groupMeta = issue.checklistGroup ? CHECKLIST_GROUP_META[issue.checklistGroup] : undefined;
  if (groupMeta) {
    return {
      stroke: groupMeta.signalColor,
      fill: hexToRgba(groupMeta.signalColor, 0.08),
      focusFill: hexToRgba(groupMeta.signalColor, 0.16),
      label: issue.checklistCode || groupMeta.group,
      bgLight: groupMeta.bgTint,
    };
  }
  return (
    CATEGORY_COLORS[issue.category] ?? {
      stroke: '#1D4ED8',
      fill: 'rgba(29, 78, 216, 0.08)',
      focusFill: 'rgba(29, 78, 216, 0.16)',
      label: issue.checklistCode || 'AUDIT',
      bgLight: '#EFF6FF',
    }
  );
}

interface AuditWindow extends Window {
  __UI_AUDIT_STUDIO_CONTENT_LOADED__?: boolean;
}

const auditWin = window as AuditWindow;

if (!auditWin.__UI_AUDIT_STUDIO_CONTENT_LOADED__) {
  auditWin.__UI_AUDIT_STUDIO_CONTENT_LOADED__ = true;

  let lastReport: AuditReport | null = null;
  let overlayVisible = false;
  let focusedIssueId: string | null = null;
  let rafId: number | null = null;
  let hostEl: HTMLDivElement | null = null;
  let shadowRoot: ShadowRoot | null = null;
  let boxesLayer: HTMLDivElement | null = null;
  let tooltipLayer: HTMLDivElement | null = null;
  let listenersAttached = false;

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeQueryElement(selector: string): Element | null {
    if (!selector) return null;
    try {
      return document.querySelector(selector);
    } catch {
      return null;
    }
  }

  function ensureOverlayHost(): void {
    if (hostEl && document.documentElement.contains(hostEl) && shadowRoot) {
      return;
    }

    const existing = document.getElementById(OVERLAY_ROOT_ID);
    if (existing) {
      existing.remove();
    }

    hostEl = document.createElement('div');
    hostEl.id = OVERLAY_ROOT_ID;
    hostEl.setAttribute('data-ui-audit-ignore', 'true');
    hostEl.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;margin:0;padding:0;border:0;';

    shadowRoot = hostEl.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        font-family: 'Plus Jakarta Sans', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      * {
        box-sizing: border-box;
      }
      .overlay-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
      }
      .issue-box {
        position: fixed;
        border: 1.5px solid var(--box-color);
        background: var(--box-fill);
        border-radius: 3px;
        pointer-events: none;
        transition: opacity 0.15s ease;
      }
      .issue-box.is-focused {
        border-width: 2.5px;
        background: var(--box-focus-fill);
        box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.9), 0 0 0 6px var(--box-color);
        z-index: 20;
        animation: ui-audit-pulse 1.35s ease-out 2;
      }
      .issue-pill {
        position: absolute;
        top: -18px;
        left: -1.5px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 6px;
        border-radius: 3px 3px 3px 0;
        background: var(--box-color);
        color: #FFFFFF;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        line-height: 15px;
        white-space: nowrap;
        pointer-events: auto;
        cursor: pointer;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.22);
      }
      .issue-pill:hover {
        filter: brightness(1.08);
      }
      @keyframes ui-audit-pulse {
        0% {
          box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.95), 0 0 0 4px var(--box-color);
        }
        50% {
          box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.95), 0 0 0 12px rgba(29, 78, 216, 0.28);
        }
        100% {
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.9), 0 0 0 6px var(--box-color);
        }
      }
      .callout {
        position: fixed;
        width: 328px;
        max-width: calc(100vw - 24px);
        background: #FFFFFF;
        color: #0F172A;
        border: 1px solid #E2E8F0;
        border-top: 3px solid var(--callout-color, #1D4ED8);
        border-radius: 10px;
        box-shadow: 0 14px 36px -8px rgba(15, 23, 42, 0.24), 0 4px 12px rgba(15, 23, 42, 0.08);
        padding: 12px 14px;
        pointer-events: auto;
        z-index: 40;
        font-size: 12px;
        line-height: 1.45;
      }
      .callout-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .callout-badges {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }
      .badge-cat {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        background: var(--callout-bg, #FEF2F2);
        color: var(--callout-color, #DC2626);
      }
      .badge-zk {
        display: inline-flex;
        align-items: center;
        padding: 2px 6px;
        border-radius: 4px;
        font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
        font-size: 10.5px;
        font-weight: 600;
        background: #EFF6FF;
        color: #1D4ED8;
        border: 1px solid #BFDBFE;
      }
      .badge-qa {
        display: inline-flex;
        align-items: center;
        padding: 2px 6px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 600;
        background: #FFFBEB;
        color: #B45309;
        border: 1px solid #FDE68A;
      }
      .callout-close {
        appearance: none;
        border: 1px solid #E2E8F0;
        background: #F8FAFC;
        color: #475569;
        width: 22px;
        height: 22px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 14px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .callout-close:hover {
        background: #F1F5F9;
        color: #0F172A;
      }
      .callout-title {
        font-size: 13px;
        font-weight: 700;
        color: #0F172A;
        margin: 0 0 3px 0;
      }
      .callout-msg {
        font-size: 11.5px;
        color: #475569;
        margin: 0 0 8px 0;
      }
      .callout-diff {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: 6px;
        padding: 7px 8px;
        border-radius: 6px;
        background: #F9FAFB;
        border: 1px solid #E2E8F0;
        margin-bottom: 8px;
        font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
        font-size: 11px;
      }
      .diff-cur {
        color: #B91C1C;
        word-break: break-word;
      }
      .diff-arrow {
        color: #94A3B8;
        font-weight: 700;
      }
      .diff-rec {
        color: #047857;
        font-weight: 600;
        word-break: break-word;
      }
      .contrast-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 6px;
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        margin-bottom: 8px;
        font-size: 11px;
      }
      .swatch-group {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-family: 'JetBrains Mono', Consolas, monospace;
      }
      .swatch {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 18px;
        border-radius: 4px;
        border: 1px solid rgba(15, 23, 42, 0.16);
        font-weight: 700;
        font-size: 10px;
      }
      .callout-fix {
        background: #0F172A;
        color: #E2E8F0;
        border-radius: 6px;
        padding: 7px 9px;
        font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
        font-size: 10.5px;
        line-height: 1.45;
        overflow-x: auto;
        white-space: pre-wrap;
        word-break: break-word;
        margin: 0;
      }
    `;

    boxesLayer = document.createElement('div');
    boxesLayer.className = 'overlay-layer';

    tooltipLayer = document.createElement('div');
    tooltipLayer.className = 'overlay-layer';

    shadowRoot.appendChild(style);
    shadowRoot.appendChild(boxesLayer);
    shadowRoot.appendChild(tooltipLayer);
    document.documentElement.appendChild(hostEl);
  }

  function destroyOverlay(): void {
    overlayVisible = false;
    focusedIssueId = null;
    detachRepositionListeners();
    if (hostEl) {
      hostEl.remove();
      hostEl = null;
      shadowRoot = null;
      boxesLayer = null;
      tooltipLayer = null;
    }
  }

  function attachRepositionListeners(): void {
    if (listenersAttached) return;
    listenersAttached = true;
    window.addEventListener('scroll', scheduleRender, true);
    window.addEventListener('resize', scheduleRender, true);
  }

  function detachRepositionListeners(): void {
    if (!listenersAttached) return;
    listenersAttached = false;
    window.removeEventListener('scroll', scheduleRender, true);
    window.removeEventListener('resize', scheduleRender, true);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function scheduleRender(): void {
    if (!overlayVisible) return;
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      renderOverlay();
    });
  }

  function getIssueRect(issue: AuditIssue): DOMRect | null {
    const el = safeQueryElement(issue.selector);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        return rect;
      }
    }
    return null;
  }

  function renderTooltip(issue: AuditIssue, rect: DOMRect): void {
    if (!tooltipLayer) return;
    tooltipLayer.innerHTML = '';

    const palette = getIssuePalette(issue);
    const card = document.createElement('div');
    card.className = 'callout';
    card.style.setProperty('--callout-color', palette.stroke);
    card.style.setProperty('--callout-bg', palette.bgLight);

    const zkBadge = issue.zkWidgetClass
      ? `<span class="badge-zk">${escapeHtml(issue.zkWidgetClass)}</span>`
      : '';
    const qaBadge =
      issue.verificationMode === 'semi-auto'
        ? `<span class="badge-qa">Cần QA duyệt</span>`
        : '';

    const contrastHtml = issue.contrast
      ? `
        <div class="contrast-row">
          <span class="swatch-group">
            <span class="swatch" style="background:${escapeHtml(issue.contrast.background)};color:${escapeHtml(issue.contrast.foreground)}">Aa</span>
            <span>${issue.contrast.ratio.toFixed(2)}:1</span>
          </span>
          <span class="diff-arrow">→</span>
          <span class="swatch-group">
            <span class="swatch" style="background:${escapeHtml(issue.contrast.background)};color:${escapeHtml(issue.contrast.suggestedForeground)}">Aa</span>
            <span style="color:#059669;font-weight:700">${issue.contrast.suggestedRatio.toFixed(2)}:1</span>
          </span>
        </div>
      `
      : '';

    card.innerHTML = `
      <div class="callout-head">
        <div class="callout-badges">
          <span class="badge-cat">${escapeHtml(palette.label)}</span>
          ${qaBadge}
          ${zkBadge}
        </div>
        <button type="button" class="callout-close" title="Đóng gợi ý" aria-label="Đóng">×</button>
      </div>
      <div class="callout-title">${escapeHtml(issue.title)}</div>
      <div class="callout-msg">${escapeHtml(issue.message)}</div>
      <div class="callout-diff">
        <span class="diff-cur">${escapeHtml(issue.currentValue)}</span>
        <span class="diff-arrow">→</span>
        <span class="diff-rec">${escapeHtml(issue.recommendedValue)}</span>
      </div>
      ${contrastHtml}
      <pre class="callout-fix">${escapeHtml(issue.fixSnippet)}</pre>
    `;

    const closeBtn = card.querySelector('.callout-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        focusedIssueId = null;
        renderOverlay();
      });
    }

    tooltipLayer.appendChild(card);

    // Smart viewport positioning (below element, or above if near bottom)
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardRect = card.getBoundingClientRect();
    const margin = 12;

    let top = rect.bottom + 10;
    if (top + cardRect.height + margin > vh) {
      const aboveTop = rect.top - cardRect.height - 10;
      top = aboveTop >= margin ? aboveTop : Math.max(margin, vh - cardRect.height - margin);
    }

    let left = rect.left;
    if (left + cardRect.width + margin > vw) {
      left = Math.max(margin, vw - cardRect.width - margin);
    }
    if (left < margin) {
      left = margin;
    }

    card.style.top = `${Math.round(top)}px`;
    card.style.left = `${Math.round(left)}px`;
  }

  function renderOverlay(): void {
    if (!overlayVisible || !lastReport) {
      if (boxesLayer) boxesLayer.innerHTML = '';
      if (tooltipLayer) tooltipLayer.innerHTML = '';
      return;
    }

    ensureOverlayHost();
    attachRepositionListeners();

    if (!boxesLayer || !tooltipLayer) return;
    boxesLayer.innerHTML = '';
    tooltipLayer.innerHTML = '';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues = lastReport.issues.slice(0, 200);
    let focusedMatch: { issue: AuditIssue; rect: DOMRect } | null = null;

    for (const issue of issues) {
      const rect = getIssueRect(issue);
      if (!rect) continue;

      const isFocused = issue.id === focusedIssueId;
      if (isFocused) {
        focusedMatch = { issue, rect };
      }

      // Skip boxes completely outside viewport (unless focused)
      if (
        !isFocused &&
        (rect.bottom < -40 || rect.top > vh + 40 || rect.right < -40 || rect.left > vw + 40)
      ) {
        continue;
      }

      const palette = getIssuePalette(issue);
      const box = document.createElement('div');
      box.className = isFocused ? 'issue-box is-focused' : 'issue-box';
      box.style.setProperty('--box-color', palette.stroke);
      box.style.setProperty('--box-fill', palette.fill);
      box.style.setProperty('--box-focus-fill', palette.focusFill);
      box.style.top = `${Math.round(rect.top)}px`;
      box.style.left = `${Math.round(rect.left)}px`;
      box.style.width = `${Math.max(4, Math.round(rect.width))}px`;
      box.style.height = `${Math.max(4, Math.round(rect.height))}px`;

      const pill = document.createElement('span');
      pill.className = 'issue-pill';
      pill.textContent = issue.zkWidgetClass
        ? `${palette.label} · ${issue.zkWidgetClass}`
        : palette.label;
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        focusedIssueId = issue.id;
        renderOverlay();
      });

      box.appendChild(pill);
      boxesLayer.appendChild(box);
    }

    if (focusedMatch) {
      renderTooltip(focusedMatch.issue, focusedMatch.rect);
    }
  }

  function focusIssue(issueId: string): boolean {
    if (!lastReport) return false;
    const issue = lastReport.issues.find((item) => item.id === issueId);
    if (!issue) return false;

    focusedIssueId = issue.id;
    overlayVisible = true;

    const target = safeQueryElement(issue.selector);
    if (target) {
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
      // Re-render immediately and again after smooth scroll settles
      renderOverlay();
      window.setTimeout(() => renderOverlay(), 260);
      window.setTimeout(() => renderOverlay(), 520);
      return true;
    }

    renderOverlay();
    return false;
  }

  chrome.runtime.onMessage.addListener((message: ContentMessage, _sender, sendResponse) => {
    try {
      switch (message.type) {
        case 'PING': {
          sendResponse({ ok: true, version: EXTENSION_VERSION });
          return false;
        }

        case 'GET_LAST_REPORT': {
          sendResponse({
            ok: true,
            report: lastReport,
            overlayVisible,
          });
          return false;
        }

        case 'RUN_AUDIT': {
          const mergedConfig: AuditRuleConfig = {
            ...DEFAULT_AUDIT_CONFIG,
            ...(message.config ?? {}),
            brandProfile: {
              ...(DEFAULT_AUDIT_CONFIG.brandProfile ?? { brandColors: ['#1D4ED8', '#0F172A'] }),
              ...(message.config?.brandProfile ?? {}),
            },
            ignoreSelectors: Array.from(
              new Set([
                ...DEFAULT_AUDIT_CONFIG.ignoreSelectors,
                ...(message.config?.ignoreSelectors ?? []),
                '[data-ui-audit-ignore]',
                `#${OVERLAY_ROOT_ID}`,
              ]),
            ),
          };

          const report = scanDocument(document, mergedConfig);
          lastReport = report;
          focusedIssueId = null;
          overlayVisible = message.showOverlay !== false && report.issues.length > 0;

          if (overlayVisible) {
            renderOverlay();
          } else {
            destroyOverlay();
          }

          chrome.runtime
            .sendMessage({
              type: 'UPDATE_BADGE',
              score: report.summary.score,
              issueCount: report.summary.totalIssues,
            })
            .catch(() => {
              // Ignore if background service worker is temporarily asleep
            });

          sendResponse({ ok: true, report });
          return false;
        }

        case 'TOGGLE_OVERLAY': {
          overlayVisible = Boolean(message.visible) && Boolean(lastReport);
          if (overlayVisible) {
            renderOverlay();
          } else {
            focusedIssueId = null;
            if (boxesLayer) boxesLayer.innerHTML = '';
            if (tooltipLayer) tooltipLayer.innerHTML = '';
            detachRepositionListeners();
          }
          sendResponse({ ok: true, visible: overlayVisible });
          return false;
        }

        case 'FOCUS_ISSUE': {
          const found = focusIssue(message.issueId);
          sendResponse({ ok: true, found });
          return false;
        }

        case 'CLEAR_OVERLAY': {
          destroyOverlay();
          sendResponse({ ok: true });
          return false;
        }

        default:
          return false;
      }
    } catch (error) {
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : 'Lỗi không xác định khi xử lý DOM.',
      });
      return false;
    }
  });
}
