# UI Audit Studio (ZK 7 Ready)

Công cụ kiểm định giao diện chạy **100% Local / Offline** (Chrome Extension Manifest V3 + Web Dashboard) giúp:

- **Quét sai lệch Font** (font-family drift, kích thước lệch thang, vượt quá số họ font cho phép).
- **Kiểm tra độ tương phản WCAG 2.1 (AA / AAA)** kèm alpha-composite nền tổ tiên và tự động gợi ý mã màu đạt chuẩn.
- **Quét khoảng cách ngoài hệ thống (4px / 8px grid)** cho `padding`, `margin`, `gap`.
- **Hỗ trợ chuyên sâu ZK 7 Framework** — tự động nhận diện `.z-*` widgets và xuất cấu hình chuẩn chỉ trong **1 cú nhấp chuột**:
  - `_zkvariables.less` (ZK 7 Theme LESS variables)
  - `zk-audit-override.css` (CSS override theo `.z-*` sẵn sàng nhúng vào `zk.xml` / `.zul`)
  - `tokens.css` (CSS Variables `:root`)
  - `tokens.json` (W3C Design Tokens JSON)
- **Xuất báo cáo kiểm định HTML độc lập + In / Lưu PDF khổ A4** gửi nhanh cho khách hàng hoặc PM.

## Cấu trúc Monorepo

- `packages/audit-core/` — Lõi quét DOM, tính WCAG 2.1, bộ xuất 4 định dạng config, trình sinh báo cáo HTML/PDF & unit test Vitest.
- `apps/extension/` — Chrome Extension Manifest V3 (Shadow DOM highlight overlay, Popup & Side Panel).
- `apps/dashboard/` — Web Dashboard + ZK 7 Sandbox tương tác (có nút bật/tắt **Áp dụng ZK 7 Override Fix**).
- `docs/ux-spec.md` — Đặc tả Sản phẩm & UX.

## Cài đặt & Chạy trên máy mới

Yêu cầu: **Node.js 20+**

```bash
npm install
npm run build
npm test
```

### 1. Chạy Web Dashboard & ZK 7 Sandbox
```bash
npm run dev:dashboard
```
Mở `http://localhost:5180`.

### 2. Cài Chrome Extension (không cần Node.js sau khi build)
1. Mở Chrome/Edge → truy cập `chrome://extensions`
2. Bật **Developer mode** (Chế độ dành cho nhà phát triển)
3. Chọn **Load unpacked** (Tải tiện ích đã giải nén) → trỏ tới thư mục `apps/extension/dist`
