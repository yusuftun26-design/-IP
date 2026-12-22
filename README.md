# Şıp — İstanbul kurye ve panelvan platformu

Üç uygulama tek sunucuda: **Yük sahibi**, **Sürücü**, **Yönetim paneli**.
Bağımlılık yok: Node 22.13+ yeterli (`node:sqlite` dahili).

## Çalıştırma
    node server.js            # http://localhost:3000
Geliştirme modunda SMS yoktur; giriş kodu ekranda görünür. Yönetici: +90 555 000 00 00 (kod 123456).

## Canlıya alma (kısa)
1. Bir sunucu/PaaS (Render, Railway, Fly.io, VPS) → bu klasörü Docker ile dağıt, `/data` için kalıcı disk bağla.
2. `.env.example` değişkenlerini gir: **SECRET, ADMIN_PHONES, SMS_WEBHOOK_URL** (İleti Merkezi/Netgsm gibi).
3. HTTPS aç (konum ve kamera için zorunlu). Alan adını Android uygulamasındaki `SERVER_URL`e yaz.
4. Yönetim → Ayarlar: IBAN, fiyatlar, hizmet bedeli oranı.

## Para akışı
Sürücü bakiye yükler (Havale/EFT → yönetim onayı). Sipariş kabulünde ücretin %15’i (ayarlanabilir) bakiyeden düşer = gelirin.
Müşteri ücreti sürücüye nakit öder. Kart ödemesi için iyzico/PayTR entegrasyonu eklenmeli (şimdilik kapalı).

## Yapılması gerekenler (kod dışı)
Şirket/vergi kaydı, KVKK ve kullanım sözleşmesi metinleri, kurye/taşıma mevzuatı (K/ yetki belgeleri), Google Play hesabı (25$), SMS ve ödeme sağlayıcı sözleşmeleri, harita/tile sağlayıcı ticari planı.

## Anahtarlar (Render > Environment)
| Değişken | Ne için |
|---|---|
| SECRET, ADMIN_PHONES, ADMIN_CODE | Zorunlu. Yönetici girişi: /#/yonetim |
| GOOGLE_MAPS_KEY | Google Haritalar (harita, açık adres arama, rota). Maps JavaScript, Places (New), Geocoding, Routes API açık olmalı |
| WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE, WA_LANG | WhatsApp ile giriş kodu |
| ILETIMERKEZI_KEY, ILETIMERKEZI_HASH, ILETIMERKEZI_SENDER | SMS ile giriş kodu (WhatsApp başarısız olursa yedek) |
| HERE_API_KEY | İsteğe bağlı sunucu tarafı yedek arama/rota |
| TILE_URL | Google yoksa harita altlığı |
Anahtar yoksa ilgili özellik kapalı kalır, uygulama eski yönteme düşer.
