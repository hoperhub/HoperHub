# Hướng dẫn cho Codex trong Hoper Hub

## Phạm vi

- Dùng công nghệ và quy ước của nhánh được giao. `main` hiện dùng JavaScript ESM và JSX. Khi làm trên `hoperhub-source`, theo bản triển khai TypeScript và hướng dẫn của nhánh đó trong phạm vi được giao. Nếu nhiệm vụ cần chọn hoặc đổi công nghệ, lấy quyết định từ người có thẩm quyền của dự án trước khi thực hiện phần bị ảnh hưởng.
- Các đường dẫn, lệnh và quy ước bên dưới mô tả baseline hiện tại của `main`. Khi làm trên nhánh khác, đối chiếu tài liệu, manifest và CI của nhánh đó.
- Giữ web và API cùng origin. Với thay đổi xuyên frontend/backend, lần theo route Next.js, lớp chuyển tiếp trong `frontend/server-api.js` và dispatcher trong `backend/api.js`. Tái sử dụng cơ chế kiểm quyền và phạm vi hồ sơ ở backend.
- MySQL là cơ sở dữ liệu runtime. Dùng `backend/mysql/` và `backend/db.js` khi sửa schema; các tệp SQLite phục vụ luồng nhập dữ liệu cũ. Dùng schema test riêng và fixture giả lập cho kiểm thử có ghi dữ liệu.

## Đọc tài liệu theo việc đang làm

| Khi cần | Nguồn cần xem |
| --- | --- |
| Cài đặt, chạy local hoặc hiểu các quy ước nghiệp vụ MVP | [README.md](README.md) |
| Đổi hợp đồng HTTP | [OpenAPI](docs/openapi.json), handler tương ứng và ca kiểm tích hợp trong [backend/test/](backend/test/) |
| Làm luồng Growth hoặc Scale | [Growth](docs/GROWTH.md) hoặc [Scale](docs/SCALE.md) |
| Làm staging, pilot, sao lưu hoặc khôi phục | [Runbook MVP/Pilot](docs/MVP_PILOT.md) |
| Tìm bối cảnh hoặc yêu cầu sản phẩm | Mục liên quan trong [Product Blueprint](plan/Product_Blueprint_v1.0.md). Xác minh trạng thái các đề xuất ảnh hưởng đến phạm vi hoặc quy tắc nghiệp vụ trước khi triển khai. |

Bắt đầu từ tệp và mục liên quan đến yêu cầu. Mở rộng khi cần lần theo hành vi qua nhiều lớp hoặc khi các nguồn mâu thuẫn. Dùng mã và kiểm thử để xác minh hành vi hiện tại, và báo chênh lệch có thể ảnh hưởng hợp đồng công khai hoặc dữ liệu.

## Viết và duy trì tài liệu

- Dùng tệp này cho quy ước chung và đường dẫn. Thêm `AGENTS.md` cấp thư mục khi một phần của repo có quy tắc riêng lặp lại thường xuyên. Chỉ ghi phần khác biệt ở tệp con.
- Đặt cách chạy trong README, quy trình vận hành trong runbook và hợp đồng HTTP trong OpenAPI. Khi thay đổi hành vi đã được mô tả, sửa tài liệu sở hữu phần đó trong cùng thay đổi. Dùng liên kết khi một nội dung cần xuất hiện ở nhiều nơi.
- Ưu tiên tên và cấu trúc mã dễ đọc. Thêm chú thích gần mã để giải thích lý do khó suy ra, ví dụ ràng buộc về múi giờ, kỳ học phí, tương thích dữ liệu cũ hoặc thứ tự giao dịch. Giữ chú thích đồng bộ với hành vi; bỏ chú thích chỉ diễn giải lại câu lệnh.

## Xác minh theo phạm vi

- Khi sửa JavaScript, chạy `npm run check`. Với tệp JavaScript ngoài danh sách của script, dùng kiểm tra phù hợp với tệp và đường chạy.
- Khi sửa frontend hoặc cấu hình ảnh hưởng bản build, chạy `npm run build`.
- Khi đổi hành vi API, nghiệp vụ hoặc schema, chạy ca tích hợp liên quan bằng bộ `npm test` với `HOPER_MYSQL_TEST_URL` trỏ vào MySQL test cách ly. Dùng `npm run pilot` khi kiểm luồng pilot, sao lưu hoặc phục hồi. Các lệnh và điều kiện CI nằm trong [workflow](.github/workflows/check.yml).
- Báo các lệnh đã chạy và phần chưa kiểm được. Với thay đổi chỉ về tài liệu, kiểm đường dẫn và đối chiếu nội dung với nguồn trong repo.
