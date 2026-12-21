# Inkwell

Inkwell is an independent multi-author publication built with React 19, Vite, Express 5, TypeScript, Tailwind, TipTap and MongoDB through Prisma 6. The home edition uses a date line, section navigation, a lead story and two supporting columns inspired by [The Times of India](https://timesofindia.indiatimes.com/). It uses its own branding and sample copy.

## Deploy on Render

Use an initialized MongoDB Atlas database. For a new database only, follow the fresh installation instructions below with SAMPLES=false and the target Atlas URL before deploying. The Blueprint never seeds or modifies the schema. The health check requests /ads.txt, which requires a settings record.

1. Push render.yaml and lib.ts to your GitHub branch. Choose New → Blueprint in Render and connect this repository. The default plan is free.
2. Enter DATABASE_URL with /inkwell before the query string, TURNSTILE_SITE_KEY and TURNSTILE_SECRET in Render. Keep secrets out of Git. Omit SITE_URL to use the assigned Render URL. For a custom domain set SITE_URL to the exact HTTPS origin without a trailing slash.
3. Under Connect → Outbound, copy the service's IP ranges into Atlas Network Access. Retry the deployment if the first health check failed. Allow the actual service hostname in Cloudflare Turnstile for sign-in, signup and other public forms.
4. Configure S3_BUCKET, S3_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, MEDIA_URL and, for compatible providers, S3_ENDPOINT for image uploads. Local .uploads files are not deployed.
5. For Gmail SMTP use a paid instance and set MAIL_FROM, GMAIL_APP_PASSWORD and SIGNUP_NOTIFY_TO. Free services block standard SMTP ports. Check the home page, login, image upload and email delivery before launch.

## Run this workspace

The local development preview uses http://127.0.0.1:3142. The ignored .env contains a randomly generated owner password and test database password. Open /login using ADMIN_EMAIL and ADMIN_PASSWORD. Never commit .env, logs or .mongo.

After a restart, open two terminals in the project folder. In the first run `npm run db:local` to restart the existing embedded development database. In the second run `npm run dev`. Skip any server already running. The local database uses a persistent MongoDB replica set in .mongo/data. Keep the database terminal open. The first launch downloads MongoDB 7.0.24. This unauthenticated loopback server is for private development only.

## Fresh installation

1. Install Node 24 and npm. Use MongoDB Atlas, an existing MongoDB replica set, or the included local helper. Prisma uses transactions, so a standalone mongod is insufficient. Copy .env.example to .env. Set DATABASE_URL, SITE_URL (exact browser origin with no trailing slash), ADMIN_EMAIL and a unique ADMIN_PASSWORD of at least 12 characters. Do not use a real user's email for sample writers.
2. Run the following in the repository root. If using the example connection string, start npm run db:local in a separate terminal after npm ci and wait for its connection URL before db:push.

```sh
npm ci
npx prisma generate
npm run db:push
npm run seed
npm run dev
```

3. Visit the configured origin, normally http://localhost:3000. On PowerShell systems that block npm.ps1 use npm.cmd and npx.cmd. On Windows stop the app before regenerating Prisma if its engine DLL is locked.
4. Use one browser for the admin and another for a new writer. In development DEMO=true prints one-hour password reset links to the terminal when SMTP is absent, bypasses CAPTCHA and shows reserved ad placeholders. Never expose this mode to the internet. Production ignores DEMO.
5. SAMPLES=true seeds nine short demonstration posts with Unsplash covers, three writers, categories, tags and a series. Set it to false for an empty publication. Reseeding preserves existing pages and credentials. Changing ADMIN_PASSWORD later does not reset an existing account.

## React Router

The shared route table in app/routes.ts defines public pages, /blog/:slug, /category/:slug, /author/:username, writer and admin paths and the wildcard 404. Express uses matchRoutes for direct visits and refreshes. The initial HTML includes metadata and the React navigation shell. app/browser.tsx hydrates it with createBrowserRouter. Navigation loaders request the destination using X-Inkwell-Route and receive rendered article or dashboard content, navigation data and page metadata. Express checks the session on each request.

Internal navigation, search and filters update browser history without a document reload. Native POST forms still submit to the server and follow its redirects. Uploads remain on /api/upload. Test a running local site with node --env-file=.env tests/routes.mjs.

## Repository map

- app/layout.tsx, style.css, edition.css — local next/font loading, site navigation, responsive grid and newspaper styling.
- app/page.tsx — server-rendered pages, metadata, structured data, ads, search and pagination.
- app/panel.tsx, client.tsx, auth.tsx — role-specific consoles, TipTap editor, image dialogs and account forms.
- app/actions.ts, lib.ts — form handlers, authorization, sessions, upload processing, HTML filtering and SEO helpers.
- server.tsx and http.ts — Express routes, React HTML rendering, request context, cookie handling, /sitemap.xml, /robots.txt and /ads.txt. POST /api/action accepts form fields including op. POST /api/upload accepts multipart file and alt fields. Both require a matching Origin.
- app/browser.tsx, widgets.tsx and vite.config.ts — Vite bundles the interactive React components separately from the server. Use npm run watch:client in another terminal while editing browser code or CSS.
- prisma/ — schema, MongoDB indexes and seed script.
- tests/ — Chrome integration checks. digest.mjs — weekly email job. local.mjs — optional test database.

## Writer uploads and email troubleshooting

Use Upload image in the editor or Upload featured image in the sidebar. Select a JPEG, PNG or WebP, enter a description and select Upload. A red star indicates a required field. Drafts need a title and category. Without a bucket or media URL, private demo uploads use .uploads/ on disk. Back up that folder with the local database. Production needs object storage.

New writers go directly to the dashboard. Existing active writers can sign in without a verification link. Email ownership is not checked. Each new registration triggers separate welcome and admin notification emails. Login does not resend them. Failed delivery is logged without blocking access. Set MAIL_FROM and SIGNUP_NOTIFY_TO in .env. For Gmail, set GMAIL_APP_PASSWORD to a private app password and restart the server. Never commit credentials. SMTP_URL takes precedence when set. Password reset uses the same transport. The standalone digest job still requires SMTP_URL. Set SITE_URL to a public origin to include the writer dashboard link in welcome mail.

## Configure external services

- Set SMTP_URL to an authenticated SMTP transport URL with URL-encoded credentials and MAIL_FROM to a verified sender. Set TURNSTILE_SITE_KEY and TURNSTILE_SECRET for the deployed hostname. Signup, login, reset, contact and subscription forms fail closed without valid production CAPTCHA.
- Configure S3_ENDPOINT, S3_BUCKET, S3_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and a public HTTPS MEDIA_URL without a trailing slash. Use scoped credentials for object writes and deletes. Set MEDIA_URL at runtime. JPEG, PNG and WebP uploads are limited to 8 MB and 32 megapixels, resized up to 1920 pixels wide and re-encoded to WebP. Provide alternative text.
- Use HTTPS behind a reverse proxy. Preserve Host and Origin. Only set TRUST_PROXY=true if the proxy overwrites X-Real-IP and direct connections are blocked. Otherwise each protected operation shares one global 12-request limit per 15 minutes. Set request size limits at the proxy as well. Protect the owner account carefully because script settings allow trusted JavaScript.
- Preview the past seven days with `node --env-file=.env digest.mjs`. Schedule `node --env-file=.env digest.mjs --send` once weekly on one host after verifying sender configuration. Messages include an unsubscribe link. Do not rerun a partial send without checking delivery, as this simple job does not deduplicate retries.
- BOOKMARKS=true enables local browser bookmarking on articles. Comments are omitted.

## Deploy

Use a fresh production database, DEMO=false, SAMPLES=false and a secure public SITE_URL. Run npm run db:push against the target replica set after reviewing index changes, then seed once. Replace all sample policies, ownership information, email and office address through Admin → Static pages. Validate translations and image rights. Use `npm run build` then `npm start`, or use Docker with a database accessible from inside the container.

```sh
docker build -t inkwell .
docker run --rm --env-file .env inkwell npm run db:push
docker run --rm --env-file .env inkwell npm run seed
docker run --env-file .env -p 3000:3000 inkwell
```

Remove bootstrap credentials from the running service after seeding. Back up MongoDB and the object bucket. Run npm audit before deployment. The tested lockfile reports four high findings through Prisma 6 CLI configuration dependencies (effect and deepmerge-ts). The suggested automatic fix changes the major Prisma version. Review and test that upgrade before a public launch.

## Editorial workflow and assumptions

Writers can submit immediately after signup. Drafts and rejected posts can be edited or deleted. Submission locks writer edits to protect moderation. Admins can edit, feature, reject with feedback, or publish. A writer revises rejected work and resubmits. Admins can block access and reactivate accounts. Remove dependent posts and media before deleting a writer. The category tree has two levels. Series order follows publication time. Trending uses article page loads, including repeat visits. The Date search filter accepts YYYY, YYYY-MM or YYYY-MM-DD. New article URLs use the normalized title. If that slug is taken, the next available number is appended, starting at -2. The first save fixes the URL so later title edits preserve shared links.

The later ad rule takes precedence. Disabled slots disappear in production. The demo shows placeholders. Add the AdSense loader in the head script setting, put the publisher record in ads.txt, and enable individual slots with matching IDs. Use manual placements. Disable automatic placements that could insert ads before the title or in author boxes. The Valid indicator checks a standard Google DIRECT record, not account approval. The sitemap submission checkbox is a manual record.

## Before applying for AdSense

- Use your own .com or .in domain with HTTPS, clear navigation and working footer links.
- Publish 15–25 original, substantive posts of 800+ words. Remove sample content and placeholder contact details.
- Review the editorial, privacy, advertising and consent disclosures for your audience. Configure any required consent management before activating ad scripts.
- Verify domain ownership in Search Console, submit /sitemap.xml, and inspect /robots.txt and /ads.txt.
- Test real ads, image uploads, email, CAPTCHA, mobile navigation and accessibility on staging. Recheck Lighthouse with production services active. Scores and approval are not guaranteed.

## Moving from the previous version

The existing workspace was migrated once. The previous database is untouched. The private .migration folder contains backups and a serialized export. Never publish that folder. The source archive excludes local data, credentials and backups.

For a separate migration, run migration/export.cjs with the former PostgreSQL Prisma client and source connection in a private working directory containing an empty .migration folder. Securely transfer records.bin to .migration/records.bin on the new host. Set DATABASE_URL to a fresh MongoDB replica set, run npm run db:push and then node --env-file=.env migration/import.mjs before seeding. The importer requires empty target collections and verifies every migrated document. Existing IDs, password hashes and publication URLs are preserved. Sessions, reset tokens and rate counters are excluded. Back up any existing database before changing indexes.

## Checks

Use a disposable local sample database, installed Chrome and a running server with matching SITE_URL. Run `node --env-file=.env tests/check.mjs` for browser layout, role screens, rejection, revision, approval and sitemap checks. It creates temporary sessions and removes its test post. For development auth checks redirect dev output to dev.log and run `node --env-file=.env tests/auth.mjs` with DEMO=true. Keep that log private because it contains development email tokens. Run `npx tsc --noEmit` and build before releasing.


