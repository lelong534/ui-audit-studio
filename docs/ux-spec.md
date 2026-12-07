# Đặc tả Sản phẩm & UX — UI Audit Studio (Sprint 1)

Tài liệu đặc tả Product & UX cho **UI Audit Studio**, biên soạn trước khi lập trình theo `AGENTS.md` và `.agents/skills/ui-audit-zk7-standards/SKILL.md`.

---

## 1. Chân dung người dùng (Personas)

### Persona A — Dev Java / ZK 7 (Người sửa lỗi kỹ thuật)
- **Bối cảnh:** Bảo trì hoặc nâng cấp hệ thống doanh nghiệp dùng **ZK 7 Framework** (chạy trên mạng nội bộ/intranet hoặc `localhost`, thường nằm sau màn hình đăng nhập).
- **Nỗi đau:** Không biết widget `.z-*` nào đang lệch font, thiếu tương phản WCAG hay lệch lưới spacing; ngại tự dò CSS kế thừa phức tạp của ZK 7.
- **Mục tiêu:**
  1. Quét trực tiếp DOM thật 100% local (không gửi dữ liệu lên cloud).
  2. Click lỗi là khoanh vùng đúng widget `.z-*` trên trang mà không làm vỡ giao diện đang chạy.
  3. Xuất file cấu hình `_zkvariables.less` hoặc `zk-audit-override.css` chỉ trong **1 click** để nhúng ngay vào dự án.

### Persona B — PM / Khách hàng (Người nghiệm thu & ra quyết định)
- **Bối cảnh:** Cần đánh giá chất lượng giao diện trước khi bàn giao (UAT) hoặc thuyết phục ban lãnh đạo đầu tư chuẩn hóa UI.
- **Nỗi đau:** Các công cụ dev (DevTools, Lighthouse) quá nhiều thuật ngữ kỹ thuật, khó chia sẻ qua email/Zalo hoặc in trình bày trong cuộc họp.
- **Mục tiêu:**
  1. Nhận một **Báo cáo HTML/PDF độc lập** mở được ngay không cần cài công cụ.
  2. Nắm nhanh tình trạng qua **Điểm sức khỏe UI (0–100)**, xếp loại A–F và tóm tắt điều hành (Executive Summary).
  3. In hoặc lưu PDF khổ A4 gọn gàng, thấy rõ màu trước/sau để duyệt phương án chỉnh sửa.

---

## 2. Luồng thao tác cốt lõi (≤ 3 chạm)

### Luồng A — Chrome Extension (Popup `420px` / Side Panel)
1. **Chạm 1 (Quét):** Mở Popup hoặc Side Panel → Bấm CTA chính **Quét trang hiện tại**.
2. **Chạm 2 (Kiểm tra & Định vị):** Xem Điểm sức khỏe UI trên Score Strip → Click vào 1 lỗi bất kỳ để **cuộn tới và highlight** phần tử trên trang (lớp phủ Shadow DOM `#ui-audit-overlay-root`, có `data-ui-audit-ignore="true"`).
3. **Chạm 3 (Xuất bàn giao):**
   - *Cho Dev:* Chuyển tab **Xuất Config** → Bấm **Sao chép** hoặc **Tải file** (`_zkvariables.less` / `zk-audit-override.css` / `tokens.css` / `tokens.json`).
   - *Cho PM/Khách hàng:* Chuyển tab **Báo cáo & Cài đặt** → Bấm **Tải Báo cáo HTML (In/Lưu PDF)**.

### Luồng B — Web Dashboard (Precision Editorial Studio)
1. **Chạm 1 (Quét Sandbox):** Mở Dashboard → Hệ thống tự quét sẵn (hoặc bấm **Quét Sandbox ZK 7**) để hiển thị danh sách lỗi thật trên cụm màn hình mô phỏng ZK 7.
2. **Chạm 2 (Kiểm chứng Trước/Sau):** Click lỗi để soi trực tiếp trên Sandbox → Bật công tắc **Áp dụng ZK 7 Override Fix** → Hệ thống tự quét lại và hiển thị điểm nhảy trực tiếp từ mức thấp (`< 70`) lên **95+**, kèm chỉ báo mức tăng điểm (ví dụ: `54 → 98 (+44)`).
3. **Chạm 3 (Xuất file):** Chuyển tab **Xuất Config 1-Click** để tải cấu hình hoặc tab **Báo cáo Khách hàng/PM** để xem trước và tải/in PDF.

---

## 3. Hệ thống Thiết kế & Microcopy (Precision Editorial Studio)

- **Bảng màu cốt lõi:**
  - Nền giấy `#F9FAFB` | Bề mặt thẻ `#FFFFFF` | Viền hairline `#E2E8F0`
  - Chữ chính `#0F172A` | Chữ phụ `#475569` | CTA chính Cobalt `#1D4ED8` (hover `#1E40AF`)
- **Màu tín hiệu kiểm định (bắt buộc nhất quán cả 3 màn hình):**
  - Tương phản WCAG: `#DC2626` (nền nhạt `#FEF2F2`)
  - Sai lệch Font: `#D97706` (nền nhạt `#FFFBEB`)
  - Lệch Spacing: `#4F46E5` (nền nhạt `#EEF2FF`)
  - Đạt chuẩn: `#059669` (nền nhạt `#ECFDF5`)
- **Kiểu chữ:** `Plus Jakarta Sans` (UI tiếng Việt) + `JetBrains Mono` (`.z-*` class, CSS selector, tỉ lệ `3.12:1`, mã `.less`/`.css`).
- **Nguyên tắc Microcopy tiếng Việt:**
  - Hành động rõ ràng, ngắn gọn: dùng *"Quét trang hiện tại"*, *"Sao chép mã"*, *"Tải file"*, *"Xóa highlight"*, *"In / Lưu PDF"*.
  - Tránh thuật ngữ khô khan ở màn PM/Khách hàng: dịch *"WCAG Contrast Fail"* → *"Độ tương phản chữ chưa đạt"*, *"Typography Drift"* → *"Font chữ lệch chuẩn"*, *"Spacing Off-Grid"* → *"Khoảng cách lệch hệ lưới"*.

---

## 4. Wireframe & Đặc tả giao diện từng màn hình

### Màn 1: Chrome Extension — Popup (`420px`) & Side Panel (`fluid`)

```text
+--------------------------------------------------+
| [Logo] UI Audit Studio   [ZK 7]  [Mở Side Panel] |
| [  Quét trang hiện tại  ]   [Xóa highlight]      |
+--------------------------------------------------+
| Điểm UI: 62/100 (D) | WCAG: 5 | Font: 4 | Spc: 7 |
+--------------------------------------------------+
| [ Lỗi (16) ]  [ Xuất Config ]  [ Báo cáo & CĐ ]  |
+--------------------------------------------------+
| [Tất cả] [WCAG] [Font] [Spacing]  [Tìm .z-* ...] |
| +----------------------------------------------+ |
| | [WCAG] .z-label-muted        Tỉ lệ: 2.84:1   | |
| | Chữ #94A3B8 trên #FFFFFF → Gợi ý #475569     | |
| | [■] → [■] (4.76:1 AA)       [Soi trên trang] | |
| +----------------------------------------------+ |
| +----------------------------------------------+ |
| | [Font] .z-window-header      Times New Roman | |
| | Hiện tại: 15px → Gợi ý: Inter, 16px          | |
| +----------------------------------------------+ |
+--------------------------------------------------+
| Toast: "Đã sao chép _zkvariables.less"           |
+--------------------------------------------------+
```

- **Header:** Logo + tên sản phẩm; badge `ZK 7` (chỉ hiện khi phát hiện `window.zk` hoặc class `.z-*`); nút biểu tượng **Mở Side Panel** (ẩn khi đang ở trong Side Panel); CTA chính **Quét trang hiện tại** (khi đang quét hiện trạng thái loading *"Đang quét DOM..."*); nút phụ **Xóa highlight**.
- **Score Strip:** Hiển thị điểm `0–100`, badge xếp loại (`A`–`F`), và 3 ô đếm nhanh (`WCAG`, `Font`, `Spacing`) cho phép bấm để lọc nhanh danh sách lỗi bên dưới.
- **Tab 1 — Lỗi (`N`):**
  - Thanh lọc pill (`Tất cả`, `WCAG`, `Font`, `Spacing`) + ô tìm kiếm nhanh theo `.z-*` hoặc selector.
  - Mỗi thẻ lỗi hiển thị: nhãn loại lỗi, badge `zkWidgetClass` monospace (nếu có), giá trị hiện tại → giá trị gợi ý. Với lỗi WCAG phải có **2 ô swatch màu Trước → Sau** kèm tỉ lệ tương phản.
  - Click thẻ lỗi → gửi thông điệp highlight phần tử trong Shadow DOM, cuộn mượt tới giữa viewport, đánh dấu trạng thái active trên thẻ.
- **Tab 2 — Xuất Config:**
  - 4 nút chọn định dạng: `_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json`.
  - Ghi chú 1 dòng vị trí nhúng file (ví dụ: `src/archive/web/zul/less/_zkvariables.less` hoặc `zk.xml`).
  - Khung xem trước mã nguồn (`JetBrains Mono`, cuộn dọc gọn).
  - 2 nút 1-click: **Sao chép** và **Tải file**.
- **Tab 3 — Báo cáo & Cài đặt:**
  - Khối xuất báo cáo: Nút nổi bật **Tải Báo cáo HTML (In / Lưu PDF)** kèm mô tả *"Mở file HTML trên trình duyệt để lọc lỗi hoặc bấm In / Lưu PDF khổ A4"*.
  - Khối cài đặt quy tắc (lưu `chrome.storage.local`): Chọn chuẩn WCAG (`AA` / `AAA`), Hệ lưới spacing (`4px` / `8px`), Danh sách font cho phép (input phẩy cách), nút **Lưu & Quét lại**.
- **Empty & Feedback States:**
  - *Chưa quét:* Minh họa tối giản + 3 dòng lợi ích + nút **Quét trang hiện tại**.
  - *Trang đạt 100%:* Badge xanh `#059669` *"Tuyệt vời! Không phát hiện lỗi giao diện trên trang này."*
  - *Trang hệ thống không cho phép (`chrome://`, Chrome Web Store):* Thông báo rõ nguyên nhân và gợi ý chuyển sang tab ứng dụng web / `localhost`.
  - *Toast phản hồi:* Tự ẩn sau `2.5s` cho các hành động Sao chép, Tải file, Lưu cài đặt, Xóa highlight.

---

### Màn 2: Web Dashboard (Precision Editorial Studio)

```text
+========================================================================+
| [Logo] UI Audit Studio  | Local 100% |  [ Quét Sandbox ZK 7 ]          |
+------------------------------------------------------------------------+
| [1. Kiểm định & Sandbox ZK 7] [2. Xuất Config] [3. Báo cáo PM] [4. Cài]|
+========================================================================+
| CỘT TRÁI (420px - Kết quả)       | CỘT PHẢI (Fluid - ZK 7 Sandbox)     |
| +------------------------------+ | +---------------------------------+ |
| | Điểm sức khỏe: 56 -> 98 (+42)| | | [Sandbox ZK 7 Enterprise App]   | |
| | [Toggle] Áp dụng ZK 7 Fix    | | | .z-menubar / .z-toolbar         | |
| | WCAG: 5 | Font: 4 | Spc: 6   | | | .z-window (Biểu mẫu khách hàng) | |
| +------------------------------+ | |   .z-textbox  .z-combobox       | |
| | [Lọc lỗi]                    | | |   .z-button   .z-label          | |
| | - Thẻ lỗi 1 (click -> soi)   | | | .z-listbox / .z-grid / .z-paging| |
| | - Thẻ lỗi 2                  | | +---------------------------------+ |
+========================================================================+
```

- **Top Bar:** Logo, nhãn *"Chạy 100% Local — Hỗ trợ ZK 7"*, nút CTA **Quét Sandbox ZK 7**.
- **Tab 1 — Kiểm định trực tiếp + ZK 7 Sandbox:**
  - *Cột trái:* Thẻ điểm sức khỏe UI + công tắc **Áp dụng ZK 7 Override Fix** (khi bật sẽ chèn CSS override sinh tự động từ `audit-core` vào phạm vi Sandbox và tự động quét lại, hiển thị rõ điểm Trước → Sau để người dùng thấy hiệu quả tức thì). Bên dưới là bộ lọc và danh sách lỗi.
  - *Cột phải:* **ZK 7 Sandbox** mô phỏng 1 màn hình nghiệp vụ thật có đủ các class `.z-page`, `.z-window`, `.z-menubar`, `.z-toolbar`, `.z-textbox`, `.z-combobox`, `.z-button`, `.z-label`, `.z-listbox`, `.z-grid`, `.z-paging` với các lỗi cố tình cài sẵn (chữ xám nhạt khó đọc, font lệch chuẩn, padding/margin lẻ `7px`/`13px`). Khi click lỗi ở cột trái, phần tử tương ứng trong Sandbox được viền nổi bật (outline highlight) và cuộn tới.
- **Tab 2 — Xuất Config 1-Click:**
  - Chọn 4 file cấu hình (`_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json`).
  - Khung xem trước code đầy đủ, nút **Sao chép** (đổi nhãn thành *"Đã sao chép ✓"* trong 2s), nút **Tải file**, kèm hướng dẫn tích hợp ngắn gọn cho dự án Java/ZK 7.
- **Tab 3 — Báo cáo Khách hàng / PM:**
  - Thanh công cụ phía trên: nút **Tải Báo cáo HTML độc lập** và nút **Mở cửa sổ In / Lưu PDF**.
  - Khung xem trước trực tiếp (iframe `srcDoc`) hiển thị đúng file báo cáo HTML tự chứa sẽ gửi cho khách hàng.
- **Tab 4 — Hướng dẫn cài Extension:**
  - 4 bước đánh số rõ ràng để cài Extension MV3 cục bộ (`chrome://extensions` → Bật *Chế độ nhà phát triển* → *Tải tiện ích đã giải nén* → chọn thư mục `apps/extension/dist`).
  - Khối cam kết bảo mật: chỉ dùng quyền `activeTab`, `scripting`, `storage`, `sidePanel`, không yêu cầu `<all_urls>`, hoạt động an toàn trên mạng nội bộ.

---

### Màn 3: Báo cáo HTML/PDF độc lập (Standalone Report)

```text
+====================================================================+
| BÁO CÁO KIỂM ĐỊNH GIAO DIỆN — UI AUDIT STUDIO     [ In / Lưu PDF ] |
| Trang: https://erp.internal/orders | Ngày: 07/12/2026 | Nền: ZK 7  |
+====================================================================+
| [ 62 / 100 ]  Xếp loại: D — Cần ưu tiên khắc phục                  |
| Tóm tắt điều hành (Executive Summary):                             |
| Phát hiện 16 điểm cần chuẩn hóa, trong đó 5 lỗi tương phản màu     |
| ảnh hưởng trực tiếp khả năng đọc. Áp dụng file override sẽ nâng    |
| điểm sức khỏe giao diện lên trên 95/100.                           |
+--------------------------------------------------------------------+
| [ WCAG: 5 lỗi ]     | [ Font: 4 lỗi ]      | [ Spacing: 7 lỗi ]    |
+--------------------------------------------------------------------+
| TỔNG HỢP WIDGET ZK 7 BỊ ẢNH HƯỞNG                                  |
| Widget Class   | WCAG | Font | Spacing | Tổng | Mức ưu tiên        |
| .z-label       |  3   |  1   |    0    |  4   | Cao                |
| .z-button      |  2   |  1   |    2    |  5   | Cao                |
+--------------------------------------------------------------------+
| CHI TIẾT CÁC ĐIỂM CẦN KHẮC PHỤC   [Tất cả] [WCAG] [Font] [Spacing] |
| 1. [WCAG] Độ tương phản chữ chưa đạt — .z-label                    |
|    Màu hiện tại: [■ #94A3B8] trên [■ #FFFFFF] (2.84:1 < 4.5:1 AA)  |
|    Gợi ý chuẩn:  [■ #475569] trên [■ #FFFFFF] (4.76:1 AA)          |
+====================================================================+
```

- **Độc lập 100%:** Toàn bộ CSS & JS lọc nằm inline trong 1 file `.html` duy nhất; không phụ thuộc Internet để hiển thị hoặc in.
- **Executive Summary:** Chấm điểm `0–100`, Xếp loại `A` (≥90), `B` (80–89), `C` (70–79), `D` (55–69), `F` (<55), kèm đoạn tóm tắt tiếng Việt dễ hiểu cho PM/Khách hàng.
- **3 Thẻ nhóm lỗi:** Tương phản WCAG, Sai lệch Font, Khoảng cách lệch lưới (đồng bộ màu tín hiệu).
- **Bảng Widget ZK 7:** Tự động hiển thị khi phát hiện `.z-*`, gom nhóm số lỗi theo từng widget class để PM nắm phạm vi và Dev ước lượng effort.
- **Danh sách lỗi chi tiết:** Có bộ lọc tương tác khi xem trên trình duyệt; mỗi lỗi WCAG có **Swatch màu Trước → Sau** rõ ràng.
- **Chuẩn in `@media print` khổ A4:**
  - `@page { size: A4; margin: 14mm; }`
  - `print-color-adjust: exact; -webkit-print-color-adjust: exact;` để giữ đúng màu badge và swatch WCAG khi lưu PDF.
  - `break-inside: avoid;` trên thẻ tóm tắt, bảng ZK 7 và từng thẻ lỗi để không bị cắt đôi giữa 2 trang.
  - Ẩn nút **In / Lưu PDF** và thanh bộ lọc khi in.

---

## 5. Phân loại Giỏ MVP (Sprint 1) vs Backlog (Sprint sau)

| Hạng mục | Giỏ MVP (Làm ngay Sprint 1) | Backlog (Sprint sau) |
| :--- | :--- | :--- |
| **Core Scanner (`audit-core`)** | Quét Font drift, WCAG 2.1 (AA/AAA + alpha-composite + gợi ý màu binary search), Spacing 4px/8px, nhận diện ZK 7 `.z-*`, tính điểm 0–100 & xếp loại A–F. | Quét thêm Touch target size, cấu trúc Heading H1–H6, kiểm tra responsive đa viewport. |
| **Xuất Config 1-Click** | `_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json` (Sao chép + Tải từng file). | Xuất gói `.zip` gộp tất cả file, xuất `tailwind.config.js`, tạo PR Git tự động. |
| **Chrome Extension MV3** | Popup `420px` + Side Panel, nạp `content.js` on-demand, Shadow DOM overlay highlight + scroll, 3 tabs đầy đủ, lưu cấu hình `chrome.storage.local`. | Chụp ảnh màn hình từng lỗi nhúng vào báo cáo, lưu lịch sử các lần quét theo URL. |
| **Web Dashboard** | 4 tabs hoàn chỉnh, ZK 7 Sandbox trực quan + nút bật/tắt **Áp dụng ZK 7 Override Fix** thấy điểm tăng lên 95+, xem trước & xuất Config/Báo cáo. | Nhập URL tùy chỉnh qua proxy, so sánh diff giữa 2 bản chụp báo cáo. |
| **Báo cáo HTML/PDF** | File HTML tự chứa 100%, Executive Summary, bảng ZK 7, Swatch WCAG trước/sau, bộ lọc JS, chuẩn in A4 `@media print`. | Tùy biến logo/thương hiệu White-label của công ty gửi báo cáo. |

---

## 6. Tiêu chí nghiệm thu UX & QA (Acceptance Criteria)

`qa-evaluator` sử dụng danh sách sau để chấm PASS/FAIL cuối Sprint 1:

1. **Core & Độ chính xác (`packages/audit-core`):**
   - Unit test PASS cho: tính tương phản WCAG 2.1 (kể cả alpha-composite màu `rgba`), gợi ý màu đạt chuẩn AA/AAA, phát hiện lệch font, phát hiện spacing lệch lưới 4px/8px, nhận diện `.z-*` ZK 7, sinh 4 file config hợp lệ và sinh báo cáo HTML tự chứa.
2. **Luồng 3 chạm & Tính toàn vẹn DOM (Chrome Extension):**
   - `manifest.json` chuẩn MV3, chỉ khai báo quyền `activeTab`, `scripting`, `storage`, `sidePanel` (không có `<all_urls>`).
   - Lớp phủ highlight bọc trong Shadow DOM `#ui-audit-overlay-root` có `data-ui-audit-ignore="true"` và không bị tính là lỗi khi quét lại.
   - Popup (`420px`) và Side Panel dùng chung UI rõ ràng, không vỡ layout, có đủ Empty State, Loading State và Toast phản hồi khi sao chép/tải file.
3. **Chứng minh giá trị tức thì (Web Dashboard + ZK 7 Sandbox):**
   - Quét Sandbox ZK 7 ở trạng thái mặc định phát hiện đủ 3 nhóm lỗi (WCAG, Font, Spacing) và gắn đúng class `.z-*`, điểm sức khỏe `< 75`.
   - Khi bật **Áp dụng ZK 7 Override Fix**, điểm sức khỏe UI tăng rõ rệt lên **≥ 95/100** và hiển thị chỉ số so sánh trước/sau.
4. **Báo cáo HTML/PDF cho PM & Khách hàng:**
   - File HTML sinh ra tự chứa CSS/JS, có nút **In / Lưu PDF**, Executive Summary dễ hiểu, bảng Widget ZK 7, Swatch màu WCAG trước/sau và đầy đủ `@media print` (`@page A4`, `break-inside: avoid`, `print-color-adjust: exact`).
5. **Chất lượng Build & TypeScript:**
   - Toàn bộ workspace (`audit-core`, `extension`, `dashboard`) chạy typecheck (`tsc --noEmit`), unit test và build production thành công không lỗi.
