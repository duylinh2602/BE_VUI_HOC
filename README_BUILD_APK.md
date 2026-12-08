# Hướng Dẫn Đóng Gói & Cài Đặt APK "Bé Vui Học"

Ứng dụng **Bé Vui Học** (`com.bevuihoc.app`) chạy **100% offline**, khóa màn hình ngang (`sensorLandscape`), bật chế độ toàn màn hình **Immersive Mode** và hỗ trợ máy tính bảng Android từ **Android 7.0 (API 24)** trở lên.

---

## Cách 1: Tự động build APK trên GitHub Actions (Không cần Android Studio)

1. Khởi tạo Git và đẩy mã nguồn lên GitHub:
   ```bash
   git init
   git add .
   git commit -m "Build Be Vui Hoc Android APK"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```
2. Mở repository trên GitHub, chọn tab **Actions** → chọn workflow **Build Android APK** (tự động chạy khi push lên `main`/`master`, hoặc bấm **Run workflow** để chạy thủ công).
3. Khi quá trình build hoàn tất (dấu tích xanh), cuộn xuống mục **Artifacts** và bấm tải **`BeVuiHoc-Tablet.apk`** (giải nén file `.zip` để lấy file `BeVuiHoc-Tablet.apk`).
   - *Mẹo:* Nếu tạo tag phiên bản (ví dụ `git tag v1.0.0 && git push origin v1.0.0`), workflow sẽ tự tạo **GitHub Release** đính kèm trực tiếp file `BeVuiHoc-Tablet.apk`.

---

## Cách 2: Build APK trực tiếp trên máy tính (Không cần mở Android Studio)

Yêu cầu máy tính đã cài:
- **Node.js 24+** *(bắt buộc cho Capacitor CLI 9)*
- **JDK 21 (Temurin)** *(bắt buộc cho Capacitor 9 / Gradle 9.8.2 / AGP 9.4.1)*
- **Android SDK Command-Line Tools** (đã thiết lập biến môi trường `ANDROID_HOME`)

Thực hiện lần lượt các lệnh:

```bash
npm ci
npm run build
npx cap sync android
cd android
# Trên macOS / Linux:
chmod +x gradlew && ./gradlew assembleDebug
# Trên Windows PowerShell:
.\gradlew.bat assembleDebug
```

File APK đầu ra nằm tại:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## Cách 3: Cài đặt file APK lên máy tính bảng Android

1. Chép file `BeVuiHoc-Tablet.apk` vào máy tính bảng (qua cáp USB, thẻ nhớ, hoặc gửi qua Google Drive / Zalo / Bluetooth).
2. Mở ứng dụng **Quản lý tệp (Files)** trên máy tính bảng và chạm vào file `BeVuiHoc-Tablet.apk`.
3. Nếu hệ thống hỏi quyền bảo mật lần đầu:
   - Chọn **Cài đặt (Settings)** → bật công tắc **Cho phép từ nguồn này (Allow from this source / Cài đặt ứng dụng không rõ nguồn gốc)**.
4. Quay lại và nhấn **Cài đặt (Install)** → chờ vài giây và nhấn **Mở (Open)** để cho bé trải nghiệm hoàn toàn offline!
