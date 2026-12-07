import React, { useMemo, useRef } from 'react';
import { generateHtmlReport, type AuditReport } from '@ui-audit/core';
import { Download, FileText, Printer, Upload } from 'lucide-react';

interface ReportPreviewProps {
  report: AuditReport | null;
  onImportJsonClick: () => void;
  onToast: (message: string) => void;
}

export const ReportPreview: React.FC<ReportPreviewProps> = ({
  report,
  onImportJsonClick,
  onToast,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const htmlContent = useMemo(() => {
    if (!report) return '';
    return generateHtmlReport(report);
  }, [report]);

  const handleDownloadHtml = () => {
    if (!report || !htmlContent) return;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date(report.scannedAt).toISOString().slice(0, 10);
    a.href = url;
    a.download = `ui-audit-report-${dateTag}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Đã tải xuống Báo cáo HTML độc lập');
  };

  const handlePrintPdf = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) {
      onToast('Không thể mở hộp thoại in cho khung xem trước');
      return;
    }
    win.focus();
    win.print();
  };

  return (
    <section className="card">
      <div className="report-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FileText size={18} color="#1d4ed8" />
          <div>
            <h2 className="card-title">Báo cáo Nghiệm thu Giao diện cho Khách hàng &amp; PM</h2>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              File HTML tự chứa 100% — Gồm Bảng tổng hợp UI_01→UI_08, Bằng chứng Thương hiệu, Checklist Thủ công tương tác &amp; chuẩn in PDF khổ A4
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onImportJsonClick}>
            <Upload size={14} />
            Nhập JSON từ Extension
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handlePrintPdf}
            disabled={!report}
          >
            <Printer size={14} />
            In / Lưu PDF (A4)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadHtml}
            disabled={!report}
          >
            <Download size={14} />
            Tải Báo cáo HTML độc lập
          </button>
        </div>
      </div>

      {report ? (
        <iframe
          ref={iframeRef}
          title="Xem trước Báo cáo Kiểm định Giao diện"
          className="report-iframe"
          srcDoc={htmlContent}
        />
      ) : (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          Chưa có báo cáo nào. Bấm <strong>Quét Sandbox ZK 7</strong> hoặc{' '}
          <strong>Nhập JSON từ Extension</strong>.
        </div>
      )}
    </section>
  );
};
