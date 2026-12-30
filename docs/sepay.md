# Thanh toán SePay trong Chợ sinh viên

## Thử Cổng thanh toán SePay Sandbox với SDK Node.js

Bạn có thể trình diễn trang thanh toán của SePay mà chưa cần liên kết ngân hàng. [Sandbox](https://developer.sepay.vn/vi/cong-thanh-toan/sandbox) dùng dữ liệu giả lập. Ví thử nội bộ của UniMate vẫn dùng được ngay khi chưa có tài khoản SePay.

1. Đăng nhập [Cổng thanh toán SePay](https://my.sepay.vn/pg/payment-methods), chọn **Quét mã QR chuyển khoản ngân hàng → Bắt đầu với Sandbox**. Lưu **Merchant ID** và **Secret Key** của môi trường thử khi SePay hiển thị. Secret Key có thể chỉ xuất hiện một lần.
2. Trên Supabase thử, áp dụng các migration theo thứ tự tới [202612300023_sandbox_purchases.sql](../supabase/migrations/202612300023_sandbox_purchases.sql) trước khi triển khai ứng dụng. Bản 0023 cần có [0022](../supabase/migrations/202612300022_sepay_sandbox.sql). Cấu hình các biến Supabase như ở mục 2 bên dưới. Cài phụ thuộc bằng `npm ci` nếu vừa tải mã nguồn.
3. Vào **Cổng thanh toán → Cấu hình → IPN** của Sandbox, bật JSON và xác thực **SECRET_KEY**. Dùng khóa IPN riêng, khác khóa ký biểu mẫu của đơn vị bán hàng. Đặt địa chỉ nhận IPN là `https://<tên-miền-thử>/api/sepay/sandbox/ipn`. Chỉ trỏ tới website đã triển khai mã này, truy cập được từ Internet. Tham khảo [tài liệu IPN](https://developer.sepay.vn/vi/cong-thanh-toan/IPN).
4. Đặt các biến sau trong `.env.local` hoặc Vercel ở môi trường thử. Không lưu khóa vào Git, không gửi vào chat. Đặt `SEPAY_PG_RETURN_ORIGIN` là địa chỉ gốc của bản UniMate đang thử, không kèm đường dẫn. Nếu để trống, ứng dụng dùng địa chỉ mặc định của website.

```dotenv
SEPAY_ENABLED=false
SEPAY_PG_SANDBOX_ENABLED=true
SEPAY_PG_MERCHANT_ID=
SEPAY_PG_SECRET_KEY=
SEPAY_PG_IPN_SECRET=
SEPAY_PG_RETURN_ORIGIN=http://localhost:3000
```

5. Điền ba giá trị còn trống, dùng khóa IPN ngẫu nhiên dài tối thiểu 16 ký tự. Khởi động lại `npm run dev` hoặc triển khai lại. Khi thử trên máy cá nhân, SePay không gọi trực tiếp được localhost. Bạn có thể dùng [SePay CLI](https://developer.sepay.vn/vi/agents/cli/cong-thanh-toan) đã đăng nhập và bật Test mode với `sepay pg ipn listen --forward localhost:3000/api/sepay/sandbox/ipn`. Khi thử trên điện thoại, dùng địa chỉ HTTPS của bản thử cho cả trang quay về và IPN.
6. Chọn **Chợ sinh viên → Giỏ hàng → SePay · Xem trước QR → Mở QR SePay**. Có thể dùng giỏ toàn sách mẫu. [SDK sepay-pg-node](https://developer.sepay.vn/vi/cong-thanh-toan/sdk/nodejs) ký biểu mẫu tại máy chủ rồi trình duyệt gửi POST sang `https://pay-sandbox.sepay.vn/v1/checkout/init`. Một lần thử dùng tổng tiền của cả giỏ và một mã bắt đầu bằng `UMTEST`.
7. Thử thành công, hủy và lỗi trên trang thanh toán. Khi quay lại **Đơn mua**, UniMate đọc kết quả từ cơ sở dữ liệu và kiểm tra mỗi 3 giây khi đang chờ. Chỉ IPN có khóa hợp lệ, trạng thái thành công, khớp số hóa đơn và số tiền VND trong 15 phút mới xác nhận giao dịch. Thay đổi `payment=success` trên URL không thể xác nhận thanh toán. Khi thành công, tải lại trang và xem thông báo của người mua.

**Giao dịch Sandbox được lưu riêng.** Khi mở QR, UniMate lưu sản phẩm, giá và số lượng. Khi nhận xác nhận hợp lệ lần đầu, hệ thống tạo một đơn cho mỗi sản phẩm trong **Đơn mua** và trừ số lượng tương ứng khỏi giỏ. Sản phẩm thêm sau, dòng đã xóa rồi thêm lại và mục yêu thích được giữ nguyên. Đơn Sandbox chỉ hiển thị cho người mua, không trừ kho và không tạo yêu cầu giao hàng hay doanh thu. Biên nhận cũ thiếu danh sách sản phẩm vẫn xem được nhưng không tạo đơn hồi tố. Nếu không thấy lựa chọn Sandbox, kiểm tra cờ bật, khóa và địa chỉ quay về. Nếu chờ quá lâu, xem nhật ký IPN. HTTP 401 nghĩa là cần kiểm tra khóa IPN, 422 là giao dịch chưa khớp hoặc hết hạn, 503 là lỗi cấu hình hoặc lưu dữ liệu. Đặt `SEPAY_PG_SANDBOX_ENABLED=false` để ngừng tạo giao dịch thử.

## Chuyển khoản thật bằng VietQR và webhook ngân hàng

UniMate nhận tiền vào **một tài khoản chung**. Mỗi dòng sản phẩm trong giỏ tạo một đơn riêng với một mã QR, kể cả khi nhiều món cùng người bán. Không gộp tiền nhiều đơn vào một lần chuyển. Sau khi người mua nhận hàng, quản trị viên chuyển tiền cho người bán qua ngân hàng rồi ghi nhận mã giao dịch trên UniMate.

**Để demo đồ án**, giữ `SEPAY_ENABLED=false` và chọn thanh toán mô phỏng. Không cần tài khoản SePay. Sản phẩm mẫu không được thanh toán qua SePay. Đơn thật vẫn có thể chọn tiền mặt. Không quét QR chuyển khoản thật để demo.

## 1. Chuẩn bị tài khoản

1. Đăng ký trên [my.sepay.vn](https://my.sepay.vn/) và chọn FREE. Theo [bảng giá SePay](https://sepay.vn/bang-gia.html), gói này gồm 50 giao dịch **tiền vào** mỗi tháng với giá 0 đồng. Vượt hạn mức có thể phát sinh phí. Kiểm tra hạn mức và phí ngân hàng trước khi dùng. UniMate không tự giới hạn lượt hoặc đổi gói.
2. Kết nối một tài khoản ngân hàng riêng của UniMate có hỗ trợ thông báo tiền vào. Tránh dùng tài khoản sinh hoạt cá nhân vì giao dịch không khớp đơn cũng có thể xuất hiện trong lịch sử quản trị. Kiểm tra [quy tắc VietQR của ngân hàng](https://developer.sepay.vn/vi/tien-ich-khac/tao-qr-code), nhất là nếu cần tài khoản ảo (VA) hoặc chuỗi bắt buộc trong nội dung. Phiên bản này dùng một số nhận tiền cố định, không tạo VA riêng cho từng đơn.
3. Vào **Cấu hình Công ty → Cấu hình chung → Cấu trúc mã thanh toán**. Bật nhận diện, thêm tiền tố `UM`, loại **Số và chữ**, độ dài hậu tố tối thiểu và tối đa cùng bằng **12**. Ví dụ minh họa `UM1A2B3C4D5E6F`. Xem [hướng dẫn nhận diện mã](https://developer.sepay.vn/vi/sepay-webhooks/cau-hinh-ma-thanh-toan).

## 2. Cài đặt máy chủ và cơ sở dữ liệu

- Chuẩn bị môi trường thử riêng trước. Dùng dự án Supabase, tên miền, biến môi trường và khóa webhook tách biệt hoàn toàn với website thật. Chỉ dùng [mô phỏng giao dịch SePay](https://developer.sepay.vn/vi/tien-ich-khac/test-mode/mo-phong-giao-dich) trên môi trường thử. Không trỏ webhook thử vào cơ sở dữ liệu thật vì giao dịch thử có thể xác nhận đơn như giao dịch thật.
- Áp dụng lần lượt các migration còn thiếu trong `supabase/migrations`. Chuyển khoản thật cần [202612300021_market_sepay.sql](../supabase/migrations/202612300021_market_sepay.sql). Chỉ chạy mỗi migration một lần bằng Supabase SQL Editor với quyền quản trị dự án. Sao lưu trước khi nâng cấp. Nếu bật Supabase Cron (`pg_cron`) **trước** khi chạy, migration tạo lịch `unimate-sepay-expiry` mỗi phút để trả tồn kho cho đơn hết hạn. Nếu không có Cron, hệ thống dọn đơn khi tải dữ liệu chợ với cấu hình SePay đầy đủ.
- Triển khai mã lên tên miền HTTPS được SePay truy cập trực tiếp. Giữ `SEPAY_ENABLED=false` trong lúc thiết lập. Kiểm tra các biến Supabase đang dùng gồm `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` và `SUPABASE_SERVICE_ROLE_KEY`. Khóa service role chỉ dùng ở máy chủ.

## 3. Tạo webhook

Vào **Webhooks → Thêm webhook** trên SePay và thiết lập theo [tài liệu webhook](https://docs.sepay.vn/tich-hop-webhooks.html).

| Mục | Giá trị |
| --- | --- |
| Sự kiện | Có tiền vào |
| Tài khoản | Chỉ tài khoản nhận tiền của UniMate và đúng VA nếu có |
| URL | `https://<tên-miền>/api/sepay/webhook` |
| Phương thức | POST, JSON, giữ nguyên nội dung gửi |
| Lọc mã | Để nhận cả giao dịch thiếu hoặc sai mã, tắt tùy chọn chỉ gửi khi có mã thanh toán trên tài khoản dành riêng cho chợ |
| Bảo mật | [HMAC-SHA256](https://developer.sepay.vn/vi/sepay-webhooks/xac-thuc), sao chép Secret Key vào biến máy chủ |
| Gửi lại | Bật tự động gửi lại khi máy chủ trả mã ngoài 200–299 và bật cảnh báo lỗi |

Nếu website chính thức vẫn dùng tên miền cũ thì URL **sau khi triển khai** là `https://hutechmate.vercel.app/api/sepay/webhook`. Kiểm tra URL không bị chuyển hướng tới trang đăng nhập UniMate hay Vercel. Không dùng API Key thay cho khóa HMAC.

## 4. Điền biến môi trường

Đặt trong `.env.local` khi chạy cục bộ hoặc **Vercel → Project → Settings → Environment Variables** cho đúng môi trường. Xem [mẫu cấu hình](../.env.example). Không thêm tiền tố `NEXT_PUBLIC_` vào các biến SePay. Không đưa khóa vào Git, ảnh chụp màn hình hoặc chat.

| Biến | Điền gì |
| --- | --- |
| `SEPAY_ENABLED` | `false` khi cài đặt, `true` để mở đơn mới sau khi kiểm tra |
| `SEPAY_BANK` | Tên ngân hàng khớp trường `gateway` của webhook và được VietQR hỗ trợ, ví dụ `Vietcombank` |
| `SEPAY_ACCOUNT` | Chính xác trường `accountNumber`, giữ mọi số 0 đầu |
| `SEPAY_HOLDER` | Tên chủ tài khoản như ứng dụng ngân hàng hiển thị |
| `SEPAY_WEBHOOK_SECRET` | Khóa HMAC ngẫu nhiên của webhook, tối thiểu 16 ký tự |
| `SEPAY_QR_ACCOUNT` | Nếu số nhận trên QR khác `accountNumber`, nhập số nhận tiền theo quy tắc ngân hàng. Mặc định để trống |
| `SEPAY_SUB_ACCOUNT` | Đúng giá trị `subAccount` trong webhook. Để trống nếu ngân hàng trả rỗng hoặc null |
| `SEPAY_MEMO_PREFIX` | Thường để trống. Với VietinBank cấu hình `SEVQR`. UniMate tự nối dấu cách và mã UM của đơn |

Khởi động lại máy chủ hoặc redeploy sau khi thay biến. Khi hiển thị QR, trình duyệt tải ảnh từ `vietqr.app` với ngân hàng, số nhận, số tiền và nội dung chuyển khoản. Kiểm tra tên chủ tài khoản và số tiền trên ứng dụng ngân hàng trước khi cho phép người mua sử dụng.

## 5. Kiểm tra trước khi mở chính thức

1. Trong môi trường thử, gửi webhook kiểm tra có chữ ký hợp lệ và đúng tài khoản. Kiểm tra nhật ký SePay. HTTP 201 và `{"success":true}` nghĩa là đã tiếp nhận, **không chứng minh đơn đã thanh toán**. Giao dịch thiếu mã được đưa vào đối soát. Dữ liệu mẫu khác số tài khoản sẽ bị từ chối.
2. Bật `SEPAY_ENABLED=true` trên môi trường thử, triển khai lại. Dùng hai tài khoản khác nhau để đăng bán một sản phẩm được duyệt và mua sản phẩm đó. Không dùng sản phẩm mẫu có cờ `is_demo`.
3. Trong **Chợ sinh viên → Giỏ hàng**, chọn **SePay · Chuyển khoản QR**. Vào **Đơn mua**, lấy đúng số tiền và nội dung của một đơn. Mô phỏng tiền vào trong vòng 15 phút. Khi tab đơn hàng đang mở, trạng thái được kiểm tra mỗi 6 giây. Tải lại để xác nhận trạng thái vẫn còn và kiểm tra thông báo của cả hai bên.
4. Gửi lại cùng giao dịch. Lịch sử và thống kê chỉ được ghi một lần. Dùng các đơn khác để thử sai mã, thiếu tiền, thừa tiền và quá hạn. Các giao dịch này không được tự xác nhận. Không chuyển bù khi chưa đối soát.
5. Người bán xác nhận đơn đã trả tiền, người mua xác nhận đã nhận hàng. Kiểm tra luồng ghi sổ ở dưới. Chạy thêm một đơn mô phỏng để kiểm tra số tiền không nhập vào báo cáo SePay.
6. Chỉ sau khi kiểm thử đạt, thiết lập riêng trên môi trường thật với tài khoản, khóa, webhook thật và triển khai lại. Không dùng chung khóa giữa hai môi trường.

## 6. Đối soát và xử lý sự cố

- Vào **Quản trị → Chợ sinh viên → Giao dịch SePay**. Tìm theo mã đơn, mã giao dịch, mã tham chiếu hoặc người bán. Lọc **Cần đối soát** rồi đối chiếu với sao kê ngân hàng và nhật ký SePay. Không tự giao hàng dựa vào ảnh chụp chuyển tiền. Hệ thống không tự hoàn tiền hay tự cộng dồn nhiều lần chuyển.
- Sau khi đã xử lý hoặc hoàn tiền qua ngân hàng, nhập mã xử lý rồi bấm **Đã đối soát**. Giao dịch chuyển sang bộ lọc **Đã đối soát**. Thao tác này không thay đổi trạng thái thanh toán của đơn.
- QR hết hạn sau 15 phút. Ngân hàng vẫn có thể nhận tiền từ ảnh QR đã lưu. Nếu webhook đến trễ, kiểm tra thủ công kể cả khi người mua chuyển trước hạn. Không yêu cầu người mua thanh toán lại khi chưa kiểm tra.
- Lọc **Chờ trả người bán** sau khi người mua nhận hàng. Đối chiếu người bán, số tiền và tài khoản thụ hưởng, chuyển qua ngân hàng rồi nhập mã giao dịch ngân hàng và bấm **Ghi nhận đã trả**. Nút này chỉ ghi sổ và thông báo cho người bán. Xem lại trong **Đã trả người bán** trước khi xử lý lại thao tác bị gián đoạn.
- **Thống kê** hiển thị tiền SePay đã khớp theo ngày xác nhận giờ Việt Nam, trước khi trả người bán. Đây là tổng tiền nhận, không phải lợi nhuận. Tiền mặt và mô phỏng được tách riêng.
- HTTP 401 thường do khóa, chữ ký hoặc đồng hồ lệch quá 5 phút. Với 403, kiểm tra ngân hàng, tài khoản và VA. Với 400 hoặc 415, kiểm tra JSON và định dạng dữ liệu. Với 503, kiểm tra cấu hình máy chủ và migration. Sau khi sửa, xem nhật ký để gửi lại những lần thất bại.
- Để tạm ngừng tạo đơn SePay, chuyển `SEPAY_ENABLED=false` và triển khai lại. Giữ cấu hình nhận tiền và webhook cho các đơn còn hạn và các khoản đến trễ. Không đổi số nhận tiền hoặc tiền tố khi đang có đơn chờ.
