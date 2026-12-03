# Landing page Miến gà sấy thăng hoa

Trang bán hàng một trang: miến gà sấy thăng hoa, bán theo thùng (1 thùng 6 gói 435.000đ, 2 thùng 780.000đ).

Đây là **trang tĩnh**: chỉ có HTML, CSS, JavaScript và ảnh. Không cần build, không có máy chủ riêng, không có cơ sở dữ liệu, không có form gửi dữ liệu.

## Đưa lên web

Đưa nguyên thư mục gốc của repo lên một dịch vụ host trang tĩnh. File mở đầu là `index.html`.

**Cloudflare Pages (khuyên dùng):** miễn phí, không giới hạn băng thông, có máy chủ tại Việt Nam.

1. Vào Cloudflare, chọn Workers & Pages, tạo mới, chọn Pages, kết nối repo này.
2. Framework preset: `None`.
3. Build command: để trống.
4. Build output directory: `/`.
5. Bấm Deploy. Link có dạng `<ten-du-an>.pages.dev`, sau đó gắn tên miền riêng nếu có.

Netlify, Vercel hay GitHub Pages cũng chạy được với cách làm tương tự: không có bước build, thư mục xuất bản là thư mục gốc.

Lưu ý khi chọn host:

- Mỗi lượt xem trên điện thoại tải khoảng 5 MB lúc đầu và tới khoảng 18 MB nếu cuộn hết hero. Tránh gói host giới hạn băng thông thấp.
- Giữ nguyên các file `.bin` và `.avif`. Host phải trả `.avif` với kiểu `image/avif` (Cloudflare, Netlify, Vercel đều làm sẵn).
- File lớn nhất khoảng 5,5 MB, tổng khoảng 1.400 file, nằm trong giới hạn của Cloudflare Pages (25 MB mỗi file, 20.000 file).

## Nội dung còn thiếu (phải điền trước khi chạy quảng cáo)

Trong `index.html` còn 4 chỗ đánh dấu `[CẦN NỘI DUNG]`:

- Link Zalo và số điện thoại nhận đơn
- Khu vực giao, thời gian, phí ship
- Điều kiện đổi trả
- Tên đơn vị bán, địa chỉ, số điện thoại

## Cấu trúc

```
index.html
css/landing.css
js/landing.js          mã chạy trang (bản đọc được)
js/landing.min.js      cùng mã, đã nén (dùng cho bản xem trên Claude artifact; trang web không cần)
img/mien-ga/
  pack-m/              hero trên điện thoại: frame theo cảnh, AVIF trước, WebP dự phòng
  still-m/             ảnh nét khi dừng cuộn trên điện thoại (AVIF và WebP)
  frames-m-lo/         ảnh mờ tải nhanh trên điện thoại, hiện trong lúc chờ
  video/, still/       hero trên máy tính: video cuộn và ảnh nét khi dừng
  frames/, frames-lo/  hero trên máy tính khi không chạy được video
  icon/                ảnh 6 nguyên liệu trong khay trò chơi
  frames-m/, video-m/  chỉ dùng khi thử nghiệm (#sheet, ?video)
```

Khi sửa `js/landing.js` hoặc `css/landing.css`, tăng số `?v=` ở thẻ tương ứng trong `index.html` để trình duyệt của khách không dùng bản cũ.
