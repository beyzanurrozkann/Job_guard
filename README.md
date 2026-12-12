# İlanKontrol – AI Destekli Sahte İş İlanı Tespit Platformu

İlanKontrol, iş ilanlarındaki olası dolandırıcılık göstergelerini analiz ederek kullanıcıların ilan riskini değerlendirmesine yardımcı olmayı amaçlar.

## Mimari ve teknolojiler

- Mevcut `frontend` branch’indeki arayüz Next.js App Router, React, TypeScript ve Tailwind CSS kullanır. Electron giriş dosyaları masaüstü entegrasyonu için ayrı bir dizinde bulunur.
- Akademik mimari sunumu FastAPI uygulama katmanını, kural tabanlı ve makine öğrenmesiyle çalışan tespit motorlarını ve PostgreSQL/pgvector veri katmanını tarif eder. Sunumdaki Flutter arayüzü belgelenmiş tasarımın parçasıdır. Buradaki frontend klasörleri depodaki Next.js uygulamasının yollarını izler.
- `frontend/src/app/api/` mevcut Next.js API rotalarının yeridir. FastAPI uç noktalarının ve tespit motorlarının dosya yapısı ekip entegrasyonunda belirlenecektir.

## Klasör yapısı

```text
backend/
├── database/
└── detection/
frontend/
├── electron/
├── public/
└── src/
    ├── app/
    │   ├── analiz/, analyze/, architecture/, ayarlar/
    │   ├── gecmisim/, giris/, history/, kayit/, login/
    │   ├── metrics/, moderasyon/, panel/, reports/
    │   ├── sifremi-unuttum/, yonetim/
    │   └── api/
    │       ├── analyze/, analyze-image/
    │       └── auth/ (login/, send-code/, verify-code/)
    ├── components/
    │   ├── layout/
    │   └── ui/
    ├── lib/
    └── services/
```

`frontend/src/app/` ana sayfanın da konumudur. Boş dizinler Git’te `.gitkeep` ile izlenir.

## Ekip ve sorumluluklar

| Ekip üyesi | Sorumluluk | Entegrasyon branch’i |
| --- | --- | --- |
| Merve Erkan | Ortak altyapı, frontend analiz, dashboard ve yönetim ekranları | `frontend-merve` |
| Beyza Nur Kurt | Genel arayüz, kullanıcı ekranları ve tasarım | `frontend-beyza` |
| Cihan Karagöz | Backend, API, yapay zekâ ve tespit motorları | `backend-cihan` |
| Beyzanur Özkan | Veritabanı ve depo yönetimi | `database-beyzanur` |

## GitHub çalışma düzeni

1. Ortak ve onaylanmış çalışma `main` üzerinde tutulur. Ekip üyeleri işe başladıklarında güncel `main` üzerinden yukarıdaki görev branch’lerini oluşturur.
2. Her üye kendi katkılarını kendi GitHub hesabıyla commit eder. Kimlik bilgileri ve yerel ortam dosyaları Git’e eklenmez.
3. Değişiklikler `main` hedefli Pull Request ile gönderilir. Açıklamada kapsam, doğrulama adımları ve ekipler arası bağımlılıklar belirtilir.
4. İncelemeci değişiklikleri ve çakışmaları kontrol eder. Gerekli düzeltmelerden ve onaydan sonra birleştirme yapılır.

## Entegrasyon durumu

Bu aşama ortak klasör yapısını ve depo kurallarını hazırlar. Önceki frontend uygulaması `frontend` branch’inde durur. Akademik belgeler depo kökünde korunur. Uygulama kaynaklarının entegrasyonu takip eden ekip Pull Request’lerinde yapılacaktır. Veritabanı geliştirmesi bu aşamanın kapsamı dışındadır.
