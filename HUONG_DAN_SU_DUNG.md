# THE NEW ERA — SINH NHẬT PECT 11 TUỔI
Hệ thống Web Tương Tác Gửi Lời Chúc Qua Mã QR Lên Màn Hình LED Thời Gian Thực.

---

## 1. Cấu trúc các trang trong dự án

| File | Chức năng |
| :--- | :--- |
| `index.html` | **Trang gửi lời chúc** cho khách mời sau khi quét mã QR trên điện thoại |
| `led.html` | **Màn hình trình chiếu LED** (nền sao đen, logo THE NEW ERA + tiêu đề chính giữa, lời chúc tự xuất hiện vào các góc & khoảng trống xung quanh) |
| `admin.html` | **Trang Quản trị BTC** (duyệt/xóa/ẩn lời chúc, làm nổi bật lời chúc, chỉnh cỡ chữ LED theo thời gian thực, giả lập test, tạo mã QR đặt bàn, xuất file Excel) |
| `js/firebase-config.js` | Nơi dán cấu hình **Firebase Realtime Database** để kết nối online cho toàn bộ khách mời |
| `CHAY_THU_LOCAL.bat` | Nhấp đúp để chạy thử ngay trên máy tính (không cần cài Node/Python) |

---

## 2. Chạy thử ngay trên máy tính (Chế độ Demo cục bộ)

1. Nhấp đúp vào file **`CHAY_THU_LOCAL.bat`**.
2. Trình duyệt sẽ tự động mở 3 tab:
   - `http://localhost:8080/led.html` — Màn hình LED
   - `http://localhost:8080/admin.html` — Trang Quản trị BTC
   - `http://localhost:8080/index.html` — Trang gửi lời chúc
3. Thử nhập lời chúc ở tab **Trang gửi lời chúc** (hoặc bấm **"+ Giả lập 10 lời chúc liên tiếp"** trong trang **Quản trị**), lời chúc sẽ tự động xuất hiện ngay trên tab **Màn hình LED**!

---

## 3. Đưa lên mạng miễn phí cho sự kiện thực tế (5 phút)

Để khách mời ở nhà hàng dùng **4G/5G hoặc Wi-Fi** quét mã QR gửi lời chúc lên màn hình LED:

### Bước A — Tạo Firebase Realtime Database (miễn phí)
1. Truy cập https://console.firebase.google.com/ và đăng nhập tài khoản Google.
2. Bấm **Create a project** (đặt tên ví dụ `pect-11-years`) → Tắt Google Analytics cho nhanh → **Create project**.
3. Ở menu bên trái, vào **Build → Realtime Database → Create Database**:
   - Chọn khu vực **Singapore (`asia-southeast1`)** để tốc độ tại Việt Nam nhanh nhất.
   - Chọn **Start in test mode** → **Enable**.
   - *(Lưu ý: Vào tab **Rules** kiểm tra cho phép đọc/ghi trong ngày tổ chức sự kiện)*:
     ```json
     {
       "rules": {
         "pect11": {
           ".read": true,
           ".write": true
         }
       }
     }
     ```
4. Bấm biểu tượng **Bánh răng (Project settings)** ở góc trên trái → kéo xuống mục **Your apps** → chọn biểu tượng Web **`</>`** → đặt tên bất kỳ → **Register app**.
5. Copy các thông số `apiKey`, `authDomain`, `databaseURL`, `projectId`, `storageBucket`, `messagingSenderId`, `appId` dán vào file **`js/firebase-config.js`**.

### Bước B — Đưa web lên mạng miễn phí bằng Netlify Drop (30 giây)
1. Truy cập https://app.netlify.com/drop (có thể đăng nhập nhanh bằng Google/GitHub).
2. Kéo thả toàn bộ thư mục dự án **`ChiAnh`** (nhớ bỏ file ảnh gốc 10MB `THE NEW ERA TÁCH NỀN.png` nếu muốn upload nhẹ hơn — web đã dùng bản tối ưu trong `assets/logo-the-new-era.png`) vào khung upload.
3. Sau vài giây, bạn sẽ nhận được đường link dạng `https://pect11-thenewera.netlify.app`:
   - Link cho khách mời (để tạo mã QR): `https://<ten-web>.netlify.app/`
   - Link mở trên laptop chiếu LED: `https://<ten-web>.netlify.app/led.html`
   - Link cho BTC quản trị: `https://<ten-web>.netlify.app/admin.html`

### Bước C — Tạo mã QR đặt bàn tiệc
1. Mở trang **`admin.html`**.
2. Ở mục **Tạo mã QR in đặt bàn tiệc**, dán link `https://<ten-web>.netlify.app/` → bấm **Tạo QR** → bấm **Tải ảnh mã QR (.PNG)** để đưa vào thiết kế standee/tent-card đặt trên bàn tiệc.

---

## 4. Phím tắt hữu ích trên màn hình LED (`led.html`)

- **`F`**: Bật / Tắt chế độ Toàn màn hình (Fullscreen)
- **`+` / `-`**: Tăng / Giảm cỡ chữ lời chúc trực tiếp cho phù hợp khoảng cách nhìn tại nhà hàng
- **`H`**: Hiện / Ẩn thanh công cụ kỹ thuật (bình thường thanh này tự ẩn hoàn toàn sau 3 giây không di chuột)
- Trước giờ G, vào `admin.html` bấm **"Xóa toàn bộ lời chúc (Reset)"** để làm sạch các lời chúc chạy thử.
