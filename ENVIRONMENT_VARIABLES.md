# Environment variables
| Name | Used by | Notes |
|---|---|---|
| `PORT` | dev server | Default 3000. Binds to 127.0.0.1 only. |
| `DATABASE_URL` | database tests | Postgres URL. Needed only for `db/tests`. |
| `ETN_TEST_DB_RESET` | database tests | Must be `1`. Allows the test to DROP the live, identity and tenant schemas. Never point it at real data. |
| `ETN_ADMIN_EMAILS` | dev server | Comma-separated emails that count as administrators. Default in development: `admin@example.test`. Sign-in codes are printed on the server console (development only). |
| `AUTH_SECRET` (planned) | sign-in | HMAC key for sign-in codes. At least 32 random bytes. Required in production. |

Never commit secrets. `.env` files are git-ignored. Production secrets come from a managed secret store.
