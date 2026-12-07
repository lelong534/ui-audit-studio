import React, { useEffect, useRef, useState } from 'react';
import { CHECKLIST_GROUP_META, type AuditIssue } from '@ui-audit/core';
import { Eye, EyeOff, FileSpreadsheet, Layers, Sparkles, UserPlus, Wallet } from 'lucide-react';

export type SandboxScreenId = 'contracts' | 'customers-new' | 'reports-debt';

export interface SandboxScreenMeta {
  id: SandboxScreenId;
  title: string;
  shortTitle: string;
  path: string;
  url: string;
  defectHint: string;
}

export const SANDBOX_SCREENS: SandboxScreenMeta[] = [
  {
    id: 'contracts',
    title: 'Danh sách Hợp đồng',
    shortTitle: '1. Hợp đồng',
    path: '/contracts',
    url: 'https://erp.internal/contracts',
    defectHint: 'Mốc chuẩn · Header 56px · Sidebar 200px',
  },
  {
    id: 'customers-new',
    title: 'Tạo mới Khách hàng',
    shortTitle: '2. Tạo Khách hàng',
    path: '/customers/new',
    url: 'https://erp.internal/customers/new',
    defectHint: 'Header lệch +18px (74px) · Control <32px',
  },
  {
    id: 'reports-debt',
    title: 'Báo cáo Công nợ',
    shortTitle: '3. Báo cáo Công nợ',
    path: '/reports/debt',
    url: 'https://erp.internal/reports/debt',
    defectHint: 'Thiếu Sidebar · Lệch Font Georgia & Màu đỏ',
  },
];

interface Zk7SandboxProps {
  sandboxRef: React.RefObject<HTMLDivElement | null>;
  activeScreen: SandboxScreenId;
  onSelectScreen: (screenId: SandboxScreenId) => void;
  issues: AuditIssue[];
  selectedIssueId: string | null;
  onSelectIssue: (issueId: string) => void;
  fixApplied: boolean;
  onToggleFix: () => void;
  isImportedMode: boolean;
  scannedUrls: string[];
}

interface OverlayBox {
  issue: AuditIssue;
  top: number;
  left: number;
  width: number;
  height: number;
}

const SCREEN_ICONS: Record<SandboxScreenId, React.ReactNode> = {
  contracts: <FileSpreadsheet size={13} />,
  'customers-new': <UserPlus size={13} />,
  'reports-debt': <Wallet size={13} />,
};

export const Zk7Sandbox: React.FC<Zk7SandboxProps> = ({
  sandboxRef,
  activeScreen,
  onSelectScreen,
  issues,
  selectedIssueId,
  onSelectIssue,
  fixApplied,
  onToggleFix,
  isImportedMode,
  scannedUrls,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [showOverlays, setShowOverlays] = useState(true);
  const [boxes, setBoxes] = useState<OverlayBox[]>([]);

  const currentMeta =
    SANDBOX_SCREENS.find((s) => s.id === activeScreen) ?? SANDBOX_SCREENS[0];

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
  }, [issues, fixApplied, activeScreen, isImportedMode, sandboxRef]);

  useEffect(() => {
    if (!selectedIssueId || isImportedMode) return;
    const rootEl = sandboxRef.current;
    if (!rootEl) return;
    const selected = issues.find((i) => i.id === selectedIssueId);
    if (!selected) return;

    try {
      const target =
        rootEl.querySelector(selected.selector) ?? document.querySelector(selected.selector);
      if (target && rootEl.contains(target)) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
    } catch {
      // ignore invalid selector
    }
  }, [selectedIssueId, issues, isImportedMode, sandboxRef]);

  // Show sidebar on Screen 1 & 2 always; on Screen 3 ONLY when fixApplied is true (triggers UI_06.3 before fix)
  const showSidebar = activeScreen !== 'reports-debt' || fixApplied;
  const isTallHeader = activeScreen === 'customers-new' && !fixApplied;
  const isDebtDrift = activeScreen === 'reports-debt' && !fixApplied;

  return (
    <section className="card">
      <div className="sandbox-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Layers size={16} color="#1d4ed8" />
          <div>
            <h2 className="card-title">
              Sandbox ZK 7 Đa màn hình ({currentMeta.title})
            </h2>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              URL mô phỏng: <span className="mono">{currentMeta.path}</span> ·{' '}
              {fixApplied ? 'Đã đồng bộ Header 56px, Sidebar 200px, Font & Màu' : currentMeta.defectHint}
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

      {/* 3-Screen ZK 7 Switcher Bar */}
      <div className="sandbox-screen-bar">
        <div className="sandbox-screen-tabs" role="tablist" aria-label="Chọn màn hình ZK 7 Sandbox">
          {SANDBOX_SCREENS.map((screen) => {
            const isActive = screen.id === activeScreen;
            const isScanned = scannedUrls.includes(screen.url);
            return (
              <button
                key={screen.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`sandbox-screen-tab ${isActive ? 'active' : ''}`}
                onClick={() => onSelectScreen(screen.id)}
                disabled={isImportedMode}
                title={`${screen.title} (${screen.path}) — ${screen.defectHint}`}
              >
                {SCREEN_ICONS[screen.id]}
                <span>{screen.title}</span>
                <span className="sandbox-screen-path mono">{screen.path}</span>
                {isScanned && <span className="sandbox-scanned-dot" title="Đã quét trong phiên" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="sandbox-viewport">
        <div ref={stageRef} className="sandbox-stage">
          {/* Simulated ZK 7 Enterprise DOM */}
          <div
            ref={sandboxRef}
            id="zk7-sandbox-dom"
            className={`zk7-sandbox-root ${fixApplied ? 'zk7-fix-applied' : ''} ${
              isDebtDrift ? 'zk7-screen-debt' : ''
            }`}
          >
            <div className="z-page zk7-borderlayout">
              {/* ZK 7 North Header (.z-north) */}
              <header className={`z-north ${isTallHeader ? 'z-north-tall' : ''}`}>
                <div className="z-north-brand">
                  <span className="z-north-logo">ML</span>
                  <div>
                    <div className="z-north-title">Minh Long ERP · ZK 7</div>
                    <div className="z-north-sub">{currentMeta.title}</div>
                  </div>
                </div>
                <div className="z-north-right">
                  <span className="z-menubar-user">nguyen.van.an@corp.vn</span>
                </div>
              </header>

              {/* ZK 7 Body: West Sidebar (.z-west) + Center Content (.z-center) */}
              <div className="z-layout-body">
                {showSidebar && (
                  <aside className="z-west" aria-label="Điều hướng phân hệ ZK 7">
                    <div className="z-west-heading">Phân hệ ERP</div>
                    <div className="z-west-menu">
                      <div
                        className={`z-west-item ${activeScreen === 'contracts' ? 'active' : ''}`}
                      >
                        Danh sách Hợp đồng
                      </div>
                      <div
                        className={`z-west-item ${activeScreen === 'customers-new' ? 'active' : ''}`}
                      >
                        Tạo mới Khách hàng
                      </div>
                      <div
                        className={`z-west-item ${activeScreen === 'reports-debt' ? 'active' : ''}`}
                      >
                        Báo cáo Công nợ
                      </div>
                      <div className="z-west-item">Quản lý Hóa đơn VAT</div>
                    </div>
                  </aside>
                )}

                <div className="z-center">
                  {/* ===================================================
                      SCREEN 1: DANH SÁCH HỢP ĐỒNG (/contracts)
                      =================================================== */}
                  {activeScreen === 'contracts' && (
                    <>
                      <div className="z-menubar">
                        <div className="z-menubar-items">
                          <span className="z-menuitem z-menuitem-active">Hợp đồng ERP</span>
                          <span className="z-menuitem">Phụ lục</span>
                          <span className="z-menuitem">Thanh lý</span>
                        </div>
                        <span className="z-menubar-user">Kỳ kế toán: Q4/2026</span>
                      </div>

                      <div className="z-toolbar">
                        <div className="z-toolbar-group">
                          <input
                            type="text"
                            className="z-textbox"
                            readOnly
                            value="Tìm mã hợp đồng, đối tác..."
                            aria-label="Tìm kiếm hợp đồng"
                          />
                          <select
                            className="z-combobox"
                            defaultValue="all"
                            aria-label="Lọc trạng thái hợp đồng"
                          >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="active">Đang hiệu lực</option>
                            <option value="pending">Chờ ký duyệt</option>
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
                            + Tạo hợp đồng
                          </button>
                        </div>
                      </div>

                      <div className="z-window">
                        <div className="z-window-header">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>Thông tin Hợp đồng &amp; Theo dõi nhanh</span>
                            <span className="z-neon-badge">Ưu tiên · Mới</span>
                          </div>
                          <span className="z-window-sub">Mã phiên: ZK7-CTR-2026</span>
                        </div>
                        <div className="z-window-content">
                          <div className="z-form-grid">
                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-ctr-cust">
                                Doanh nghiệp đối tác
                              </label>
                              <input
                                id="zk-ctr-cust"
                                type="text"
                                className="z-textbox"
                                readOnly
                                value="Công ty CP Thương mại Minh Long"
                              />
                            </div>
                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-ctr-tier">
                                Phân hạng công nợ
                              </label>
                              <select id="zk-ctr-tier" className="z-combobox" defaultValue="vip">
                                <option value="vip">Ưu tiên (30 ngày)</option>
                                <option value="std">Tiêu chuẩn (7 ngày)</option>
                              </select>
                            </div>
                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-ctr-owner">
                                Phụ trách kinh doanh
                              </label>
                              <input
                                id="zk-ctr-owner"
                                type="text"
                                className="z-textbox"
                                readOnly
                                value="Trần Thị Bích Ngọc"
                              />
                            </div>
                          </div>

                          <div className="z-info-box">
                            <p className="z-desc-paragraph">
                              Hệ thống tự động đối chiếu hạn mức hợp đồng và đồng bộ chứng từ hóa
                              đơn điện tử VAT vào lúc 17:30 mỗi ngày làm việc. Vui lòng kiểm tra mã
                              số thuế trước khi chuyển trạng thái phê duyệt.
                            </p>
                          </div>

                          <div className="z-label-note">
                            Lưu ý: Chứng từ VAT điện tử được đồng bộ tự động vào lúc 17:30 mỗi ngày.
                          </div>
                        </div>
                      </div>

                      <div className="z-listbox">
                        <table className="z-listbox-table">
                          <thead className="z-listhead">
                            <tr>
                              <th className="z-listheader">Mã HĐ</th>
                              <th className="z-listheader">Đối tác</th>
                              <th className="z-listheader">Trạng thái</th>
                              <th className="z-listheader">Giá trị (VNĐ)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="z-listitem">
                              <td className="z-listcell-content">HD-2026-0148</td>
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
                              <td className="z-listcell-content">HD-2026-0147</td>
                              <td className="z-listcell-content">
                                Tập đoàn Vật liệu Xây dựng Đại Nam
                                <div className="z-listcell-muted">Cập nhật: 08:42 · Kho TP.HCM</div>
                              </td>
                              <td className="z-listcell-content">
                                <span className="z-status-pill">Đang hiệu lực</span>
                              </td>
                              <td className="z-listcell-content">325.000.000</td>
                            </tr>
                            <tr className="z-listitem">
                              <td className="z-listcell-content">HD-2026-0146</td>
                              <td className="z-listcell-content">
                                Công ty CP Logistics Phương Đông
                                <div className="z-listcell-muted">Cập nhật: Hôm qua · Đà Nẵng</div>
                              </td>
                              <td className="z-listcell-content">
                                <span className="z-status-pill">Chờ xuất VAT</span>
                              </td>
                              <td className="z-listcell-content">84.200.000</td>
                            </tr>
                          </tbody>
                        </table>

                        <div className="z-paging">
                          <span>Hiển thị 1–3 trong tổng số 48 hợp đồng</span>
                          <span>Trang 1 / 16</span>
                        </div>
                      </div>
                    </>
                  )}

                  {/* ===================================================
                      SCREEN 2: TẠO MỚI KHÁCH HÀNG (/customers/new)
                      Header 74px (+18px drift -> UI_06.3), input/button height mismatch,
                      controls < 32px, 2 primary buttons
                      =================================================== */}
                  {activeScreen === 'customers-new' && (
                    <>
                      <div className="z-menubar">
                        <div className="z-menubar-items">
                          <span className="z-menuitem">Danh bạ Khách hàng</span>
                          <span className="z-menuitem z-menuitem-active">Tạo mới hồ sơ</span>
                          <span className="z-menuitem">Phân hạng tín dụng</span>
                        </div>
                        <span className="z-menubar-user">Biểu mẫu CRM-02</span>
                      </div>

                      <div className="z-toolbar">
                        <div className="z-toolbar-group">
                          <input
                            type="text"
                            className="z-textbox z-textbox-short"
                            readOnly
                            value="Tra cứu nhanh MST doanh nghiệp..."
                            aria-label="Tra cứu mã số thuế"
                          />
                          <button type="button" className="z-button z-button-tall-mismatch">
                            Kiểm tra MST
                          </button>
                        </div>
                        <div className="z-toolbar-group">
                          <button
                            type="button"
                            className="z-button z-button-primary z-button-secondary-fix"
                          >
                            Lưu &amp; Tạo tiếp
                          </button>
                          <button type="button" className="z-button z-button-primary">
                            Lưu Khách hàng
                          </button>
                        </div>
                      </div>

                      <div className="z-window">
                        <div className="z-window-header">
                          <span>Hồ sơ Doanh nghiệp / Khách hàng mới</span>
                          <span className="z-window-sub">Bắt buộc điền đầy đủ thông tin thuế</span>
                        </div>
                        <div className="z-window-content">
                          <div className="z-form-grid">
                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-name">
                                Tên công ty / Khách hàng *
                              </label>
                              <input
                                id="zk-new-name"
                                type="text"
                                className="z-textbox z-textbox-short"
                                readOnly
                                value="Công ty TNHH Công nghệ Sao Việt"
                              />
                            </div>

                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-tax">
                                Mã số thuế *
                              </label>
                              <input
                                id="zk-new-tax"
                                type="text"
                                className="z-textbox z-textbox-short"
                                readOnly
                                value="0109283746"
                              />
                            </div>

                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-group">
                                Nhóm khách hàng
                              </label>
                              <select id="zk-new-group" className="z-combobox" defaultValue="b2b">
                                <option value="b2b">Doanh nghiệp B2B</option>
                                <option value="gov">Khối Hành chính sự nghiệp</option>
                              </select>
                            </div>

                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-contact">
                                Người đại diện ký HĐ
                              </label>
                              <input
                                id="zk-new-contact"
                                type="text"
                                className="z-textbox z-textbox-short"
                                readOnly
                                value="Lê Hoàng Minh"
                              />
                            </div>

                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-phone">
                                Số điện thoại liên hệ
                              </label>
                              <input
                                id="zk-new-phone"
                                type="text"
                                className="z-textbox z-textbox-short"
                                readOnly
                                value="0912 456 789"
                              />
                            </div>

                            <div className="z-field">
                              <label className="z-label" htmlFor="zk-new-limit">
                                Hạn mức công nợ đề xuất
                              </label>
                              <input
                                id="zk-new-limit"
                                type="text"
                                className="z-textbox z-textbox-short"
                                readOnly
                                value="500.000.000 VNĐ"
                              />
                            </div>
                          </div>

                          <div className="z-info-box">
                            <p className="z-desc-paragraph">
                              Hồ sơ khách hàng sau khi lưu sẽ tự động gửi luồng phê duyệt hạn mức
                              sang Phòng Kế toán Công nợ trong vòng 02 giờ làm việc.
                            </p>
                          </div>

                          <div className="z-label-note">
                            Gợi ý: Nhập đúng Mã số thuế để hệ thống tự điền địa chỉ xuất hóa đơn.
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* ===================================================
                      SCREEN 3: BÁO CÁO CÔNG NỢ (/reports/debt)
                      Missing Sidebar (UI_06.3), Georgia Serif primary font (UI_06.1 + UI_05.2),
                      Crimson/Purple accent color drift (UI_01.1), low contrast table
                      =================================================== */}
                  {activeScreen === 'reports-debt' && (
                    <>
                      <div className="z-menubar">
                        <div className="z-menubar-items">
                          <span className="z-menuitem z-menuitem-active">Tổng hợp Công nợ</span>
                          <span className="z-menuitem">Tuổi nợ quá hạn</span>
                          <span className="z-menuitem">Đối chiếu Ngân hàng</span>
                        </div>
                        <span className="z-menubar-user">Kế toán trưởng: Phạm Thu Hà</span>
                      </div>

                      <div className="z-toolbar">
                        <div className="z-toolbar-group">
                          <input
                            type="text"
                            className="z-textbox"
                            readOnly
                            value="Lọc theo tên khách hàng..."
                            aria-label="Lọc báo cáo công nợ"
                          />
                          <select
                            className="z-combobox"
                            defaultValue="overdue"
                            aria-label="Kỳ tuổi nợ"
                          >
                            <option value="overdue">Quá hạn trên 30 ngày</option>
                            <option value="all">Toàn bộ công nợ</option>
                          </select>
                        </div>
                        <div className="z-toolbar-group">
                          <button type="button" className="z-button">
                            In đối chiếu
                          </button>
                          <button
                            type="button"
                            className="z-button z-button-primary z-button-debt-accent"
                          >
                            Gửi nhắc nợ tự động
                          </button>
                        </div>
                      </div>

                      <div className="z-window">
                        <div className="z-window-header">
                          <span>Tổng quan Công nợ Phải thu — Quý 4/2026</span>
                          <span className="z-window-sub">Cập nhật lúc 10:30 hôm nay</span>
                        </div>
                        <div className="z-window-content">
                          <div className="z-debt-kpi-row">
                            <div className="z-debt-kpi">
                              <div className="z-label">Tổng dư nợ hiện tại</div>
                              <div className="z-debt-kpi-val">2.480.000.000 đ</div>
                            </div>
                            <div className="z-debt-kpi">
                              <div className="z-label">Nợ quá hạn &gt; 30 ngày</div>
                              <div className="z-debt-kpi-val">412.500.000 đ</div>
                            </div>
                            <div className="z-debt-kpi">
                              <div className="z-label">Tỉ lệ thu hồi đúng hạn</div>
                              <div className="z-debt-kpi-val">83,4%</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="z-listbox">
                        <table className="z-listbox-table">
                          <thead className="z-listhead">
                            <tr>
                              <th className="z-listheader">Mã KH</th>
                              <th className="z-listheader">Doanh nghiệp</th>
                              <th className="z-listheader">Quá hạn</th>
                              <th className="z-listheader">Số tiền còn nợ</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="z-listitem">
                              <td className="z-listcell-content">KH-00412</td>
                              <td className="z-listcell-content">
                                Công ty TNHH Thương mại Tân Phát
                                <div className="z-listcell-muted">HĐ: HD-2026-0091 · Đã nhắc 2 lần</div>
                              </td>
                              <td className="z-listcell-content">
                                <span className="z-status-pill">42 ngày</span>
                              </td>
                              <td className="z-listcell-content">218.000.000 đ</td>
                            </tr>
                            <tr className="z-listitem">
                              <td className="z-listcell-content">KH-00389</td>
                              <td className="z-listcell-content">
                                Công ty CP Cơ khí Việt Hưng
                                <div className="z-listcell-muted">HĐ: HD-2026-0104 · Chờ đối soát</div>
                              </td>
                              <td className="z-listcell-content">
                                <span className="z-status-pill">31 ngày</span>
                              </td>
                              <td className="z-listcell-content">194.500.000 đ</td>
                            </tr>
                          </tbody>
                        </table>

                        <div className="z-paging">
                          <span>Hiển thị 1–2 trong tổng số 19 khoản nợ quá hạn</span>
                          <span>Trang 1 / 10</span>
                        </div>
                      </div>
                    </>
                  )}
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
