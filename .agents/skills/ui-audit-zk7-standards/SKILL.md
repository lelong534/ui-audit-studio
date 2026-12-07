---
name: ui-audit-zk7-standards
description: Chuẩn kỹ thuật và thiết kế thực chiến cho UI Audit Studio — Quét Font, WCAG 2.1, Spacing, hỗ trợ chuyên sâu ZK 7 Framework (LESS/CSS Override), Chrome Extension MV3 Shadow DOM Overlay và Báo cáo HTML/PDF gửi khách hàng/PM.
---

# UI Audit Studio — Chuẩn Kỹ thuật & Thiết kế (ZK 7 Ready)

## 1. Chuẩn Quét Lỗi Giao diện (DOM Scanner Core)

### 1.1. Sai lệch Font (Typography Drift)
- Trích xuất primary font từ `getComputedStyle(el).fontFamily` (bỏ dấu nháy, chuẩn hóa lowercase).
- So sánh với danh sách `allowedFonts` (mặc định: `Inter`, `Plus Jakarta Sans`, `Roboto`, `Segoe UI`, `Arial`).
- Kiểm tra `fontSize` (px) theo thang chuẩn `allowedFontSizes` (sai số cho phép `±0.5px`).
- Cảnh báo toàn trang nếu tổng số họ font khác nhau vượt quá `maxFontFamilies` (mặc định `2`).

### 1.2. Độ tương phản WCAG 2.1 (AA & AAA)
- Chỉ kiểm tra các phần tử hiển thị có nội dung văn bản trực tiếp (text node khác rỗng hoặc text nút/input).
- Tính màu nền hiệu dụng bằng cách đi ngược lên cây DOM tổ tiên và **alpha-composite** từng lớp `rgba` trên nền trắng fallback `#FFFFFF`.
- Công thức Relative Luminance chuẩn W3C:
  - $L = 0.2126 R + 0.7152 G + 0.0722 B$
  - $\text{Ratio} = \frac{L_{\text{lighter}} + 0.05}{L_{\text{darker}} + 0.05}$
- Ngưỡng chuẩn:
  - **Large text**: `fontSize >= 24px` hoặc (`fontSize >= 18.66px` và `fontWeight >= 700`).
  - **WCAG AA**: `4.5:1` (chữ thường) / `3.0:1` (chữ lớn).
  - **WCAG AAA**: `7.0:1` (chữ thường) / `4.5:1` (chữ lớn).
- **Gợi ý màu sửa tự động**: Dùng binary search kéo màu chữ hiện tại về phía mực đậm (`#0F172A`) trên nền sáng hoặc trắng (`#FFFFFF`) trên nền tối để tìm mã màu gần nhất đạt ngưỡng WCAG, kèm tỉ lệ tương phản mới.

### 1.3. Khoảng cách ngoài hệ thống (Spacing Off-Grid)
- Kiểm tra các thuộc tính khác 0: `paddingTop/Right/Bottom/Left`, `marginTop/Right/Bottom/Left`, `rowGap`, `columnGap`.
- Nếu giá trị không nằm trong `allowedSpacingScale` và không chia hết cho `spacingBaseUnit` (4px hoặc 8px) → đánh dấu lỗi và làm tròn về mốc hợp lệ gần nhất (ưu tiên bội số `spacingBaseUnit` khi nằm giữa 2 mốc).

## 2. Chuẩn Hỗ trợ ZK 7 Framework
- **Tự động nhận diện ZK 7**: Kiểm tra `window.zk?.version` và sự hiện diện của các class đặc trưng `.z-page`, `.z-window`, `.z-button`, `.z-listbox`, `.z-grid`, `.z-textbox`, `.z-combobox`, `.z-label`, `.z-menubar`, `.z-toolbar`, `.z-paging`.
- **Gắn nhãn Widget**: Mỗi lỗi tìm thấy gắn thêm `zkWidgetClass` (class `.z-*` trên chính phần tử hoặc tổ tiên gần nhất) để dev Java/ZK sửa đúng chỗ.
- **Xuất Config chuẩn 1-Click cho ZK 7**:
  1. `_zkvariables.less`: Biến LESS chuẩn của ZK 7 theme (`@baseFontFamily`, `@baseTitleFontFamily`, `@baseFontSize`, `@baseContentFontSize`, `@baseTitleFontSize`, `@baseTextColor`, `@baseBackgroundColor`, `@baseBorderColor`, `@baseButtonColor`, `@baseButtonBackground`, `@baseSpacingUnit`) kèm hướng dẫn nhúng vào `src/archive/web/zul/less/_zkvariables.less`.
  2. `zk-audit-override.css`: File CSS override gom nhóm trực tiếp theo từng `.z-*` selector bị lỗi để nhúng ngay vào `zk.xml` (`<desktop-config><theme-uri>`) hoặc thẻ `<style>` trong file `.zul`.
  3. `tokens.css`: Biến `:root` CSS Custom Properties cho dự án hiện đại hóa dần.
  4. `tokens.json`: Chuẩn Design Tokens W3C DTCG.

## 3. Chuẩn Chrome Extension (Manifest V3)
- Quyền tối thiểu: `activeTab`, `scripting`, `storage`, `sidePanel` (KHÔNG yêu cầu `<all_urls>`).
- Nạp `content.js` on-demand qua `chrome.scripting.executeScript` khi bấm **Quét trang hiện tại** → hoạt động mượt trên cả `localhost` và ứng dụng ZK 7 intranet.
- Hỗ trợ cả **Popup (`420px`)** và **Chrome Side Panel** để kiểm định song song khi thao tác trên trang.
- Lớp phủ highlight đặt trong Shadow DOM `#ui-audit-overlay-root` có thuộc tính `data-ui-audit-ignore="true"`.

## 4. Hệ thống Thiết kế Giao diện (Precision Editorial Studio)
- **Bảng màu**: Nền giấy `#F9FAFB`, bề mặt `#FFFFFF`, viền hairline `#E2E8F0`, chữ chính `#0F172A`, chữ phụ `#475569`, hành động chính Cobalt `#1D4ED8`.
- **Màu tín hiệu kiểm định**: WCAG `#DC2626`, Font `#D97706`, Spacing `#4F46E5`, Đạt chuẩn `#059669`.
- **Kiểu chữ**: `Plus Jakarta Sans` (giao diện) + `JetBrains Mono` (CSS selector, tỉ lệ `3.12:1`, mã `.less`/`.css`).
- **Báo cáo HTML/PDF cho Khách hàng & PM**: Tự chứa 100% (inline CSS + JS lọc), có Executive Summary dễ hiểu cho người không chuyên kỹ thuật, bảng tổng hợp Widget ZK 7, swatch so sánh màu trước/sau, `@media print` chuẩn khổ A4 (`break-inside: avoid`) và nút **In / Lưu PDF**.
