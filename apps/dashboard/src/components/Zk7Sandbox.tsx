import React, { useEffect, useRef, useState } from 'react';
import { CHECKLIST_GROUP_META, type AuditIssue } from '@ui-audit/core';
import { Eye, EyeOff, Layers, Sparkles } from 'lucide-react';

interface Zk7SandboxProps {
  sandboxRef: React.RefObject<HTMLDivElement | null>;
  issues: AuditIssue[];
  selectedIssueId: string | null;
  onSelectIssue: (issueId: string) => void;
  fixApplied: boolean;
  onToggleFix: () => void;
  isImportedMode: boolean;
}

interface OverlayBox {
  issue: AuditIssue;
  top: number;
  left: number;
  width: number;
  height: number;
}

export const Zk7Sandbox: React.FC<Zk7SandboxProps> = ({
  sandboxRef,
  issues,
  selectedIssueId,
  onSelectIssue,
  fixApplied,
  onToggleFix,
  isImportedMode,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [showOverlays, setShowOverlays] = useState(true);
  const [boxes, setBoxes] = useState<OverlayBox[]>([]);

  useEffect(() => {
    const computeBoxes = () => {
      const rootEl = sandboxRef.current;
      const stageEl = stageRef.current;
      if (!rootEl || !stageEl || isImportedMode) {
        setBoxes([]);
        return;
      }

      const stageRect = stageEl.getBoundingClientRect();
      const nextBoxes: OverlayBox[] = [];

      for (const issue of issues) {
        let target: Element | null = null;
        try {
          target = rootEl.querySelector(issue.selector) ?? document.querySelector(issue.selector);
        } catch {
          target = null;
        }
        if (target && rootEl.contains(target)) {
          const r = target.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            nextBoxes.push({
              issue,
              top: r.top - stageRect.top,
              left: r.left - stageRect.left,
              width: r.width,
              height: r.height,
            });
          }
        }
      }

      setBoxes(nextBoxes);
    };

    const raf = requestAnimationFrame(computeBoxes);
    window.addEventListener('resize', computeBoxes);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', computeBoxes);
    };
  }, [issues, fixApplied, isImportedMode, sandboxRef]);

  useEffect(() => {
    if (!selectedIssueId || isImportedMode) return;
    const rootEl = sandboxRef.current;
    if (!rootEl) return;
    const selected = issues.find((i) => i.id === selectedIssueId);
    if (!selected) return;

    try {
      const target = rootEl.querySelector(selected.selector) ?? document.querySelector(selected.selector);
      if (target && rootEl.contains(target)) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    } catch {
      // ignore invalid selector
    }
  }, [selectedIssueId, issues, isImportedMode, sandboxRef]);

  return (
    <section className="card">
      <div className="sandbox-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Layers size={16} color="#1d4ed8" />
          <div>
            <h2 className="card-title">Môi trường Mô phỏng ZK 7 Enterprise (Sandbox DOM thật)</h2>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              Mô phỏng đầy đủ lỗi <span className="mono">UI_01 → UI_08</span> trên{' '}
              <span className="mono">.z-menubar</span>, <span className="mono">.z-window</span>,{' '}
              <span className="mono">.z-textbox</span>, <span className="mono">.z-button</span>,{' '}
              <span className="mono">.z-listbox</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowOverlays((prev) => !prev)}
            disabled={isImportedMode}
          >
            {showOverlays ? <EyeOff size={14} /> : <Eye size={14} />}
            {showOverlays ? 'Ẩn khung lỗi' : 'Hiện khung lỗi'}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${fixApplied ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleFix}
            disabled={isImportedMode}
          >
            <Sparkles size={14} />
            {fixApplied ? 'Đang bật ZK 7 Override Fix' : 'Áp dụng ZK 7 Override Fix'}
          </button>
        </div>
      </div>

      <div className="sandbox-viewport">
        <div ref={stageRef} className="sandbox-stage">
          {/* Simulated ZK 7 Enterprise DOM */}
          <div
            ref={sandboxRef}
            id="zk7-sandbox-dom"
            className={`zk7-sandbox-root ${fixApplied ? 'zk7-fix-applied' : ''}`}
          >
            <div className="z-page">
              {/* ZK 7 Menubar */}
              <div className="z-menubar">
                <div className="z-menubar-items">
                  <span className="z-menuitem z-menuitem-active">Đơn hàng ERP</span>
                  <span className="z-menuitem">Khách hàng</span>
                  <span className="z-menuitem">Kho vận</span>
                  <span className="z-menuitem">Báo cáo tài chính</span>
                </div>
                <span className="z-menubar-user">Nhân viên: nguyen.van.an@corp.vn</span>
              </div>

              {/* ZK 7 Toolbar — includes <32px control (UI_02.2), height mismatch (UI_06.1), 2 competing primary buttons (UI_07.3) */}
              <div className="z-toolbar">
                <div className="z-toolbar-group">
                  <input
                    type="text"
                    className="z-textbox"
                    readOnly
                    value="Tìm theo mã đơn, tên khách..."
                    aria-label="Tìm kiếm đơn hàng"
                  />
                  <select className="z-combobox" defaultValue="all" aria-label="Lọc trạng thái">
                    <option value="all">Tất cả trạng thái</option>
                    <option value="pending">Chờ duyệt</option>
                    <option value="done">Đã bàn giao</option>
                  </select>
                </div>
                <div className="z-toolbar-group">
                  <button type="button" className="z-button">
                    Xuất Excel
                  </button>
                  <button
                    type="button"
                    className="z-button z-button-primary z-button-secondary-fix"
                  >
                    Duyệt hàng loạt
                  </button>
                  <button type="button" className="z-button z-button-primary">
                    + Tạo đơn mới
                  </button>
                </div>
              </div>

              {/* ZK 7 Window */}
              <div className="z-window">
                <div className="z-window-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>Thông tin Khách hàng &amp; Cập nhật nhanh</span>
                    <span className="z-neon-badge">Ưu tiên · Mới</span>
                  </div>
                  <span className="z-window-sub">Mã phiên: ZK7-ORD-2026</span>
                </div>
                <div className="z-window-content">
                  <div className="z-form-grid">
                    <div className="z-field">
                      <label className="z-label" htmlFor="zk-cust-name">
                        Tên doanh nghiệp / Khách hàng
                      </label>
                      <input
                        id="zk-cust-name"
                        type="text"
                        className="z-textbox"
                        readOnly
                        value="Công ty CP Thương mại Minh Long"
                      />
                    </div>

                    <div className="z-field">
                      <label className="z-label" htmlFor="zk-cust-tier">
                        Phân hạng công nợ
                      </label>
                      <select id="zk-cust-tier" className="z-combobox" defaultValue="vip">
                        <option value="vip">Doanh nghiệp ưu tiên (30 ngày)</option>
                        <option value="std">Tiêu chuẩn (7 ngày)</option>
                      </select>
                    </div>

                    <div className="z-field">
                      <label className="z-label" htmlFor="zk-cust-owner">
                        Người phụ trách kinh doanh
                      </label>
                      <input
                        id="zk-cust-owner"
                        type="text"
                        className="z-textbox"
                        readOnly
                        value="Trần Thị Bích Ngọc"
                      />
                    </div>
                  </div>

                  {/* Sprint 2 Typography & Tight Padding Box (UI_03.2, UI_05.3, UI_05.4, UI_05.5) */}
                  <div className="z-info-box">
                    <p className="z-desc-paragraph">
                      Hệ thống tự động đối chiếu hạn mức công nợ và đồng bộ chứng từ hóa đơn điện tử
                      VAT vào lúc 17:30 mỗi ngày làm việc. Vui lòng kiểm tra mã số thuế trước khi
                      chuyển trạng thái sang phê duyệt xuất kho.
                    </p>
                  </div>

                  <div className="z-label-note">
                    Lưu ý: Chứng từ VAT điện tử được đồng bộ tự động vào lúc 17:30 mỗi ngày làm việc.
                  </div>
                </div>
              </div>

              {/* ZK 7 Listbox */}
              <div className="z-listbox">
                <table className="z-listbox-table">
                  <thead className="z-listhead">
                    <tr>
                      <th className="z-listheader">Mã đơn</th>
                      <th className="z-listheader">Khách hàng</th>
                      <th className="z-listheader">Trạng thái</th>
                      <th className="z-listheader">Giá trị (VNĐ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="z-listitem">
                      <td className="z-listcell-content">ORD-2026-0148</td>
                      <td className="z-listcell-content">
                        Công ty TNHH Thiết bị Y tế An Khang
                        <div className="z-listcell-muted">Cập nhật: 09:15 · Kho Hà Nội</div>
                      </td>
                      <td className="z-listcell-content">
                        <span className="z-status-pill">Chờ duyệt</span>
                      </td>
                      <td className="z-listcell-content">148.500.000</td>
                    </tr>
                    <tr className="z-listitem">
                      <td className="z-listcell-content">ORD-2026-0147</td>
                      <td className="z-listcell-content">
                        Tập đoàn Vật liệu Xây dựng Đại Nam
                        <div className="z-listcell-muted">Cập nhật: 08:42 · Kho TP.HCM</div>
                      </td>
                      <td className="z-listcell-content">
                        <span className="z-status-pill">Đang giao</span>
                      </td>
                      <td className="z-listcell-content">325.000.000</td>
                    </tr>
                    <tr className="z-listitem">
                      <td className="z-listcell-content">ORD-2026-0146</td>
                      <td className="z-listcell-content">
                        Công ty CP Logistics Phương Đông
                        <div className="z-listcell-muted">Cập nhật: Hôm qua · Kho Đà Nẵng</div>
                      </td>
                      <td className="z-listcell-content">
                        <span className="z-status-pill">Chờ xuất hóa đơn</span>
                      </td>
                      <td className="z-listcell-content">84.200.000</td>
                    </tr>
                  </tbody>
                </table>

                {/* ZK 7 Paging */}
                <div className="z-paging">
                  <span>Hiển thị 1–3 trong tổng số 48 đơn hàng</span>
                  <span>Trang 1 / 16</span>
                </div>
              </div>
            </div>
          </div>

          {/* Visual Bounding-Box Overlay Layer (Ignored by scanner) */}
          {showOverlays && !isImportedMode && boxes.length > 0 && (
            <div className="sandbox-overlay-layer" data-ui-audit-ignore="true">
              {boxes.map((box) => {
                const isSelected = box.issue.id === selectedIssueId;
                const groupMeta = CHECKLIST_GROUP_META[box.issue.checklistGroup];
                const color = groupMeta.signalColor;
                return (
                  <div
                    key={box.issue.id}
                    data-ui-audit-ignore="true"
                    className={`sandbox-box ${isSelected ? 'selected' : ''}`}
                    style={{
                      top: box.top,
                      left: box.left,
                      width: box.width,
                      height: box.height,
                      borderColor: color,
                      backgroundColor: `${color}12`,
                    }}
                    onClick={() => onSelectIssue(box.issue.id)}
                    title={`${box.issue.checklistCode} (${groupMeta.shortLabel}): ${box.issue.title}`}
                  >
                    {isSelected && (
                      <div
                        className="sandbox-box-tag"
                        data-ui-audit-ignore="true"
                        style={{ backgroundColor: color }}
                      >
                        {box.issue.checklistCode}
                        {box.issue.zkWidgetClass ? ` · ${box.issue.zkWidgetClass}` : ''}
                        {box.issue.contrast ? ` · ${box.issue.contrast.ratio.toFixed(2)}:1` : ''}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
