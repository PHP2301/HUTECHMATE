# UniMate · Báo cáo thiết kế và kịch bản bảo vệ

UniMate giúp sinh viên tìm nhóm học, tuyển đồng đội đồ án và trao đổi học liệu. Chợ sinh viên cho phép nhóm trình diễn trọn quy trình từ đăng tin đến đánh giá. Dữ liệu mẫu gồm 6 sách tiếng Hàn Visang và 14 sách AI. Mỗi tin có giá thử và ảnh minh họa, không đại diện cho hàng tồn hay báo giá nhà sách. Xem [dữ liệu và nguồn từng tựa](../scripts/seed_market_books.sql).

## Ca sử dụng

```mermaid
flowchart LR
  K[Khách] --> A(Đăng ký, đăng nhập hoặc khôi phục mật khẩu)
  S[Sinh viên] --> B(Tìm nhóm và gửi yêu cầu)
  T[Trưởng nhóm] --> C(Duyệt thành viên)
  S --> D(Lọc sách, lưu và đặt hàng)
  S --> E(Bình luận và đánh giá)
  N[Người bán] --> F(Đăng tin, tải ảnh, xử lý đơn)
  Q[Quản trị viên] --> G(Duyệt tin, quản lý ảnh và danh mục)
  Q --> H(Xử lý báo cáo và xem thống kê)
```

## Kiến trúc và dữ liệu chợ

Next.js hiển thị danh sách và cập nhật giao diện sau thao tác. Máy chủ chuyển yêu cầu qua phiên Supabase của người dùng. PostgreSQL kiểm tra quyền, trạng thái, giá và tồn kho khi ghi. Các truy vấn đọc và ghi chính nằm trong [migration 0019](../supabase/migrations/202612290019_market_catalog.sql). Sơ đồ rút gọn tập trung vào giao dịch.

```mermaid
erDiagram
  categories ||--o{ products : contains
  profiles o|--o{ products : sells
  products ||--o{ photos : illustrates
  profiles ||--o{ baskets : owns
  products ||--o{ baskets : appears_in
  profiles ||--o{ orders : buys
  products ||--o{ orders : ordered
  orders o|--o{ history : records
  orders o|--o{ feedback : reviewed
  products o|--o{ feedback : discussed
  products {
    uuid id PK
    uuid seller FK
    int price
    int stock
    boolean is_demo
  }
  orders {
    uuid id PK
    uuid buyer FK
    uuid product FK
    int qty
    int price
    string state
    string method
  }
```

Sách mẫu do hệ thống quản lý, không gắn với sinh viên bán hàng. Một dòng sản phẩm tạo một mã đơn, giá tại thời điểm mua được lưu để đối chiếu. Người mua chỉ liên hệ người bán thật, cần được chấp thuận nếu chưa có kết nối.

## Hoạt động đặt hàng

```mermaid
flowchart TD
  A[Thêm vào giỏ] --> B{Lẫn hàng mẫu và hàng thật?}
  B -->|Có| C[Tách giỏ] --> B
  B -->|Không| D{Cách thanh toán}
  D -->|Tiền mặt cho hàng thật| E[Nhập điểm hẹn]
  D -->|Ví thử| F[Xem QR và số tiền]
  F --> G{Kịch bản thành công?}
  G -->|Không| H[Giữ giỏ, chưa tạo đơn]
  G -->|Có| I[Kiểm tra và ghi giao dịch]
  E --> I
  I -->|Giá hoặc tồn kho thay đổi| J[Tải lại và kiểm tra giỏ]
  I -->|Hợp lệ| K[Xem đơn, thông báo và phiếu PDF]
```

## Trình tự thanh toán mô phỏng

```mermaid
sequenceDiagram
  actor S as Sinh viên
  participant W as Trình duyệt
  participant A as Máy chủ UniMate
  participant D as PostgreSQL
  S->>W: Chọn ví thử
  W-->>S: Hiện QR dẫn đến trang xem số tiền
  S->>W: Xác nhận tại giỏ
  alt Mô phỏng thất bại
    W-->>S: Giữ giỏ hàng
  else Mô phỏng thành công
    W->>A: Gửi báo giá và phương thức
    A->>D: shop_change checkout
    D->>D: Khóa dòng và kiểm tra lại giỏ
    alt Hợp lệ
      D->>D: Lưu đơn, lịch sử và thông báo
      A->>D: shop_read
      A-->>W: Dữ liệu mới
      W-->>S: Xem đơn và tải phiếu
    else Dữ liệu thay đổi
      D-->>A: Hủy giao dịch
      A-->>W: Báo lỗi
    end
  end
```

QR chỉ chứa URL xem số tiền, có thể sửa trên thanh địa chỉ. Trang xem không có quyền cập nhật đơn. Phiếu PDF phục vụ đối chiếu nội bộ. Chưa tích hợp ngân hàng, đối soát hay hóa đơn thuế. Thống kê tiền mặt tách giao dịch thử. [Hướng dẫn EmailJS](emailjs.md) nêu cách chuyển dịch vụ thư và kiểm tra liên kết một lần.

## Nghiệm thu cục bộ

| Tình huống | Kết quả quan sát |
|---|---|
| Đăng ký, xác minh giả lập, hoàn thiện hồ sơ, xin vào nhóm | Qua luồng di động và tải lại |
| Quên mật khẩu | Đổi mật khẩu qua hộp thư giả lập, đăng nhập lại và từ chối liên kết cũ |
| Tin bán thật trong dữ liệu thử | Tải hai ảnh, duyệt tin, đặt hàng, nhận xét và xuất Excel thành công |
| Ví thử và sách mẫu | Giữ giỏ khi thất bại, tạo đơn khi thành công, tải được PDF |
| QR | Giải mã được URL có số tiền 110.000 đồng |
| Giao diện | 33 trang × 6 chiều rộng, không phát hiện tràn ngang |
| Cơ sở dữ liệu | Chạy kiểm thử trước và sau khôi phục bản sao cục bộ |

Chạy `npm run check` để kiểm tra mã và `npm run test:local` cho môi trường thử biệt lập. Xem [kịch bản trình duyệt](../tests/local/student-flow.mjs). Kiểm tra tự động chưa thay thế thao tác camera trên điện thoại thật hay việc nhận thư qua Gmail.

## Trình diễn trong 5 phút

1. **0–1 phút** · Mở trang chủ, đăng nhập sinh viên và tìm một nhóm học.
2. **1–2 phút** · Tìm Visang, sắp giá, mở chi tiết và thêm một sách mẫu vào giỏ trống.
3. **2–3 phút** · Quét QR, so số tiền, thử thất bại rồi chuyển sang thành công tại giỏ.
4. **3–4 phút** · Tải lại Đơn mua, xem lịch sử, tải PDF và mở thông báo.
5. **4–5 phút** · Chuyển sang phiên quản trị, xem duyệt ảnh, biểu đồ và nhật ký. Giải thích vì sao đơn mẫu không làm tăng doanh thu tiền mặt.

## Minh chứng công việc

Đối chiếu [phân công](team/file-ownership.md) với các báo cáo [máy chủ](reports/01-backend-report.md), [giao diện](reports/02-frontend-report.md), [gợi ý](reports/03-recommendation-report.md) và [kiểm thử](reports/04-qa-devops-report.md). Xem [lịch sử thay đổi](https://github.com/PHP2301/HUTECHMATE/commits/main/). Lịch sử tài khoản Git dùng chung không đủ xác nhận tác giả từng phần. Cần nhóm đối chiếu tên, mã sinh viên, commit hoặc biên bản trước khi ký xác nhận.
