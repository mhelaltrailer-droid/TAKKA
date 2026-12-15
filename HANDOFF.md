# HANDOFF.md — Takka (تكّة)

This file is the onboarding brief for any coding agent (Claude, Cursor, etc.) continuing work on Takka. Read it before changing code. Do **not** ask the owner questions this document already answers. Write code comments and PRs in English. When you talk to the owner, use Egyptian Arabic.

آخر تحديث: 15 ديسمبر 2026 (Africa/Cairo, UTC+2)

---

## 1. What Takka is

Takka (تكّة) is a marketplace for homemade food in **Obour City (مدينة العبور), Egypt**. Home kitchens sell to neighbors. Brand colors: orange `#E8742A`, terracotta `#B3541E`, cream `#F6EDE0`.

Current phase: recruit kitchens and prepare a **public launch on Tuesday 29 Dec 2026**. Latest **code** on `main` is squash-merge **#43** (`09a06a6`, 7 Dec 2026), which includes merged **#42** (`eb85a70`) and earlier **#39–#41**. Latest release-signed APK is **1.0.3+6** (forgot-password fix, §7.17; box path `/workspace/takka/apk/takka-2026-12-06-reset-fix.apk`). An earlier signed `1.0.2+5` was built from `#40` without a pubspec bump. A previous test APK `1.0.1+4` from **#34** (`5ba217a`, 3 Dec 2026) is noted in §7.14; it is debug-signed. The previously shared Drive APK remains https://drive.google.com/file/d/1MtMa8IemLFcJG62IABzdkblTHjp_l2mL/view?usp=drivesdk until the 3 Dec file is uploaded. Release signing is wired in the Gradle signing PR (§7.7): local/CI builds use `android/key.properties` or `TAKKA_KEYSTORE_*` / `KEYSTORE_*` env vars, and fall back to the debug key with a warning if no keystore is configured. A release-signed test APK is noted in §7.7 once verified. Installing a release-signed APK requires uninstalling any debug-signed build first. The Play **upload** keystore itself was created on 1 Dec 2026 (see §7.7). That APK already includes reorder («اطلب تاني»), FCM scaffolding, and the complaint flow. Marketing is organic only (no paid ads) unless the owner later approves paid posts. Launch roadmap: §7.8.

Repo: https://github.com/mhelaltrailer-droid/TAKKA  
The repo is **public** for launch and kitchen recruitment; it may go private later.

---

## 2. Repository layout

There is no root `README.md`. Planning docs live at the repo root (`PRD.MD`, `Tech-Stack.MD`, `Database-Schema.MD`, and others). Operational docs are under `docs/`.

| Path | Role |
|---|---|
| `admin/` | Next.js 16 app: public/customer web surface, kitchen dashboard, admin dashboard, and all APIs (Prisma + Clerk). Render `rootDir` is this folder. |
| `takka_mobile/` | Flutter app for customers and kitchens (`clerk_flutter` / `clerk_auth`). Android applicationId / namespace: `com.takka.app`. Local fork: `takka_mobile/packages/clerk_auth` (Clerk FAPI null `passkey.name`). |
| `docs/` | `clerk-session.md`, `demo-data.md`, `fcm-setup.md`, `release-apk.md`, `wasselli-7aga-spec.md` (courier + «سِكّة», post-launch), `sekka-implementation-plan.md` (خطة تنفيذ سِكّة والمناديب وشبكة الإحالة وترتيب الـ PRs، 2 ديسمبر 2026), `whatsapp-ai-agent-spec.md` (WhatsApp support agent, post-launch), `competitor-screens-analysis.md` (تحليل 21 لقطة من تطبيق «طبلية» وأفكار لتكّة، 2 ديسمبر 2026) |
| `marketing/` | Marketing assets and copy |
| `admin/.env.example` | Env var **names** and comments. Never commit real values. |
| `.github/workflows/release-apk.yml` | APK release workflow |

---

## 3. Stack

- **Mobile:** Flutter, `clerk_flutter` `0.0.18-beta`, Pusher, Firebase Cloud Messaging, `flutter_map` / geolocator, image_picker. APK **1.0.1** already ships reorder («اطلب تاني»), FCM scaffolding (the Firebase project and Render vars are still pending — see §8), and the complaint flow.
- **Web + API:** Next.js `16.3.4`, React 19, Prisma `^6.16.3`, Clerk (`@clerk/nextjs`), Pusher, Cloudflare R2 for media (UploadThing still configured until a few new uploads are tested), nodemailer, firebase-admin, Zod, Tailwind 4. Node `>=20`.
- **Auth:** Clerk (currently in **development** mode). Sessions: **365-day** maximum lifetime, **inactivity timeout disabled** (applied in the Clerk dashboard on 2026-11-18). Details: `docs/clerk-session.md`. Email confirmation stays on email for now (SMS costs money). Admin login works with a Clerk **email code**. There is no Google sign-in option on the admin page. Vault entry `5270388` (Takka admin login) currently has the **wrong password**; the owner should edit or delete that entry. Do not print the password.
- **Realtime:** Pusher.
- **Database:** **Neon PostgreSQL** (not a Render database). PostgreSQL 18.x. Prisma schema: `admin/prisma/schema.prisma`.
- **Media today (main):** Cloudflare R2, bucket `takka-media`. UploadThing remains configured (`UPLOADTHING_TOKEN` is still set) until a few new uploads have been tested; then the owner can remove it.
- **Push:** FCM when Firebase is configured; in-app Pusher notifications still work without it. See `docs/fcm-setup.md`.

### Prisma models (current)

`User`, `Region`, `CustomerAddress`, `Kitchen`, `KitchenViewEvent`, `KitchenDocument`, `KitchenGalleryImage`, `KitchenPaymentMethod`, `MenuItem`, `FlashOffer`, `MenuItemSize`, `Order`, `OrderItem`, `DepositProof`, `OrderMessage`, `OrderIssue`, `Review`, `AdminAction`, `Notification`, `DevicePushToken`, `PushSettings`, `PromoBanner`, `FoodCategory`, `KitchenJoinLead`, `KitchenOrderPolicy`, `KitchenSuspensionRecord`, `ServiceArea`, `ImageDisplaySettings`, `DiscoveryCacheSettings`.


Enums include `UserRole`, `ApprovalStatus`, `AvailabilityStatus` (`OPEN`, `BUSY`, `CLOSED`), `KitchenSuspensionLevel` (`LEVEL_1`, `LEVEL_2`), `KitchenResponseKind`, `DeliveryType`, `OrderReadiness`, `OrderStatus`, `PaymentType`, and others in the same schema file. A `DeliveryType` enum already exists; a full courier/delivery feature is **not** built yet. Decisions through 1 Dec 2026 are in §7 and §7.10; build only after the 29 Dec launch (see `docs/wasselli-7aga-spec.md`).

Demo kitchens are marked internally with `isDemo` so they can be removed in one command before real customers arrive. Scripts: `npm run seed:demo` and `npm run seed:demo:remove` in `admin/`. See `docs/demo-data.md`. Existing media in the database was test data and may be deleted later.

### Database indexes (common query paths)

Additive `@@index` entries only (safe for `prisma db push`). Postgres does not auto-index FKs.

| Model | Index | Serves |
|---|---|---|
| `CustomerAddress` | `[customerId]` | Address list / counts by customer |
| `Kitchen` | `[approvalStatus, cityName]` | Discovery + admin pending by city |
| `Kitchen` | `[regionId]` | FK / district merge joins |
| `MenuItem` | `[kitchenId, isAvailable, approvalStatus]` | Nested kitchen menu lists |
| `MenuItem` | `[kitchenId, isDishOfTheDay]` | Dish-of-the-day lookups |
| `MenuItem` | `[categoryId, isAvailable, approvalStatus]` | Discovery feed category filter (PR #16) |
| `OrderItem` | `[menuItemId]` | Most-ordered dish ranking (PR #16) |
| `Order` | `[customerId, createdAt]` | Customer order history |
| `Order` | `[kitchenId, createdAt]` | Kitchen inbox + date-range stats |
| `OrderMessage` | `[orderId, sentAt]` | Chat thread load (API sorts by `sentAt`) |
| `Review` | `[kitchenId, createdAt]` | Kitchen reviews + audit ranges |
| `Notification` | `[userId, createdAt]` | In-app notification inbox |

Skipped: `Order[kitchenId, status]` (no hot filter path; `kitchenId` already leads another index). Do not rename/remove columns when adding indexes.

---

## 4. Hosting (Render — old account)

Stay on the **existing** Render account. Migration to a new Render workspace was **postponed on 2026-11-18** after the payment card was declined. Do not create paid services or assume the new account is in use.

Both services: Node, `rootDir` = `admin`, branch `main`, region Oregon, **free** plan, start command `npm run start`.

| Service | URL | Service ID | Build command |
|---|---|---|---|
| **TAKKA-admin** | https://takka-admin.onrender.com | `srv-dagg3nek1f9s73cq6ht0` | `npm install && npm run build` which runs `prisma generate && prisma db push && next build` |
| **TAKKA-App** | https://takka-app.onrender.com | `srv-dagiuaid0e5s73cmn9f0` | `npm install && npm run db:generate && npx next build` (**no** `db push`) |

**Important:** only **TAKKA-admin** runs `prisma db push` during build. TAKKA-App was changed on 2026-11-18 so both services would not race `db push` (that race previously broke a deploy on `OrderIssueType`). Do not put `db push` back on TAKKA-App. The `build` script in `admin/package.json` still includes `db push`; that is what TAKKA-admin uses. TAKKA-App must keep calling `db:generate` + `next build` instead of `npm run build`.

On 18 Nov 2026 afternoon, a TAKKA-admin deploy failed with a Turbopack error resolving the Cairo Google font (`@vercel/turbopack-next/internal/font/google/font`). A plain retry was not enough. A deploy with **`clearCache=true`** went live at **3:35 PM Africa/Cairo (UTC+2)**. If that font error appears again, retry with a cache-clearing deploy rather than only rebuilding.

The same Cairo / Turbopack cache error recurred on 2 Dec 2026 after the PR #20 auto-deploy. A `clearCache=true` redeploy (`dep-dc7u7fd9el5s7398q2t0`, commit `574064b`) went live at 11:27 AM Africa/Cairo (UTC+2); `https://takka-admin.onrender.com/api/health` returned HTTP 200.

UptimeRobot pings `/api/health` about every 5 minutes, which keeps the free Render services awake. That ping must stay a **DB-free JSON response** so Neon can scale to zero between real traffic (see §7.11). Fine for the pilot. Free instance hours are shared per Render workspace and may run out mid-month; do not assume a paid plan. See §8.2 for what should be paid before public launch.

There is **no** `NEXT_PUBLIC_TAKKA_SURFACE` env var on these services. Do not add it unless the owner asks.

Custom domain is postponed; production URLs stay on `*.onrender.com` for now.

---

## 5. Environment variables (names only — never commit or print values)

### On both Render services today

- `CLERK_SECRET_KEY`
- `DATABASE_URL` (Neon connection string)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_URL`
- `NEXT_PUBLIC_PUSHER_CLUSTER`
- `NEXT_PUBLIC_PUSHER_KEY`
- `PUSHER_APP_ID`
- `PUSHER_SECRET`
- `UPLOADTHING_APP_ID`
- `UPLOADTHING_TOKEN` (keep until a few new R2 uploads have been tested)
- `R2_ACCOUNT_ID`
- `R2_BUCKET` (set to `takka-media`)
- `R2_PUBLIC_URL`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`

**To add on both services (owner sets these; do not print values):**

- `R2_PRIVATE_BUCKET` (recommended name: `takka-private-docs`) — private bucket for national-ID / selfie / verification images. Required after the private-documents PR is merged, before kitchens upload new ID photos.
- Optional: `R2_PRIVATE_ACCESS_KEY_ID` and `R2_PRIVATE_SECRET_ACCESS_KEY` — only if the private bucket uses a different API token. Otherwise the existing `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` are reused, and that token must be allowed to read/write the private bucket as well as `takka-media`.

The five public-R2 variables were added on **both** TAKKA-admin (`srv-dagg3nek1f9s73cq6ht0`) and TAKKA-App (`srv-dagiuaid0e5s73cmn9f0`) on 18 Nov 2026. Do not print their values.

`admin/.env.example` also documents optional vars (not all are necessarily set on Render): `MOBILE_APP_*` (in-app update prompt), `SUPPORT_WHATSAPP_NUMBER`, SMTP / join-kitchen alert vars (`SMTP_*`, `JOIN_KITCHEN_ALERT_*`, optional Telegram and webhook), Firebase (`TAKKA_FIREBASE_SERVICE_ACCOUNT_JSON`, `FIREBASE_SERVICE_ACCOUNT_JSON` or `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`), and Sentry (`Sentry_key` / `SENTRY_DSN`).

The owner enters secrets on the service dashboards, never in chat. Never echo secrets, tokens, or connection strings in logs, PRs, or replies.

### Sentry (error + light performance monitoring)

Minimal free-plan setup. **Never commit a DSN or auth token.**

| Surface | Package | Enable when | Sample rate | PII |
|---|---|---|---|---|
| Web + API (`admin/`) | `@sentry/nextjs` | Env DSN present | `tracesSampleRate: 0.1` | Off (`dataCollection.userInfo: false`; SDK v11 equivalent of `sendDefaultPii: false`). No session replay. |
| Flutter (`takka_mobile/`) | `sentry_flutter` | `--dart-define=SENTRY_DSN=…` non-empty | `0.1` | `sendDefaultPii: false` |

**Web/API env vars (Render TAKKA-admin + TAKKA-App):**

- Primary: `Sentry_key` (exact name; already set by the owner on both services).
- Fallback: `SENTRY_DSN`.
- If both are missing, Sentry is **fully disabled** (no init, no errors).
- **No** `SENTRY_AUTH_TOKEN` and **no** source-map upload. `withSentryConfig` sets `sourcemaps.disable: true` and `release.create: false` so `next build` succeeds without an auth token.

**Client DSN wiring (choice):** `admin/next.config.ts` maps `Sentry_key` / `SENTRY_DSN` → `NEXT_PUBLIC_SENTRY_DSN` at **build time** via the Next.js `env` option. `instrumentation-client.ts` reads `NEXT_PUBLIC_SENTRY_DSN`. Prefer this over a server-rendered prop so the browser SDK can init without an extra round trip. Server/edge configs read `Sentry_key` / `SENTRY_DSN` directly at runtime. API route / RSC errors go through `src/instrumentation.ts` → `onRequestError` (`Sentry.captureRequestError`).

**Mobile APK:**

- Init only when `const String.fromEnvironment('SENTRY_DSN')` is non-empty (`main.dart` wraps `runApp` with `SentryFlutter.init`).
- Release workflow writes `SENTRY_DSN` into `dart_defines.json` from GitHub secret **`SENTRY_DSN_APP`** (optional). Owner must add that secret in the repo settings; agents must not create it.
- Empty / missing secret → APK builds with Sentry disabled.

Environment tag on web: `RENDER_SERVICE_NAME` when set, else `NODE_ENV`.

---

## 6. Media: Cloudflare R2 (UploadThing being retired)

**Decision (2026-11-18):** new uploads go to Cloudflare R2, not UploadThing.

R2 (account used for Takka):

- Bucket: `takka-media`
- Public URL: `https://pub-35d18718f36741e68738b3fd193e189e.r2.dev`
- CORS: `GET`, `PUT`, `POST` from `takka-app.onrender.com` and `takka-admin.onrender.com`
- API token name: `takka-render` (object read/write, `takka-media` only). Keys are in the owner's vault — do not print them.

**PR #7** — https://github.com/mhelaltrailer-droid/TAKKA/pull/7  
Branch: `cursor/r2-uploads-19b7`  
Status as of 18 Nov 2026 afternoon: **squash-merged** as `6c7dd1c`.

**PR #8** — https://github.com/mhelaltrailer-droid/TAKKA/pull/8 (`HANDOFF.md` added)  
Status as of 18 Nov 2026 afternoon: **squash-merged** as `07fb862`.

What the merged R2 work does:

- New web and mobile uploads use a presigned PUT to R2, then save the public R2 URL.
- Mobile: `POST /api/mobile/uploads/presign` then PUT to R2. Legacy `POST /api/mobile/upload` (and `/api/uploads`) still work and store on R2 (those legacy paths convert to WebP).
- Same auth rules and size limits as before (promo banners remain admin-only; logo 4MB, other images 8MB).
- Admin migration page: `/dashboard/admin/media` — Preview, then Execute batch (20 images per batch). Originals are not deleted. Non-UploadThing URLs (including demo) are left alone.

**Image migration (done, 18 Nov 2026 afternoon):** 2 images copied, 2 database links updated, 0 failed, 0 remaining. The existing images were test data and will be deleted later. Keep `UPLOADTHING_TOKEN` until a few **new** uploads have been tested.

### Private verification documents (2026-12-02)

**PR #22** — https://github.com/mhelaltrailer-droid/TAKKA/pull/22, squash-merged 2 Dec 2026 13:22 Africa/Cairo as `22176ee`. Owner had already created `takka-private-docs`, copied CORS, extended the `takka-render` token, and set `R2_PRIVATE_BUCKET` on both Render services. Do **not** run `migrate-public-id-docs.ts` until a Neon backup is taken and the owner approves.


**Problem:** kitchen national-ID (and any future selfie / ID) uploads used the same public R2 bucket and public URL as dish photos and logos. Anyone with the link could open the image.

**Decision:** `kitchenDocument` uploads go to a **separate private R2 bucket** (`R2_PRIVATE_BUCKET`). Dish photos, logos, covers, banners, chat, and deposit proofs stay on the public bucket, unchanged.

How it works:

- New ID uploads: presigned PUT (or the legacy server POST) writes to the private bucket. The database stores `r2-private:<object-key>` in `KitchenDocument.fileUrl`, not a public URL. No Prisma schema change.
- Existing mobile/web forms only keep `http(s)` values, so the upload API also returns a non-resolving stand-in `https://r2-private.takka.local/<key>`. Kitchen profile GET maps locators back to that stand-in so an already-shipped APK still treats the ID as uploaded and saves it. The stand-in host is not a real CDN and is not publicly readable.
- Admin review (`/dashboard/admin/kitchens/[id]`) calls `POST /api/admin/private-media` (Clerk admin only) and receives a **5-minute** presigned GET URL. Legacy public `fileUrl` values are returned as-is.
- If `R2_PRIVATE_BUCKET` is missing, new ID uploads fail closed with an Arabic error. Public image uploads are unaffected.

**Owner setup (before or right after merge; do not put secrets in chat):**

1. In Cloudflare R2, create a bucket (e.g. `takka-private-docs`) with **no** public development URL and **no** custom domain.
2. Copy the same CORS rules as `takka-media` (`GET`, `PUT`, `POST` from `takka-app.onrender.com` and `takka-admin.onrender.com`).
3. Extend the existing `takka-render` API token (object read/write) to include the new bucket, **or** create a new token and set the optional `R2_PRIVATE_*` key vars. Keys stay in the vault / Render dashboard.
4. Set `R2_PRIVATE_BUCKET` on **both** Render services.
5. After deploy, optionally copy already-public ID images into the private bucket (does **not** delete the public objects):
   - Dry run: `cd admin && npx tsx scripts/migrate-public-id-docs.ts`
   - Apply: `cd admin && npx tsx scripts/migrate-public-id-docs.ts --apply`
   Take a Neon backup first. After checking a few admin previews, public copies can be deleted by hand later.

A new APK is **not** required for this security fix. After upload, an old app may show «تعذر عرض الصورة» on the ID preview (the stand-in URL is not a real image) but it still saves «تم الرفع» and the locator. A later APK can show a placeholder instead of `Image.network`.

### Images: compression, crop, enhance, watermark (2026-11-23)

- **Compression:** all uploads resize to max long edge **1280px**, quality **~75**. Flutter (`image` package in an isolate + picker caps), web `upload-field` (canvas/`createImageBitmap` before presign), legacy Sharp path (`.resize({ fit: 'inside', withoutEnlargement: true })` + WebP q75).
- **Uniform crop ratios:** menu items **4:3**, kitchen cover **16:9**, logo **1:1**. Documents / national ID / deposit proofs / chat: **resize only** (no crop, no enhance).
- **Light enhance (Flutter food photos only):** mild brightness/contrast + slight sharpen; no hue/saturation shifts. Preview toggle «الصورة الأصلية / المحسّنة» before upload. Web skips enhance (resize+crop only).
- **Watermark at display time only** (not burned into R2): Flutter `WatermarkedNetworkImage` + web `WatermarkedImage` — small semi-transparent «تكّة» + kitchen name in a corner over menu/cover images.
- **Admin settings** (singleton `ImageDisplaySettings`, `/dashboard/admin/image-settings`): `watermarkEnabled` (default true), `enhancementEnabled` (default true), `watermarkPosition` (`bottomLeft` default). Public: `GET /api/discovery/image-settings`.

---

## 7. Decisions (especially 2026-11-18 and 2026-11-19)

- Database is on **Neon**, not Render. Render is only for app hosting / URLs.
- Stay on the **old Render account**. New-account migration is postponed until a working card is available.
- **Delivery / courier** will be built **inside Takka**, not as a separate prototype. Implementation has **not** started. Decisions as of 19 Nov 2026:
  - Couriers are freelance **«مندوب تكّة»**: the kitchen requests a courier when the food is ready, and the nearest courier accepts.
  - The courier is a **role inside the same Takka Flutter app** (one Play app with customer, kitchen, and courier roles), built from scratch. It is not a separate app, not a mobile web page, and not the old prototype.
  - Fee is based on **road distance** from the kitchen location to the client location, using a free routing service such as **OSRM** (not a straight-line distance, and not Google Maps for v1).
  - Starting per-km tiers (all editable in the admin dashboard): **10 EGP/km for 0–3 km**, **7 EGP/km for 3–6 km**, **5 EGP/km for 6–10 km**, and **3.5 EGP/km beyond 10 km** as the floor.
  - **Customer self-pickup** stays a core option.
  - Still open: whether tracking is a **live map** of the courier or **order-status stages** only (accepted, preparing, out, delivered). Stages are suggested for v1.
- **Delivery update (1 Dec 2026):** still one app and an in-app courier role. Couriers will also carry a new Obour pickup-and-drop service «سِكّة» (renamed from «وصّلّي حاجة» on 2 Dec 2026; no buy-on-behalf in v1). Takka food orders are prioritized **on the server**. Packaging and contents of errand shipments are the customer's responsibility; the courier may inspect before packing. Cash, valuables, and illegal items are prohibited. **Build this after the 29 Dec 2026 launch.** Full decision: §7.10 and `docs/wasselli-7aga-spec.md`.
- **Standing rule:** any configurable value (prices, tiers, limits, feature flags, copy that may change) must live in the **admin dashboard**, never hardcoded.
- Media is on **Cloudflare R2**. PR #7 and PR #8 are merged. Image migration of existing test files is done. Keep `UPLOADTHING_TOKEN` until a few new uploads are tested.
- Clerk sessions: **365 days**, no inactivity timeout (done 2026-11-18).
- `prisma db push` runs only on **TAKKA-admin** (done 2026-11-18).
- Join language: “انضمامك مجاني تمامًا، من غير أي رسوم أو اشتراك” — do not promise it stays free forever.
- Nothing is posted or sent (Facebook, WhatsApp, or anywhere) without the owner's explicit approval each time.
- APKs are delivered as Google Drive links, not WhatsApp.
- Temporary package rename from `com.example` is done; current id is `com.takka.app`.
- Confirmation codes stay on email for now.
- Domain purchase is pending the owner (candidates `takkaeg.com` or `takkafood.com`, about $12/year; see §7.8). The owner buys it; agents must not pay.
- Kitchen optional signup papers (logo / ID / InstaPay) are intentionally optional at first.
- Demo kitchens: one per neighborhood, three full items each, look real to users, flagged `isDemo` internally.
- Cursor cloud agents must use the Auto model only. If Auto is unavailable, do not fall back to another model — stop and tell the owner. Give a usage estimate and get approval before any heavy work. Prefer small single-purpose PRs (see §9).
- Merges need the owner's approval. Do not merge PRs yourself.
- **Deposits are not a conflict with the 22 Nov 2026 competitor notes.** Takka already records transfer deposits on `DepositProof`. In those notes, «cash outside the app» means delivery/courier money only, not the deposit. See `docs/replica/summary.md`.

Older product decisions and marketing rules are in the launch log (see §11) and the root planning markdown files.

---

## 7.1 Kitchen availability, acceptance timeout, and suspension (DECIDED 2026-11-22)

Decided and in this PR (do not treat it as an open proposal). Values below are the seeded defaults. After the first read they live in `KitchenOrderPolicy` (id `default`) and are edited at `/dashboard/admin/kitchen-policy`. Do not hardcode replacements in app code.

- `AvailabilityStatus`: `OPEN`, `BUSY`, `CLOSED`. The kitchen app (web dashboard and Flutter) has an Open / Busy / Closed selector. **Busy does not expire**; the kitchen changes it manually.
- Customers see Busy kitchens labelled مشغول and cannot order. Closed kitchens cannot be ordered from either. Discovery still lists Open and Busy (and a suspended kitchen, shown as Busy). Closed stays off the browse list. Order creation rejects Busy, Closed, and suspended kitchens on the server.
- If a kitchen does not accept or explicitly reject a new order within **10 minutes**, the order is auto-cancelled as `CANCELLED_BEFORE_DEPOSIT` with `cancelReason = KITCHEN_NO_RESPONSE`. The customer notification and order screen use the saved message, default: «المطبخ غير جاهز لاستقبال طلبك الآن، حاول في وقت لاحق». An explicit kitchen reject is `REJECTED_BY_KITCHEN` plus a stored `kitchenRejectReason` and does **not** count. Customer cancels do not count.
- Only no-response auto-cancels count. Suspend on either rolling window: **3 in 24 hours (level 1)** or **20 in 90 days (level 2)**. If both are hit, level 2 wins. Busy/Closed kitchens receive no new orders, so nothing new counts while they stay in those states.
- **Level 1** notifies the kitchen with the saved text (default mentions the 3/24h case and tells them to use Busy, then tap «فهمت»). Tapping «فهمت» (or marking that warning read) lifts it. **Level 2** uses its own saved text (default says Takka will review and contact them). Reading it does **not** lift it. Only admin **إعادة التفعيل** lifts level 2. Both levels look **Busy** to customers, not Closed.
- Each suspension is a `KitchenSuspensionRecord` (level, reason, start, end, how it ended: kitchen «فهمت», admin reactivate and which user, or upgraded to level 2). `AdminAction` also logs `KITCHEN_SUSPENDED` / `KITCHEN_REACTIVATED`.
- Accept/reject writes durable `kitchenRespondedAt` and `kitchenResponse` so later status changes do not erase the decision. Admin audit: `/dashboard/admin/kitchen-performance` (sortable overview) and `/dashboard/admin/kitchens/[id]/audit` (date range, counts, acceptance rate, average response, ratings, complaints, suspension history).

**How the timeout runs on Render.** No extra service and no required env var. The sweep runs when a kitchen opens its profile or orders, when a customer opens orders, and when an order is created. Optional `GET` or `POST /api/cron/kitchen-acceptance` runs it too. If `CRON_SECRET` is set, that route requires header `x-cron-secret` or `Authorization: Bearer <secret>`. `GET /api/health` must stay a **DB-free** uptime ping (UptimeRobot uses it about every 5 minutes to keep the free web service awake). Do not hook the sweep to `/api/health` again: from 22 Nov 2026 that combination kept Neon compute awake and burned most of the free CU-hour allowance (see §7.11). TAKKA-admin still owns `prisma db push`; do not add it back to TAKKA-App. The schema change is additive for `db push`: new enum values are not used as column defaults in the same change, new order/kitchen columns are nullable, and `KitchenOrderPolicy` / `KitchenSuspensionRecord` are new tables.

---

## 7.2 Checkout quote, delivery geofence, and persistent cart (2026-11-22)

Decided and in this PR. Do not hardcode a replacement for the service-area numbers or the out-of-area sentence.

- **`POST /api/checkout/quote`** takes the same body as `POST /api/orders` (`kitchenId`, `deliveryType`, `customerAddressId`, delivery coordinates, `items[]` of `menuItemId`, `menuItemSizeId`, `quantity`). Each line may also send `expectedUnitPrice` and `expectedDepositAmount` for comparison only. Those fields are never the charged price. The quote uses `pricing.ts` and `selectDealUnitPrice` in `deals.ts` (the same choice as order creation, without decrementing flash or dish-of-the-day stock). Response: per-line `unitPrice`, `depositAmount`, `availability` (`available` / `unavailable` / `inactive`), `subtotal`, `deposit`, `changes[]`, and `kitchen` (`availabilityStatus` `OPEN` / `BUSY` / `CLOSED`, `suspended`, `orderable`). Busy, Closed, suspended, and unapproved kitchens are not orderable, and so is a cart with an unavailable or inactive line. A price or deposit change alone leaves `orderable` true; the client still must confirm again.
- **Confirm flow.** Flutter cart (`cart_screen.dart`, `CartStore`, `order_service.dart`) and the web cart (`web-cart-checkout.tsx`) call the quote before creating the order. If anything changed or the kitchen/location is not orderable, they show an Arabic dialog, update the cart from the quote, and require another confirm. Opening the cart also revalidates a restored cart (pickup quote, so a missing pin is not an error yet).
- **Service area.** New singleton table `ServiceArea` (id `default`): `label`, `centerLatitude`, `centerLongitude`, `radiusKm`, `outOfAreaMessage`. No column defaults. The first coordinate check seeds مدينة العبور at about `30.226988, 31.483791` with radius **10 km** (covers the city outline) and the Arabic rejection sentence. Edit at `/dashboard/admin/service-area`. Order create, the quote, and address save/update reject coordinates outside that circle with the saved sentence. Pickup skips the check. Missing delivery pins still use the existing “pin required” error.
- **Persistent app cart.** `CartStore` writes `takka_cart_v1` in `shared_preferences` and reloads it at startup. App version was not bumped. Web cart was already in `localStorage`.
- **Map pin.** The Flutter delivery picker marker drags (drag updates the pin; tap-to-move stays). The web Leaflet marker was already draggable.
- **Deploy.** TAKKA-admin’s `prisma db push` creates `ServiceArea`. Do not add `db push` to TAKKA-App.

---

## 7.3 Checkout/cart audit (read-only, 2026-11-22)

Read-only review of cart and checkout as they stood on 22 Nov 2026. PR #11 covers the pre-confirm quote, service-area geofence, draggable pin, and persistent cart (§7.2). The gaps below are **not in PR #11 and are not approved**.

**What exists today**

- The server recomputes prices from the live menu; it does not charge client-sent prices. Unavailable items are rejected.
- The app cart was in-memory (lost when the app closed) until PR #11; it is now persisted.
- There is no checkout session. The order is created directly with `POST /api/orders`.
- Saved addresses exist: a returning user picks one, a first-time user enters a new address (Obour district + details).
- The delivery fee is entered manually by the kitchen at accept, with no cap. It is not calculated automatically.
- The review screen shows subtotal + deposit only (no discount line — the discount is already in the item price; no delivery line or final total).

**Still open (not in PR #11, not approved)**

- `Idempotency-Key` on `POST /api/orders`, so a retry after a dropped response does not create a duplicate order.
- `customerAddressId` ownership check (the server does not verify the address belongs to the current customer).
- Duplicate `menuItemId` lines with different sizes are wrongly rejected.
- An invalid or inactive `menuItemSizeId` silently falls back to the base price.
- The 60% deposit cap is hardcoded; it should be admin-editable.
- Delivery-fee calculation by distance (with the delivery project).

## 7.4 Order history cursor pagination (2026-11-23)

`GET /api/orders/my` and `GET /api/kitchen/orders` accept optional `cursor` (order id) and `limit` (default 20, max 50). Response is always `{ orders, nextCursor, hasMore }` — the same `orders` key Flutter already reads, so old builds stay compatible; without `cursor`/`limit` a safety cap of 50 applies. Kitchen lists always include **all active** orders on the first page and paginate only completed/cancelled/rejected history. Helper: `admin/src/lib/order-cursor-pagination.ts`. Web `/dashboard/orders` and Flutter `my_orders_screen` / `kitchen_orders_screen` follow the same rule.


## 7.5 Mobile builds and location header (2026-11-24)

- PR #17 (`e25d662`) bumped the app to `1.0.1+3`; first APK with Sentry enabled via GitHub secret `SENTRY_DSN_APP` (run 45379336728).
- PR #18 (`d9da9f0`): delivery location header keeps the polygon/geofence district detection unchanged, then reverse-geocodes on device (`geocoding: ^4.0.0`, ~3 s timeout, locale ar/en) and shows `street (district)`, e.g. «بلبيس (الحي الثالث)». Failure or a manually picked district shows the district only. Helper: `takka_mobile/lib/core/location/street_label.dart` (unit tests in `test/street_label_test.dart`).
- PR #19 (`c4d59b1`) bumped to `1.0.1+4`; universal APK built (run 45387326433) and shared on Drive: https://drive.google.com/file/d/1MtMa8IemLFcJG62IABzdkblTHjp_l2mL/view?usp=drivesdk
- Pending owner check on device: the compact home feed, server search and cache from PR #16 (no `flutter analyze` was run on #13, #14, #16), and the new street label.

## 7.6 Observability and lean kitchen feed (PRs #15–#16, 2026-11-23)

- **PR #15** (merged `b392962`, 23 Nov 2026): minimal free-plan Sentry for the admin/API (`@sentry/nextjs`) and the Flutter app (`sentry_flutter`). No DSNs or auth tokens are committed. Env names, sample rates, and owner follow-ups: §5 Sentry.
- **PR #16** (merged `65d1aa0`, 23 Nov 2026): customer home/discovery no longer pulls every kitchen with up to 24 menu items for on-device filtering. New `GET /api/discovery/kitchens/feed` returns card-sized payloads with cursor pagination and server-side filters: `cityName` (default `مدينة العبور`), district (`regionId` / `regionName` / comma-separated `regionNames` for the adjacent cascade), `category` (FoodCategory slug), `q` (case-insensitive contains on kitchen and dish name/description), plus `cursor` and `limit` (default 20, max 50). Legacy `GET /api/discovery/kitchens` is unchanged for older APKs. Kitchen detail still returns the full available+approved menu.
- Cache: process-local TTL map (`TtlCache`), no Redis; default **enabled**, **60s** TTL (search pages use the same admin TTL when enabled). Admin: `/dashboard/admin/discovery-cache` (singleton `DiscoveryCacheSettings`: `cacheEnabled`, `ttlSeconds` 1–600). Saving clears the in-memory map. Checkout quote still validates availability, so a stale card cannot create a wrong order.
- Flutter home and browse use `/feed`, with search debounced ~400ms, infinite scroll via `nextCursor`, and district cascade (district → adjacent `regionNames` → city-wide). Card UI unchanged.
- Added indexes: `MenuItem` `[categoryId, isAvailable, approvalStatus]`, `OrderItem` `[menuItemId]` (most-ordered ranking).

## 7.7 Release upload keystore (2026-12-01)

The Google Play **upload** keystore was created on 1 Dec 2026 on Jojo's box. **Never commit the keystore file or its password, and never print the password.**

- Path (box only, not in git): `/workspace/takka-keys/takka-upload.jks`
- Alias: `takka-upload`
- Format: JKS, RSA 2048, valid to 2054
- Password is stored as secret env `TAKKA_KEYSTORE_PASSWORD` (name only here)
- SHA-1: `38:8E:90:22:EA:2A:37:9A:19:6D:1D:E3:CE:4D:6B:B0:59:02:06:37`
- SHA-256: `E4:40:DA:C5:30:02:7F:6D:EE:26:48:5F:C3:F8:23:93:34:DE:3D:11:A1:10:0D:7F:84:90:CF:8C:60:50:2C:98`

Use these fingerprints when registering the app with Firebase and Google Play. Previously distributed APKs (`1.0.1+4` and the 3 Dec debug-signed test build in §7.14) are still debug-signed. **A later release-signed APK will not install over those; uninstall the debug-signed app once, then install the signed one.**

**Backup (3 Dec 2026):** a copy of `takka-upload.jks` (the file only, not the password) was sent to the owner's WhatsApp self-chat («إنت») so they can store it in a private Drive folder. The password stays only as `TAKKA_KEYSTORE_PASSWORD` on the box and in the owner's own records — never in chat, git, or HANDOFF.

**How to build a signed APK or AAB** (never commit `key.properties` or the `.jks`):

1. On Jojo's box, create gitignored `takka_mobile/android/key.properties`:
   ```
   storeFile=/workspace/takka-keys/takka-upload.jks
   storePassword=...
   keyPassword=...   (same value)
   keyAlias=takka-upload
   ```
   Or set env vars `TAKKA_KEYSTORE_PATH`, `TAKKA_KEYSTORE_PASSWORD`, and `TAKKA_KEY_ALIAS=takka-upload` (optional `TAKKA_KEY_PASSWORD` if the key password ever differs). CI can keep using `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, and `KEY_PASSWORD`.
2. From `takka_mobile`, with `dart_defines.json` present: `bash scripts/build_release_apk.sh` for a sideload APK, or `bash scripts/build_release_aab.sh` for Play. Confirm the cert SHA-256 matches the fingerprint above.
3. If no keystore is configured, the release build still succeeds but is signed with the debug key and prints a clear warning.

See `docs/release-apk.md`. Next: owner stores the WhatsApp copy in private Drive; then Firebase / FCM and Play Console.

## 7.8 Launch roadmap (2026-12-01)

Target **public launch: Tuesday 29 Dec 2026**. Move quickly but do not skip Play testing or kitchen prep.

- **Google Play closed testing:** 12 testers for 14 consecutive days, starting about **8 Dec 2026** (required for new personal developer accounts before production).
- **Pilot:** 3–5 Obour kitchens, **15–21 Dec 2026**.
- **Launch budget** (owner pays; agents must not purchase): about **$37** total to go live — Google Play Console **$25 one-time** + domain about **$12/year**. Domain candidates: `takkaeg.com` or `takkafood.com` (purchase still pending). `info@` can use free forwarding (Porkbun or Cloudflare to Gmail, or Zoho's free plan). Firebase, FCM, Clerk, Neon, and Render stay on free tiers at launch. A later Render Starter (about $7/month; verify the price then) is only if traffic needs it. Optional paid Facebook ads and kitchen incentives are the owner's call and are not in the $37.
- Roadmap page: https://cursor.com/canvas/store-1ebaa6d4-19d8-49be-a924-367f175bf3f1/f098c760-a863-47d1-9608-8a0a94336bb0

Owner decisions still open: save the keystore backup from WhatsApp self-chat into a private Drive folder; choose the domain and whether the payment card works after the 18 Nov decline; open the Play account this week and on which email; name the 12 testers.

## 7.9 Checkout quote N+1 (PR #36, 3 Dec 2026, unmerged)

A read-only audit of `d82bfd7` found one real N+1 on a hot path: `priceLine` awaited `selectDealUnitPrice` for each unsized cart line, and each call re-ran `expireStaleFlashOffers` (two `updateMany`) plus a `flashOffer.findFirst`. Owner approved a small fix PR on 3 Dec 2026 (about 1–2% weekly usage). **[#36](https://github.com/mhelaltrailer-droid/TAKKA/pull/36) is open and not merged.**

- **What landed in this PR:** `expireStaleFlashOffers` runs once per quote, then all requested dishes (with flash-offer price and stock fields) load in one `findMany`. `selectDealFromOffers` and `priceLine` are in-memory and keep the same deal priority and prices (flash > dish of the day > regular). On order create, `claimDealUnitPrice` decrements stock using that already-chosen selection (per-line writes only; no per-line expire or re-query). No schema change.
- **Suspended / disabled kitchens:** still use existing fields (`suspendedAt`, `approvalStatus`, `availabilityStatus`). `evaluateKitchenForCheckout` (and therefore both `POST /api/checkout/quote` and `POST /api/orders`) refuses a kitchen that is unapproved, rejected, suspended, busy, or closed. A suspended kitchen is still shown as busy to the customer, as before. Existing browse filters were left unchanged (suspended kitchens can still appear in the feed as busy).
- **Endpoints:** `POST /api/checkout/quote` and `POST /api/orders`.
- Local audit notes (not in this repo): `/workspace/takka/n1-audit.md`.

## 7.10 Courier role and «سِكّة» (DECIDED 2026-12-01; renamed 2026-12-02)

Updates the 19 Nov 2026 delivery decisions in §7. **Do not start this build before the 29 Dec 2026 public launch.** Implementation still needs a usage estimate and owner approval, in small PRs.

Decided 1 Dec 2026:

- Still **one Play app** (تكّة). The courier is a **role inside the same app**, not a separate delivery app.
- Couriers carry **Takka food orders and** a new pickup-and-drop service **«سِكّة»** (renamed from «وصّلّي حاجة» on 2 Dec 2026) for non-food items within Obour (pickup at one map pin, drop at another). **No buy-on-behalf** in the first version (postponed).
- **Naming rule:** always write both names with diacritics — **تكّة** and **سِكّة** — so users pronounce them correctly and the names stick. Suggested slogan: «تكّة للأكل، وسِكّة لأي مشوار». Keep the file path `docs/wasselli-7aga-spec.md` so existing links keep working. **Applied to the user-visible app/admin strings on 2026-12-02** (display text only: Android label, login, app bars, watermark, push text, admin/web UI, emails, support messages; identifiers, URLs, slugs, package names and DB values are untouched). Needs a new APK/AAB to reach installed phones; admin changes ship with the next admin deploy. iOS `CFBundleDisplayName` is still «Takka Mobile» (no iOS release yet).
- **Takka food orders are prioritized on the server** (not on the courier's device): they are offered to nearby couriers alone for an admin-editable window (about 1–2 minutes) before other jobs; after a courier finishes a job, a waiting Takka order is offered first.
- **Cash stays outside the app.** The delivery fee uses the same road-distance per-km tiers as §7 (admin-editable). The price is frozen when the customer confirms.
- **Prohibited shipments:** cash, cheques, or bank cards; valuables (gold, jewelry, new phones or laptops, or anything above an admin cap); illegal items; dangerous goods (gas, petrol, flammables, chemicals); live animals; items over an admin size/weight cap.
- **Packaging and contents are the customer's responsibility.** The customer must accept a prohibited-items declaration before each job. The courier **may inspect the shipment before it is packed**, may refuse a suspicious or mismatched shipment without penalty (the customer pays a small cancel fee), and should photograph the parcel at pickup.
- Food-order liability (working rule): prep or packing problems are the kitchen's; problems after the courier collects are the courier's. The kitchen should photograph the sealed order before handover. For parcel jobs, the courier is responsible for care after pickup, up to an admin compensation cap, and must not open a packed shipment.
- Full spec: [`docs/wasselli-7aga-spec.md`](docs/wasselli-7aga-spec.md).
- **Implementation plan (2 Dec 2026):** [`docs/sekka-implementation-plan.md`](docs/sekka-implementation-plan.md) — screen changes, courier screens, Takka delivery flow, errands, the courier **referral network** (mandatory code, admin-editable cap default 10, full tree, admin upline view), ID gating (courier before first order; kitchen after 25 completed orders, admin-editable), and a prioritized PR order with usage estimates. Plan only: nothing built. Courier build stays flag-gated; lifting the «no build before 29 Dec» rule for the additive referral/signup/ID work needs the owner's approval.
- **Build started 2 Dec 2026 13:01 (owner approved)** and **squash-merged to `main` 13:22–13:25 Africa/Cairo (UTC+2):** #22 `22176ee` (private R2), #21 `b3c43d6` (diacritics), S1 #23 `838ff57` (schema + `SekkaPolicy`), S2 **#27** `6582e6f` (referral backend; original #24 closed automatically when the S1 branch was deleted after the squash, then rebased and reopened as #27 — no code lost), S3 #25 `d98d7a8` (admin screens), S4 #26 `33ef75c` (kitchen ID gate). Tip of `main` is `33ef75c`. `sekkaEnabled` and `courierSignupEnabled` default **off**. `COURIER_ID_HASH_PEPPER` is set on both Render services (same value; never print it). Courier signup does not change `User.role`. Courier document uploads and the app screens are now open as PRs #28 and #29 (see the next bullet). On rebase of S4, `GET /api/kitchen/profile` keeps #22's `toClientDocumentUrl` mapping and also returns `idGate`. **Deploy status (checked ~13:41):** `/api/health` was HTTP 200 JSON `{status:ok}` on both https://takka-admin.onrender.com and https://takka-app.onrender.com; the sign-in and app home pages now show **تكّة** with the shadda, so at least #21 is live. The Render API key in the environment belongs to the empty new “Takka's workspace” and returns 404 for the old service IDs, so deploy logs could not be read from here — confirm in the Render dashboard that the latest deploy on both services is `33ef75c`. A Neon table check timed out (compute may have been asleep). If an admin build fails with the Cairo `next/font` cache error, redeploy with `clearCache=true`. Do not run `migrate-public-id-docs.ts` yet.

- **Courier documents and app screens (2 Dec 2026, owner approved; PRs open, NOT merged, nothing deployed):**
  - **Merged 2 Dec 2026 ~14:20 Africa/Cairo (UTC+2), squash, owner approved:** #28 `a23fa6a`, #29 `465732e`, #30 `b754614` (InstaPay `ipn.eg` link validation), #31 `9b25ca8` (abuse guards, §7.12). Nothing conflicted. Tests on `main` after the merges: admin `npm test` 176/176; `tsc` only the old `LayoutProps` error; ESLint has the same 6 older errors as before (not from these PRs).
  - **#28 (server only, no APK):** upload purpose `courierDocument` (private bucket, prefix `courier-documents/<appUserId>/`; presign needs an existing PENDING/ACCEPTED courier and ignores the client `entityId`; legacy multipart refuses it). `POST /api/courier/documents {documentType, fileUrl}` (one row per type, ownership of the key verified, re-upload resets to PENDING), `GET` lists own documents. `/api/courier/me` now returns `vehicleType`, `documents` and `readiness {canReceiveOrders, missingDocuments, blockedReason}`. Gate helper `courierReadiness()` in `admin/src/lib/courier-readiness.ts`: ACCEPTED + ID front + ID back + SELFIE, an admin-rejected photo counts as missing. **The future order/job flow must call it before offering or accepting a job.** Admin courier page shows images through the existing 5-minute signed-URL API and has approve/reject per photo. No schema change, no new env var.
  - **#29 (needs a new APK):** Flutter courier entry in both account screens (hidden unless `courierSignupEnabled`), signup with mandatory referral code, document capture (selfie = live front camera only; ID = camera first, gallery fallback), status screen, referral code card with copy + share sheet (`share_plus`), kitchen ID banner from `idGate`, Android `CAMERA` permission. Verified with `flutter analyze` and `flutter test` only; **no APK build or on-device camera test yet**.
  - Merge order is free (the app just shows an error until #28 is deployed). Turn on `courierSignupEnabled` in `/dashboard/admin/sekka-policy` only after #28 is deployed and the new APK is installed. Share text has no app download link yet (none exists); add it when there is a Play/APK link.

- **«سِكّة» delivery flow for Takka orders (owner decided + approved 2 Dec 2026 14:14; PRs #32 server/admin and #33 app, NOT merged):**
  - Payment: customer pays the deposit as today (existing ≤40% / kitchen-minimum logic unchanged; may pay in full) → kitchen prepares → kitchen taps «الحساب كله وصل، اطلب مندوب» = confirms the **FULL** order amount reached it → only then a `CourierJob` (OPEN) is created → a ready courier accepts (server `courierReadiness()` gate + max active jobs) → «استلمت» (order OUT_FOR_DELIVERY) → courier enters the customer's **4-digit delivery code** → order DELIVERED_BY_KITCHEN_OR_DRIVER, then the existing customer confirm. **Courier collects only the delivery fee.**
  - Privacy: customer sees courier name + phone + call button only while the courier holds the order (hidden after delivery/cancel); code hidden after delivery; courier never receives the code; courier sees customer phone/exact address only while holding the job. Open jobs show only areas + fee.
  - Code safety: wrong tries counted in the DB row, lock after N tries for M minutes (admin-editable, defaults 5 / 15 min) + memory flood guard. Admin dispute tools at `/dashboard/admin/couriers/jobs`: unlock code, close as delivered without code (note), cancel job (note); all logged.
  - Kitchen cannot press «خرج للتوصيل / تم التسليم» by hand while a courier job is active (API + web dashboard).
  - New admin-editable settings in «إعدادات سِكّة»: wrong-code tries, lock minutes, jobs per courier. Schema additive: `CourierJobStatus`, `CourierJob` (one per order), 3 `SekkaPolicy` columns with defaults (safe for `prisma db push` in the Render build).
  - Realtime: `order-<id>` `courier:updated`; public `sekka-jobs` channel `job:new`/`job:closed` (job id only). No polling.
  - Not built yet: customer-side choice of «سِكّة» at checkout (today the kitchen decides per order), courier live location, courier earnings/commission, errands (مشاوير). The delivery fee is still the one the kitchen sets when accepting the order.

Merged 2 Dec 2026: delivery flow server/admin PR #32 (`f781aa4`) and Flutter PR #33 (`c13577f`). Tests on `main` after the merge: admin 189/189, Flutter 50/50.

Decided 2 Dec 2026:

- **Courier mobile OTP is required for «سِكّة».** A courier must verify their mobile number with an OTP before they can work. This is an extra step after sign-in, not a replacement for it.
- **Current app reality:** Clerk authentication uses **email-code OTP only**. The phone number is entered on the profile and order screens but is **not SMS-verified** (SMS costs money; see §3 Auth). A typed number is not a verified number. Clerk is currently in **development** mode.
- **Customer phone OTP for «سِكّة» requesters is still an open question**, and is **recommended** (the courier calls and hands over a parcel). It is not decided, and it is not required for the 29 Dec food launch.
- Cheapest-path research (prices checked 2 Dec 2026, sources and a comparison table in the spec): for the first 3–5 couriers, **start with Firebase Phone Auth** (Egypt is supported; first 10 SMS/day are free, then **$0.12** per SMS to Egypt; Blaze/billing account required since Sep 2024; fits the planned FCM project; keep Clerk for login). If volume grows, a local Egyptian SMS gateway is usually cheaper per SMS after Sender ID registration. After WhatsApp Cloud API is set up, authentication templates are the cheapest per delivered message (**$0.0036** in Egypt at the first volume tier, unless Meta applies the **authentication-international** rate of **$0.0650**). Do not buy Clerk Pro ($25/mo) or Twilio (~$0.40/SMS to Egypt plus a $0.05 Verify fee) just for this OTP. Re-check prices and get a written quote before any spend. A usage estimate and owner approval are required before any implementation.

Still open (not blocking the 29 Dec launch): Takka's commission rate on errands and how it is collected; who pays compensation when fault is unclear; starting admin numbers (max parcel value, weight/size, wait time, cancel and return fees); **whether «سِكّة» customers must also verify their phone by OTP** (recommended, not decided).

---

## 7.11 Neon CU-hours and a DB-free health ping (2026-12-02)

On 29 Nov 2026 Neon emailed that the production compute (endpoint `ep-divine-art-ae4d79u9`, branch production, autoscaling 0.25–2 CU) had used about 80 of 100 free CU-hours, with zero real app users.

Root cause: UptimeRobot has kept TAKKA-App awake 24/7 since about 16 Nov 2026 (15:00 Africa/Cairo). From the 22 Nov deploy of PR #10, `GET /api/health` also ran `sweepOverdueKitchenOrders()` on every ~5-minute ping. Neon scale-to-zero needs about 5 minutes with no activity, so the database never slept. 0.25 CU × 24 h × ~13 days ≈ 80 CU-hours.

Fix (this PR): `/api/health` is a JSON-only ping again. The sweep stays on order and kitchen reads and on `/api/cron/kitchen-acceptance`. UptimeRobot can keep pinging `/api/health` so the Render free service stays up for the pilot; Neon can then scale to zero.

**Owner action in the Neon dashboard (agents must not change Neon settings):** set max CU to 0.25 (so a spike cannot bill at 8×) and confirm Scale to zero is on (default 5 minutes). If the health sweep were left in place, a new month's 100 CU-hours would burn at about 6 CU-h/day and run out around mid-month.

---


## 7.12 Abuse guards (PR #31, merged 2 Dec 2026)

In-process memory limits on the single Render instance (no Neon writes for counters; they reset on deploy/restart):

- **Order create:** 8 per 10 min per user, 20 per 10 min per IP; max 5 unconfirmed orders per customer (`PENDING_KITCHEN_APPROVAL`, `ACCEPTED_AWAITING_DEPOSIT`, `DEPOSIT_PROOF_SUBMITTED`); same order is replayed for 2 min when the client sends `Idempotency-Key` / `clientRequestId` or resubmits the same cart.
- **Checkout quote:** 40/min per user. **Chat:** 20 messages/min per user, 2000 characters max. **Uploads** (web + mobile, direct + presign): 30 per 10 min per user, 60 per 10 min per IP. **Kitchen view tracking:** 40/min per IP. **Issue reports:** 10/hour per user.
- **Email verification:** order create is refused only when Clerk explicitly marks the primary email unverified/expired/failed; missing data is not treated as failure.
- **Not yet:** these caps are code constants, **not admin-editable yet** (needs an additive settings row — follow-up). Flutter sends `Idempotency-Key` on order creation since the Tablya-improvements PR (§7.13). Sign-up floods stay with Clerk: turn on CAPTCHA / Attack Protection in the Clerk dashboard.

## 7.13 Tablya-inspired improvements (2 Dec 2026, one PR)

Source: `docs/competitor-screens-analysis.md` (own wording; no Tablya text or branding).

1. **Deposit screen shows how to pay.** `GET /api/orders/:id` returns `depositPayment` (`accountName`, `instapayHandle`, `instapayLink`) **only** while the order is `ACCEPTED_AWAITING_DEPOSIT` or `DEPOSIT_PROOF_SUBMITTED` (pure helper `lib/deposit-payment.ts`). The customer screen shows the exact `Order.depositAmount` (kitchen-set, ≤40% logic untouched), copy buttons for the amount/handle/link, and an open-link button. If the kitchen has no InstaPay data it says so and points to chat/phone. The raw proof-URL field and the upload flow are unchanged.
2. **Allergen hint:** helper text under the dish description. No schema field (a structured allergen field is a later option).
3. **«بلّغ تكّة» in the kitchen app:** every order card has a report button -> `POST /api/kitchen/orders/:id/issues` (same `OrderIssue` table and the same `issueUserLimiter` 10/hour as customer complaints), then WhatsApp opens with a ready message (the user taps send; nothing is sent automatically). Four new additive enum values `KITCHEN_SAFETY`, `KITCHEN_SUSPECT_ORDER`, `KITCHEN_DELAY`, `KITCHEN_OTHER`: they show in the admin issues list as «بلاغ من المطبخ: …» and are **excluded from the kitchen's own performance issue counts** (`lib/kitchen-performance-report.ts`). The customer endpoint rejects them.
4. **Lite food-safety pledge:** `Kitchen.foodSafetyPledgeAcceptedAt` / `foodSafetyPledgeVersion` (nullable). Admin-editable in `SekkaPolicy` (`/dashboard/admin/sekka-policy`): `foodSafetyPledgeRequired` (default **off**), `foodSafetyPledgeVersion` (default 1; raise it to ask everyone again) and `foodSafetyPledgeText` (empty = built-in default wording in `lib/food-safety-pledge.ts`). `GET /api/kitchen/profile` returns `foodSafetyPledge`; `POST /api/kitchen/pledge {version}` records acceptance. While off, the kitchen home shows an amber optional card; when the admin turns it on, kitchens that have not accepted the current version cannot accept new orders (API + web action, code `FOOD_SAFETY_PLEDGE_REQUIRED`). Admin sees acceptance date/version on the kitchen detail page.
5. **Idempotency-Key from Flutter:** `createOrder` sends `Idempotency-Key`. One key per checkout attempt (`checkout_idempotency.dart`): reused on retry/double tap, replaced when the cart/address/notes change or after success.

Also fixed: the admin «إعدادات سِكّة» form now saves the 3 delivery numbers added in PR #32 (the server action was not forwarding them, so saving failed validation).

Schema (additive, defaults, safe with `prisma db push` on deploy): 2 nullable `Kitchen` columns, 3 `SekkaPolicy` columns with defaults, 4 `OrderIssueType` enum values.

## 7.14 PR #34 merged + test APK (3 Dec 2026)

Owner approved squash-merge of #34 (Tablya-inspired improvements). Landed on `main` as `5ba217a` (full `5ba217a4b0d6125c664d1193c1d0cd7ceb030aa7`) at 09:54 Africa/Cairo.

A new universal Android test APK was built from that commit (Flutter 3.50.1, API `https://takka-app.onrender.com`, `com.takka.app`, version **1.0.1+4**, 46,261,815 bytes / 46.3 MB). Box path: `/workspace/takka/apk/takka-2026-12-03-5ba217a.apk` (folder `/workspace/takka/apk/`). It is signed with this machine's Android Debug keystore, which is **not** the same debug certificate as the previously distributed `1.0.1+4` Drive APK — uninstall the old app before installing this one. Server-side pieces (InstaPay validation, abuse guards, سِكّة delivery, Tablya APIs, additive schema) need the Render deploy of `5ba217a` to finish, including `prisma db push`. A Google Drive upload of this APK was not possible from the build session (Drive was not a connected upload target); the intended folder is «Takka - تكة» (`1zC1mpE5kYimT-3yZW-HANgCNGEB57Q3H`), the same folder as the launch log and earlier APKs.

## 7.15 FCM push notifications — finish (3 Dec 2026, owner approved)

The scaffolding from PR #2 already existed (token endpoint, `DevicePushToken`, `firebase-admin` sender, Flutter service). This PR finishes it:

- **Server:** the service account is read from env **`TAKKA_FIREBASE_SERVICE_ACCOUNT_JSON`** (also `FIREBASE_SERVICE_ACCOUNT_JSON`, or the three `FIREBASE_*` vars). A value that is not `"type": "service_account"` (for example a pasted `google-services.json`) counts as not configured: one error line in the logs, no pushes, nothing crashes. The sender is split into `push-send.ts` (testable core) and `push.ts` (Prisma + firebase-admin wiring).
- **Loud kitchen alert:** a new order sends a high-priority push on its own Android channel `takka_kitchen_orders` (alarm audio usage, vibration, ~3 s alarm sound `res/raw/new_order.wav`). Everything else uses the normal `takka_alerts` channel. A channel's sound cannot change after creation, so change the channel id if the sound is ever replaced. A repeating alert with an admin-set duration is **not** built yet (§8.1).
- **Customer pushes:** every stored notification (accepted, rejected, status changes, cancelled, deposit, chat) already pushes to the customer's devices through `createNotification`.
- **Admin switches (new, `/dashboard/admin/push-settings`):** master on/off, kitchen new-order alert on/off, customer updates on/off. The page also shows whether the server key is usable. New additive table `PushSettings` (singleton row, created on first read), safe for `prisma db push`.
- **Courier pushes (سِكّة):** when a kitchen requests a courier and «سِكّة» is on, every courier who is accepted with the three required photos approved (up to 100) gets «توصيلة جديدة» (fee only, like the job board). A courier who holds a job that the admin cancels gets «اتلغت التوصيلة». Tapping opens the job board (`audience: courier`, `route: courier_jobs`). Couriers keep the CUSTOMER role, so the alert is marked by `pushKind: "courier_job"`. There is no admin "assign" action: couriers self-accept from the board, so there is no assigned-push. Own admin switch (`courierJobAlertsEnabled`).
- **Admin-editable vehicle types:** `SekkaPolicy.enabledVehicleTypes` (additive `String[]` column, default `motorcycle` + `bicycle`; `walking` and `car` stay in the code but are off until the admin ticks them at `/dashboard/admin/sekka-policy`). At least one must stay on. Signup validation (`VEHICLE_DISABLED`) and the Flutter picker only offer enabled types; `/api/courier/me` returns `vehicleTypes`. Existing couriers keep their saved type. Ids and Arabic labels live in `admin/src/lib/courier-vehicles.ts`.
- **Token endpoint logic** moved to `push-tokens.ts` (validation, per-user cap of 8, ownership-scoped delete) with unit tests.
- **`google-services.json`** stays out of git (gitignored). Local builds: `GOOGLE_SERVICES_JSON_FILE=/path/to/google-services.json bash takka_mobile/scripts/build_release_apk.sh` copies it in; CI uses the base64 secret `GOOGLE_SERVICES_JSON`. Without either, the APK builds with FCM off.
- **Owner steps:** on the Render service `takka-app` set `TAKKA_FIREBASE_SERVICE_ACCOUNT_JSON` (the full service-account JSON; never in chat or git) and redeploy. Install an APK built with the Firebase file; tokens register after sign-in (Android 13+ asks for notification permission).
- **Not yet verified on a real phone/server:** end-to-end delivery. A local check only confirmed the service account can obtain a Google OAuth token. No push was sent.

## 7.16 Guest-first start, role picker and «سيب رقمك» for couriers (3 Dec 2026, PRs #39 and #40, merged)

Owner decisions: the app opens as a **guest on the customer UI** with no questions; courier signup stays **closed** but «مندوب سِكّة» is a visible card that collects interest instead.

- **#39 (admin/API, merge first):** additive table `CourierInterest` (`name`, `phone` unique normalized, `vehicleType`, `area?`, `createdAt`, `contacted`). Public `POST /api/mobile/courier-interest` (validation, vehicle must be an admin-enabled type, rate limit 8/h per IP and 3/h per phone, honeypot, same success for a repeated phone) and public `GET /api/mobile/courier-policy` (`courierSignupEnabled`, `enabledVehicleTypes` + labels only). Admin page `/dashboard/admin/couriers/interest` («عايزين يشتغلوا مناديب»: list, counts, «اتكلّمنا معاه» toggle), linked from the couriers nav and the main admin page. Both public values remain edited at `/dashboard/admin/sekka-policy`.
- **#40 (Flutter, needs #39 deployed):** first open goes straight to `GuestBrowseShell` (`AuthFlowScreen` removed). The delivery header says «اختار الحي» and opens the admin-defined district picker once when GPS is outside Obour, denied or unclear; outside Obour it shows «لسه مش بنوصل لمنطقتك» and browsing stays open. Guest home has a welcome card with «تسجيل دخول» and «إنشاء حساب» side by side; the guest «register first» prompt has the same two buttons. Either one opens «هتستخدم تكّة إزاي؟» (عميل / مطبخ / مندوب سِكّة, «تقدر تغيّر اختيارك في أي وقت») and then Clerk sign-in or sign-up; the role is saved afterwards through the existing pending-role path and `/api/mobile/role`. The courier card shows «سِكّة جاية قريب 🛵» (name, Egyptian mobile, admin-enabled vehicle types, «سجّلني») while signup is closed, and goes to sign-in/up and then the existing courier hub when it is open. Courier accounts are customer accounts.
- **Merged:** #39 squash-merged 3 Dec 2026 15:15 Africa/Cairo as `d3ddc58`; #40 squash-merged 15:20 as `4acf6ac`. A release-signed APK **1.0.2+5** was built from `4acf6ac` (pubspec on git was still `1.0.1+4`; flags `--build-name 1.0.2 --build-number 5`). Latest signed APK is **1.0.3+6**, which also includes #41 — see §7.17.
- **Not verified on a real phone:** the first-open location prompt, the auto-opened picker, and the full sign-up path after the role picker (covered by unit/widget tests only).

## 7.17 Forgot-password generic reply (6 Dec 2026, PR #41, merged)

Forgot-password no longer reveals whether an email is registered: after submit the app always shows «لو الإيميل ده متسجّل عندنا، هيوصلك رمز تأكيد عليه خلال دقايق» and the code step; a wrong, expired, or unknown-account code shows «الرمز غلط أو انتهت صلاحيته». Clerk's English account-not-found snackbar is suppressed in this flow (sign-up «email already used» is unchanged).

- **Merged:** #41 squash-merged 6 Dec 2026 13:38 Africa/Cairo as `0891403`. Follow-up on `main` bumped `takka_mobile` from the on-git `1.0.1+4` (the uncommitted 1.0.2+5 APK) to **1.0.3+6**. Release-signed arm64 APK: `/workspace/takka/apk/takka-2026-12-06-reset-fix.apk`.

## 7.18 Pin map for delivery address and kitchen location (6 Dec 2026, PR #42, merged)

Tester in Nasr City (outside Obour) saw two contradicting messages and no map, so the address could not be fixed (server also rejected coords outside the service area). Now one shared flow:

- **Widget:** `core/location/pin_map_screen.dart` (`ObourPinMapScreen`, flutter_map + OpenStreetMap tiles, no API key) with a draggable pin (tap also moves it). `core/location/pin_zone.dart` holds the bounds check (reuses `detectObourDistrict` polygons, so admin-edited geofence applies), messages, and district start centre. `ObourLocationPicker` now shows «تحديد موقعي الحالي» and «اختار على الخريطة» (works without GPS/permission), then «✓ اتحدد الموقع» + «تعديل».
- **Behaviour:** GPS outside Obour → map opens on the chosen district (or Obour centre) with one message «إنت دلوقتي بره العبور. حرّك الدبوس على مكان التوصيل/مطبخك بالظبط». GPS inside → «اتأكد إن الدبوس على مكان … بالظبط، ولو مش مظبوط حرّكه». Confirm and Save are disabled while the pin is outside («لازم يكون العنوان/المطبخ جوه مدينة العبور»). The old «اختر الحي يدويًا…» line is gone. Moving the pin into another district updates the district dropdown.
- **Used in:** customer add-address (`addresses_screen.dart`), kitchen setup step 1, and the kitchen status screen (PENDING/APPROVED) where the owner can move the pin after registration.
- **Backend (small):** `PATCH /api/kitchen/profile` updates only `latitude`, `longitude` and the district (does not reset approval/availability, unlike POST). `POST` and `PATCH` now also reject coordinates outside the admin service area (same `storedCoordinatesError` as customer addresses) and reject missing coords.
- **Kitchen header fix:** the step title is now a fixed row under the progress bar instead of the first item of the scroll list.
- **Not changed:** the checkout screen's own pin picker (`delivery_location_picker_screen.dart`) still has no Obour check; the server still validates there.
- **Version:** `takka_mobile` 1.0.4+7. Tests: `test/location_pin_test.dart` (bounds, disabled confirm outside, messages, drag, picker flow); full `flutter test` 107/107.
- **Merged:** #42 squash-merged 7 Dec 2026 as `eb85a70` (`eb85a703ada298a565978e2aa7db2593234a59b1`).

## 7.19 Checkout payment breakdown and phone-hint removal (7 Dec 2026, PR #43, merged)

Small customer-checkout UI only (no APK, no business-rule change). The deposit cap stays 60%. The courier (the kitchen's own or سِكّة) never holds food money.

- Removed the helper under the registered phone: «يُجلب تلقائيًا من بيانات تسجيل حسابك في التطبيق.» The number is still loaded from the account; an optional alternate number is unchanged.
- Replaced the one-line note «العربون الآن · التوصيل بعد القبول · الباقي عند الاستلام» and the «إجمالي العربون» summary row with three clear rows before «إرسال الطلب»:
  - **عربون دلوقتي:** X جنيه — X is the `deposit` total from `POST /api/checkout/quote` when the cart still matches that quote; otherwise the sum of the quote-applied per-dish deposits already on the cart.
  - **التوصيل** (delivery only): «بيتحدد بعد ما المطبخ يقبل الطلب»
  - **الباقي:** Y جنيه (quote/cart subtotal − deposit). Pickup note: «تدفعه للمطبخ وإنت بتستلم، كاش أو تحويل». Delivery note: «بيتحوّل للمطبخ لما الأوردر يجهز».
- Flutter `CheckoutQuote` now parses the quote's `subtotal` and `deposit` fields (the API already returned them).
- Does not change address/map files from PR #42 (now §7.18, merged). This section is numbered §7.19 so it no longer clashes with #42.
- **Merged:** #43 squash-merged 7 Dec 2026 as `09a06a6` (`09a06a65c9e3e3c8f757982d120eada16da652cf`). Flutter UI + HANDOFF only; no APK and no Render deploy.

## 7.20 Social scheduling: Metricool (7 Dec 2026)

The owner chose **Metricool** to schedule posts on the official Facebook page, Instagram, and TikTok (free plan: one brand, up to 20 scheduled posts/month, 30-day analytics). It was picked because it has a connector the assistant can use directly (cheaper and safer than browser automation) and puts all three platforms in one place. Paid Starter (from $20/month) only if we outgrow 20 posts.

Fallback if the 20-post cap is hit: **Meta Business Suite** (free, unlimited scheduling for the Facebook page and Instagram).

Facebook group posts stay manual: no tool can publish inside Facebook groups. The group name is «ملتقى الأكل البيتي – مدينة العبور» (at launch: «ملتقى الأكل البيتي × تكّة»).

Flow: the owner creates the accounts on his phone and saves logins to the vault; then Metricool is connected and the 10-post calendar in `/workspace/takka/marketing/social-content-pack.md` is loaded as scheduled drafts. Nothing publishes without the owner's approval.

The 29 Dec launch post uses the slogan «أكلك على تكّة، وطلبك على سِكّة».

## 7.21 District seed/cache so Neon can sleep (15 Dec 2026)

Neon was staying awake with almost no real users. `ensureDefaultObourDistricts()` in `admin/src/lib/districts.ts` ran on every `listActiveObourDistricts()` call (via `/join-kitchen` and `GET /api/discovery/districts`): `createMany`, legacy merges, polygon `updateMany`, and sort-order sync. An old UptimeRobot monitor on `/join-kitchen` every 5 minutes kept that path hot 24/7 (~24 Region rows but tens of thousands of updates / seq scans).

**Code fix:** seed/sync runs at most once per server process (module-level promise; retries if it fails). Active district lists use a short in-memory TTL cache (~3 minutes via `TtlCache`); admin district create/update/delete calls `invalidateActiveObourDistrictsCache()`. Response shape unchanged. No schema change.

**Owner actions (agents must not change Neon settings):** (1) point UptimeRobot at `GET /api/health` on each Render service (DB-free JSON ping) — do **not** keep a monitor on `/join-kitchen` (that page still touches the DB on a cache miss / cold process); (2) in Neon, confirm Scale to zero is enabled — production still had `suspend_timeout_seconds: 0` on 15 Dec 2026, which alone prevents auto-suspend even after this code fix.

## 7.22 Hide courier / «سِكّة» for first Google Play build (15 Dec 2026)

Before the first Play submission, the Flutter app (`takka_mobile`) can compile-gate the courier role without deleting code.

- **Flag:** `AppConfig.courierEnabled` ← `const bool.fromEnvironment('TAKKA_COURIER_ENABLED', defaultValue: true)` in `lib/core/config/app_config.dart`. Sideload / existing APK builds keep the default **on**.
- **Play / AAB:** pass `--dart-define=TAKKA_COURIER_ENABLED=false`. `scripts/build_release_aab.ps1` forces that; `scripts/write_dart_defines.py` reads env `TAKKA_COURIER_ENABLED` (default `true`). Documented in `docs/release-apk.md`.
- **When false:** role-picker courier card, account «اشتغل مندوب…» tile, courier hub open-after-auth, order-tracking courier card, kitchen «اطلب مندوب سِكّة» / courier job box / cancel-courier actions, and courier push audience/route are hidden or ignored. No «سِكّة» copy in customer/kitchen UI.
- **Delivery while hidden:** reuse existing Prisma `DeliveryType` (`PICKUP` | `DELIVERY`) — already on checkout and APIs. Cart labels become «استلام من المطبخ» / «توصيل من المطبخ». Kitchen status flow (`OUT_FOR_DELIVERY` → `DELIVERED_BY_KITCHEN_OR_DRIVER`) does not depend on a courier when the flag is off. **No DB migration.**

## 8. Next steps

Do not start the heavy build items without the owner. Warn before any high-usage request. Give a usage-size estimate and wait for approval before writing delivery code. Future proposals that are not yet approved live in §8.1.

1. **Delivery / «سِكّة» (build only after the 29 Dec 2026 launch):** the in-app courier role, distance-based fees, self-pickup, server-side Takka priority, and the errand rules are decided (see §7 and §7.10; spec: `docs/wasselli-7aga-spec.md`). Still open: live map vs status stages (stages suggested for v1), commission collection, and unclear-fault compensation. Give a usage estimate and wait for approval before writing any of this code; prefer small sequential PRs.
2. **Cursor cloud Environment** for this repo.
3. **Facebook group** for Obour / kitchen recruitment (content only with owner approval; agents must not post).
4. **Release keystore — created 1 Dec 2026** (see §7.7 and `docs/release-apk.md`). Gradle release signing is wired (key.properties / `TAKKA_KEYSTORE_*` / CI `KEYSTORE_*`, debug fallback with a warning). A file-only backup went to the owner's WhatsApp self-chat on 3 Dec 2026 for private Drive storage; the password was not sent. The owner still needs to save that copy off the box. Current public/Drive APKs remain debug-signed until a signed APK is distributed. Installing a signed APK requires uninstalling the debug-signed app once.
5. **Custom domain + Clerk production** instance. Domain candidates `takkaeg.com` or `takkafood.com` are pending owner purchase (see §7.8). Also plan how kitchens that signed up on the Clerk development instance are preserved.
6. **Google Play** launch (customers). Play Console is $25 one-time. Closed testing: 12 testers for 14 consecutive days, starting about 8 Dec 2026, then target public listing 29 Dec 2026 (see §7.8 and §8.2). Owner still needs to open the account and name the testers.
7. Owner should fix or delete vault entry `5270388` (Takka admin login has the wrong password). Admin login currently works via Clerk email code.
8. Package «قِدرة الحي» (weekly menu, limited portions + cutoff, pickup windows, group cook) — discussion only, not implemented. If the owner writes that phrase, bring up the four proposals. Details are in the launch log.
9. Still open product questions: commission vs subscription, cancellation / deposit **refund** policy, hygiene requirements before activating a kitchen. Taking a deposit is not itself a conflict with the 22 Nov 2026 notes: Takka already stores `DepositProof` deposits, and «cash outside the app» in those notes means delivery/courier money only (`docs/replica/summary.md`).
10. Gmail 2-Step Verification / App Password for join-kitchen alert email was still locked as of 2026-11-16; do not assume SMTP is live.
11. Firebase project registration for `com.takka.app`, `google-services.json`, and `FIREBASE_SERVICE_ACCOUNT_JSON` on Render. FCM scaffolding is already in APK 1.0.1. The upload keystore and its SHA fingerprints now exist (§7.7). Approved in principle with the kitchen alert, but **still postponed** until the domain is bought and the Gradle signing-config PR is approved, then register the SHA fingerprints in Firebase (see §8.2). See `docs/fcm-setup.md` and `docs/release-apk.md`.
12. **Checkout quote N+1 fix** — [#36](https://github.com/mhelaltrailer-droid/TAKKA/pull/36) opened 3 Dec 2026, awaiting merge approval. See §7.9.

---

## 8.1 Future proposals (to be discussed, not approved)

These are **proposals**, not decisions. They do not override §7, §8, or §9. Agents must get the owner's approval before starting any phase, and must not start anything that touches production, secrets, or the schema without a fresh approval. Originally titled "Suggested roadmap (proposed 2026-11-19, not yet approved)".

**Phase 1: Unblock current work**

1. **R2 rollout — done (18 Nov 2026).** Env vars are on both services, PR #7 is merged (`6c7dd1c`), and the image migration finished (2 copied, 2 database links updated, 0 failed). Keep `UPLOADTHING_TOKEN` until a few new uploads have been tested (see §6).
2. **Real release keystore — created 1 Dec 2026** (see §7.7). Changing the signing key later forces kitchens to uninstall and reinstall, so future APKs should use this upload key after the Gradle signing-config PR is approved. Back the keystore up offsite (vault / Drive / the owner's computer); if it is lost, the app cannot be updated on Play. See `docs/release-apk.md`.
3. **Join-kitchen alerts without waiting on Gmail:** the Gmail App Password is still locked (§8 item 10). Use the Telegram or webhook option already documented in `admin/.env.example`, or another email provider.
4. **FCM push notifications** (§8 item 11): scaffolding is already in APK 1.0.1; what remains is the Firebase project, `google-services.json`, and Render vars so kitchens hear about new orders even when the app is closed. Pusher alone does not cover that. The upload keystore now exists (§7.7). Approved in principle with the repeating kitchen alert, but **still postponed** until the domain is bought and the signing-config PR is approved, then register the SHA fingerprints in Firebase (see §8.2). See `docs/fcm-setup.md`.

**Phase 2: Product decisions before the first real order**

- Commission vs subscription. One option is a free period first, then pick the number after seeing real order volume.
- Cancellation and deposit refund policy, written clearly. This is the first thing likely to cause a dispute.
- Hygiene requirements before activating a kitchen (short checklist: kitchen photos, health certificate if available, consent to a visit).

**Phase 3: Limited pilot**

- Start with **3–5 kitchens in one neighborhood**, not 20 at once. Current plan: Obour pilot **15–21 Dec 2026**, then public launch 29 Dec 2026 (see §7.8).
- Test the full cycle end to end: order → deposit → preparation → pickup → review. Until the courier role ships, customers self-pick up or the kitchen delivers in its own way.
- Run `npm run seed:demo:remove` before any real customer enters (see `docs/demo-data.md`).
- Collect what blocked each kitchen in the app and fix it before expanding.

**Phase 4: Prepare the customer launch**

- Clerk production instance (needs the custom domain; see §8 item 5).
- Privacy policy and terms of use (Google Play requires them).
- Play Console registration ($25 one-time). New personal accounts need closed testing with **12 testers for 14 consecutive days** before a public listing. Current plan: start that test about 8 Dec 2026, public listing 29 Dec 2026 (see §7.8).
- Error monitoring on web and mobile — **Sentry wiring landed** (see §5 Sentry). Owner still needs GitHub secret `SENTRY_DSN_APP` for the APK; web uses Render `Sentry_key`.
- Move off the Render free plan before real customers arrive. UptimeRobot keeps the services awake, but free instance hours are shared per workspace and may run out. Acceptable for the pilot, not for launch. At least TAKKA-App should move to Render Starter. Needs a working payment card (§4, §8.2).

**Phase 5: Growth**

- **Delivery / courier inside Takka, including «سِكّة»** — design is decided in §7 and §7.10 (`docs/wasselli-7aga-spec.md`). Implementation has not started and should wait until **after the 29 Dec 2026 launch**. It still needs a usage-size estimate and owner approval before any build, in small PRs. Remaining product questions: live map vs status stages (stages suggested for v1), commission collection, and unclear-fault compensation.
- **WhatsApp AI customer-support agent** — design only (2 Dec 2026). Post-launch. Recommended path: in-house Cloud API + an admin-editable knowledge base, not a paid inbox platform. Spec: `docs/whatsapp-ai-agent-spec.md`. Do not start any build without a usage estimate and owner approval; keep PRs small. Do not message on WhatsApp without a fresh explicit approval.
- «قِدرة الحي» package, once the core flow is proven.
- Online payment if volume grows.

**Parallel technical hygiene (small, one PR each)**

- Add a root `README.md` (the repo is public for kitchen recruitment).
- Add a GitHub Action that runs lint and build on every PR. The only existing workflow is `release-apk.yml`.
- Copy the launch log into `docs/` so a new agent can read it without Drive access (see §11).
- Enable regular Neon backups, not only before the R2 migration (the one-time R2 migration is already done).
- Consider whether the public repo should expose the Cloudflare account ID and public bucket URL in §6 (not secrets, but they could be removed if the repo stays public).

**Order acceptance timeout** was decided on 2026-11-22 and moved out of this proposal list into §7.1 (in PR).

**Additional proposals (added 2026-11-19, also not approved)**

Technical:

- **Replace `prisma db push` with `prisma migrate` for production.** Today every TAKKA-admin deploy runs `db push` against the live Neon database. That is fine early on, but once real data exists a schema change can silently drop a column or table, and there is no migration history. Move to `prisma migrate` with `migrate deploy` in the build **before the first real customer**. This is a schema/build change, so it needs explicit owner approval (§9), and the TAKKA-App build must still never run `db push` or any migration (§4).
- **Do not rely on the `r2.dev` public URL for production.** Cloudflare treats `r2.dev` as a development endpoint and may rate-limit it. Plan to attach the bucket to a custom domain, which is one more reason to buy the domain (§8 item 5). Check Cloudflare's current docs before deciding.
- **Enable repository protection** (the repo is public): GitHub secret scanning with push protection, and Dependabot security updates. Owner action in the repo settings.
- **Add a staging environment.** Neon supports database **branches**, so schema changes can be rehearsed on a branch copy before touching production. Needs owner approval before creating any new Neon resources.

Product / operations:

- **Deposit proof verification.** Deposits are paid by transfer and confirmed through `DepositProof` images, so fake or reused screenshots are possible. Require the kitchen to confirm receipt manually before the order starts, and flag an image that was already uploaded for another order. Needs a dedicated PR.
- **Solve the cold start (kitchens vs customers).** Kitchens with no customers lose interest quickly. Before launch, collect a waitlist of Obour customers (Facebook group, a simple form) and have each kitchen bring its first customers from people it already knows. Give each kitchen its own **link and QR code** for its page to share. Agents must not post or send anything without approval (§9).
- **Kitchen onboarding and support.** Most home kitchens are not tech-savvy, and a bad first experience can make them leave. Plan a short Arabic video (about 2 minutes) showing how to receive an order, a clear WhatsApp support number (`SUPPORT_WHATSAPP_NUMBER`), and weekly follow-up during the first month.

Metrics:

- **Track four numbers from day one:** active kitchens, orders per kitchen per week, repeat-customer rate, and average time to accept an order. Add an analytics tool (for example Firebase Analytics or PostHog) rather than guessing. Check privacy implications before collecting customer data.

Timing:

- **Ramadan 2027 is an opportunity.** It is expected to start around early to mid February 2027 (confirm the exact date), and demand for homemade food typically rises during it. If the pilot (Phase 3) finishes a few weeks earlier, Takka can enter the season with real experience. Treat this as a target to plan toward, not a commitment.

Legal:

- **Check legal requirements before public launch.** Selling home-cooked food in Egypt may require a license or registration (for example with the food safety authority or the local district office), and customer phone numbers and addresses fall under Egypt's personal data protection law. The owner should confirm with a lawyer or the relevant authority. Agents must not present anything in the app, marketing, or join copy as legal compliance advice.

**Operations and product proposals, round 2 (added 2026-11-19, also not approved)**

These concern how kitchens and customers work together inside the app. None of them may be started without the owner's approval, and each should be its own PR (§9).

Delivery (discussion points only; they must not conflict with the §7 decisions):

The following are already **decided** in §7 and §7.10 and are not open proposals: freelance «مندوب تكّة» couriers (the kitchen requests a courier when the food is ready; the nearest courier accepts); courier as a role inside the same Takka Flutter app (one Play app — not a separate app, not a mobile web page, and not the old prototype); couriers also carry «سِكّة» pickup-and-drop jobs in Obour, with server-side priority for Takka food orders; no buy-on-behalf in v1; fee by road distance (OSRM, admin-editable tiers in §7); cash outside the app; customer self-pickup remains a core option; packaging and contents of errand shipments are the customer's responsibility, and the courier may inspect before packing. Implementation has not started and waits until after the 29 Dec 2026 launch. Still open: live map vs status stages (stages suggested for v1); commission collection; unclear-fault compensation.

Remaining discussion points:

- **Pickup** stays a core option and can be used in the pilot (`DeliveryType` already exists in §3) even before the courier flow is built.
- **Operational responsibility (working rule, some cases still open):** for food, prep/packing problems are the kitchen's, and problems after the courier collects are the courier's. For «سِكّة», packaging and contents are the customer's; the courier is responsible for care after pickup, up to an admin cap. Still open: who pays when fault is unclear. Write the final wording into kitchen and courier terms before any delivery code ships (see §7.10).

One account with multiple roles (proposal, needs a decision before the user base grows):

- Many people in Obour will be both a customer and a kitchen. Prefer **one account that can hold both roles** over two separate logins (two emails, two confirmations, duplicate-person confusion).
- **Apply to become a kitchen from inside the customer account** and pass the normal approval review. The person stays a customer until the kitchen is approved.
- Add a clear **switch between customer mode and kitchen mode**, each with its own screens and notifications.
- **A kitchen must not be able to order from itself** (prevents fake reviews).
- If a kitchen is suspended or deleted, the customer account and its order history stay intact.
- **Verify first:** check in `admin/prisma/schema.prisma` how `UserRole` and `Kitchen` relate to `User`. If role is a single value on the user, this needs a schema change, which requires owner approval (§9). Doing it early is cheaper than after many real users exist.

For kitchens:

- **Loud, repeating sound alert** for new orders. Home kitchens are busy, and a missed order damages trust. Approved in principle with FCM (admin on/off and repeat duration), but **still postponed** until the domain is bought and the signing-config PR is approved (see §8.2).
- **Open/Busy/Closed — done (PR #10, see §7.1).** Working hours are still open.
- **Preparation time per item** does not exist. A **daily cap** exists only as `dishOfTheDayQty` for dish of the day, not for regular items or for a kitchen-wide daily order cap. Discuss with «قِدرة الحي».
- **Quick-reply buttons** in order chat (for example "ready", "running 15 minutes late").

For customers:

- **Reorder in one tap** is already shipped in APK 1.0.1 as «اطلب تاني». **Favorites** are still a proposal.
- **Scheduled orders** ("tomorrow at 2 PM"), which fit homemade food well.
- **Item details:** ingredients, allergens, portion size.
- **Reviews only after a completed order**, with the kitchen able to reply.

Trust and payment:

- **Delivery/pickup confirmation code** (for example 4 digits) instead of a plain "done" tap, to reduce disputes.
- **Selective deposits:** require a deposit for large orders, scheduled orders, or new customers, and allow cash on pickup for small orders. A deposit on every order may make customers leave. This depends on the open cancellation/deposit policy in §8 item 9.
- **No-show tracking:** after repeated no-shows, require a deposit from that customer.
- **A stated time limit for resolving complaints** (for example 24 hours) and a written refund policy. The complaint flow itself is already in APK 1.0.1.

Suggested priority if only five are chosen: (1) sound alert plus working hours, (2) delivery confirmation code, (3) selective deposits, (4) one account with multiple roles, (5) scheduled orders.

---

## 8.2 Deferred decisions and paid-launch notes (2026-11-22)

**FCM and the kitchen alert — built in §7.15 (owner approved 3 Dec).** Earlier note:  FCM push plus a loud, repeating kitchen alert for new orders (admin on/off and repeat duration) is approved in principle. The upload keystore now exists (§7.7), but this is **still postponed** until the domain is bought and the Gradle signing-config PR is approved, then the SHA fingerprints can be registered in Firebase. Do not start this build until then.

**In-app update — discussed, not approved.** Proposed shape: a new-version banner, an update button that opens a direct APK link (GitHub Releases or R2; a Drive link is not suitable), and an admin-controlled forced update with a kill switch. Remove the self-download path when moving to Play Store (Play will not allow the app to install its own APK). This depends on the release keystore and is **not approved**.

**Paid services before public launch** (estimates — verify current prices before paying; needs a working payment card, see §4):

- **Render Starter** for TAKKA-App at least (about $7 per service per month). UptimeRobot already keeps the services awake, but free instance hours are shared per workspace and may run out mid-month. Fine for the pilot, not for public launch.
- **Google Play Console:** $25 one-time. New personal accounts need closed testing with 12 testers for 14 consecutive days before a public listing (plan: start about 8 Dec 2026; see §7.8).
- **Domain** (about $12 per year for `takkaeg.com` or `takkafood.com`; verify the live price before paying). Needed for Clerk production, `info@`, and a production R2 hostname. Owner buys; purchase still pending.

Free tiers are enough at first for Clerk, Cloudflare R2, Pusher, FCM, and Sentry. Neon paid (about $19/month) is optional, for longer backups.

---

## 9. Rules for agents

- **Never commit secrets** or `.env` files with real values. Never print `DATABASE_URL`, API keys, or vault contents.
- **One PR per task.** Keep diffs focused.
- **Do not merge** any PR without explicit owner approval.
- **No schema changes** (`prisma` models, migrations, `db push` against production) without owner approval.
- **Configurable values belong in the admin dashboard**, never hardcoded in source.
- Do not run further production media migrations without approval. Dry-run / preview first.
- Do not open WhatsApp, post to Facebook, email third parties, or publish anything without a fresh explicit approval naming the destination and the text.
- Do not put `prisma db push` back into the TAKKA-App build command.
- Cursor cloud agents must use the Auto model only. If Auto is unavailable, do not fall back — stop and tell the owner. Give a usage estimate and get approval before any heavy work. Prefer small single-purpose PRs (PR #11 used about 8% of weekly usage).
- Deliver APKs as Drive links when asked.

---

## 10. Useful links and docs

- Competitor notes summary (22 Nov 2026): `docs/replica/summary.md`
- Kitchen order policy and audit (decided 22 Nov 2026, in PR): §7.1
- Checkout quote / geofence / cart (in PR #11): §7.2; read-only audit and remaining gaps: §7.3
- Order history cursor pagination (PR #13): §7.4
- Image compression, enhancement, and display watermark (PR #14): see “Images: compression, crop, enhance, watermark” under stack/models notes
- Sentry observability (PR #15): §5 Sentry and §7.6
- Lean paginated kitchen feed (PR #16): §7.6
- Mobile builds and street label (PRs #17–#19): §7.5
- Release upload keystore (1 Dec 2026): §7.7
- Launch roadmap and budget (target 29 Dec 2026): §7.8
- Checkout quote N+1 (PR #36, 3 Dec 2026, unmerged): §7.9
- Courier role and «سِكّة» (renamed 2 Dec 2026 from «وصّلّي حاجة»): §7.10 and `docs/wasselli-7aga-spec.md`
- Social scheduling (Metricool, 7 Dec 2026) and Facebook group «ملتقى الأكل البيتي – مدينة العبور»: §7.20
- Checkout payment breakdown and phone-hint removal (PR #43, merged `09a06a6`): §7.19
- Pin map for address and kitchen location (PR #42, merged `eb85a70`): §7.18
- Competitor screenshots analysis, Tablya (2 Dec 2026, ideas ranked, quick wins, clean-room note): `docs/competitor-screens-analysis.md`
- WhatsApp AI support agent (2 Dec 2026, post-launch plan): `docs/whatsapp-ai-agent-spec.md`
- Deferred FCM/alert, in-app update, and paid-launch notes (22 Nov 2026, updated 1 Dec): §8.2
- Clerk sessions: `docs/clerk-session.md`
- Demo data: `docs/demo-data.md`
- FCM: `docs/fcm-setup.md`
- Release APK / keystore / Play: `docs/release-apk.md`
- Env names: `admin/.env.example`
- Private verification documents (PR #22, merged `22176ee`): §6 “Private verification documents”
- R2 switch PR (merged, `6c7dd1c`): https://github.com/mhelaltrailer-droid/TAKKA/pull/7
- Initial HANDOFF PR (merged, `07fb862`): https://github.com/mhelaltrailer-droid/TAKKA/pull/8
- Previously distributed APK (`1.0.1+4` universal, pre-#34): https://drive.google.com/file/d/1MtMa8IemLFcJG62IABzdkblTHjp_l2mL/view?usp=drivesdk
- 3 Dec 2026 test APK from `5ba217a` (box; Drive upload pending): `/workspace/takka/apk/takka-2026-12-03-5ba217a.apk` — see §7.14
- Launch roadmap page: https://cursor.com/canvas/store-1ebaa6d4-19d8-49be-a924-367f175bf3f1/f098c760-a863-47d1-9608-8a0a94336bb0

---

## 11. Launch log

A running Arabic launch log (plan, decisions, completed steps) is in `docs/takka-launch-log.md` (public redacted copy). Unredacted copies remain outside the published tree:

- Local copy used by the owner's assistant: `/workspace/takka/takka-launch-log.md`
- Google Drive copy (keep in sync when the log changes): file id `1n1hcJxYkyx53ZMYbZ6VSFXgietoLd84_`

Related Drive docs (skim, do not treat as source of truth for code): marketing plan `1B34IbiA4jAPTS70fOfxhSNudeeMGy9O8`, delivery notes `1iPi5F1cMy4C48GSSRrFWfmd5Qy7wL9Ru`.
