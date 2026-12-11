# Landing page Miến gà sấy thăng hoa – Masterchef Phạm Tuấn Hải

Trang bán miến gà (sản phẩm số 1) trên polome.vn. Màn đầu là ảnh tô miến chụp thật tràn màn hình với khẩu hiệu in trên hộp, ảnh tự đổi và có nút dừng; cuộn xuống là bốn màn ảnh lớn, mỗi màn một câu.

Đây là **trang tĩnh**: HTML, CSS, JavaScript và ảnh. Không cần build, không có máy chủ.

## Đưa lên polome.vn

Đường dẫn dự kiến: **https://polome.vn/mien-ga/** (chờ shop xác nhận; đổi thì sửa `canonical`, `og:url`, `og:image` và JSON-LD trong `index.html`).

1. Chép `index.html`, `css/`, `js/`, `img/`, `fonts/` vào thư mục `mien-ga` trong thư mục file tĩnh của web. Cập nhật bản mới thì chép đè toàn bộ.
2. Đường dẫn phải có dấu `/` ở cuối, vì trang dùng đường dẫn tương đối.

Express (đặt trước route 404):

```js
app.use('/mien-ga', express.static('/duong/dan/toi/mien-ga'));
```

Nginx:

```nginx
location = /mien-ga { return 301 /mien-ga/; }
location /mien-ga/ { alias /duong/dan/toi/mien-ga/; index index.html; }
```

## Nút mua và form

- **Trên polome.vn:** nút mua cho đúng phân loại vào giỏ (`localStorage`, khoá `cart`, dạng `[{ id: "1", v, q }]`; v 0 = 1 thùng, 1 = 2 thùng, 2 = thùng 6 hộp mẫu mới) rồi mở `/gio-hang`. Form gửi số tới `POST /api/cskh/callback`.
- **Ở nơi khác:** nút mua mở trang sản phẩm, form báo là bản xem thử và không gửi gì.
- Phần "Người đã mua nói gì?" ẩn cho tới khi Polome có đánh giá đã duyệt cho sản phẩm 1, rồi tự hiện.

## Kiểm tra sau khi deploy

- Mở bằng điện thoại thật: màn đầu, ảnh tự đổi, nút dừng, thanh mua dính.
- Bấm mua từng phân loại, xem giỏ có đúng phân loại, số lượng, giá.
- Gửi thử một số điện thoại của shop, xem có vào mục gọi lại trong quản trị không.
- Mở link hồ sơ tự công bố.
- Dán link vào Zalo hoặc Facebook để xem ảnh xem trước (`img/og.jpg`).

## Sửa nội dung

- **Giá:** mảng `GIA` đầu `js/site.js`, và chữ giá trong `index.html` (màn đầu, phần "Chọn số thùng", thanh dính, JSON-LD).
- **Chữ:** `index.html`.
- Sửa file CSS hoặc JS xong, tăng số `?v=` của file đó trong `index.html`.

## Lưu ý về nội dung

- Thành phần, khối lượng, cách pha, hạn dùng, bảo quản, dinh dưỡng lấy theo bản tự công bố số 01/CF/2026 của Công ty CP Thực phẩm và Thương mại CF. Cột "1 hộp 85 g" trong bảng dinh dưỡng tính từ cột 100 g nhân 0,85.
- Giá lấy trên trang sản phẩm Polome ngày 11/12/2026.
- Review TikTok lấy từ Google Sheet "Tổng hợp ảnh và sản phẩm" của khách, lượt xem tính ngày 03/12/2026; câu trích là chú thích của chính video. Đây không phải lời khách đã mua ở Polome.
- Ảnh tô miến là ảnh chụp thật trong Drive của khách (bao bì hộp bát mẫu cũ). Ảnh hộp mới lấy từ trang sản phẩm Polome.
- Font Playfair Display và Be Vietnam Pro dùng giấy phép SIL Open Font License 1.1.
