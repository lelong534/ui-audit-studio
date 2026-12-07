# AGENTS.md — Luật chung cho Đội ngũ Agent Phát triển UI Audit Studio

Tài liệu này là **"Hiến pháp kỹ thuật"** cho dự án `c:\Project\ui-audit-studio`.

## 1. Bối cảnh Sản phẩm
- **Sản phẩm:** **UI Audit Studio** — Chrome Extension (Manifest V3) + Web Dashboard kiểm định giao diện trực tiếp trên DOM thật:
  1. Quét sai lệch font, độ tương phản WCAG 2.1 (AA/AAA) và khoảng cách ngoài hệ thống (4px/8px grid).
  2. Tương thích chuyên sâu **ZK 7 Framework** (`.z-*` widgets) và ứng dụng web hiện đại.
  3. Xuất file cấu hình chuẩn chỉ trong **1 cú nhấp chuột** (`_zkvariables.less`, `zk-audit-override.css`, `tokens.css`, `tokens.json`).
  4. Xuất **báo cáo kiểm định HTML độc lập + In/Lưu PDF** gửi nhanh cho khách hàng hoặc PM.

## 2. Nguyên tắc Bất di Bất dịch
0. **Skill-First Discovery:** Đọc `.agents/skills/ui-audit-zk7-standards/SKILL.md` trước khi thiết kế hoặc viết code.
1. **Chạy 100% Local / Intranet (Zero Cloud Dependency):** Quét DOM, tính WCAG, xuất config và xuất báo cáo HTML/PDF chạy hoàn toàn tại trình duyệt — hỗ trợ cả app ZK 7 nội bộ sau màn hình đăng nhập hoặc `localhost`.
2. **Không làm hỏng trang đang quét:** Mọi lớp phủ highlight của Extension phải bọc trong Shadow DOM (`#ui-audit-overlay-root`, `data-ui-audit-ignore="true"`), không sửa DOM gốc của ứng dụng.
3. **UX Spec đi trước Code:** `ux-product-agent` chốt `docs/ux-spec.md` trước khi các Builder viết code.
4. **Kiểm chứng độc lập (Generator–Evaluator Pattern):** Builder không tự chấm đậu. `qa-evaluator` chạy build, typecheck, unit test và đối chiếu tiêu chí nghiệm thu độc lập.

## 3. Phân vai 3 Nhóm Agent Chuẩn Anthropic
- **`ux-product-agent`** *(Product & UX Lead)*: Đi trước 1 bước, chốt `docs/ux-spec.md` (personas, luồng 3 chạm, wireframe, Giỏ MVP vs Backlog, tiêu chí nghiệm thu).
- **`audit-core-builder` / `extension-builder` / `dashboard-builder`** *(Parallel Workers)*: Code sạch theo đúng `SKILL.md` và `docs/ux-spec.md` trong đúng phạm vi workspace được giao.
- **`qa-evaluator`** *(Independent QA Verifier)*: Chạy build, typecheck, test tự động, kiểm tra artifact đầu ra và đối chiếu UX Spec.
