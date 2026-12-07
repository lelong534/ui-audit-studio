import React, { useMemo, useRef } from 'react';
import {
  generateHtmlReport,
  generateMultiPageHtmlReport,
  type AuditReport,
  type MultiPageAuditReport,
} from '@ui-audit/core';
import { Download, FileText, Printer, Upload } from 'lucide-react';

interface ReportPreviewProps {
  report: AuditReport | null;
  multiReport: MultiPageAuditReport | null;
  onImportJsonClick: () => void;
  onToast: (message: string) => void;
}

export const ReportPreview: React.FC<ReportPreviewProps> = ({
  report,
  multiReport,
  onImportJsonClick,
  onToast,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const isMultiPage = Boolean(multiReport && multiReport.pages.length > 1);
  const hasReport = Boolean(isMultiPage || report);

  const htmlContent = useMemo(() => {
    if (multiReport && multiReport.pages.length > 1) {
      return generateMultiPageHtmlReport(multiReport);
    }
    if (!report) return '';
    return generateHtmlReport(report);
  }, [multiReport, report]);

  const handleDownloadHtml = () => {
    if (!hasReport || !htmlContent) return;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const timestamp = isMultiPage
      ? multiReport!.updatedAt
      : report!.scannedAt;
    const dateTag = new Date(timestamp).toISOString().slice(0, 10);
    a.href = url;
    a.download = isMultiPage
      ? `ui-audit-multipage-${multiReport!.pages.length}pages-${dateTag}.html`
      : `ui-audit-report-${dateTag}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(
      isMultiPage
        ? `Đã tải Báo cáo Đa trang HTML (${multiReport!.pages.length} trang)`
        : 'Đã tải xuống Báo cáo HTML độc lập',
    );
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
            <h2 className="card-title">
              {isMultiPage && multiReport
                ? `Báo cáo Kiểm định Đa trang (${multiReport.pages.length} trang) cho Khách hàng & PM`
                : 'Báo cáo Nghiệm thu Giao diện cho Khách hàng & PM'}
            </h2>
            <div style={{ fontSize: 12, color: '#64748b' }}>
              {isMultiPage && multiReport
                ? `Tự chứa 100% — Gồm Bảng điểm ${multiReport.pages.length} trang, Đối chiếu chéo UI_06.3/06.1/01.1, Bộ lọc kép & chuẩn in PDF A4`
                : 'File HTML tự chứa 100% — Gồm Bảng tổng hợp UI_01→UI_08, Bằng chứng Thương hiệu, Checklist Thủ công tương tác & chuẩn in PDF khổ A4'}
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
            disabled={!hasReport}
          >
            <Printer size={14} />
            In / Lưu PDF (A4)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadHtml}
            disabled={!hasReport}
          >
            <Download size={14} />
            {isMultiPage && multiReport
              ? `Tải Báo cáo Đa trang (${multiReport.pages.length} trang)`
              : 'Tải Báo cáo HTML độc lập'}
          </button>
        </div>
      </div>

      {hasReport ? (
        <iframe
          ref={iframeRef}
          title="Xem trước Báo cáo Kiểm định Giao diện"
          className="report-iframe"
          srcDoc={htmlContent}
        />
      ) : (
        <div style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          Chưa có báo cáo nào. Bấm <strong>Quét toàn bộ (3 trang)</strong>,{' '}
          <strong>Quét trang hiện tại</strong> hoặc <strong>Nhập JSON từ Extension</strong>.
        </div>
      )}
    </section>
  );
};
