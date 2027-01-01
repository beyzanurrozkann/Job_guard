# Backend final integration

## Configuration

Set `DATABASE_URL` for PostgreSQL and `JOB_GUARD_TOKEN_SECRET` to a stable secret of at least 32 bytes outside source control. Re-login is required for sessions issued by earlier backend releases. The backend creates the additive `email_challenges` table at startup through its existing SQLAlchemy initialization. A restricted deployment should provision that table before starting the application. The existing PostgreSQL SQL file is unchanged. Application startup creates tables only by default. Set `JOB_GUARD_SEED_DEMO=true` solely in disposable demo environments. The academic SQL includes fixture rows and should only be replayed in a disposable test database.

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` and, when applicable, `SMTP_USER` and `SMTP_PASS` for a trusted STARTTLS relay. Configure `GEMINI_API_KEY` and optionally `GEMINI_MODEL` for OCR. For local OCR, install the Tesseract executable and language data, then set `JOB_GUARD_OCR_PROVIDER=tesseract` and optionally `TESSERACT_LANGUAGE`. Gemini remains the default. Failed SMTP and OCR calls return errors.

## Frontend contract

| Endpoint | Contract |
| --- | --- |
| `POST /api/v1/auth/login` | Existing response shape. Use its Bearer token for protected requests. Expiry is one hour. Password changes invalidate previous tokens. |
| `POST /api/v1/auth/send-code` | Requests an email verification code. The response never carries the code. |
| `POST /api/v1/auth/verify-code` | Submit `email`, `code` and the chosen `password` together. The password is set upon successful email proof. |
| `POST /api/v1/auth/reset/request` | Submit `email`. Use the same generic acceptance message for known and unknown accounts. |
| `POST /api/v1/auth/reset/confirm` | Submit `email`, `code` and `new_password`. Obtain a new token through login. |
| `POST /api/v1/analyze`, `POST /api/v1/analyze-image` | Authenticated results belong to the token owner. Anonymous analysis remains available without private history. Optional legacy `user_id` must match the authenticated identity. OCR accepts valid PNG, JPEG and WebP up to 5 MiB and 16 MP. |
| `GET /api/v1/history`, `GET /api/v1/history/{analysis_id}` | Bearer required. The collection preserves its previous response shape. Detail returns 404 for unknown or unowned records. |
| `POST /api/v1/report`, `POST /api/v1/feedback` | Bearer required. References to analyses must belong to the token owner. |
| `GET /api/v1/reports`, `PATCH /api/v1/reports/{id}`, `GET /api/v1/stats` | Admin or moderator. `average_response_ms` is null because it is not measured. |
| `GET /api/v1/auth/users` | Admin only. |

## Scoring

The final score is the weighted average of the rule score (0.35) and the company check (0.25), divided by the sum of the weights. Trained models and language models are not part of scoring. Gemini is used only to read text from screenshots (OCR).
