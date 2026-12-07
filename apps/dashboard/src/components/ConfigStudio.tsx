import React, { useMemo, useState } from 'react';
import {
  DEFAULT_AUDIT_CONFIG,
  exportAllConfigs,
  type AuditReport,
  type AuditRuleConfig,
  type ExportFormat,
  type WcagLevel,
} from '@ui-audit/core';
import { Check, Copy, Download, RotateCcw, Sliders } from 'lucide-react';

interface ConfigStudioProps {
  report: AuditReport | null;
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

export const ConfigStudio: React.FC<ConfigStudioProps> = ({
  report,
  config,
  onApplyConfig,
  onToast,
}) => {
  const [fontsInput, setFontsInput] = useState(config.allowedFonts.join(', '));
  const [spacingBase, setSpacingBase] = useState<number>(config.spacingBaseUnit);
  const [wcagLevel, setWcagLevel] = useState<WcagLevel>(config.wcagLevel);
  const [zk7Mode, setZk7Mode] = useState<boolean>(config.zk7Mode);
  const [activeFormat, setActiveFormat] = useState<ExportFormat>('zk7-less');
  const [copiedFormat, setCopiedFormat] = useState<ExportFormat | null>(null);

  const exportedFiles = useMemo(() => {
    if (!report) return [];
    return exportAllConfigs(report);
  }, [report]);

  const currentFile =
    exportedFiles.find((f) => f.format === activeFormat) ?? exportedFiles[0] ?? null;

  const handleSaveRules = () => {
    const parsedFonts = fontsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const nextConfig: AuditRuleConfig = {
      ...config,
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
    onToast('Đã áp dụng bộ quy tắc & quét lại Sandbox');
  };

  const handleResetDefaults = () => {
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
      {/* Left: Editable Rule Settings */}
      <section className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={16} color="#1d4ed8" />
            <h2 className="card-title">Cấu hình Quy tắc Kiểm định</h2>
          </div>
        </div>

        <div className="card-body form-stack">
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
