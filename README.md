# İlanKontrol – Sahte İş İlanı Tespit Sistemi

İlanKontrol, iş ilanlarındaki olası dolandırıcılık göstergelerini analiz ederek kullanıcıların ilan riskini değerlendirmesine yardımcı olmayı amaçlar.

## Mimari ve teknolojiler

- Mevcut `frontend` branch’indeki arayüz Next.js App Router, React, TypeScript ve Tailwind CSS kullanır. Electron giriş dosyaları masaüstü entegrasyonu için ayrı bir dizinde bulunur.
- Akademik mimari sunumu FastAPI uygulama katmanını, ilk tasarımdaki tespit motorlarını ve PostgreSQL/pgvector veri katmanını tarif eder. Mevcut sürüm risk skorunu kural motoru ve şirket kontrolüyle hesaplar, eğitilmiş model kullanmaz. `mobile` dizini Android ve iOS (Flutter), `desktop` dizini Windows (Electron) uygulamasını içerir. Bu uygulamalar yayındaki web sitesini kendi pencerelerinde açar. Buradaki frontend klasörleri depodaki Next.js uygulamasının yollarını izler.
- `frontend/src/app/api/` mevcut Next.js API rotalarının yeridir. FastAPI uç noktalarının ve tespit motorlarının dosya yapısı ekip entegrasyonunda belirlenecektir.

## Klasör yapısı

```text
backend/
├── database/          # SQLAlchemy connection, models, and seed data
├── detection/         # Rule, company verification, and score modules
├── main.py
├── requirements.txt
└── test_backend.py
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

## Backend'i çalıştırma

Proje kökünde bağımlılıkları kurup FastAPI'yi paket yolu üzerinden başlatın:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload
```

`DATABASE_URL` verilmezse geliştirme için `backend/database/ilankontrol.db` altında yerel SQLite kullanılır. PostgreSQL için `backend/.env.example` dosyasındaki anahtar adlarını gerçek yerel değerlerle `.env` dosyanıza ekleyin. Docker imajını depo kökünü build context kullanarak oluşturun: `docker build -f backend/Dockerfile -t job-guard-backend .`.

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

Backend API ve PostgreSQL eşlemesi `backend/` altında tutulur; bu entegrasyon SQL şemasını yeniden tasarlamaz veya değiştirmez. Akademik belgeler depo kökünde korunur. Frontend uygulaması ve dosyaları bu backend değişikliklerinin kapsamı dışındadır.
