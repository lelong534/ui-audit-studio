import type { AuditReport, AuditRuleConfig } from '@ui-audit/core';

export const STORAGE_KEY_CONFIG = 'ui_audit_studio_config_v1';
export const STORAGE_KEY_SESSION_PAGES = 'ui_audit_session_pages';

export type ContentMessage =
  | { type: 'PING' }
  | { type: 'GET_LAST_REPORT' }
  | {
      type: 'RUN_AUDIT';
      config?: Partial<AuditRuleConfig>;
      showOverlay?: boolean;
    }
  | { type: 'TOGGLE_OVERLAY'; visible: boolean }
  | { type: 'FOCUS_ISSUE'; issueId: string }
  | { type: 'CLEAR_OVERLAY' };

export type BackgroundMessage = {
  type: 'UPDATE_BADGE';
  tabId?: number;
  score: number | null;
  issueCount?: number;
};

export type ExtensionMessage = ContentMessage | BackgroundMessage;

export interface PingResponse {
  ok: true;
  version: string;
}

export interface LastReportResponse {
  ok: true;
  report: AuditReport | null;
  overlayVisible: boolean;
}

export interface RunAuditResponse {
  ok: true;
  report: AuditReport;
}

export interface ToggleOverlayResponse {
  ok: true;
  visible: boolean;
}

export interface FocusIssueResponse {
  ok: true;
  found: boolean;
}

export interface ClearOverlayResponse {
  ok: true;
}

export interface ErrorResponse {
  ok: false;
  error: string;
}
