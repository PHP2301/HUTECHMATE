-- Independent illustrations and test prices. Never overwrite stock on repeat.
do $$
begin
insert into unimate_shop.products(id,category,title,description,price,stock,state,is_demo,illustration,source_url,created_at)
select ('abcd0019-3000-4000-8000-'||lpad(i::text,12,'0'))::uuid,c.id,'[Mẫu] '||v.title,v.summary,v.price,80,'live',true,v.pic,v.src,now()-i*interval '1 second'
from (values
(1,'Tiếng Hàn Visang • Sơ cấp 1',0,85000,'Luyện chữ Hangeul và hội thoại đầu tiên.','https://www.fahasa.com/tieng-han-ung-dung-hoc-nhanh-thuc-hanh-ngay-so-cap-1.html'),
(2,'Google Gemini toàn tập • Tái bản 2026',9,125000,'Thực hành cùng trợ lý Gemini.','https://www.fahasa.com/sach-ai-toan-tap'),
(3,'Tiếng Hàn Visang • Sơ cấp 2',1,95000,'Giao tiếp khi đi lại, mua sắm và học tập.','https://www.fahasa.com/tieng-han-ung-dung-hoc-nhanh-thuc-hanh-ngay-so-cap-2.html'),
(4,'ChatGPT thực chiến • Tái bản 2026',13,110000,'Bài tập ứng dụng ChatGPT trong công việc.','https://www.fahasa.com/chatgpt-thuc-chien-tai-ban-2026.html'),
(5,'Tiếng Hàn Visang • Trung cấp 1',2,105000,'Rèn phản xạ và cách diễn đạt trong tình huống thực tế.','https://masterkorean.vn/book/484'),
(6,'Claude toàn tập',11,145000,'Khám phá các cách làm việc với Claude.','https://www.fahasa.com/sach-ai-toan-tap'),
(7,'Tiếng Hàn Visang • Trung cấp 2',3,112000,'Phát triển vốn từ và kỹ năng đọc hiểu.','https://www.fahasa.com/tieng-han-ung-dung-hoc-nhanh-thuc-hanh-ngay-trung-cap-2.html'),
(8,'AI Agent • Ứng dụng',10,90000,'Từ yêu cầu đến tác vụ tự động.','https://www.fahasa.com/ai-agent-ung-dung.html'),
(9,'Tiếng Hàn Visang • Sơ cấp 1A',4,60000,'Chặng khởi đầu cho người học tiếng Hàn.','https://shop.alphabooks.vn/tieng-han-visang-so-cap-1a-tieng-han-ung-dung-hoc-nhanh-thuc-hanh-ngay-p39110427.html'),
(10,'Open Claw • Ứng dụng AI tự động hóa trong công việc',12,130000,'Khảo sát cách tổ chức quy trình tự động.','https://www.fahasa.com/open-claw-ung-dung-ai-tu-dong-hoa-trong-cong-viec.html'),
(11,'Tiếng Hàn Visang • Sơ cấp 2, tái bản 2024',5,100000,'Ôn từ vựng và mẫu câu giao tiếp sơ cấp.','https://www.fahasa.com/tieng-han-ung-dung-hoc-nhanh-thuc-hanh-ngay-so-cap-2-tai-ban-2024.html'),
(12,'Google AI Studio toàn tập',14,135000,'Thử nghiệm và xây dựng ứng dụng với AI.','https://www.fahasa.com/sach-ai-toan-tap'),
(13,'Google Gemini Notebook toàn tập',15,105000,'Tổ chức tư liệu và ghi chú bằng AI.','https://www.fahasa.com/sach-ai-toan-tap'),
(14,'AI Agent • Xây dựng hệ thống AI Automation với Make',8,155000,'Thiết kế chuỗi tác vụ trên Make.','https://www.fahasa.com/sach-ai-toan-tap'),
(15,'ChatGPT toàn tập • Từ cơ bản đến nâng cao',13,140000,'Học đặt câu hỏi theo từng mức độ.','https://www.fahasa.com/sach-ai-toan-tap'),
(16,'Giáo viên làm chủ AI • Thiết kế học liệu giảng dạy',9,115000,'Tham khảo cách chuẩn bị học liệu số.','https://www.fahasa.com/giao-vien-lam-chu-ai-thiet-ke-hoc-lieu-giang-day.html'),
(17,'AI Roadmap • Lộ trình ứng dụng AI cho doanh nghiệp',10,145000,'Đọc và thảo luận cùng nhóm đồ án.','https://www.fahasa.com/sach-ai-toan-tap'),
(18,'Notion toàn tập • Ứng dụng AI trong quản lý dự án',12,125000,'Lên kế hoạch và tổ chức công việc nhóm.','https://www.fahasa.com/sach-ai-toan-tap'),
(19,'Trí tuệ nhân tạo AI • Ứng dụng trong phát triển sản phẩm, tập 1',11,90000,'Từ ý tưởng đến sản phẩm thử nghiệm.','https://www.fahasa.com/sach-ai-toan-tap'),
(20,'AI • Sức mạnh của trí tuệ nhân tạo',14,175000,'Góc nhìn tổng quan về trí tuệ nhân tạo.','https://www.fahasa.com/sach-ai-toan-tap')
) v(i,title,pic,price,summary,src) join unimate_shop.categories c on c.name=case when v.pic<8 then 'Giáo trình' else 'Sách chuyên ngành' end and c.active
on conflict(id) do nothing;
if (select count(*) from unimate_shop.products where id::text like 'abcd0019-3000-4000-8000-%' and is_demo)<>20 then raise exception 'Check categories'; end if;
end $$;
