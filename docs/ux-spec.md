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

---

# Đặc tả Sản phẩm & UX — Sprint 2: Bộ tiêu chí kiểm định toàn diện UI_01 → UI_08

Phần này mở rộng **UI Audit Studio** từ 3 nhóm kiểm định cơ bản (WCAG, Font, Spacing) lên **bộ tiêu chuẩn kiểm định giao diện toàn diện gồm 8 nhóm (`UI_01` → `UI_08`) với 37 mã tiêu chí con (`UI_01.1` → `UI_08.4`)**, giữ nguyên 100% tính tương thích ngược với Sprint 1, chạy **100% Local / Intranet (Zero Cloud Dependency)** và hỗ trợ chuyên sâu **ZK 7 Framework (`.z-*`)**.

---

## 7. Bản đồ 8 Nhóm tiêu chí & 37 Mã kiểm định (`UI_01` → `UI_08`)

Mỗi tiêu chí được phân loại theo **3 trạng thái kiểm định** để minh bạch năng lực tự động hóa và tối ưu quy trình nghiệm thu của QA/PM:
- **`auto` (Tự động — 20 mã):** Quét DOM/CSSOM 100% local, kết luận Đạt/Lỗi trực tiếp và gợi ý cách sửa.
- **`semi-auto` (Bán tự động — 12 mã):** Quét heuristic cục bộ + trích xuất bằng chứng (ảnh, bảng tổng hợp, số đo) lên báo cáo để QA duyệt nhanh.
- **`manual` (Thủ công — 5 mã):** Tích hợp trực tiếp vào **Checklist Thủ công tương tác** trên Báo cáo HTML để QA tick `Đạt` / `Không đạt` / `N/A` trước khi bấm **In / Lưu PDF**.

### 7.1. Tổng quan 8 Nhóm tiêu chí

| Mã nhóm | Tên nhóm tiêu chí | Tổng mã | Auto | Semi-auto | Manual | Màu tín hiệu (Editorial) |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`UI_01`** | Nhận diện thương hiệu | 7 | 4 | 2 | 1 | `#1D4ED8` (Cobalt / nền `#EFF6FF`) |
| **`UI_02`** | Phong cách | 5 | 2 | 2 | 1 | `#7C3AED` (Violet / nền `#F5F3FF`) |
| **`UI_03`** | Bố cục | 4 | 2 | 1 | 1 | `#4F46E5` (Indigo / nền `#EEF2FF`) |
| **`UI_04`** | Màu sắc | 4 | 3 | 1 | 0 | `#DC2626` (Crimson / nền `#FEF2F2`) |
| **`UI_05`** | Typography | 6 | 6 | 0 | 0 | `#D97706` (Amber / nền `#FFFBEB`) |
| **`UI_06`** | Nhất quán | 3 | 1 | 2 | 0 | `#0284C7` (Sky / nền `#F0F9FF`) |
| **`UI_07`** | Phân cấp | 4 | 2 | 2 | 0 | `#0D9488` (Teal / nền `#F0FDFA`) |
| **`UI_08`** | Quen thuộc | 4 | 0 | 2 | 2 | `#475569` (Slate / nền `#F8FAFC`) |

### 7.2. Đặc tả chi tiết 37 mã tiêu chí (`UI_01.1` → `UI_08.4`)

| Mã (`checklistCode`) | Nhóm | Chế độ | Tên tiêu chí & Quy tắc kiểm định chi tiết | Hỗ trợ ZK 7 / Ghi chú nghiệp vụ |
| :--- | :---: | :---: | :--- | :--- |
| **`UI_01.1`** | `UI_01` | `auto` | **Tuân thủ màu thương hiệu:** So sánh màu chủ đạo/accent đang dùng trên CTA, header, link với `brandProfile.brandColors` (ngưỡng lệch màu hợp lý). Cảnh báo nếu xuất hiện màu nhấn lạc tông. | Kiểm tra cả `.z-button`, `.z-window-header`, `.z-menubar`. |
| **`UI_01.2`** | `UI_01` | `semi-auto` | **Logo thương hiệu:** Tự động tìm ảnh logo (trong `<header>`, `alt`/`src`/`class` chứa `logo`), đo méo tỉ lệ (`natural` vs `rendered` lệch `> 10%`), vỡ nét (upscale `> 1.5x`), khoảng thở xung quanh (`< 8px`), kèm **preview ảnh logo** trên báo cáo để QA duyệt. | Hoạt động hoàn toàn local (không tải lại ảnh qua server ngoài). |
| **`UI_01.3`** | `UI_01` | `auto` | **Bản quyền Font chữ:** Đối chiếu các họ font đang hiển thị với danh mục font miễn phí thương mại (Inter, Plus Jakarta Sans, Roboto, Open Sans, Segoe UI, Arial, Noto Sans...) và cảnh báo nếu dùng font trả phí/cần giấy phép (Helvetica Neue, Avenir, Proxima Nova, Gotham, Gilroy, SF Pro...). | Hiển thị bảng bản quyền font trong khối `BrandEvidence`. |
| **`UI_01.4`** | `UI_01` | `auto` | **Footer Bộ Công Thương:** Chỉ kích hoạt khi `ecommerceMode: true` (hoặc `productType === 'ecommerce'`). Kiểm tra vùng footer có liên kết hợp lệ tới `online.gov.vn` (Thông báo/Đăng ký TMĐT). | Tự động bỏ qua (`N/A`) với `management-app` và `portal`. |
| **`UI_01.5`** | `UI_01` | `semi-auto` | **Header nhận diện:** Kiểm tra sự hiện diện của vùng Header/Navbar (hoặc `.z-north`), chiều cao hợp lý, có nhận diện tên hệ thống/logo và trích xuất thông số để QA duyệt. | Nhận diện cả `<header>`, `[role="banner"]`, `.z-north`. |
| **`UI_01.6`** | `UI_01` | `auto` | **Favicon & Launcher icon:** Kiểm tra `<link rel="icon">` / `shortcut icon` và `<link rel="apple-touch-icon">` trong `<head>` có `href` hợp lệ, không rỗng. | Cảnh báo mức `warning` nếu thiếu `apple-touch-icon`, `error` nếu thiếu favicon. |
| **`UI_01.7`** | `UI_01` | `manual` | **Họa tiết cơ sở (Brand Motif):** Kiểm tra họa tiết, hình khối nhận diện đặc trưng của thương hiệu (nếu dự án có bộ nhận diện). | QA tick `Đạt` / `Không đạt` / `N/A` trên Báo cáo HTML. |
| **`UI_02.1`** | `UI_02` | `semi-auto` | **Gợi ý phong cách lỗi thời:** Phát hiện `border-style` kiểu cũ (`inset`, `outset`, `ridge`, `groove`), gradient bevel lỗi thời hoặc viền bảng quá dày, kèm bằng chứng selector để QA duyệt. | Rất hữu ích khi rà soát giao diện ZK 7 theme cổ điển (Breeze/Sapphire). |
| **`UI_02.2`** | `UI_02` | `auto` | **Chiều cao control `>= 32px` & chất lượng ảnh:** Kiểm tra chiều cao `>= 32px` cho `input`, `select`, `button`, `.z-button`, `.z-textbox`, `.z-combobox`, `.z-listitem`, `tr` tương tác; đồng thời kiểm tra ảnh bị méo tỉ lệ (`> 10%`) hoặc vỡ nét/mờ (upscale `> 1.5x`). | Gắn nhãn `.z-*` tương ứng để dev chỉnh nhanh trong `zk-audit-override.css`. |
| **`UI_02.3`** | `UI_02` | `manual` | **Kiểu dáng tối giản:** Đánh giá tổng thể giao diện có gọn gàng, tránh chi tiết trang trí thừa gây nhiễu hay không. | QA tick `Đạt` / `Không đạt` / `N/A` trên Báo cáo HTML. |
| **`UI_02.4`** | `UI_02` | `semi-auto` | **Trạng thái Hover/Focus/Active & Đổ bóng nặng:** Quét CSSOM cục bộ (`document.styleSheets` cùng origin) kiểm tra sự tồn tại của `:hover`, `:focus`/`:focus-visible`, `:active` trên phần tử tương tác; cảnh báo `box-shadow` quá đậm/lan rộng (blur/spread lớn, alpha cao). | Tự động bỏ qua stylesheet cross-origin bị chặn CORS để không gây lỗi runtime. |
| **`UI_02.5`** | `UI_02` | `auto` | **Chồng lấn, cắt chữ & tràn ngang:** Phát hiện phần tử giao nhau bất thường (overlap), text clipping (`overflow: hidden` có `scrollWidth > clientWidth` hoặc `scrollHeight > clientHeight` không có xử lý ellipsis/tooltip), và tràn ngang toàn trang (`scrollWidth > innerWidth`). | Bỏ qua phần tử ẩn (`display: none`, `opacity: 0`) và overlay `#ui-audit-overlay-root`. |
| **`UI_03.1`** | `UI_03` | `semi-auto` | **Lệch gióng hàng (Alignment Drift):** Phát hiện các phần tử cùng hàng/cột bị lệch tọa độ `left`/`top` nhẹ (`2px–12px`) gây mất thẳng hàng, ghi nhận bằng chứng tọa độ để QA duyệt. | Hỗ trợ kiểm tra các form nhiều cột trong `.z-grid` / `.z-window`. |
| **`UI_03.2`** | `UI_03` | `auto` | **Khoảng thở trong khối (`>= 8px`) & khoảng cách icon:** Kiểm tra phần tử dạng khung (có `border` hoặc `background` khác nền cha) có padding `< 8px` khiến nội dung sát viền; kiểm tra khoảng cách giữa icon và text liền kề (`>= 4px`). | Áp dụng cho card, `.z-window-content`, `.z-button`, `.z-textbox`. |
| **`UI_03.3`** | `UI_03` | `manual` | **Đường dẫn mắt (Visual Flow):** Đánh giá luồng đọc tự nhiên (F-pattern / Z-pattern), mắt người dùng có đi đúng thứ tự thông tin ưu tiên hay không. | QA tick `Đạt` / `Không đạt` / `N/A` trên Báo cáo HTML. |
| **`UI_03.4`** | `UI_03` | `auto` | **Khoảng cách hệ lưới (4px/8px) & đồng nhất khoảng cách anh em:** Kế thừa rule Spacing Off-Grid Sprint 1 và mở rộng kiểm tra tính đồng nhất khoảng cách (`gap`/margin) giữa các phần tử anh em trong cùng container. | Tương thích ngược 100% với `spacingBaseUnit` (`4` hoặc `8`). |
| **`UI_04.1`** | `UI_04` | `auto` | **Cảnh báo màu Neon / Bão hòa gắt:** Phân tích HSL của màu nền/chữ; cảnh báo màu có độ bão hòa quá cao (`S >= 90%`, `L` trong vùng chói `45%–65%`) dùng cho văn bản đọc hoặc mảng nền lớn. | Bảo vệ khả năng đọc lâu dài trên ứng dụng quản lý doanh nghiệp. |
| **`UI_04.2`** | `UI_04` | `auto` | **Độ tương phản WCAG 2.1 (Text & Non-text):** Kế thừa WCAG AA/AAA cho văn bản từ Sprint 1 (alpha-composite + gợi ý màu binary search) và mở rộng kiểm tra **Non-text contrast `>= 3:1`** cho viền input, nút bấm, icon chức năng. | Áp dụng cho cả `.z-textbox`, `.z-combobox`, `.z-button`. |
| **`UI_04.3`** | `UI_04` | `semi-auto` | **Đồng bộ màu chữ & icon trong nút:** So sánh màu chữ và màu icon (`color`/`fill`/`stroke`) bên trong cùng một button/`.z-button`; liệt kê các nút có lệch màu để QA xác nhận chủ đích. | Hỗ trợ cả SVG icon và icon font (`<i>`, `.z-icon-*`). |
| **`UI_04.4`** | `UI_04` | `auto` | **Tỉ lệ màu trung tính `>= 60%`, tối đa 3 màu chữ & màu Text-link:** Ước lượng diện tích vùng màu trung tính (`>= 60%` viewport), đếm số màu chữ phân biệt (tối đa `3` màu chữ chính), và kiểm tra thẻ `<a>` / text-link có màu khác biệt rõ với chữ thường. | Xuất số liệu `neutralColorRatio` và `textColorCount` vào `BrandEvidence`. |
| **`UI_05.1`** | `UI_05` | `auto` | **Không lạm dụng hiệu ứng chữ:** Cấm `text-shadow` trên văn bản nội dung (body text); cảnh báo lạm dụng `UPPERCASE`, **bold** hoặc *italic* trên đoạn văn dài (`>= 40` ký tự) hoặc nhãn dài. | Giúp văn bản tiếng Việt có dấu dễ đọc, không bị dính dấu. |
| **`UI_05.2`** | `UI_05` | `auto` | **Kỷ luật chọn Font & nhấn nhá:** Tối đa `3` họ font trên toàn trang; bắt buộc `Sans-serif` khi `productType === 'management-app'`; không dùng font Display/Script ở cỡ `< 20px`; không gạch chân (`underline`) hoặc bôi đậm toàn bộ đoạn văn body. | Kế thừa & nâng cấp từ Typography Drift Sprint 1. |
| **`UI_05.3`** | `UI_05` | `auto` | **Cỡ chữ tối thiểu:** Văn bản nội dung (body) phải `>= 14px`; nhãn không gian hẹp / caption / table header (`tight label`) phải `>= 12px`. | Đặc biệt quan trọng với bảng `.z-listbox`, `.z-grid` hay bị set `11px` ở ZK 7. |
| **`UI_05.4`** | `UI_05` | `auto` | **Căn lề đoạn văn LTR:** Đoạn văn nhiều dòng trong giao diện LTR phải căn trái (`left`/`start`); cảnh báo `text-align: justify`, `center`, `right` trên đoạn văn dài và cảnh báo dùng `text-indent` thụt đầu dòng. | Bỏ qua ô số liệu trong bảng hoặc tiêu đề ngắn 1 dòng. |
| **`UI_05.5`** | `UI_05` | `auto` | **Khoảng cách dòng & đoạn văn:** Kiểm tra `line-height` body quanh mức `1.5x` (`1.35x–1.7x`), `line-height` heading trong khoảng `1.1x–1.4x`, và khoảng cách giữa các đoạn văn liên tiếp trong khoảng `0.75x–1.25x` font-size. | Gợi ý giá trị CSS cụ thể để dev copy nhanh. |
| **`UI_05.6`** | `UI_05` | `auto` | **Độ dài dòng tối ưu (50–120 ký tự/dòng):** Ước lượng số ký tự trung bình mỗi dòng trên đoạn văn dài dựa vào chiều rộng khối chứa và cỡ chữ; cảnh báo nếu quá hẹp (`< 50`) hoặc quá dàn trải (`> 120`). | Gợi ý giới hạn `max-width` theo đơn vị `ch` (vd `65ch–85ch`). |
| **`UI_06.1`** | `UI_06` | `auto` | **Đồng bộ chiều cao Input & Button & Component:** Kiểm tra các `input`/`select`/`.z-textbox`/`.z-combobox` và `button`/`.z-button` trong cùng form/hàng có chiều cao bằng nhau (sai số `<= 1px`); kiểm tra tính nhất quán `border-radius` và `font-size` giữa các component cùng loại. | Rất phổ biến trên form tìm kiếm ZK 7 (`.z-textbox` 24px cạnh `.z-button` 30px). |
| **`UI_06.2`** | `UI_06` | `semi-auto` | **Tổng hợp sử dụng Nút bấm:** Thống kê các biến thể nút (Primary, Secondary, Outline, Danger), kích thước và bo góc đang xuất hiện trên trang để QA kiểm tra tính nhất quán. | Hiển thị tóm tắt bằng chứng ngay trên thẻ lỗi/báo cáo. |
| **`UI_06.3`** | `UI_06` | `semi-auto` | **Ghi chú vị trí đa trang:** Ghi nhận tọa độ/vị trí tương đối của Header, Sidebar, Breadcrumb, Thanh tác vụ (Toolbar) để QA đối chiếu chéo giữa nhiều màn hình trong cùng hệ thống. | Hỗ trợ nghiệm thu bộ màn hình ERP nhiều module. |
| **`UI_07.1`** | `UI_07` | `semi-auto` | **Trạng thái Disabled, Active phi màu & Breadcrumb:** Miễn trừ lỗi WCAG cho phần tử `disabled` (`[disabled]`, `aria-disabled="true"`, `.z-button-disabled`); kiểm tra mục active (tab/menu) có dấu hiệu phi màu sắc (bold, gạch chân, viền, icon); kiểm tra mục cuối của breadcrumb có khác biệt với các link trước đó. | Tránh false-positive WCAG trên control bị vô hiệu hóa. |
| **`UI_07.2`** | `UI_07` | `auto` | **Phân cấp tiêu đề (Heading Hierarchy):** Kiểm tra thứ bậc cỡ chữ `H1 > H2 > H3 >= Body`; cảnh báo nếu tiêu đề cấp nhỏ lại lớn hơn cấp lớn hoặc nhỏ hơn chữ nội dung. | Hỗ trợ cả thẻ `h1–h6` và tiêu đề `.z-window-header`. |
| **`UI_07.3`** | `UI_07` | `auto` | **Tối đa 1 nút Primary dạng đặc (Filled) / view hoặc form:** Kiểm tra trong cùng 1 form, modal (`.z-window`) hoặc viewport chính không có từ 2 nút Primary nền đặc trở lên cạnh tranh sự chú ý. | Đề xuất chuyển nút phụ sang kiểu Secondary/Outline. |
| **`UI_07.4`** | `UI_07` | `semi-auto` | **Khoảng cách nội bộ vs liên nhóm (Proximity):** So sánh khoảng cách giữa nhãn–input (intra-group) với khoảng cách giữa các nhóm trường/section (inter-group); cảnh báo khi `intra >= inter` để QA xác nhận. | Đo trực tiếp trên DOM form & `.z-grid`. |
| **`UI_08.1`** | `UI_08` | `semi-auto` | **Tâm lý học màu sắc theo ngữ nghĩa nút:** Heuristic theo từ khóa tiếng Việt/Anh trên nút: nhãn *"Xóa"*, *"Hủy"*, *"Gỡ"*, *"Delete"* nên tránh màu xanh lá/xanh dương chính; nhãn *"Lưu"*, *"Đồng ý"*, *"Xác nhận"*, *"Save"* tránh dùng màu đỏ nguy hiểm. | Hỗ trợ đầy đủ từ khóa tiếng Việt có dấu và không dấu. |
| **`UI_08.2`** | `UI_08` | `manual` | **Hình ảnh & biểu tượng quen thuộc:** Đánh giá icon, hình minh họa có đúng ẩn dụ quen thuộc với người dùng cuối hay không. | QA tick `Đạt` / `Không đạt` / `N/A` trên Báo cáo HTML. |
| **`UI_08.3`** | `UI_08` | `manual` | **Logic thông thường:** Đánh giá luồng thao tác, thứ tự trường nhập liệu, thông báo phản hồi có thuận theo thói quen nghiệp vụ thông thường hay không. | QA tick `Đạt` / `Không đạt` / `N/A` trên Báo cáo HTML. |
| **`UI_08.4`** | `UI_08` | `semi-auto` | **Vị trí bố trí theo thông lệ:** Kiểm tra quy ước phổ biến: Logo ở góc trên trái, tìm kiếm/tài khoản ở góc trên phải, nút đóng modal ở góc trên phải, cụm nút xác nhận ở đáy form/modal; xuất bằng chứng để QA duyệt. | Không gắn lỗi cứng nếu sản phẩm có lý do nghiệp vụ đặc thù. |

---

## 8. Data Contract hướng dẫn cho `audit-core-builder` (Tương thích ngược 100%)

Mọi mở rộng kiểu dữ liệu trong `packages/audit-core` **bắt buộc tương thích ngược** với toàn bộ API và config Sprint 1:

```ts
export type ChecklistGroup =
  | 'UI_01'
  | 'UI_02'
  | 'UI_03'
  | 'UI_04'
  | 'UI_05'
  | 'UI_06'
  | 'UI_07'
  | 'UI_08';

export type VerificationMode = 'auto' | 'semi-auto' | 'manual';

export type ProductType = 'management-app' | 'portal' | 'ecommerce';

// Giữ nguyên 3 category Sprint 1 ('font' | 'wcag' | 'spacing') và mở rộng ngữ nghĩa
export type IssueCategory =
  | 'font'
  | 'wcag'
  | 'spacing'
  | 'brand'
  | 'style'
  | 'layout'
  | 'color'
  | 'consistency'
  | 'hierarchy'
  | 'familiarity';

export interface BrandProfile {
  brandName?: string;
  /** Danh sách mã màu Hex thương hiệu, mặc định ['#1D4ED8', '#0F172A'] */
  brandColors: string[];
  /** Tùy chọn kiểm tra footer Bộ Công Thương (online.gov.vn) */
  requireBctFooter?: boolean;
}

// Mở rộng AuditRuleConfig (tất cả trường mới đều optional / có default hợp lý)
export interface AuditRuleConfigSprint2Extension {
  productType?: ProductType;          // Mặc định: 'management-app'
  ecommerceMode?: boolean;            // Mặc định: false (tự true nếu productType === 'ecommerce')
  brandProfile?: BrandProfile;        // Mặc định: { brandColors: ['#1D4ED8', '#0F172A'] }
  enabledChecklistGroups?: ChecklistGroup[]; // Mặc định: tất cả UI_01..UI_08
}

// Bổ sung trên AuditIssue (giữ nguyên toàn bộ trường Sprint 1)
export interface AuditIssueSprint2Extension {
  checklistGroup: ChecklistGroup;     // vd: 'UI_05'
  checklistCode: string;              // vd: 'UI_05.5' (khớp chuẩn UI_01.1..UI_08.4)
  verificationMode: VerificationMode; // 'auto' | 'semi-auto' | 'manual'
  evidence?: string;                  // Số đo/bằng chứng cho QA (đặc biệt với semi-auto)
}

export interface ChecklistGroupSummary {
  group: ChecklistGroup;
  label: string;                      // Tên tiếng Việt chuẩn (vd: 'Nhận diện thương hiệu')
  totalCodes: number;
  autoIssues: number;
  semiAutoIssues: number;
  manualItems: number;
  status: 'pass' | 'fail' | 'review' | 'manual';
}

export interface BrandEvidence {
  logo?: {
    src: string;
    alt?: string;
    naturalWidth: number;
    naturalHeight: number;
    renderedWidth: number;
    renderedHeight: number;
    distorted: boolean;
    blurry: boolean;
    paddingPx: number;
  };
  favicon?: {
    href: string | null;
    hasAppleTouchIcon: boolean;
    valid: boolean;
  };
  detectedFonts: Array<{
    family: string;
    licenseStatus: 'free-commercial' | 'paid-warning' | 'unknown';
    usageCount: number;
  }>;
  neutralColorRatio: number;          // 0..100 (%)
  textColorCount: number;             // Số màu chữ chính phát hiện trên trang
  hasBctFooterLink: boolean;
}

export interface ManualChecklistItem {
  checklistCode: 'UI_01.7' | 'UI_02.3' | 'UI_03.3' | 'UI_08.2' | 'UI_08.3';
  checklistGroup: ChecklistGroup;
  title: string;
  guidance: string;
}
```

- **Quy tắc gắn trên `AuditReport` / `AuditSummary`:**
  - `summary.checklistSummary: ChecklistGroupSummary[]` (luôn đủ 8 nhóm `UI_01` → `UI_08` theo đúng thứ tự).
  - `report.brandEvidence: BrandEvidence` (luôn có dữ liệu mặc định an toàn kể cả khi trang không có logo/favicon).
  - `report.manualChecklist: ManualChecklistItem[]` (luôn đủ 5 mục thủ công để render vào Báo cáo HTML).
- **Quy tắc chấm điểm UI Health Score (0–100):**
  - Chỉ trừ điểm trực tiếp trên lỗi `auto` (theo mức độ `error` / `warning`); các mục `semi-auto` tính trọng số nhẹ hoặc gắn cờ *"Cần QA duyệt"* để không làm sai lệch điểm đột ngột, giúp nút **Áp dụng ZK 7 Override Fix** trên Dashboard vẫn chứng minh mức tăng điểm rõ ràng (từ `< 70` lên `>= 90`).

---

## 9. Nâng cấp UX cho 3 Màn hình (Sprint 2)

### 9.1. Màn 1 — Chrome Extension (`Popup 420px` & `Side Panel`)

- **Tab 1 — Lỗi (`N`):**
  - Giữ hàng lọc nhanh cơ bản (`Tất cả`, `WCAG`, `Font`, `Spacing`) để giữ thói quen Sprint 1.
  - Bổ sung thanh pill cuộn ngang / bộ lọc chọn **nhóm `UI_01` → `UI_08`** (hiển thị dạng `UI_01 (2)`, `UI_05 (4)` — chỉ làm nổi bật nhóm đang có lỗi).
  - Trên mỗi thẻ lỗi: gắn badge mã `checklistCode` (`JetBrains Mono`, ví dụ `UI_02.2`, `UI_05.5`) + nhãn nhỏ phân biệt `Tự động` vs `Cần QA duyệt` (`semi-auto`); hiển thị dòng `evidence` ngắn gọn nếu có.
- **Tab 3 — Báo cáo & Cài đặt:**
  - Thêm mục **Loại sản phẩm** dạng 3 nút chọn nhanh (Segmented Control): `App quản lý` | `Portal` | `TMĐT` (khi chọn `TMĐT`, tự động hiện chú thích *"Tự kiểm tra liên kết Bộ Công Thương online.gov.vn — UI_01.4"*).
  - Thêm mục **Màu thương hiệu (Brand Colors):** Ô nhập danh sách mã Hex cách nhau bởi dấu phẩy (mặc định `#1D4ED8, #0F172A`) kèm chấm swatch xem trước ngay bên cạnh để dùng cho tiêu chí `UI_01.1`.
  - Toàn bộ cấu hình mới lưu vào `chrome.storage.local` cùng cấu hình Sprint 1.

### 9.2. Màn 2 — Web Dashboard (Precision Editorial Studio)

- **Tab 1 — Kiểm định trực tiếp + ZK 7 Sandbox:**
  - Bổ sung thanh **Ma trận 8 nhóm `UI_01 → UI_08`** (8 thẻ compact hiển thị mã nhóm, tên ngắn, số lỗi và chấm trạng thái xanh/đỏ/vàng); bấm vào 1 nhóm để lọc ngay danh sách lỗi tương ứng.
  - Bổ sung thanh cấu hình nhanh ngay đầu cột kết quả cho **Loại sản phẩm** (`App quản lý` / `Portal` / `TMĐT`) và **Màu thương hiệu**, bấm thay đổi là quét lại Sandbox tức thì.
  - Mở rộng **ZK 7 Sandbox** cài thêm các lỗi thực tế đại diện cho Sprint 2 (nút/input ZK 7 cao `26px < 32px`, 2 nút Primary filled trong cùng form, chữ body `12px`, tiêu đề nhảy cấp, khoảng cách sát viền `< 8px`) và đảm bảo file override tự sinh khắc phục hiệu quả khi bật công tắc **Áp dụng ZK 7 Override Fix**.
- **Tab 2 — Xuất Config 1-Click:**
  - `zk-audit-override.css` và `_zkvariables.less` bổ sung quy tắc khắc phục cho các lỗi bố cục/style phổ biến của ZK 7 (chiều cao tối thiểu control `32px`, `line-height: 1.5`, padding tối thiểu `8px`, cỡ chữ body `>= 14px`).
- **Tab 3 — Báo cáo Khách hàng / PM:**
  - Iframe xem trước hiển thị đầy đủ 3 khối mới của Báo cáo HTML Sprint 2 và cho phép tương tác thử Checklist Thủ công ngay trong khung xem trước.

### 9.3. Màn 3 — Báo cáo HTML/PDF độc lập (Standalone Report)

Giữ nguyên triết lý **1 file HTML duy nhất, tự chứa 100% CSS + JS, không cần Internet**, bổ sung 3 khối chuyên sâu theo bố cục **Precision Editorial Studio**:

1. **Bảng tổng hợp Checklist `UI_01` → `UI_08`:**
   - Gồm 8 hàng tương ứng 8 nhóm tiêu chí (`UI_01` đến `UI_08`).
   - Các cột: `Mã nhóm`, `Nhóm tiêu chí`, `Lỗi Tự động`, `Cần QA duyệt (Semi-auto)`, `Thủ công (Manual)`, `Trạng thái` (badge `Đạt` / `Cần sửa` / `Cần duyệt`).
   - Cho phép click vào dòng nhóm trên trình duyệt để lọc nhanh danh sách chi tiết bên dưới.
2. **Khối Bằng chứng Nhận diện Thương hiệu (`BrandEvidence`):**
   - **Logo (`UI_01.2`):** Hiển thị ảnh preview logo (nếu tìm thấy), kích thước gốc vs hiển thị, badge cảnh báo nếu bị méo tỉ lệ hoặc mờ.
   - **Favicon (`UI_01.6`):** Hiển thị đường dẫn favicon + trạng thái `Có / Thiếu` cho Favicon & Apple Touch Icon.
   - **Bản quyền Font (`UI_01.3`):** Bảng liệt kê các họ font đang dùng trên trang kèm nhãn `Miễn phí thương mại` (xanh `#059669`) hoặc `Cảnh báo bản quyền` (hổ phách `#D97706`).
   - **Phân bổ màu sắc (`UI_04.4`):** Thanh tỉ lệ màu trung tính (so với chuẩn `>= 60%`) và chỉ số số lượng màu chữ đang dùng (so với chuẩn `<= 3` màu).
3. **Checklist Thủ công tương tác (5 mục: `UI_01.7`, `UI_02.3`, `UI_03.3`, `UI_08.2`, `UI_08.3`):**
   - Mỗi mục có mã, tên tiêu chí, hướng dẫn kiểm tra 1 dòng bằng tiếng Việt, nhóm nút chọn trạng thái `Đạt` / `Không đạt` / `N/A` và ô ghi chú ngắn của QA.
   - Khi QA tick trên trình duyệt, bộ đếm *"Đã kiểm tra X/5 mục thủ công"* tự cập nhật bằng inline JS.
   - Khi bấm **In / Lưu PDF (`@media print`):** Ẩn các nút bấm chưa chọn, giữ lại rõ ràng badge kết quả QA đã tick (`Đạt` / `Không đạt` / `N/A`) và nội dung ghi chú, đặt `break-inside: avoid` để bảng không bị cắt ngang giữa 2 trang A4.

---

## 10. Tiêu chí nghiệm thu UX & QA — Sprint 2 (Acceptance Criteria)

`qa-evaluator` sử dụng bộ tiêu chí sau để chấm **PASS / FAIL** cuối Sprint 2 (bên cạnh toàn bộ tiêu chí Sprint 1 không được hồi quy):

1. **Độ phủ 8 nhóm & 37 mã tiêu chí (`packages/audit-core`):**
   - Hỗ trợ đầy đủ mapping 8 nhóm `UI_01` → `UI_08` và 37 mã con (`20 Auto`, `12 Semi-auto`, `5 Manual`).
   - Mọi `AuditIssue` đều có `checklistGroup`, `checklistCode` (`UI_01.1..UI_08.4`) và `verificationMode` hợp lệ.
   - Unit test PASS cho các quy tắc mới trọng tâm: `UI_01.1` (brand color), `UI_01.3` (font license), `UI_01.4` (footer `online.gov.vn` khi bật `ecommerceMode`), `UI_01.6` (favicon), `UI_02.2` (control height `>= 32px` & ảnh méo/mờ), `UI_02.5` (clipping/overflow), `UI_03.2` (padding `>= 8px`), `UI_04.1` (neon), `UI_04.2` (non-text contrast `>= 3:1`), `UI_04.4` (60% neutral & max 3 text colors), `UI_05.1–UI_05.6` (typography toàn diện), `UI_06.1` (input/button height equality), `UI_07.1` (disabled exemption), `UI_07.2` (heading hierarchy), `UI_07.3` (max 1 primary filled button), `UI_08.1` (color psychology keyword heuristic).
   - `AuditReport` sinh đủ `checklistSummary` (8 nhóm), `brandEvidence` và `manualChecklist` (5 mục), đồng thời tương thích ngược 100% khi gọi scanner với config Sprint 1 (không truyền `brandProfile`/`productType`).
2. **Chrome Extension MV3 (`apps/extension`):**
   - Giữ nguyên quyền tối thiểu (`activeTab`, `scripting`, `storage`, `sidePanel`; tuyệt đối không thêm `<all_urls>`) và Shadow DOM `#ui-audit-overlay-root` (`data-ui-audit-ignore="true"`).
   - Có bộ lọc lỗi theo nhóm `UI_01` → `UI_08`, hiển thị badge `checklistCode` và trạng thái `Tự động` / `Cần QA duyệt` trên thẻ lỗi.
   - Tab Cài đặt cho phép chọn **Loại sản phẩm** (`App quản lý` / `Portal` / `TMĐT`) và nhập **Màu thương hiệu**, lưu bền vững qua `chrome.storage.local`.
3. **Web Dashboard & ZK 7 Sandbox (`apps/dashboard`):**
   - Hiển thị ma trận lọc 8 nhóm `UI_01` → `UI_08`, cấu hình nhanh Loại sản phẩm & Màu thương hiệu.
   - Quét Sandbox ZK 7 phát hiện được đa dạng lỗi thuộc nhiều nhóm `UI_01..UI_08` (bao gồm `.z-*`); bật **Áp dụng ZK 7 Override Fix** vẫn cho thấy mức tăng điểm sức khỏe rõ rệt.
4. **Báo cáo HTML/PDF độc lập:**
   - Tự chứa 100% (không request mạng ngoài), có đủ 3 khối mới: **Bảng tổng hợp Checklist `UI_01 → UI_08`**, **Bằng chứng Nhận diện Thương hiệu (`BrandEvidence`)**, và **Checklist Thủ công tương tác** (tick được `Đạt` / `Không đạt` / `N/A` + ghi chú ngay trên file HTML).
   - Chuẩn in `@media print` khổ A4 giữ nguyên màu badge/swatch và kết quả checklist đã tick, không vỡ trang (`break-inside: avoid`).
5. **Chất lượng kỹ thuật & Zero-regression:**
   - Toàn bộ workspace (`audit-core`, `extension`, `dashboard`) vượt qua `tsc --noEmit`, toàn bộ unit test (Sprint 1 + Sprint 2) và build production không có lỗi.

---

# Đặc tả Sản phẩm & UX — Sprint 3: Bỏ giới hạn 1 trang (Phiên kiểm định Đa trang & Đối chiếu chéo `UI_06.3`)

Phần này mở rộng **UI Audit Studio** từ kiểm định đơn lẻ 1 màn hình sang **Phiên kiểm định Đa trang (Multi-Page Audit Session)** không giới hạn số lượng màn hình, kích hoạt đầy đủ cơ chế **đối chiếu chéo liên trang (`UI_06.3`, `UI_06.1`, `UI_01.1`)**, giữ nguyên 100% tính tương thích ngược với Sprint 1 & Sprint 2, chạy **100% Local / Intranet (Zero Cloud Dependency)** và hỗ trợ chuyên sâu **ZK 7 Framework (`.z-*`)**.

---

## 11. Phiên kiểm định Đa trang (Multi-Page Audit Session — Không giới hạn số trang)

- **Luồng quét liên tiếp không giới hạn (`Trang 1 → Trang 2 → ... → Trang N`):**
  - Người dùng duyệt qua từng màn hình nghiệp vụ (ví dụ: *Danh sách Hợp đồng* → *Tạo mới Khách hàng* → *Báo cáo Công nợ*) và bấm **Quét trang hiện tại** trên từng trang.
  - Mỗi URL (chuẩn hóa `origin + pathname`, giữ query phân biệt màn hình nếu cần) được lưu thành 1 `AuditReport` riêng trong phiên hiện tại.
  - **Chống trùng lặp tự động (Upsert theo URL):** Nếu người dùng quét lại một URL đã tồn tại trong phiên (ví dụ sau khi Dev vừa sửa CSS và reload), hệ thống **cập nhật đè** `AuditReport` của URL đó và cập nhật `updatedAt`, không tạo bản ghi trùng lặp.
- **Lưu trữ bền vững 100% cục bộ:**
  - **Chrome Extension:** Lưu phiên đa trang vào `chrome.storage.local` (tự khôi phục khi đóng/mở lại Popup hoặc chuyển tab trên Side Panel).
  - **Web Dashboard:** Lưu trong state phiên làm việc + hỗ trợ **Nhập JSON phiên từ Extension** (và xuất JSON để lưu trữ/chia sẻ nội bộ).
- **Bảo mật MV3 tuyệt đối (Không thêm `<all_urls>`):**
  - Chrome Extension giữ nguyên đúng 4 quyền tối thiểu: `activeTab`, `scripting`, `storage`, `sidePanel`.
  - Tiếp tục nạp `content.js` on-demand qua `chrome.scripting.executeScript` khi người dùng chủ động bấm Quét trên từng trang → hoạt động mượt trên `localhost`, mạng intranet và các ứng dụng ZK 7 nằm sau màn hình đăng nhập mà không cần quyền đọc toàn bộ web.

---

## 12. Data Contract cho `audit-core` (Multi-Page & Đối chiếu chéo `UI_06.3`)

Mọi kiểu dữ liệu và hàm mới được export từ `packages/audit-core`, tương thích ngược 100% với `AuditReport`, `BrandProfile`, `ChecklistGroup` (`UI_01` → `UI_08`) và 37 mã `UI_01.1..UI_08.4` của Sprint 1–2:

```ts
export interface RegionRect {
  top: number;
  left: number;
  width: number;
  height: number;
  selector?: string;
  zkWidgetClass?: string; // vd: '.z-north', '.z-west', '.z-menubar', '.z-south'
}

export interface PageLayoutSignature {
  header?: RegionRect | null;     // <header>, [role="banner"], .z-north
  sidebar?: RegionRect | null;    // <aside>, .sidebar, .z-west
  nav?: RegionRect | null;        // <nav>, .z-menubar, .z-navbar
  footer?: RegionRect | null;     // <footer>, [role="contentinfo"], .z-south
  breadcrumb?: RegionRect | null; // [aria-label*="breadcrumb"], .breadcrumb, .z-breadcrumb
  primaryFont?: string;           // Font chủ đạo đo được trên trang (phục vụ đối chiếu UI_06.1)
  accentColors?: string[];        // Danh sách màu nhấn/CTA chính trên trang (phục vụ UI_01.1)
}

// Bổ sung optional trên AuditReport (tương thích ngược hoàn toàn)
export interface AuditReportSprint3Extension {
  layoutSignature?: PageLayoutSignature;
}

export interface CrossPageIssue {
  id: string;
  checklistGroup: ChecklistGroup;      // 'UI_06' | 'UI_01'
  checklistCode: 'UI_06.3' | 'UI_06.1' | 'UI_01.1';
  verificationMode: 'auto' | 'semi-auto';
  severity: 'error' | 'warning';
  region?: 'header' | 'sidebar' | 'nav' | 'footer' | 'breadcrumb' | 'typography' | 'brand-color';
  title: string;                       // Tiêu đề tiếng Việt ngắn gọn
  message: string;                     // Mô tả cụ thể chênh lệch giữa các trang
  expected: string;                    // Giá trị chuẩn (baseline của đa số trang / trang đầu)
  actual: string;                      // Giá trị sai lệch ghi nhận được
  suggestion: string;                  // Gợi ý đồng bộ CSS / template ZK 7
  affectedPages: Array<{
    url: string;
    title: string;
    detail: string;                    // vd: 'height: 72px (lệch +16px)' hoặc 'Thiếu sidebar'
  }>;
}

export interface PerPageStat {
  url: string;
  title: string;
  scannedAt: string;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  isZk7: boolean;
}

export interface MultiPageAuditSummary {
  averageScore: number;                // Trung bình điểm 0–100 (có trừ nhẹ nếu có lỗi CrossPage error)
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  totalPages: number;
  totalIssues: number;                 // Tổng lỗi từng trang + crossPageIssues.length
  totalCrossPageIssues: number;
  checklistSummary: ChecklistGroupSummary[]; // Luôn đủ 8 nhóm UI_01..UI_08 gộp toàn phiên
  perPageStats: PerPageStat[];
}

export interface MultiPageAuditReport {
  id: string;
  sessionName: string;
  createdAt: string;
  updatedAt: string;
  brandProfile?: BrandProfile;
  pages: AuditReport[];
  crossPageIssues: CrossPageIssue[];
  summary: MultiPageAuditSummary;
}
```

### Quy tắc Đối chiếu chéo (Cross-Page Detection Rules)
Khi `pages.length >= 2`, `aggregateMultiPageReport` tự động thực hiện 3 phép đối chiếu chéo:
1. **`UI_06.3` — Lệch vị trí / kích thước hoặc thiếu vùng cố định (`header`, `sidebar`, `nav`, `footer`, `breadcrumb`):**
   - Chọn giá trị phổ biến nhất (hoặc trang đầu tiên có vùng đó) làm mốc chuẩn (`baseline`).
   - Nếu một trang bị **lệch `height`, `top`, `left` hoặc `width` (với `sidebar`) lớn hơn `8px`** so với mốc chuẩn → phát sinh `CrossPageIssue` mã `UI_06.3` (`severity: 'warning'` nếu lệch `9px–16px`, `'error'` nếu lệch `> 16px`).
   - Nếu đa số trang (hoặc ít nhất 1 trang) có `header` hoặc `sidebar` nhưng một trang khác **mất hẳn vùng đó** (`null`) → phát sinh `CrossPageIssue` mã `UI_06.3` (`severity: 'error'`).
2. **`UI_06.1` — Lệch họ Font chủ đạo giữa các trang:**
   - Nếu `layoutSignature.primaryFont` (đã chuẩn hóa lowercase) giữa các trang trong cùng phiên không đồng nhất → phát sinh `CrossPageIssue` mã `UI_06.1` (`severity: 'warning'`).
3. **`UI_01.1` — Lệch màu nhấn / màu thương hiệu giữa các trang:**
   - Nếu `layoutSignature.accentColors` của một trang dùng màu CTA/nhấn khác hẳn bộ màu của các trang còn lại (hoặc lệch khỏi `BrandProfile.brandColors`) → phát sinh `CrossPageIssue` mã `UI_01.1` (`severity: 'warning'`).

### Các hàm Core bắt buộc (`packages/audit-core`)
- `aggregateMultiPageReport(pages: AuditReport[], sessionName?: string): MultiPageAuditReport`: Gộp danh sách `AuditReport`, chạy bộ đối chiếu chéo `UI_06.3` / `UI_06.1` / `UI_01.1`, tổng hợp `checklistSummary` 8 nhóm và `perPageStats`.
- `exportMultiPageConfigs(multiReport: MultiPageAuditReport)`: Gộp và khử trùng lặp các quy tắc sửa lỗi `.z-*` / CSS selector trên toàn bộ `N` trang để xuất đủ 4 file chuẩn 1-click (`_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json`).
- `generateMultiPageHtmlReport(multiReport: MultiPageAuditReport): string`: Sinh file Báo cáo Đa trang HTML/PDF tự chứa 100% (inline CSS + JS lọc kép + `@media print` A4).

---

## 13. Nâng cấp UX trên 3 Màn hình (Sprint 3)

### 13.1. Màn 1 — Chrome Extension (`Popup 420px` & `Side Panel`)

```text
+--------------------------------------------------+
| Điểm UI: 74/100 (C) | WCAG: 5 | Font: 4 | Spc: 7 |
+--------------------------------------------------+
| Phiên đa trang (3 trang)   [+ Phiên mới]         |
| [Tổng hợp (3)] [Trang 1 (x)] [Trang 2 (x)] [...] |
+--------------------------------------------------+
| [ Lỗi ]   [ Xuất Config ]   [ Báo cáo & Cài đặt ]|
+--------------------------------------------------+
```

- **Thanh Phiên đa trang (`N trang`) ngay dưới Score Strip:**
  - Hiển thị pill **`Tổng hợp (N trang)`** ở đầu tiên, theo sau là các pill tên trang ngắn gọn (tooltip hiện URL đầy đủ) kèm nút `×` nhỏ để **xóa 1 trang** khỏi phiên, và nút **Phiên mới** (có xác nhận nhanh tránh mất dữ liệu nhầm).
  - Khi chọn 1 trang cụ thể: giao diện hoạt động y như Sprint 1–2 (cho phép click lỗi để cuộn & highlight trong Shadow DOM `#ui-audit-overlay-root` nếu tab đang mở khớp URL).
  - Khi chọn **`Tổng hợp (N trang)`**: Score Strip hiển thị **Điểm trung bình toàn phiên**, danh sách lỗi ưu tiên hiển thị khối **Lỗi Đối chiếu chéo (`UI_06.3`, `UI_06.1`, `UI_01.1`)** ở trên cùng, sau đó là danh sách lỗi gộp gắn nhãn nguồn trang.
- **Tab 2 — Xuất Config:** Khi đang ở chế độ đa trang (`pages.length >= 2`), cung cấp nút chuyển/mặc định xuất **Config gộp toàn phiên (`N trang`)** bằng `exportMultiPageConfigs` (vẫn hỗ trợ Sao chép & Tải từng file `_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json`).
- **Tab 3 — Báo cáo & Cài đặt:**
  - Nút chính: **Tải Báo cáo Đa trang HTML/PDF (`N trang`)** (gọi `generateMultiPageHtmlReport`).
  - Nút phụ: **Xuất JSON phiên (Mở trên Dashboard)** — tải file `.json` chuẩn `MultiPageAuditReport` để người dùng nhập trực tiếp vào Web Dashboard.

### 13.2. Màn 2 — Web Dashboard (Precision Editorial Studio)

- **Thanh chọn 3 Màn hình ZK 7 Sandbox (Cột phải):**
  - Cho phép chuyển đổi tức thì giữa 3 màn hình nghiệp vụ ZK 7 thật có chủ đích cài đặt cả lỗi đơn trang lẫn lỗi đối chiếu chéo `UI_06.3`:
    1. **`Danh sách Hợp đồng`** (Header `56px`, Sidebar `220px`, font chuẩn + bảng `.z-listbox` / `.z-paging`).
    2. **`Tạo mới Khách hàng`** (Cố tình cài **Header cao `74px` lệch `+18px`** để kích hoạt `UI_06.3`, kèm form `.z-window` / `.z-textbox` / `.z-button` có lỗi tương phản & chiều cao).
    3. **`Báo cáo Công nợ`** (Cố tình cài **mất Sidebar** và **lệch màu nhấn/font chủ đạo** để kích hoạt đồng thời `UI_06.3`, `UI_06.1`, `UI_01.1`).
- **Thanh hành động Phiên đa trang (Top Bar / Đầu cột trái):**
  - Nút CTA **Quét toàn bộ (3 trang)**: tự động lần lượt quét cả 3 màn hình Sandbox ZK 7, gom thành `MultiPageAuditReport` qua `aggregateMultiPageReport` trong `< 1s` hoàn toàn cục bộ.
  - Nút **Nhập JSON từ Extension**: mở file `.json` xuất từ Chrome Extension (hỗ trợ cả `MultiPageAuditReport` lẫn mảng `AuditReport[]` từ ứng dụng nội bộ thật) để phân tích, xem đối chiếu chéo và xuất báo cáo ngay trên Dashboard.
- **Khu vực kết quả Đa trang (Tab 1):**
  - **Bảng điểm từng trang:** Liệt kê từng màn hình (`Tên trang`, `Điểm`, `Xếp loại`, `Số lỗi`, badge `ZK 7`), click dòng để chuyển nhanh sang xem chi tiết trang đó.
  - **Khối Lỗi Đối chiếu chéo (`UI_06.3` / `UI_06.1` / `UI_01.1`):** Nổi bật với màu tín hiệu Sky `#0284C7` / Crimson `#DC2626`, chỉ rõ vùng bị lệch (`header`, `sidebar`...), giá trị chuẩn vs giá trị thực tế và danh sách các trang bị ảnh hưởng.
- **Tab 2 & Tab 3:**
  - Tab 2 tự động xuất **Config gộp toàn phiên** (`exportMultiPageConfigs`) khi đang ở chế độ đa trang.
  - Tab 3 xem trước trực tiếp (iframe `srcDoc`) **Báo cáo Đa trang HTML/PDF**, kèm nút **Tải Báo cáo HTML** và **Mở cửa sổ In / Lưu PDF**.

### 13.3. Màn 3 — Báo cáo Đa trang HTML/PDF độc lập (`generateMultiPageHtmlReport`)

Giữ nguyên chuẩn **Precision Editorial Studio**, tự chứa 100% CSS + JS (không gọi mạng ngoài), cấu trúc gồm 6 khối theo thứ tự đọc của PM/Khách hàng:
1. **Header & Executive Summary Toàn phiên:** Tên phiên, ngày lập, số trang đã quét (`N trang`), **Điểm trung bình toàn phiên (`0–100`) & Xếp loại (`A–F`)**, tóm tắt điều hành tiếng Việt dễ hiểu, nút **In / Lưu PDF**.
2. **Bảng tổng quan từng trang (`perPageStats`):** Các cột `STT`, `Tên màn hình & URL`, `Nền tảng (ZK 7)`, `Điểm UI`, `Xếp loại`, `Tổng lỗi` (click dòng trên trình duyệt để lọc nhanh danh sách lỗi theo trang đó).
3. **Bảng Checklist `UI_01 → UI_08` gộp toàn phiên:** 8 dòng tiêu chí cộng dồn `Lỗi Tự động`, `Cần QA duyệt`, `Thủ công` và `Trạng thái` của cả `N` trang.
4. **Khối Đối chiếu chéo Liên trang (`UI_06.3`, `UI_06.1`, `UI_01.1`):** Liệt kê từng sai lệch giữa các màn hình (vd: *Header lệch +18px tại Tạo mới Khách hàng*, *Thiếu Sidebar tại Báo cáo Công nợ*) kèm bảng so sánh `Mốc chuẩn` vs `Trang sai lệch` và gợi ý đồng bộ cho Dev.
5. **Danh sách lỗi chi tiết với Bộ lọc kép tương tác:**
   - **Lọc theo Trang:** `[Tất cả trang] [Trang 1] [Trang 2] ... [Trang N]`
   - **Lọc theo Nhóm tiêu chí:** `[Tất cả nhóm] [UI_01] ... [UI_08]`
   - Kết hợp đồng thời 2 bộ lọc (AND) bằng inline JS, hiển thị bộ đếm *"Đang hiển thị X / Y lỗi"*, giữ nguyên swatch màu WCAG Trước → Sau và badge `.z-*`.
6. **Khối Bằng chứng Thương hiệu (`BrandEvidence` gộp) & Checklist Thủ công tương tác (5 mục `UI_01.7`, `UI_02.3`, `UI_03.3`, `UI_08.2`, `UI_08.3`):** QA tick `Đạt` / `Không đạt` / `N/A` và ghi chú trực tiếp trước khi in.
- **Chuẩn in `@media print` khổ A4:** `@page { size: A4; margin: 14mm; }`, `print-color-adjust: exact; -webkit-print-color-adjust: exact;`, `break-inside: avoid` trên từng bảng/thẻ lỗi/khối đối chiếu chéo, ẩn thanh bộ lọc kép và nút In khi lưu PDF.

---

## 14. Tiêu chí nghiệm thu UX & QA — Sprint 3 (Acceptance Criteria)

`qa-evaluator` sử dụng danh sách sau để chấm **PASS / FAIL** cuối Sprint 3 (bên cạnh toàn bộ tiêu chí Sprint 1 & Sprint 2 không được hồi quy):

1. **Core Đa trang & Đối chiếu chéo (`packages/audit-core`):**
   - `AuditReport` ghi nhận chính xác `layoutSignature` (`header`, `sidebar`, `nav`, `footer`, `breadcrumb`, `primaryFont`, `accentColors`) khi quét DOM.
   - `aggregateMultiPageReport` phát hiện chính xác lỗi **`UI_06.3`** (lệch chiều cao/vị trí `> 8px` hoặc thiếu vùng cố định giữa các trang), **`UI_06.1`** (lệch font chủ đạo giữa các trang), và **`UI_01.1`** (lệch màu nhấn giữa các trang), trả về đủ `summary` (`averageScore`, `grade`, `totalPages`, `totalIssues`, `checklistSummary` 8 nhóm, `perPageStats`).
   - `exportMultiPageConfigs` gộp & khử trùng lặp quy tắc sửa lỗi `.z-*` từ nhiều trang thành đủ 4 file config hợp lệ.
   - `generateMultiPageHtmlReport` sinh file HTML tự chứa 100%, có đủ 6 khối đặc tả, bộ lọc kép (Trang + Nhóm `UI_01..UI_08`), Checklist Thủ công tương tác và `@media print` A4.
   - Unit test PASS đầy đủ cho toàn bộ luồng đa trang & đối chiếu chéo.
2. **Chrome Extension MV3 (`apps/extension`):**
   - `manifest.json` giữ nguyên quyền tối thiểu (`activeTab`, `scripting`, `storage`, `sidePanel`; **tuyệt đối không thêm `<all_urls>`**) và Shadow DOM `#ui-audit-overlay-root` (`data-ui-audit-ignore="true"`).
   - Quét liên tiếp nhiều trang được lưu bền vững vào `chrome.storage.local` (quét lại cùng URL sẽ cập nhật thay vì tạo bản ghi trùng).
   - Thanh **Phiên đa trang (`N trang`)** hoạt động đầy đủ: chuyển xem từng trang / `Tổng hợp (N trang)`, xóa 1 trang, bắt đầu phiên mới, xuất Config gộp toàn phiên, tải Báo cáo HTML/PDF tổng hợp `N` trang và xuất JSON phiên.
3. **Web Dashboard & 3 Màn hình ZK 7 Sandbox (`apps/dashboard`):**
   - Chuyển đổi mượt giữa 3 màn hình ZK 7 Sandbox (`Danh sách Hợp đồng`, `Tạo mới Khách hàng`, `Báo cáo Công nợ`).
   - Nút **Quét toàn bộ (3 trang)** tạo ra `MultiPageAuditReport` 3 trang và phát hiện được ít nhất lỗi đối chiếu chéo **`UI_06.3`**.
   - Nút **Nhập JSON từ Extension** nạp được file JSON phiên đa trang, hiển thị bảng điểm từng trang, lỗi đối chiếu chéo và xem trước được Báo cáo Đa trang HTML/PDF.
4. **Chất lượng Build, TypeScript & 100% Local:**
   - Toàn bộ workspace (`audit-core`, `extension`, `dashboard`) vượt qua `tsc --noEmit`, toàn bộ unit test (Sprint 1 + Sprint 2 + Sprint 3) và build production không lỗi; không phát sinh bất kỳ phụ thuộc cloud/network ngoài nào.
