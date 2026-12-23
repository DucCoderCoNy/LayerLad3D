# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Làm việc với người dùng

Người dùng không biết lập trình, luôn giải thích bằng tiếng Việt dễ hiểu và hỏi trước khi sửa.

Sau mỗi lần sửa xong và người dùng xác nhận OK, hãy commit với mô tả bằng tiếng Việt rồi push lên nhánh `main` trên GitHub (remote `origin`). Sau đó báo người dùng khoảng bao lâu nữa thì web online cập nhật.
- Chỉ commit + push khi người dùng đã xác nhận OK cho lần sửa đó; chưa xác nhận thì không push.
- Không commit thư mục `.vscode/` và file `.env`.
- Web được deploy tự động từ GitHub (có `vercel.json`, `netlify.toml` và `wrangler.jsonc` cho Vercel/Netlify/Cloudflare): thường mất khoảng 1–3 phút sau khi push thì web online cập nhật. Nếu sau khoảng 5 phút vẫn chưa thấy thay đổi, nhắc người dùng tải lại trang (Ctrl + F5) hoặc kiểm tra trang quản lý deploy của Vercel/Netlify.

## Project

LayerLab 3D: a Vietnamese 3D-printing shop website (customer storefront) plus a workshop management back office at `/admin` (orders, print queue, printers, filament stock, finance). React 18 + Vite 5 + Tailwind 3 + react-router 6, with Supabase as an optional backend. Plain JavaScript/JSX, no TypeScript. All UI text, code comments, README and SQL comments are in **Vietnamese**. Keep new UI strings and comments in Vietnamese.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # runs scripts/gen-sitemap.mjs (writes public/sitemap.xml + robots.txt), then vite build
npm run preview
npm run sitemap   # sitemap only; uses SITE_URL, plus Supabase products/posts if env is set
```

There is no test suite, linter or formatter configured. To check a change, run `npm run build`, or run `npm run dev` and use the app. `scripts/postbuild-og.mjs` (replaces `__SITE_URL__` in `dist/index.html`) exists but is **not** wired into `package.json`.

## Two runtime modes (important)

The mode is chosen at build time by env vars (`.env`, template in `.env.example`):

- **Local/demo mode** (no `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`): all data lives in `localStorage` under the `ll3d:` prefix. Fake auth uses the `users` collection. Default admin is `admin@layerlab3d.vn` / `admin123`. A production build without Supabase locks `/admin` unless `VITE_ALLOW_DEMO=true` (see `src/pages/admin/AdminLayout.jsx`).
- **Server mode** (Supabase configured): data is stored in the single `public.records` table, Supabase Auth is used, roles come from `profiles.role` (plus `profiles.perms` for staff), and changes from other devices arrive by realtime sync.

Any feature must work in both modes. Code typically branches on `supa` (null in local mode).

## Data layer: `src/lib/store.js`

This is the core of the app. Read it before touching data.

- Every entity is a named **collection** defined in `SEED` (`products`, `orders`, `wo`/`ws`/`wc` = workshop orders/stock/cash, `wset`, `settings`, `printers`, `wmove`, `customers`, …). To add a new kind of data, add a key to `SEED`. No new table or SQL is needed.
- API: `const [items, setItems] = useStore('key')` (built on `useSyncExternalStore`). Outside React, use `getStore(k)` / `write(k, v)`. Use `uid(prefix)` for ids.
- Collections are arrays of objects with `id`, except those in `OBJ` (`settings`, `wset`), which are single objects stored with id `'main'`. `DESC` collections are ordered newest first.
- In server mode, `write` updates the cache right away, then `persist` diffs old and new arrays by `id`/JSON and sends insert/update/delete on `records` (`collection`, `id`, `data` jsonb, `owner`). The owner is set from `item.userId`. If persisting fails, it shows an alert and reloads the collection from the server.
- Role-scoped loading: anonymous users load only `PUBLIC_KEYS`, customers also load their own `orders`/`requests`, and admins load everything. RLS in `supabase/schema.sql` enforces the same rules on the server.
- Orders from customers go through `placeOrder()`, which calls the `place_order` RPC in server mode. **The server recomputes prices and decrements stock.** Order lookup by guests uses the `track_phone` RPC (phone only, returns up to 20 orders with name/phone/address masked; `010_variants_track_phone.sql`). Products may have `variants` `[{ id, name, price, stock, image }]` with their own price and stock: cart items carry `variant`/`vname`, and `place_order` (redefined in 010) prices and decrements the chosen variant. Custom items (`cfg-*`) are no longer sold and are rejected. Never trust client-side prices in server-side logic. Customers cannot update `profiles` directly (RLS is admin-only): the account page (`Account.jsx`, tabs via `?tab=`) saves name/phone, the address book `addresses` and `info` (birthday, gender, `wish`) through `saveProfile` in `AuthContext`, which calls the `update_my_profile` RPC (`011_customer_profile.sql`) in server mode or edits the `users` collection locally. Address helpers are in `src/lib/profile.js`; `Checkout.jsx` prefills the default address. `WishlistContext` (mounted in `main.jsx`) keeps ids in localStorage and syncs them into `info.wish` when logged in. COD web orders need a deposit: the `orders_deposit` trigger (`012_deposit_cancel.sql`) sets `status: 'deposit'` with `depositDue`/`depositUntil` (local mode does the same in `placeOrder`), and `placeOrder` calls `place_order_v2` to get the saved order back. `deposit` orders are excluded from revenue by `revenueDay` in `finance.js`. Customers cancel through `cancel_my_order`, overdue deposits are cancelled by `expire_deposits` (both via `order_cancel_core`, which restocks and sets `refund: { amount, state: pending|kept|done }`); client helpers live in `src/lib/deposit.js`, and the admin confirms deposits and refunds in `AdminOrders.jsx`. Customers see a 4-step timeline (`Steps` in `components/OrderTracking.jsx` groups confirmed/preparing/printing/finishing) using `o.stAt` timestamps that `statusPatch` records; `trackUrlOf` uses the pasted `trackingUrl` or builds one from `SHIPPING_PROVIDERS[].track` (SPX Express). Products may define `noteFields` `[{ id, label, ph, max, req }]` (max 3) + `noteHint`: cart/order items then carry `notes: [{ label, value }]` (`noteText` in `product.js`), validated server-side by the `orders_notes` trigger and editable by customers via `update_my_order_notes` while `deposit`/`new` (`013_order_notes.sql`, `lib/orderNotes.js`). Promo codes live in the admin-only `promos` collection (`AdminPromos.jsx`); customers get public ones via the `promo_list` RPC and preview via `promo_check`, checkout sends `promoCodes` and the `orders_0promo` trigger (`014_promos.sql`, fires before `orders_deposit`) recomputes `discount`/`total`/`promos` (max 1 discount + 1 shipping code, per-phone limits counted from non-cancelled orders). `src/lib/promo.js` mirrors that logic in `evalPromo` for local mode and holds the shared helpers (`PromoBox` at checkout, `PromoTicker` in `Layout`, `home/PromoDeals.jsx`, `PromoNudge` in the cart).

Cross-collection side effects live in small helper modules in `src/lib/` and are shared across admin pages. Examples: `bridge.js` (a web order becomes a workshop order and also writes to cash), `workshop.js` (status list `ST`, pricing/cost `calc`, `DEFSET`), `filament.js`/`warehouse.js` (filament deduction, stock movement log `wmove`), `finance.js`/`ledger.js`/`loans.js` (profit vs cash-flow rules described in README; `wc.type: 'tf'` transfers and `ADJ_CAT` reconcile adjustments change balances only, filter them with `isFlow`), `cashplan.js` (waterfall, forecast, insights, budgets `wset.budget`, growth targets `wset.growth`, planned items `wset.cashPlan`, profit by item/channel), `product.js` (images, colors, variants, price range). Reuse these instead of re-implementing the logic in a page. Non-filament stock also lives in `ws`: `kind: 'supply'` with `cat` `pack`/`use`, and `kind: 'tool'` (not deducted); `supplies.js` holds packing rules (`wset.pack`, applied by `statusPatch` on `shipping`/`done`), and `labels.js` prints QR labels that open `/admin/q/:id` (`StockQuick.jsx`). `AdminStocktake.jsx` can scan those labels in-page (`components/QrScanner.jsx`). Roles are `customer`, `staff`, `admin`: staff get per-area levels in `perms` (0 none, 1 view, 2 edit), defined in `src/lib/perms.js` (`AREAS` maps admin paths to areas, `COL_AREAS` maps collections to the areas allowed to write them, mirrored server-side by `rec_areas` in `008_staff_permissions.sql`). `write()` in the store refuses staff writes outside their rights or from a view-only page, stamps `by` on new `wmove`/`wc`/`wlog` items, and batches every admin/staff change into the `alog` activity log (`AdminActivity.jsx`). A new admin page must map to an area in `AREAS` (otherwise it is admin-only) and a new collection needs an entry in both `COL_AREAS` and `rec_areas`. `009_records_history.sql` keeps old versions of changed/deleted `records` for 30 days (restore UI `AdminRestore.jsx`); the bridge also writes a nightly full JSON backup to `cau-noi-may-in/sao-luu/` (`lib/saoluu.js`, gitignored), reported in `_bridge.bk`. Telegram sending runs in Postgres (`006_telegram.sql`, `007_telegram_low_stock.sql` with a trigger on `ws` updates); change it with a new numbered migration, never by editing an applied one.

## Relational schema (not active yet)

`supabase/migrations/001`/`002` define a future relational schema. `src/lib/supa.js` (flag `REL`, set by `VITE_RELATIONAL=true`), `src/lib/rel.js`, `src/lib/migrate.js`, `AdminOrdersV2.jsx` and `AdminDashboardV2.jsx` target that schema, and **none of them are routed or used**. The live app runs entirely on `records`. See `supabase/MIGRATIONS.md`. Setting up a new database means running `supabase/schema.sql`, then `003_custom_print_colors_storage.sql`, then the later numbered migrations as needed. All of these are idempotent. Storage buckets are `public-images` (product images) and `stl-files` (customer uploads).

## App structure

- `src/App.jsx`: all routes. Storefront pages are imported eagerly under `Layout`. Admin pages are `lazy()`-loaded under `AdminLayout` so customers never download admin code. A new admin page needs a route here **and** a menu entry in `AdminLayout.jsx`.
- Routes use Vietnamese slugs (`/tra-cuu`, `/tin-tuc`, `/lien-he`, `/chinh-sach/:slug`). Product URLs are `/shop/:slug` (`src/lib/slug.js`).
- Contexts: `AuthContext` (`LocalAuth` vs `SupaAuth`, which calls `setRole` in the store), `CartContext`, `WishlistContext`.
- Shared UI primitives are in `src/components/ui.jsx`, and admin/workshop primitives in `src/pages/admin/wui.jsx`.
- Static seed and content data are in `src/data/`. Policies and FAQ text are in `src/data/pages.js`.
- SEO uses the `useTitle` hook in `src/lib/seo.js`. The site is an SPA, and `vercel.json`/`netlify.toml`/`wrangler.jsonc` (Cloudflare, `not_found_handling: single-page-application`) send all routes to `index.html`. Do not add `public/_redirects`: Cloudflare rejects its SPA rule as an infinite loop.
- `cau-noi-may-in/` is a separate Node.js program (its own `package.json`, not part of the Vite build) that runs on a PC at the workshop. It reads printers over LAN (Bambu MQTT, Anycubic LAN Mode, Creality ws:9999, Moonraker) using `ip`/`lanCode` from `printers` records, then upserts live data into the `ptel` collection. Record `_bridge` is its heartbeat, and `_scan` lists printers found by its LAN scan every 3 minutes (shown by `FoundPrinters.jsx`). Camera frames do not go through `records`. They travel over a Supabase realtime broadcast channel `cam-<random>`, whose name sits in `_bridge.cam`. The web (`src/lib/printerCam.js`) sends `want` every 8 s, and the bridge (`lib/camera.js`) streams JPEG frames only while someone is watching. Creality WebRTC cameras go through a local go2rtc (`cau-noi-may-in/go2rtc/`, gitignored, downloaded by `cai-dat.js`), which the bridge starts and stops on demand. The web only reads `ptel` (`connOf` in `src/lib/printerAdapters.js`). The bridge also tracks each print (`lib/jobs.js`) and, when it ends, writes the grams used to `pjobs` and deducts `ws` stock itself (`lib/khonhua.js`: writes `ws`/`wmove`, marks the running `wo` as `deducted` with `gAuto`). Unsure matches stay `pending` and are confirmed on the web (`src/lib/printJobs.js`, `PrintJobsPanel.jsx`). While `wset.autoFil !== false` and some printer has an IP, web orders are not deducted on "done". Test a printer with `node cau-noi.js --thu <ip> [code]`. Its `config.json` (admin login) is gitignored.
- Payment and shipping integrations (MoMo/VNPay, GHN/GHTK) are only stubs in `src/lib/payments.js`.

## Conventions

- Tailwind has a light/dark theme: `ink-*`, `white`, `zinc-*` and `neon` are CSS variables in `src/index.css`, flipped by the `light` class on `<html>` (`src/lib/theme.js`, `ThemeToggle.jsx`, inline script in `index.html`). In light mode `text-white` is dark text, so use `text-paper` for real white text on a solid colored background and `text-onaccent` for text on `bg-accent`. `accent`/`onaccent` are CSS variables too. Festival themes: `src/lib/season.js` picks the holiday from `settings.season`; `components/SeasonFx.jsx` sets `data-festival` (+ `data-fx-bg`/`data-fx-accent`) on `<html>`, and `index.css` holds one palette per festival × `data-mode` (light/dark, set by `theme.js`); `FestivalDecoration.jsx` draws SVG corner art on the home page only. Storefront only: leaving `Layout` removes the attributes, so the admin keeps the default colors. Storefront containers use `max-w-site` (88rem). Write full class names literally, never build them from strings. `ST_STYLE` in `workshop.js` maps each status to its classes for this reason.
- The code style is compact: dense one-line functions, no semicolons, single quotes. Match the style of the surrounding code.
- The README (Vietnamese) is the user-facing feature list. When you add or change a feature, update the relevant README section too.
