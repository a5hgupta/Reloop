# Deploying Reloop
1. Supabase: run `database/migrations` in order. Enable email confirmation, set the redirect URL, set up SMTP and backups.
2. Vercel: deploy the app with every variable in `.env.example`; set `APP_URL` to the real domain. Keep the Vercel root directory at the repository root; `vercel.json` sets the build.
3. Worker (always-on host such as Railway or Render): same variables plus `REDIS_URL`; start with `npm run worker:start`. Redis needs `maxmemory-policy noeviction`.
4. Webhooks: `APP_URL/api/razorpay` and `APP_URL/api/whatsapp`.
5. Create the super admin: `node --env-file=.env.local backend/scripts/create-super-admin.mjs you@example.com`

## Blockers before real customers
- No SMS provider: `OTP_MODE=test` only writes codes to the server log, so customers cannot register.
- Legal review of privacy notice and terms; GST invoicing.
- Full journeys tested on real Supabase, Razorpay test mode and a Meta test number.
- Not built: error monitoring (Sentry), browser end-to-end tests, CI, logo upload.
