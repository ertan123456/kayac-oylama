# KAYAÇ — Görsel Yükleme & Canlı Oylama

**Scorpions #7672** robotik takımı tarafından yürütülen KAYAÇ projesi için görsel yükleme ve canlı oylama platformu.

Kullanıcılar isim + okul bilgisiyle görsel yükler, diğer kullanıcılar görsellerden **birine** oy verir. Her cihaz yalnızca **bir kez** oy kullanabilir. Oyların sıralaması sayfada **canlı** (anlık) güncellenir.

## Özellikler
- 📤 Görsel yükleme (isim + okul zorunlu, JPG/PNG/WEBP/GIF, en fazla 8 MB)
- 🗳️ Cihaz başına tek oy (imzalı cookie ile)
- 📊 Canlı sıralama (Server-Sent Events — yenileme gerektirmez)
- 🦂 Scorpions 7672 logosu ve takım kimliği görünür şekilde

## Teknoloji
- Node.js + Express
- SQLite (`better-sqlite3`) — `data/kayac.db`
- Yüklenen görseller: `uploads/` klasörü
- Saf HTML/CSS/JS frontend (`public/`)

## Çalıştırma
```bash
npm install
npm start
```
Tarayıcıdan: **http://localhost:3000**

Farklı port için: `PORT=8080 npm start` (Windows PowerShell: `$env:PORT=8080; npm start`)

## Aynı ağdaki telefonlardan erişim (etkinlik için)
1. Bilgisayarın yerel IP'sini öğren (PowerShell): `ipconfig` → IPv4 adresi (ör. `192.168.1.25`)
2. Sunucuyu başlat (`npm start`)
3. Aynı Wi-Fi'deki telefonlar: `http://192.168.1.25:3000`
   (Windows Güvenlik Duvarı ilk seferde Node.js için izin isteyebilir — "İzin ver" de.)

## İnternete açma (isteğe bağlı)
Ücretsiz olarak **Render** veya **Railway** ile yayınlanabilir:
- Build: `npm install`
- Start: `npm start`
- `PORT` ortam değişkenini platform otomatik verir.
- **Önemli:** Render/Railway'in ücretsiz katmanında dosya sistemi kalıcı değildir; yüklenen görseller ve veritabanı yeniden başlatmada silinebilir. Kalıcılık için disk eklentisi (volume) gerekir.

## Güvenlik notu
Üretimde `COOKIE_SECRET` ortam değişkenini kendi gizli değerinle ayarla:
```
COOKIE_SECRET=uzun-rastgele-bir-deger
```

## Verileri sıfırlama
Yarışmayı sıfırdan başlatmak için sunucuyu durdur, ardından:
- `data/kayac.db` (ve `.db-wal`, `.db-shm`) dosyalarını sil
- `uploads/` içindeki görselleri sil (`.gitkeep` hariç)

Sunucu yeniden başlatıldığında tablolar otomatik oluşur.
