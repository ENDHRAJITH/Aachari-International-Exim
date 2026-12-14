# Aachari International Exim: Security, Performance & Catalogue Audit

Date: 14 Dec 2026 · Branch: `ccr-afa1ce50-v8jto3` · Stack: Next.js 16.2.9, React 19, Supabase, Upstash, Resend, Cloudinary

> Indha report code-ah padichu ezhudhinadhu (static review). Live Supabase DB-la RLS policies check panna mudiyala. Connected Supabase account-la irukkuradhu vera project (`jmtlrxonulirlyhbnsmk`). Site use pannuradhu `wshdktvteuyjhrozviun`. Section 1.9 paarunga.

---

## ✅ Status (14 Dec 2026): code fixes applied on this branch

| Item | Status |
|---|---|
| 1.1 Admin allow-list (`ADMIN_EMAILS`) + login check | ✅ Code done. **Supabase-la signup OFF pannanum (manual)** |
| 1.2 Exact origin match + CSRF origin check for admin writes | ✅ |
| 1.3 Email HTML escape + zod validation + `RESEND_FROM` | ✅ (verified domain set pannanum) |
| 1.4 JSON-LD escaping (`lib/jsonLd.ts`) | ✅ |
| 1.5 CSP, HSTS, Permissions-Policy on all pages; `middleware.ts` → `proxy.ts` | ✅ |
| 1.6 Admin token → httpOnly cookies + auto refresh; `/dashboard` server gate | ✅ |
| 1.7 Public API generic errors | ✅ |
| 1.8 Upload type / magic-byte / UUID validation | ✅ |
| 1.9 Keys moved to env in scripts; RLS SQL in `supabase/hardening.sql` | ✅ Code. **SQL-ah Supabase-la run pannanum (manual)** |
| 2.1 Home / FAQ / Certificates server-rendered with ISR (5 min) | ✅ |
| 2.2 `/api/products` lean field sets + CDN cache; `/api/rates` cached proxy | ✅ |
| 2.3 Catalogue thumbnails via Cloudinary resize; unused public images removed; hero video 1280px + poster | ✅ |
| 2.4 Unused deps removed (−99 packages) | ✅ |
| 2.6 Indexes | ✅ in `supabase/hardening.sql` (run manually) |
| 3.2–3.4 Flipbook connected, PDF 6.95 → 2.75 MB linearised, WebP pages | ✅ |
| 2.5 Site layout server component, `catalogue/[id]` server render | ⏳ Not done yet |

---

## Summary: mudhalla fix panna vendiyadhu

| # | Issue | Severity | Effort |
|---|-------|----------|--------|
| 1 | Endha Supabase user-um admin aagalam (role check illa) | 🔴 Critical | 30 min |
| 2 | API "origin/referer" block-ah easy-aa bypass pannalam | 🟠 High | 15 min |
| 3 | Enquiry email-la HTML injection (escape illa) | 🟠 High | 20 min |
| 4 | JSON-LD `<script>` XSS (`</script>` escape illa) | 🟠 High | 10 min |
| 5 | Security headers `/api`-ku mattum dhaan, pages-ku illa. CSP/HSTS illa | 🟡 Medium | 20 min |
| 6 | Admin token `localStorage`-la irukku | 🟡 Medium | 1–2 hr |
| 7 | DB error messages client-ku leak aagudhu | 🟡 Medium | 30 min |
| 8 | Home page full-aa client-side fetch (waterfall, SEO loss) | 🔴 Perf | 2–3 hr |
| 9 | `catalogue.pdf` 6.9 MB, `/api/products` over-fetch | 🟠 Perf | 1 hr |
| 10 | Flipbook viewer build panniyaachu, aana **endha page-laiyum use pannala** | 🟠 Feature | 30 min |

---

## 1. Security issues

### 1.1 🔴 Endha Supabase user-um admin (Critical)
**File:** `middleware.ts:44-70`

Middleware `supabase.auth.getUser(token)` mattum check pannudhu. Adhaavadhu, **valid Supabase login irundha podhum**, andha user admin-aa nu check pannala. Supabase-la email signup default-aa **ON**. Anon key public (browser bundle-la irukku, `scripts/*`-la hardcode-um aagirukku). So yaar venaalum idha pannalam:

```js
const sb = createClient(URL, ANON_KEY)
await sb.auth.signUp({ email: 'attacker@x.com', password: '...' })
// login → token → POST /api/admin/products, GET /api/admin/enquiries (customer PII)...
```

**Fix (rendum pannunga):**
1. Supabase Dashboard → Authentication → Providers → Email → **"Allow new users to sign up" OFF**.
2. Middleware-la admin allowlist / role check podunga:
```ts
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '').split(',').map(s => s.trim().toLowerCase())
const { data, error } = await supabase.auth.getUser(token)
if (error || !data.user || !ADMIN_EMAILS.includes(data.user.email!.toLowerCase())) {
  return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
}
```
(Illana `app_metadata.role === 'admin'` check. `app_metadata` service-role mattum dhaan set panna mudiyum, so safe.)

Login route-laiyum (`app/api/admin/login/route.ts`) idhe check podunga. Appo dhaan non-admin-ku token kidaikkadhu.

### 1.2 🟠 "Direct API access" block real security illa
**File:** `middleware.ts:14-40`

- `Origin` / `Referer` header-ah client dhaan anuppudhu. `curl -H "Referer: https://aachariexim.com" ...` pannaa bypass aayidum.
- `origin.startsWith('https://aachariexim.com')` → `https://aachariexim.com.evil.com`-um pass aagum.
- `Referer` mattum irundhaa (Origin illama) endha domain-um allow aagum.

**Fix:** Idha security-nu nambaadheenga. Public GET data already public dhaan. Exact match pannunga:
```ts
if (origin && !ALLOWED_ORIGINS.includes(origin)) { ...403 }
```
Unmaiyaana protection: auth (1.1) + rate limit + RLS.

### 1.3 🟠 Enquiry email-la HTML injection
**File:** `lib/resend.ts`

`name`, `message`, `email`, `phone`, `city` ellam escape pannaama HTML-la podraanga. Attacker form-la `<a href="https://phish.example">Click to verify</a>` anuppinaa, unga admin inbox-ku un-official-aa oru phishing link varum. Validation-um illa: message length limit illa, `phone` / `country` type check illa.

**Fix:**
```ts
const esc = (s = '') => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
```
Ellaa `${data.x}`-um `${esc(data.x)}` aaganum. `mailto:` / `tel:`-la `encodeURIComponent`.

Plus `zod` already install aagirukku, aana use pannala. `app/api/enquiries/route.ts`-la:
```ts
const Enquiry = z.object({
  product_id: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(1).max(100),
  email: z.string().email().max(200),
  phone: z.string().max(30).optional(),
  country: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  message: z.string().trim().min(5).max(3000),
})
```
Innum rendu points:
- `product_id` illanaalum `products` query odudhu. Adhai `if (product_id)`-kulla podunga.
- `from: onboarding@resend.dev` → production-la unga verified domain (`noreply@aachariexim.com`) use pannunga. Illana Gmail spam-ku pogum. Footer-la `aachariinternational.com` irukku, real domain `aachariexim.com`.

### 1.4 🟠 JSON-LD script XSS
**Files:** `app/(site)/products/[slug]/layout.tsx:205`, `components/products/FeaturedProducts.tsx:76`, `app/(site)/faq/page.tsx:62`, `app/layout.tsx:149`

`JSON.stringify` `<` character-ah escape pannadhu. DB-la product description / FAQ-la `</script><script>…` irundhaa, adhu page-la script-aa run aagum. Admin mattum dhaan edit panna mudiyum, aana 1.1 fix aagura varai yaar venaalum admin.

**Fix:** oru helper:
```ts
export const jsonLd = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c')
```

### 1.5 🟡 Security headers pages-ku apply aagala
**File:** `middleware.ts:73-80`. `matcher: ['/api/:path*']` irukkuradhaala headers API responses-ku mattum dhaan varudhu, HTML pages-ku illa. `X-XSS-Protection` deprecated.

**Fix:** `next.config.ts`-la `headers()`:
```ts
async headers() {
  return [{
    source: '/:path*',
    headers: [
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      // CSP — start with Report-Only, then enforce
      { key: 'Content-Security-Policy-Report-Only', value:
        "default-src 'self'; img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://*.supabase.co https://*.tile.openstreetmap.org; " +
        "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
        "connect-src 'self' https://*.supabase.co https://open.er-api.com; worker-src 'self' blob:; frame-ancestors 'none'" },
    ],
  }]
}
```

> Note: Next.js 16-la `middleware.ts` → `proxy.ts` nu rename aagirukku (old name deprecated). `node_modules/next/dist/docs/`-la confirm panni rename pannunga.

### 1.6 🟡 Admin token `localStorage`-la
**Files:** `app/(admin)/admin/login/page.tsx:38`, `app/(admin)/layout.tsx:31`, ellaa dashboard pages-um

Edhaavadhu XSS (1.4 maadhiri) nadandhaa token thiruttu pogum. Refresh token logic-um illa. Supabase access token 1 hour-la expire aagum, apparam admin random-aa logout aaguvaanga.

**Fix:** Login route-la token-ah `httpOnly; Secure; SameSite=Strict` cookie-aa set pannunga (`@supabase/ssr` package use pannalaam). Middleware cookie-la irundhu read pannum. Short term-la 1.4 + CSP fix pannaa risk romba kuraiyum.

### 1.7 🟡 Error message leak
Neraiya routes `error.message` (Supabase/Postgres) client-ku return pannudhu, e.g. `app/api/enquiries/route.ts:71`, `app/api/products/route.ts:38`, `app/api/admin/certificates/[id]/upload/route.ts:83`. Table / column / constraint names leak aagum.

**Fix:** Server-la `console.error(error)` pannunga, client-ku generic `'Something went wrong'` mattum anuppunga.

### 1.8 🟡 Upload route validation
**File:** `app/api/admin/certificates/[id]/upload/route.ts`

- `type` client sonnadha nambudhu. `file.type` (`application/pdf`, `image/jpeg|png|webp`) check pannunga. Magic bytes `%PDF` check pannaa innum nalladhu.
- `id` UUID-aa nu validate pannala. Adhu Cloudinary folder path-ku poradhu.
- `formData.get('file') as File`: string anuppinaa `.size` undefined aagi crash aagum. `instanceof File` check podunga.

### 1.9 🟡 Hardcoded keys & RLS
- `scripts/generate_catalogue_pdf.py:17-18`, `scripts/audit_products.ts:3-4`: Supabase URL + anon key hardcode aagirukku, public repo-la. Anon key public-aa irukkalaam, aana **RLS strong-aa irundhaa mattum dhaan**. `process.env`-ku maathunga.
- `app/(site)/catalogue/[id]/page.tsx` browser-la irundhe anon key vechu Supabase query pannudhu. So Supabase-la idhellam confirm pannunga:
  - ellaa tables-laiyum RLS **enabled**
  - `products`, `categories`, `product_images`, `product_specs`, `faqs`, `certificates`, `testimonials`: `SELECT` only (`is_active = true`)
  - `enquiries`: anon-ku **SELECT / UPDATE / DELETE illave koodadhu** (customer PII)
  - INSERT / UPDATE / DELETE anon-ku endha table-laiyum illa (admin routes service-role use pannudhu)
- Supabase Dashboard → Advisors → Security Advisor run pannunga.

### 1.10 Minor
- `lib/getIP.ts`: `x-forwarded-for` first value. Vercel-la idhu OK, vera host-la spoof pannalaam. Vercel-la `x-real-ip` prefer pannunga.
- Upstash down aanaa `limit()` throw aagi login / enquiry 500 aagum. try/catch-la fail-open (enquiry) / fail-closed (login) decide pannunga.
- Unused security packages: `bcryptjs`, `jsonwebtoken`. Remove pannunga (attack surface + install size kuraiyum).

---

## 2. Performance: enga slow aagudhu, epdi fix pannuradhu

### 2.1 🔴 Home page client-side waterfall
`app/(site)/page.tsx`-la irukkura components ellam `'use client'` + `useEffect(fetch)`:

| Component | Fetch |
|---|---|
| `Hero.tsx:26` **and** `HeroLeft.tsx:17` | `/api/stats` (**same API 2 times**) |
| `FeaturedProducts.tsx:33` | `/api/products` (ellaa products + images + specs) |
| `FAQ.tsx:28` | `/api/faqs` |
| `CertificatesSection.tsx:29` | `/api/certificates` |
| `CurrencyMarquee.tsx:32`, `TradeNetwork.tsx:127` | `open.er-api.com` (2 times, every visitor) |

**Effect:** HTML empty-aa varum → JS download → hydrate → apparam dhaan fetch. LCP slow aagum. Google-ku products / FAQ content HTML-la theriyaadhu (SEO loss). FeaturedProducts JSON-LD-um client-la dhaan render aagudhu, so Google adha paakkaadhu.

**Fix:** Async **Server Components**-aa maathunga, Supabase-ah server-la direct-aa query pannunga, cache pannunga:
```tsx
// components/products/FeaturedProducts.tsx (server)
import { supabase } from '@/lib/supabase'
export default async function FeaturedProducts() {
  const { data } = await supabase.from('products')
    .select('id,name,slug,short_description,product_images(image_url,is_primary)')
    .eq('is_active', true).eq('is_featured', true).order('sort_order').limit(6)
  return <FeaturedProductsCarousel products={data ?? []} />   // animation part mattum client
}
```
Page-la `export const revalidate = 300` (ISR). Next 16 `'use cache'` / `cacheLife` docs paathu use pannalaam. Stats-ah page-la oru thadava fetch panni Hero + HeroLeft rendukkum props-aa anuppunga.

Exchange rates: oru `app/api/rates/route.ts` (server, `revalidate = 3600`) → rendu components-um adha use pannanum. Appo per visitor 2 external calls 0 aagidum.

### 2.2 🟠 `/api/products` over-fetch
**File:** `app/api/products/route.ts`. `select('*, category(*), images(*), specs(*))` ellaa products-um.
- `ContactForm.tsx:411` dropdown-ku `id, name` mattum dhaan venum.
- `FeaturedProducts` 6 dhaan kaattudhu, aana ellathaiyum download panni client-la filter pannudhu.

**Fix:** Separate lightweight queries (2.1). Illana `?fields=list` param. Public GET routes-ku cache header:
```ts
return NextResponse.json(body, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } })
```
(`export const revalidate = 60` POST route-la, `enquiries` maadhiri, onnum pannadhu. `searchParams` padikkura GET-um dynamic dhaan.)

### 2.3 🟠 Images
- Catalogue grid (`app/(site)/catalogue/page.tsx`) CSS `backgroundImage`-la full-size Cloudinary image podudhu. 112px thumbnail-ku MB size image download aagudhu. `next/image` (`sizes="(max-width:768px) 50vw, 20vw"`) use pannunga, illana Cloudinary URL-la `/upload/f_auto,q_auto,w_400/` insert pannunga.
- `catalogue/[id]/page.tsx`, `CertificateImagesModal`, `TradeNetwork`: raw `<img>` → `next/image`.
- `public/`-la unused heavy files: `MainLogo.png` (1.5 MB), `Main.png` (1 MB), `spices.png` (0.9 MB), `hardware.png` (0.45 MB). Delete pannunga. `logo.png` (600 KB) → 512px WebP (~30 KB) aakkunga.

### 2.4 🟠 Unused dependencies
Code-la import illadha packages: `gsap`, `chart.js`, `react-chartjs-2`, `d3-geo`, `react-globe.gl` (three.js, romba heavy), `react-simple-maps`, `motion` (`framer-motion` already irukku), `next-cloudinary`, `bcryptjs`, `jsonwebtoken`.
```bash
npm uninstall gsap chart.js react-chartjs-2 d3-geo react-globe.gl react-simple-maps motion next-cloudinary bcryptjs jsonwebtoken @types/bcryptjs @types/jsonwebtoken @types/react-simple-maps
```
Install / build time kuraiyum, accidental bundle bloat-um varaadhu. `pdfjs-dist` + `react-pdf` rendum irukku. Versions match aaganum, illana "API version does not match Worker version" error varum (2.6 paarunga).

### 2.5 🟡 Layout
- `app/(site)/layout.tsx` muzhusa `'use client'`, `usePathname` ku mattum. Catalogue-ah thani route group-aa `app/(catalogue)/catalogue/...` maathunga. Appo site layout server component aagum, `Navbar` / `Footer` server-la render aagum.
- `app/(site)/catalogue/[id]/page.tsx` full client fetch. SEO illa, metadata illa. Server component + `generateMetadata` aakkunga (products/[slug] maadhiri).
- `Footer.tsx` (≈600 lines) typing animation `setInterval`-la. Viewport-la irukkum bodhu mattum run aaganum (`IntersectionObserver`).

### 2.6 Database indexes (Supabase SQL editor-la check pannunga)
```sql
create index if not exists products_active_sort_idx on products (is_active, sort_order);
create unique index if not exists products_slug_idx on products (slug);
create index if not exists product_images_product_idx on product_images (product_id);
create index if not exists product_specs_product_idx on product_specs (product_id);
create index if not exists enquiries_created_idx on enquiries (created_at desc);
create unique index if not exists categories_slug_idx on categories (slug);
```

### 2.7 Measure pannunga
- Vercel → Speed Insights enable pannunga. LCP / INP real-user data kidaikkum.
- `npx @next/bundle-analyzer` vechu edhu bundle-la periya chunk nu paarunga.
- Lighthouse mobile run, before / after.

---

## 3. Catalogue: PDF-ah book maadhiri (flipbook) view pannuradhu

### 3.1 Ippo irukkura nilaimai
- `components/catalogue/CatalogueViewer.tsx` (734 lines) **already nalla flipbook**: `react-pageflip` + `pdfjs`. Page-ah canvas → JPEG blob-aa render pannudhu. Current page ±12 window-la mattum memory vechukkum. Page-flip sound, zoom, fullscreen, keyboard, mobile single-page mode, preload ellam irukku.
- `components/catalogue/CataloguePageClient.tsx`: "View Catalogue" hero + idle preload + hover warm-up.
- **Aana problem:** `CataloguePageClient` **endha page-laiyum import aagala**. `/catalogue` route (`app/(site)/catalogue/page.tsx`) product grid + "Download PDF" link mattum dhaan kaattudhu. So user-ku flipbook theriyave theriyaadhu.

### 3.2 Step 1: Viewer-ah connect pannunga (30 min)
Oru small client button component:
```tsx
// components/catalogue/ViewCatalogueButton.tsx
'use client'
import dynamic from 'next/dynamic'
import { useState } from 'react'
const CatalogueViewer = dynamic(() => import('./CatalogueViewer'), { ssr: false })

export default function ViewCatalogueButton() {
  const [open, setOpen] = useState(false)
  const warm = () => import('./CatalogueViewer').then(m => m.preloadCatalogue('/catalogue.pdf'))
  return (<>
    <button onClick={() => setOpen(true)} onMouseEnter={warm} onTouchStart={warm}>📖 View as Book</button>
    {open && <CatalogueViewer fileUrl="/catalogue.pdf"
      name="Aachari International — Export Catalogue 2026" onClose={() => setOpen(false)} />}
  </>)
}
```
`app/(site)/catalogue/page.tsx` header-la "Download Catalogue (PDF)" pakkathula `<ViewCatalogueButton />` podunga. (Illana `/catalogue/book` route-la `CataloguePageClient` full hero-ah render pannunga. Rendum ready-aa irukku.)

`?view=book` query param support panninaa WhatsApp / email-la direct book link share pannalaam.

### 3.3 Step 2: PDF size kuraikkanum (6.9 MB → ~1–1.5 MB)
`scripts/generate_catalogue_pdf.py` Cloudinary images-ah full resolution-la embed pannudhu. Embed pannura munnaadi resize pannunga:
```python
img = PILImage.open(io.BytesIO(resp.content)).convert('RGB')
img.thumbnail((1200, 1200))
buf = io.BytesIO(); img.save(buf, 'JPEG', quality=72, optimize=True, progressive=True); buf.seek(0)
```
Apparam **linearize** pannunga. Appo first page full file download aagura munnaadiye varum:
```bash
qpdf --linearize public/catalogue.pdf public/catalogue.lin.pdf && mv public/catalogue.lin.pdf public/catalogue.pdf
```
Viewer-la range loading:
```ts
pdfjs.getDocument({ url, disableAutoFetch: true, rangeChunkSize: 65536 })
```

### 3.4 Step 3 (best): Pages-ah pre-render panni images-aa serve pannunga
Fastest method. Browser-la pdfjs + 1 MB worker + 7 MB PDF download venaam:
1. Build / generate time-la: `pdftoppm -r 110 -jpeg -jpegopt quality=78 catalogue.pdf public/catalogue/p`, illana Python `pdf2image` → WebP convert → `public/catalogue/pages/001.webp …` + `manifest.json` (`{ pages: 24, ratio: 0.707 }`).
2. `CatalogueViewer`-la `ensurePage` function-ah `<img src="/catalogue/pages/001.webp" loading="lazy">`-ku maathunga. `react-pageflip` already page component render pannudhu, so `FlipPage`-ku image URL mattum kudutha podhum.
3. Result: first page ~100 KB, ~200 ms-la open aagum. pdfjs / worker load illa, mobile-la memory problem illa.
4. Download button original PDF-ku dhaan link pannum.

### 3.5 Extra polish
- `react-pageflip@2.0.3` pazhaya package. React 19 + Next 16-la mobile Safari swipe-ah test pannunga. Issue vandhaa `page-flip` (vanilla core) direct-aa use pannalaam.
- Each page `<img alt="Catalogue page 3: Moringa Powder">` → accessibility + SEO.
- Viewer open-la `history.pushState`. Mobile back button pressed aanaa viewer close aaganum, page vittu poga koodadhu.
- Last page-la "Send Enquiry" CTA → `/contact`.
- Analytics: `catalogue_open`, `catalogue_page_view`, `catalogue_download` events (Vercel Analytics).

---

## 4. Action plan (order)

1. **Indha vaaram:** 1.1 (signup OFF + admin allowlist), 1.2, 1.3, 1.4, 1.9 (RLS check)
2. 3.2 (flipbook connect) + 3.3 (PDF compress), quick visible win
3. 2.1 + 2.2 (server components + lean queries), periya speed win
4. 1.5, 1.6, 1.7, 1.8, 2.3, 2.4, 2.5
5. 3.4 (image-based flipbook), 2.6, 2.7
