import React, { useMemo, useState } from 'react';
import {
  ALL_CHECKLIST_GROUPS,
  CHECKLIST_GROUP_META,
  DEFAULT_AUDIT_CONFIG,
  exportAllConfigs,
  exportMultiPageConfigs,
  type AuditReport,
  type AuditRuleConfig,
  type ChecklistGroup,
  type ExportFormat,
  type MultiPageAuditReport,
  type ProductType,
  type WcagLevel,
} from '@ui-audit/core';
import { Check, Copy, Download, RotateCcw, Sliders } from 'lucide-react';

interface ConfigStudioProps {
  report: AuditReport | null;
  multiReport: MultiPageAuditReport | null;
  config: AuditRuleConfig;
  onApplyConfig: (next: AuditRuleConfig) => void;
  onToast: (message: string) => void;
}

const INTEGRATION_HINTS: Record<ExportFormat, { path: string; note: string }> = {
  'zk7-less': {
    path: 'src/archive/web/zul/less/_zkvariables.less',
    note: 'Đặt biến LESS này vào gói theme ZK 7 của dự án Java rồi biên dịch lại theme bằng ZK Theme Maven plugin.',
  },
  'zk7-css-override': {
    path: 'WEB-INF/zk.xml → <desktop-config><theme-uri>/css/zk-audit-override.css</theme-uri>',
    note: 'Áp dụng ngay lập tức mà không cần biên dịch lại LESS — nhúng vào zk.xml hoặc thẻ <style> trong trang .zul.',
  },
  'css-variables': {
    path: 'src/main/webapp/css/tokens.css',
    note: 'Khai báo :root CSS Custom Properties dùng chung khi hiện đại hóa từng màn hình doanh nghiệp.',
  },
  'design-tokens-json': {
    path: 'design-system/tokens.json',
    note: 'Định dạng chuẩn W3C Design Tokens (DTCG) để đồng bộ với Figma Tokens Studio hoặc Style Dictionary.',
  },
};

const PRODUCT_TYPE_OPTIONS: Array<{ value: ProductType; label: string }> = [
  { value: 'management-app', label: 'App quản lý' },
  { value: 'portal', label: 'Portal' },
  { value: 'ecommerce', label: 'Thương mại điện tử' },
];

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function parseHexList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => HEX_COLOR_RE.test(s));
}

export const ConfigStudio: React.FC<ConfigStudioProps> = ({
  report,
  multiReport,
  config,
  onApplyConfig,
  onToast,
}) => {
  const [productType, setProductType] = useState<ProductType>(
    config.productType ?? 'management-app',
  );
  const [brandName, setBrandName] = useState<string>(config.brandProfile?.brandName ?? '');
  const [brandColorsInput, setBrandColorsInput] = useState<string>(
    (config.brandProfile?.brandColors ?? ['#1D4ED8', '#0F172A']).join(', '),
  );
  const [enabledGroups, setEnabledGroups] = useState<ChecklistGroup[]>(
    config.enabledChecklistGroups ?? [...ALL_CHECKLIST_GROUPS],
  );

  const [fontsInput, setFontsInput] = useState(config.allowedFonts.join(', '));
  const [spacingBase, setSpacingBase] = useState<number>(config.spacingBaseUnit);
  const [wcagLevel, setWcagLevel] = useState<WcagLevel>(config.wcagLevel);
  const [zk7Mode, setZk7Mode] = useState<boolean>(config.zk7Mode);
  const [activeFormat, setActiveFormat] = useState<ExportFormat>('zk7-less');
  const [copiedFormat, setCopiedFormat] = useState<ExportFormat | null>(null);

  const parsedBrandColors = useMemo(() => parseHexList(brandColorsInput), [brandColorsInput]);

  const isMultiPage = Boolean(multiReport && multiReport.pages.length > 1);

  const exportedFiles = useMemo(() => {
    if (multiReport && multiReport.pages.length > 1) {
      return exportMultiPageConfigs(multiReport);
    }
    if (!report) return [];
    return exportAllConfigs(report);
  }, [multiReport, report]);

  const currentFile =
    exportedFiles.find((f) => f.format === activeFormat) ?? exportedFiles[0] ?? null;

  const toggleGroup = (group: ChecklistGroup) => {
    setEnabledGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group],
    );
  };

  const handleSaveRules = () => {
    const parsedFonts = fontsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const effectiveBrandColors =
      parsedBrandColors.length > 0 ? parsedBrandColors : ['#1D4ED8', '#0F172A'];
    const effectiveGroups =
      enabledGroups.length > 0 ? enabledGroups : [...ALL_CHECKLIST_GROUPS];
    const isEcommerce = productType === 'ecommerce';

    const nextConfig: AuditRuleConfig = {
      ...config,
      productType,
      ecommerceMode: isEcommerce,
      brandProfile: {
        ...config.brandProfile,
        brandName: brandName.trim() || undefined,
        brandColors: effectiveBrandColors,
        requireBctFooter: isEcommerce,
      },
      enabledChecklistGroups: effectiveGroups,
      allowedFonts: parsedFonts.length > 0 ? parsedFonts : DEFAULT_AUDIT_CONFIG.allowedFonts,
      spacingBaseUnit: spacingBase,
      allowedSpacingScale:
        spacingBase === 8
          ? [0, 4, 8, 16, 24, 32, 40, 48, 56, 64]
          : DEFAULT_AUDIT_CONFIG.allowedSpacingScale,
      wcagLevel,
      zk7Mode,
    };

    onApplyConfig(nextConfig);
    onToast('Đã áp dụng cài đặt UI_01→UI_08 & quét lại Sandbox');
  };

  const handleResetDefaults = () => {
    setProductType(DEFAULT_AUDIT_CONFIG.productType ?? 'management-app');
    setBrandName('');
    setBrandColorsInput(
      (DEFAULT_AUDIT_CONFIG.brandProfile?.brandColors ?? ['#1D4ED8', '#0F172A']).join(', '),
    );
    setEnabledGroups([...ALL_CHECKLIST_GROUPS]);
    setFontsInput(DEFAULT_AUDIT_CONFIG.allowedFonts.join(', '));
    setSpacingBase(DEFAULT_AUDIT_CONFIG.spacingBaseUnit);
    setWcagLevel(DEFAULT_AUDIT_CONFIG.wcagLevel);
    setZk7Mode(DEFAULT_AUDIT_CONFIG.zk7Mode);
    onApplyConfig(DEFAULT_AUDIT_CONFIG);
    onToast('Đã khôi phục cấu hình mặc định');
  };

  const handleCopy = async () => {
    if (!currentFile) return;
    try {
      await navigator.clipboard.writeText(currentFile.content);
      setCopiedFormat(currentFile.format);
      onToast(`Đã sao chép ${currentFile.filename}`);
      window.setTimeout(() => setCopiedFormat(null), 2000);
    } catch {
      onToast('Không thể truy cập clipboard trình duyệt');
    }
  };

  const handleDownload = () => {
    if (!currentFile) return;
    const blob = new Blob([currentFile.content], { type: currentFile.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.filename;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Đã tải xuống ${currentFile.filename}`);
  };

  return (
    <div className="config-grid">
      {/* Left: Editable Rule Settings (Sprint 1 + Sprint 2) */}
      <section className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={16} color="#1d4ed8" />
            <h2 className="card-title">Cài đặt Kiểm định (UI_01 → UI_08)</h2>
          </div>
        </div>

        <div className="card-body form-stack">
          {/* Product Type */}
          <div>
            <span className="field-label">Loại sản phẩm (Product Type)</span>
            <div className="segmented-control segmented-3">
              {PRODUCT_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`seg-btn ${productType === opt.value ? 'active' : ''}`}
                  onClick={() => setProductType(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="field-hint">
              {productType === 'ecommerce'
                ? 'Chế độ TMĐT: Tự động bật kiểm tra dấu Bộ Công Thương online.gov.vn (UI_01.4).'
                : productType === 'management-app'
                  ? 'App quản lý: Bắt buộc font Sans-serif (UI_05.2) và bỏ qua kiểm tra footer TMĐT.'
                  : 'Portal: Cho phép linh hoạt font chữ nội dung, bỏ qua kiểm tra footer TMĐT.'}
            </p>
          </div>

          {/* Brand Profile */}
          <div className="settings-subgroup">
            <span className="field-label" style={{ marginBottom: 8 }}>
              Hồ sơ Thương hiệu (Brand Profile)
            </span>

            <div style={{ marginBottom: 10 }}>
              <label className="field-sublabel" htmlFor="brand-name-input">
                Tên thương hiệu
              </label>
              <input
                id="brand-name-input"
                type="text"
                className="input-field"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="VD: Minh Long ERP / Viettel Portal"
              />
            </div>

            <div>
              <label className="field-sublabel" htmlFor="brand-colors-input">
                Màu thương hiệu (Hex, cách nhau dấu phẩy)
              </label>
              <input
                id="brand-colors-input"
                type="text"
                className="input-field mono"
                value={brandColorsInput}
                onChange={(e) => setBrandColorsInput(e.target.value)}
                placeholder="#1D4ED8, #0F172A"
              />
              <div className="brand-swatch-row">
                {parsedBrandColors.length > 0 ? (
                  parsedBrandColors.map((hex, idx) => (
                    <span key={`${hex}-${idx}`} className="brand-swatch-chip mono">
                      <span
                        className="swatch-box"
                        style={{ backgroundColor: hex }}
                        aria-hidden="true"
                      />
                      {hex.toUpperCase()}
                    </span>
                  ))
                ) : (
                  <span className="field-hint" style={{ margin: 0 }}>
                    Nhập mã Hex hợp lệ (vd: #1D4ED8, #0F172A) để dùng cho tiêu chí UI_01.1.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Checklist Groups UI_01..UI_08 */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 6,
              }}
            >
              <span className="field-label" style={{ marginBottom: 0 }}>
                Nhóm tiêu chí bật ({enabledGroups.length}/8)
              </span>
              <button
                type="button"
                className="btn-clear-filter"
                onClick={() => setEnabledGroups([...ALL_CHECKLIST_GROUPS])}
              >
                Chọn tất cả
              </button>
            </div>
            <div className="group-checkbox-grid">
              {ALL_CHECKLIST_GROUPS.map((group) => {
                const meta = CHECKLIST_GROUP_META[group];
                const checked = enabledGroups.includes(group);
                return (
                  <label
                    key={group}
                    className={`group-check-item ${checked ? 'checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleGroup(group)}
                    />
                    <span
                      className="group-check-dot"
                      style={{ backgroundColor: meta.signalColor }}
                    />
                    <span className="mono" style={{ fontSize: 11, fontWeight: 700 }}>
                      {group}
                    </span>
                    <span className="group-check-label">{meta.shortLabel}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Sprint 1 Rules */}
          <div>
            <label className="field-label" htmlFor="allowed-fonts-input">
              Danh sách Font cho phép
            </label>
            <input
              id="allowed-fonts-input"
              type="text"
              className="input-field mono"
              value={fontsInput}
              onChange={(e) => setFontsInput(e.target.value)}
              placeholder="Inter, Plus Jakarta Sans, Roboto, Segoe UI"
            />
            <p className="field-hint">
              Ngăn cách bằng dấu phẩy. Phần tử dùng font ngoài danh sách sẽ bị đánh dấu Font Drift.
            </p>
          </div>

          <div>
            <span className="field-label">Hệ lưới Khoảng cách (Spacing Grid)</span>
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn ${spacingBase === 4 ? 'active' : ''}`}
                onClick={() => setSpacingBase(4)}
              >
                Lưới 4px (Khuyên dùng)
              </button>
              <button
                type="button"
                className={`seg-btn ${spacingBase === 8 ? 'active' : ''}`}
                onClick={() => setSpacingBase(8)}
              >
                Lưới 8px (Chặt)
              </button>
            </div>
          </div>

          <div>
            <span className="field-label">Chuẩn tương phản WCAG 2.1</span>
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn ${wcagLevel === 'AA' ? 'active' : ''}`}
                onClick={() => setWcagLevel('AA')}
              >
                WCAG AA (4.5:1)
              </button>
              <button
                type="button"
                className={`seg-btn ${wcagLevel === 'AAA' ? 'active' : ''}`}
                onClick={() => setWcagLevel('AAA')}
              >
                WCAG AAA (7.0:1)
              </button>
            </div>
          </div>

          <div className="fix-toggle-box" style={{ marginTop: 0 }}>
            <div>
              <p className="fix-toggle-title">Chế độ chuyên sâu ZK 7</p>
              <p className="fix-toggle-desc">Tự động gắn nhãn .z-* &amp; sinh biến LESS ZK 7</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={zk7Mode}
              className={`switch-btn ${zk7Mode ? 'checked' : ''}`}
              onClick={() => setZk7Mode((v) => !v)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
            <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleSaveRules}>
              Áp dụng &amp; Quét lại
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetDefaults}
              title="Khôi phục mặc định"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Right: 1-Click Config Studio */}
      <section className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div className="format-tabs">
            {exportedFiles.map((file) => (
              <button
                key={file.format}
                type="button"
                className={`format-tab ${activeFormat === file.format ? 'active' : ''}`}
                onClick={() => setActiveFormat(file.format)}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy} disabled={!currentFile}>
              {copiedFormat === activeFormat ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedFormat === activeFormat ? 'Đã sao chép ✓' : 'Sao chép mã'}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload} disabled={!currentFile}>
              <Download size={14} />
              Tải file
            </button>
          </div>
        </div>

        <div className="card-body">
          {currentFile ? (
            <>
              {isMultiPage && multiReport && (
                <div className="multipage-config-banner">
                  <strong>Config gộp toàn phiên ({multiReport.pages.length} trang)</strong> — Tự động
                  gom &amp; khử trùng lặp mọi quy tắc sửa lỗi <span className="mono">.z-*</span> từ
                  tất cả màn hình trong phiên.
                </div>
              )}

              <div style={{ marginBottom: 10, fontSize: 13, color: '#475569' }}>
                <strong>{currentFile.label}</strong> — {currentFile.description}
              </div>

              <pre className="code-viewer">{currentFile.content}</pre>

              <div className="integration-callout">
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  Vị trí nhúng vào dự án:{' '}
                  <span className="inline-code">{INTEGRATION_HINTS[currentFile.format].path}</span>
                </div>
                <div>{INTEGRATION_HINTS[currentFile.format].note}</div>
              </div>
            </>
          ) : (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
              Chưa có dữ liệu quét. Hãy bấm <strong>Quét Sandbox ZK 7</strong> ở thanh trên.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
