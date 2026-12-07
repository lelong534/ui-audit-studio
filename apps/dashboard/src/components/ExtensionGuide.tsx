import React from 'react';
import { Chrome, Lock, ShieldCheck, Terminal } from 'lucide-react';

export const ExtensionGuide: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <section className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Chrome size={18} color="#1d4ed8" />
            <div>
              <h2 className="card-title">Cài đặt Chrome Extension (Manifest V3) — Quét Trực tiếp Ứng dụng ZK 7</h2>
              <div style={{ fontSize: 12, color: '#64748b' }}>
                Hoạt động hoàn hảo trên mạng nội bộ (intranet), sau màn hình đăng nhập hoặc{' '}
                <span className="inline-code">localhost</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card-body">
          <div className="guide-grid">
            <article className="card step-card">
              <div className="step-num">01</div>
              <h3 className="step-title">Mở trang quản lý tiện ích Chrome</h3>
              <p className="step-desc">
                Gõ <span className="inline-code">chrome://extensions</span> trên thanh địa chỉ trình
                duyệt Chrome hoặc Edge. Ở góc trên bên phải, bật công tắc{' '}
                <strong>Chế độ nhà phát triển (Developer mode)</strong>.
              </p>
            </article>

            <article className="card step-card">
              <div className="step-num">02</div>
              <h3 className="step-title">Tải thư mục bản build Extension</h3>
              <p className="step-desc">
                Bấm nút <strong>Tải tiện ích đã giải nén (Load unpacked)</strong>, sau đó chọn đúng
                thư mục <span className="inline-code">apps/extension/dist</span> trong kho mã nguồn{' '}
                <span className="inline-code">ui-audit-studio</span>.
              </p>
            </article>

            <article className="card step-card">
              <div className="step-num">03</div>
              <h3 className="step-title">Quét trang ZK 7 &amp; Xuất bàn giao</h3>
              <p className="step-desc">
                Mở màn hình ứng dụng web hoặc ZK 7 cần kiểm tra → bấm biểu tượng{' '}
                <strong>UI Audit Studio</strong> (hỗ trợ cả Popup <span className="inline-code">420px</span>{' '}
                và <strong>Side Panel</strong>) → bấm <strong>Quét trang hiện tại</strong> để soi
                lỗi trực tiếp bằng Shadow DOM và xuất file Config / Báo cáo HTML.
              </p>
            </article>
          </div>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="#059669" />
              <h3 className="card-title">Cam kết An toàn Mạng nội bộ &amp; Quyền tối thiểu</h3>
            </div>
          </div>
          <div className="card-body" style={{ fontSize: 13, color: '#475569', lineHeight: 1.65 }}>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>
                <strong>Chỉ 4 quyền tối thiểu:</strong>{' '}
                <span className="inline-code">activeTab</span>,{' '}
                <span className="inline-code">scripting</span>,{' '}
                <span className="inline-code">storage</span>,{' '}
                <span className="inline-code">sidePanel</span>. Không yêu cầu{' '}
                <span className="inline-code">&lt;all_urls&gt;</span>.
              </li>
              <li>
                <strong>100% Local-First:</strong> Toàn bộ phân tích DOM, tính tương phản WCAG và
                xuất báo cáo chạy trực tiếp trên máy người dùng, không gửi dữ liệu ra máy chủ bên ngoài.
              </li>
              <li>
                <strong>Shadow DOM cách ly hoàn toàn:</strong> Lớp phủ highlight đặt trong{' '}
                <span className="inline-code">#ui-audit-overlay-root</span> gắn{' '}
                <span className="inline-code">data-ui-audit-ignore=&quot;true&quot;</span> nên không làm
                ảnh hưởng CSS hay trạng thái sự kiện của ứng dụng ZK 7.
              </li>
            </ul>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Terminal size={16} color="#1d4ed8" />
              <h3 className="card-title">Lệnh build &amp; Đồng bộ Báo cáo JSON</h3>
            </div>
          </div>
          <div className="card-body" style={{ fontSize: 13, color: '#475569', lineHeight: 1.65 }}>
            <p style={{ marginTop: 0 }}>
              Nếu cần biên dịch lại Extension sau khi chỉnh sửa, chạy lệnh tại thư mục gốc:
            </p>
            <pre className="code-viewer" style={{ padding: '12px 14px', maxHeight: 'none', marginBottom: 12 }}>
              npm run build:extension
            </pre>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <Lock size={15} color="#475569" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>
                Bạn cũng có thể xuất file snapshot <span className="inline-code">.json</span> từ
                Extension rồi bấm <strong>Nhập JSON từ Extension</strong> trên thanh trên để xem
                trước, tinh chỉnh Config và in PDF ngay trên Web Dashboard.
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
