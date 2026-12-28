# Gửi thư đặt lại mật khẩu bằng EmailJS và Gmail

UniMate mặc định dùng Supabase. Tùy chọn EmailJS chỉ thay cách gửi thư quên mật khẩu. Supabase vẫn xác minh tài khoản, tạo và kiểm tra liên kết một lần. Thư xác nhận đăng ký giữ nguyên.

## 1. Tạo dịch vụ gửi

1. Đăng ký [EmailJS](https://dashboard.emailjs.com/), xác minh địa chỉ của bạn.
2. Trong **Email Services**, chọn **Add New Service**, chọn Gmail và kết nối hộp thư dành cho UniMate. Gửi thử tới chính bạn, lưu Service ID.
3. Trong phần bảo mật tài khoản, cho phép gọi API từ ứng dụng ngoài trình duyệt và bật xác thực bằng Private Key. Lấy Public Key và Private Key trong Account. Chỉ nhập khóa vào cấu hình máy chủ.
4. Trong **Email Templates**, tạo mẫu mới. Đặt **To Email** là `{{to_email}}`, tên người gửi là **UniMate**, tiêu đề **Đặt lại mật khẩu UniMate**. Không đặt CC, BCC hay chuyển tiếp. Tắt theo dõi liên kết. Lưu Template ID.

Dán mẫu sau vào chế độ HTML. Nếu dùng trình chỉnh sửa trực quan, gán địa chỉ nút là `{{reset_url}}`.

```html
<h2>Đặt lại mật khẩu UniMate</h2>
<p>Bạn vừa yêu cầu đổi mật khẩu. Hãy mở liên kết dưới đây để chọn mật khẩu mới.</p>
<p><a href="{{reset_url}}" style="background:#17141a;color:#ffc3dc;padding:12px 20px;display:inline-block">Đặt lại mật khẩu</a></p>
<p>Liên kết chỉ dùng một lần. Nếu bạn không gửi yêu cầu, hãy bỏ qua thư này.</p>
```

## 2. Cấu hình máy chủ

Đặt các biến sau trong .env.local hoặc Vercel → dự án hutechmate → Settings → Environment Variables → Production. Thay mọi giá trị trong ngoặc nhọn. Giữ các biến Supabase công khai đã có.

```dotenv
NEXT_PUBLIC_APP_URL=https://hutechmate.vercel.app
SUPABASE_SERVICE_ROLE_KEY=<khóa máy chủ của đúng dự án Supabase>
EMAILJS_SERVICE_ID=<Service ID>
EMAILJS_TEMPLATE_ID=<Template ID>
EMAILJS_PUBLIC_KEY=<Public Key>
EMAILJS_PRIVATE_KEY=<Private Key>
RECOVERY_PROVIDER=emailjs
```

Dùng địa chỉ localhost đúng cổng khi chạy cục bộ. Không thêm tiền tố NEXT_PUBLIC_ cho khóa. Không đưa .env.local lên GitHub. Kiểm tra quyền truy cập lịch sử gửi thư vì URL khôi phục có thể cấp quyền truy cập tài khoản. Giới hạn người xem, tắt lưu nội dung thư nếu có thể. Trước khi mở rộng cho nhiều người dùng, đặt giới hạn tần suất cho yêu cầu quên mật khẩu và kiểm tra hạn mức gửi.

## 3. Kiểm tra và hoàn tác

Khởi động lại máy chủ hoặc redeploy Vercel. Bất kỳ người dùng nào đăng ký bằng email thật tại `/register` đều có thể dùng [Quên mật khẩu](https://hutechmate.vercel.app/forgot-password) mà không cần gán cứng địa chỉ trong biến môi trường hay `.env.accounts.local`. Tài khoản dùng email đuôi `.invalid` không nhận được thư. Kiểm tra hộp thư đến, Spam và Email History. Mở nút, đổi mật khẩu, đăng nhập lại rồi thử liên kết cũ trong cửa sổ riêng tư. Liên kết cũ phải bị từ chối.

Màn hình xác nhận chung bảo vệ thông tin tài khoản. Nó không xác nhận thư đã đến. Nếu không có thư, kiểm tra nhật ký máy chủ (`vercel logs`), khóa, quyền gọi API, địa chỉ ứng dụng và hạn mức:

- **HTTP 412 (`Gmail_API: Request had insufficient authentication scopes` / `Invalid grant`)**: Vào **EmailJS Dashboard → Email Services → Gmail**, bấm **Disconnect** rồi **Connect Account** lại, và **nhớ tích chọn quyền gửi email thay mặt bạn ("Send email on your behalf")** trên màn hình cấp quyền của Google.
- **HTTP 422 (`The recipients address is empty` / corrupted)**: Kiểm tra ô **To Email** trong Email Template phải là đúng `{{to_email}}` và địa chỉ thử nghiệm phải là email thật (không dùng `.invalid`).
- **HTTP 403**: Kiểm tra đã bật **Allow EmailJS API for non-browser applications** và đã điền đúng `EMAILJS_PRIVATE_KEY`.

Không gửi token, URL hay khóa cho người khác. Muốn quay lại Supabase, đặt `RECOVERY_PROVIDER=supabase` và triển khai lại.

Tham khảo [EmailJS REST](https://www.emailjs.com/docs/rest-api/send/) và [Supabase generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink).
