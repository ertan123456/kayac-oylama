# KAYAÇ Oylama — Render'a Yayınlama (kalıcı disk ile)

Bu site bir Node.js sunucusudur ve yüklenen görselleri + oyları **kalıcı diskte** saklar.
Aşağıdaki `render.yaml` zaten hazır: Render repo'yu açınca her şeyi otomatik kurar
(kalıcı disk, env değişkenleri, başlatma komutu).

## Özet
- **Plan:** Starter (~7 $/ay) — uykuya geçmez, kalıcı disk eklenebilir.
- **Disk:** 1 GB, `/var/data` altına bağlanır. Görseller `/var/data/uploads`, veritabanı `/var/data/db`.
- **HTTPS:** Render otomatik sağlar.

---

## Adım 1 — Kodu GitHub'a yükle
Klasör zaten bir git deposu (ilk commit atıldı). Şimdi GitHub'a göndereceğiz.

1. https://github.com/new adresinden yeni bir repo oluştur (ör. ad: `kayac-oylama`).
   - "Private" seçebilirsin; "Add a README" işaretleme (zaten var).
2. GitHub'ın gösterdiği komutları **bu klasörde** çalıştır (PowerShell):
   ```powershell
   cd C:\Users\ASUS\kayac-oylama
   git remote add origin https://github.com/KULLANICI_ADIN/kayac-oylama.git
   git branch -M main
   git push -u origin main
   ```
   (İlk push'ta GitHub kullanıcı adı/şifre yerine tarayıcıdan giriş isteyebilir.)

## Adım 2 — Render'da yayınla
1. https://render.com → ücretsiz hesap aç (GitHub ile giriş en kolayı).
2. **New +** → **Blueprint** seç.
3. GitHub hesabını bağla, `kayac-oylama` repo'sunu seç.
4. Render `render.yaml`'i otomatik okur → "Apply" / "Create" de.
5. Plan **Starter** olarak gelir (kalıcı disk için gerekli). Onayla.
6. İlk derleme 2–4 dk sürer. Bitince sana bir adres verir:
   `https://kayac-oylama.onrender.com` (ad farklı olabilir).

## Adım 3 — Bitti
Verilen adresi herkesle paylaş. Yüklenen görseller ve oylar kalıcı diskte durur;
yeniden başlatma/deploy verileri **silmez**.

---

## Sık sorulanlar
- **Tamamen ücretsiz olmaz mı?** Render'ın ücretsiz katmanı uykuya geçer ve diski
  yeniden başlatmada siler → görseller/oylar kaybolur. Kalıcılık için Starter planı gerekir.
- **Veriyi sıfırlamak istersem?** Render Dashboard → servis → "Shell" sekmesinden
  `/var/data/db` ve `/var/data/uploads` içindekileri silebilir ya da diski silip yeniden
  oluşturabilirsin.
- **Kendi alan adım (ör. oylama.kayac.com)?** Render → Settings → Custom Domain'den eklenir.
- **Güncelleme yapınca?** Kodu değiştir → `git push` → Render otomatik yeniden yayınlar.
