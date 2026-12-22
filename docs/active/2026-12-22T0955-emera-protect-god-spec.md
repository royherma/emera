# Emera Protect — 100x God-Spec Plan (Positioning, Measurement & Growth)

**Date:** 2026-12-22 09:55 Bangkok  
**Trigger:** Emera iOS 1.0 (build 6, App ID `6834311747`) approved and `READY_FOR_SALE` on App Store Connect.  
**Strategic Pivot:** Stop leading with "open-source social network." Lead 100% with **Identity & IP Protection from Social**. The social feed stays as the **Verified Vault & Proof Network** (where originals are signed, timestamped, and shared), never the cold-start pitch.

---

## 1. Verified Baseline & Primary Bottleneck (2026-12-22)

Measured directly from App Store Connect, `emera.social/admin/data`, `emera.social/admin/protect`, and git:

| Surface / Metric | Measured Today | Status |
| --- | --- | --- |
| iOS App (`6834311747`) | v1.0 build 6 `READY_FOR_SALE` (`READY_FOR_DISTRIBUTION`); storefront URL still propagating (`404` / iTunes `0` results) | Approved; copy is still old social-network pitch |
| Web (`emera.social`, `api.emera.social`) | HTTP 200; `/for/` (12 persona pages), `/protect`, `/wall-of-shame`, `/tools/case-worth/` live | `fix/scan-exact-needs-two-frames` is 12 commits ahead of `main` (unmerged) |
| Funnel (real non-test) | `1,415` visits -> `0` started sign-ups -> `0` accounts -> `0` protection opt-ins -> `0` posts | **0.0% visit-to-signup conversion** |
| Protect Engine | `5/5` monthly scans used (`scanLimit: 5`, SerpAPI free tier maxed out); `0` real takedowns; `$0` real MRR | **Scanner is hard-capped at 5 scans/month** |
| Instagram Import | `feat/instagram-import` unmerged; missing `IG_APP_ID/SECRET` + Meta App Review + Rights Manager | **Closed-platform ingestion blocked** |
| Global Telemetry | `apps/notify` `/admin` works for web D1, but **no `tg-events` beacon**, **no iOS event telemetry**, **no App Store attribution** | **Blind on iOS & cross-channel ROI** |

**BOTTLENECK:** Three things kill growth right now, in order:
1. **Positioning split:** App Store says `"Emera - OS Social Network / Real people. No bots. No ads"` while `emera.social` says `"Protecting the creative class"`. Zero urgency, zero identity-theft hook, `0 / 1,415` sign-ups.
2. **Zero instant value + capped engine:** A visitor hits a 1-field email wall before seeing *any* proof their face/work is being stolen, and even if they sign up, the scanner is maxed at `5/5` scans/month.
3. **No closed-loop measurement:** iOS installs, scan-to-opt-in, takedown-to-receipt-share, and channel CAC/LTV are not unified in one funnel.

---

## 2. Positioning Alignment (One Promise Across Every Surface)

### The Core Positioning
- **Category:** Identity & IP Protection for People on Social (backed by an open-source Verified Vault & Social Network).
- **The Enemy:** Content thieves, AI face/voice cloners, impersonator accounts, drop-ship knockoffs, and platforms that ignore individual creators.
- **The Promise (Hook):** **"Protect your face, voice, and work across the internet. Free."**
- **The Proof:** Upload or link what you make -> we cryptographically sign it, scan the web for copies & impersonators, file takedowns as your authorized agent, and split recovered money **50/50 on Free / 80/20 on Paid**.
- **Where the Feed Fits:** Every protected item lives in your **Emera Vault** (public or private). Public items form the **Emera Feed** — the only social feed where every post is cryptographically signed by a real human and protected from theft. Users join for **Protection**; they stay and discover through the **Feed**.

### Surface-by-Surface Alignment Matrix

| Surface | Current (Misaligned) | New God-Spec Alignment |
| --- | --- | --- |
| **App Store Title (30 chars)** | `Emera - OS Social Network` | `Emera: Protect Your IP & Face` (29 chars) |
| **App Store Subtitle (30 chars)** | `Real people. No bots. No ads` | `Stop Copycats & Fake Accounts` (29 chars) |
| **App Store Keywords (100 chars)** | `open source,creators,photos,video,artists,proof,original,takedown,community...` | `dmca,takedown,copyright,impersonation,stolen,ai clone,creator,brand,protect,watermark,ip,scam` |
| **App Store Screenshots (1–5)** | Generic social feed screens | 1) "Someone stole your video or face? Take it down in 1 tap." 2) "Live Copy & Impersonator Scanner" 3) "Verified Takedown Receipt" 4) "Get Paid When Brands Steal Your Work (80/20)" 5) "Your Signed Vault & Real-Human Feed" |
| **Homepage (`emera.social`)** | `Protecting the creative class` (broad/editorial) | **Hook:** `Protect your identity and work from theft.` **Interactive Hero:** Drop a photo/reel/handle -> instant live scan preview -> 1-tap Free Shield. |
| **12 Persona Pages (`/for/*`)** | Generic creator/pro copy | Hyper-specific threat + dollar loss per persona (e.g., `/for/doctors-coaches-pros/` = fake supplement ads using your face; `/for/brands-stores/` = Temu/Shopify knockoffs stealing your product photos; `/for/creators-founders/` = repost farms & AI voice clones). |
| **In-App First 60s (iOS + Web)** | Opens to empty/quiet social feed | **Shield-First Onboarding:** 1) Tap "Protect Me" (records DMCA agent auth in 1 tap) -> 2) Add 1 selfie/handle (Identity Shield) + 1 post/link (IP Shield) -> 3) Live scan runs immediately -> 4) Lands on **Shield Tab** (default tab 1), with **Feed** as Tab 2. |
| **Honest Limit Rule (Non-Negotiable)** | Keep strict compliance | Always state what is actually scanned: **open web (shops, blogs, Reddit, Pinterest, ad libraries, web mirrors) + fan/creator reports + Meta Rights Manager (once approved)**. Never claim automated scraping inside closed IG/TikTok feeds until live. |

---

## 3. Product Architecture: The Identity + IP Shield (4 Pillars)

### Pillar A — Identity Shield (New Wedge: Highest Urgency, Broadest TAM)
People care 10x more about someone impersonating *them* (scamming their followers, running fake crypto/supplement ads with their face/voice) than reposting a photo.
- **Face & Handle Watchlist:** User registers their official handles (IG, TikTok, X, YouTube, LinkedIn) + 1 verified reference photo.
- **Impersonation & Ad-Misuse Intake:** 1-tap "Report an impersonator / AI clone" flow with pre-built platform impersonation templates (Meta Impersonation Form, TikTok Impersonation, X Impersonation, Google Search removal, Shopify/Etsy store takedown).
- **Verified Human / Official Links Card (`emera.social/@handle`):** Public cryptographic proof page: *"These are my ONLY official accounts. Any other account using my face or name is a scam."* Creators put this in their Linktree/bio -> free organic distribution.

### Pillar B — IP & Content Shield (Existing Engine, Uncapped & Upgraded)
- **Uncap the Scanner:** Upgrade SerpAPI (from 250/mo free -> $75/mo 5,000 searches) AND add a **$0/low-cost local/hybrid pre-filter** (PDQ + flipped-hash + multi-frame video keyframes already fixed in `d32d06d`) so paid Lens credits only fire on high-value assets.
- **Zero-Friction Ingestion (Don't Wait on Meta Review):**
  - Merge `feat/instagram-import` behind a flag while Meta App Review runs.
  - Ship **Paste Any URL / Bulk Camera Roll / Share-Sheet Extension on iOS** immediately: creator taps iOS Share Sheet on any photo/video -> "Protect in Emera" -> signed + hashed + queued for scan in 3 seconds.
- **Takedown & Recovery Desk:**
  - Keep human-in-the-loop confirmation (zero 512(f) liability).
  - Auto-draft DMCA 512(c)(3) notice + host abuse lookup + platform form deep-link.
  - **Commercial Recovery Funnel:** Flag copies on monetized sites (Shopify, Amazon, Etsy, ad-funded blogs, brand ads) -> trigger `/tools/case-worth/` valuation -> route to claim letter / Copyright Claims Board (<$30k) / partner IP lawyer (50/50 Free, 80/20 Paid).

### Pillar C — Shareable Proof Artifacts (The Viral Engine)
- **Taken-Down Receipt (`emera.social/takedown/<id>`):** Auto-generated 9:16 + 1:1 dark-mode card: *"Stolen copy removed from [Site] in [X] days. Filed by Emera."* Built-in `?ref=receipt-<handle>`.
- **Protected Badge / Shield Link:** Creators embed `Protected by Emera` in bios, footers, and YouTube descriptions.
- **Wall of Shame & Wall of Fame (`/wall-of-shame`, `/wall-of-fame`):** Already built in `00859bf` / `5d0fa97` (with PII redaction + pre-publish company notification) — connect directly to takedown outcomes so repeat-offender brands/stores rank publicly.

### Pillar D — The Feed as the Verified Vault
- Keep the social feed clean, fast, and media-first (Tab 2 on iOS).
- Every post uploaded for protection can be toggled **"Vault Only (Private)"** or **"Public on Emera Feed"** — removing the cold-start friction where a brand/doctor/creator wants protection *without* feeling forced to maintain another public social profile.

---

## 4. Full End-to-End Measurement Spec (Zero Blind Spots)

No guessing. Every channel, landing page, iOS install, and takedown reports into one canonical funnel.

### 4.1 Canonical 11-Stage Funnel (Web + iOS Unified)

| # | Event Name | Exact Trigger | Owner | Target Conv. (from prev) |
| --- | --- | --- | --- | --- |
| 1 | `visit` | Unique non-bot, non-test landing on `emera.social/*` OR App Store product page view | `apps/site` + ASC Analytics + `tg-events` | — |
| 2 | `scan_preview` | User drops a photo/link/handle into the hero Instant Check (before signup) | `apps/site` / `apps/api` | 25% of visits |
| 3 | `signup_started` | Email entered on web OR iOS app first open (`app_open_first`) | `apps/site` + `apps/mobile` | 15% of visits (up from 0%) |
| 4 | `account_created` | Email OTP verified, account row created | `apps/api` | 60% of started |
| 5 | `protect_opt_in` | `users.protect_opt_in_at` set (1-tap DMCA auth) | `apps/api` | 80% of accounts |
| 6 | `asset_protected` | >=1 photo/video/handle registered & signed in Vault | `apps/api` | 75% of opt-ins |
| 7 | `copy_found` | Scanner finds match OR user submits manual/impersonator report | `apps/api` (`scan.ts` / `reports.ts`) | Track rate per 100 assets |
| 8 | `takedown_filed` | Creator confirms & desk sends notice/form | `apps/api` (`takedown.ts`) | 60% of confirmed copies |
| 9 | `copy_removed` | Daily recheck confirms URL dead / platform confirms removal | `apps/api` (`takedown.ts`) | 60%+ within 14 days |
| 10 | `receipt_shared` | User downloads/shares Taken-Down Receipt OR `/takedown/<id>` gets external click | `apps/api` + `apps/site` | 40% of removals |
| 11 | `paid_converted` | Stripe subscription (`$10` Creator / `$100` Pro) OR Enterprise invoice paid | `apps/api` (`stripe.ts`) + `tg-events` | 5% of protected users |

### 4.2 Attribution & Instrumentation Checklist
1. **Wire `tg-events` across Emera:**
   - Add `/b.js?p=emera` beacon to `apps/site` (`visit`, `signup`).
   - Forward Emera Stripe subscription webhooks to `tg-events` (`customer` milestone) so Emera appears live in Factory Pulse `/arrivals` and WorldView.
2. **iOS App Telemetry (`apps/mobile` -> `apps/api`):**
   - Log `platform` (`ios` | `web`), `app_version`, `install_source` (App Store campaign token `?pt=&ct=&mt=8` via Apple Campaign Links — create one campaign link per channel: `ct=ig-roy`, `ct=tiktok-roy`, `ct=x-roy`, `ct=site-hero`, `ct=receipt`).
   - Add lightweight `/v1/events` endpoint on `apps/api` for `app_open_first`, `onboarding_step`, `share_sheet_used`, `receipt_shared` (no third-party ad SDKs, respects privacy).
3. **UTM / `?ref=` Discipline:**
   - Every external link carries `?ref=<channel>-<creative>` (e.g., `?ref=roy-reel-01`, `?ref=for-doctors`, `?ref=receipt-roy`).
   - Persist `first_touch_ref` and `landing_path` from anonymous visitor cookie (`em_v`) -> `early_access` -> `users.first_ref` -> `plan_events` -> Stripe metadata.
4. **Single Command Center (`/admin` Upgrade):**
   - Add **Channel Attribution Table** (by `ref` / `landing_path` / `iOS campaign`: Visits -> Signups -> Protected -> Paid -> MRR -> Conv%).
   - Add **Unit Economics Strip**: `SerpAPI spend`, `CF/R2 cost`, `Cost per Protected User`, `MRR`, `Recovered $`, `K-factor (referral signups / active protected users)`.
   - Add **Daily 9 AM Bangkok Slack Digest** in `#emera-events` with exact 24h deltas + 7d trend + red flags (e.g., scan budget >80%, takedown SLA >24h, conversion drop).

---

## 5. The 100x Growth Engine (5 Compounding Loops)

### Loop 1: The "Am I Being Stolen?" Instant Hook (Zero-Friction Top of Funnel)
- **What:** Interactive tool on `emera.social` homepage & `/check`: paste your Instagram/TikTok handle or upload 1 photo/thumbnail -> runs a fast check (1 cached Lens/web lookup or handle impersonation check) -> shows real results or *"0 copies found today — lock your free Identity Shield so we alert you the moment one appears."*
- **Why 100x:** Turns a cold landing page (currently `0 / 1,415` signups) into a curiosity-driven utility. Target: **15%+ visit-to-signup**.

### Loop 2: Taken-Down Receipts & Official Identity Cards (Organic Viral Loop)
- **What:** Every removal generates a high-status 9:16 + 1:1 receipt card designed to be reposted to IG Stories / X / TikTok. Every protected user gets an `emera.social/@handle` "Official Accounts & Verified IP" card for their bio.
- **Target:** K-factor >= `0.35` (every 3 protected users bring 1 new user via receipts/bio links).

### Loop 3: Customer Zero Blitz (`@techguyver` Proof Engine)
- **What:** Roy is Customer Zero. Import Roy's top 25 videos/photos, run real scans, find real reposts/impersonators/scam accounts, file real takedowns, and record the **before -> takedown -> removed** arc.
- **Content Format:** 30–45s vertical proof reels (*"Someone stole my video to sell a fake product. Here's how I took it down in 1 tap — and it's free"*). Comment keyword (`SHIELD` via `comment-dm`) -> sends tracked link `emera.social/?ref=ig-shield` + Apple Campaign Link.

### Loop 4: Programmatic SEO + High-Intent Threat Pages
- **What:** We already built 12 `/for/*` persona pages, `/tools/case-worth/`, and `/wall-of-shame`. Expand with:
  - **20 "How to take down..." intent pages** (stolen Etsy art, fake IG impersonator, stolen TikTok reel, Shopify knockoff store, AI voice clone, fake doctor ad).
  - **Live Case Study Pages** auto-published (with creator consent) from every completed takedown (`emera.social/takedown/<id>`).
  - Every page feeds directly into the Instant Check + 1-field signup.

### Loop 5: High-LTV Pro ($100/mo) & Agency/Brand Wedge
- **Target Segments (ranked by willingness to pay):**
  1. **E-commerce Brands & Stores** (`/for/brands-stores/`): Temu/Amazon/Shopify knockoffs steal their product photos and ad creatives daily. $100/mo is a rounding error vs 1 stolen ad.
  2. **Doctors, Coaches, Founders & Public Figures** (`/for/doctors-coaches-pros/`, `/for/public-figures/`): Fake crypto/supplement impersonators destroy their reputation.
  3. **Illustrators, Designers & Musicians** (`/for/designers-illustrators/`, `/for/musicians/`): High volume, vocal communities, strong viral receipt sharing.
  4. **Creator Talent Agencies & Guilds:** 1 deal = 20–200 creators on Enterprise roster.

---

## 6. 90-Day Execution Roadmap & Kill/Scale Gates

### Phase 0 — Unblock, Merge & Align (Days 1–3: Dec 22–24)
**Goal:** Zero drift, live measurement, uncapped scanner, aligned App Store 1.1 submitted.
- [ ] **Merge & clean git:** Merge `fix/scan-exact-needs-two-frames` (12 commits including `/for/` pages & video-frame fix) into `main`, deploy staging + prod, verify HTTP 200.
- [ ] **Update `docs/master-plan.md` section 8:** Record iOS 1.0 build 6 `READY_FOR_SALE` (Dec 2026).
- [ ] **Wire full measurement:** Add `tg-events` beacon + Stripe webhook forward, add `/v1/events` for iOS, add `first_ref` persistence to `users`, upgrade `/admin` with Channel Attribution & Unit Economics.
- [ ] **Ship iOS 1.1 (Positioning + Shield-First Onboarding):**
  - Default tab = **Shield** (Protect opt-in + Add photo/handle + Instant Scan); Tab 2 = **Feed**.
  - Update App Store metadata (Title: `Emera: Protect Your IP & Face`, Subtitle: `Stop Copycats & Fake Accounts`, new keywords + 5 protection-first screenshots).
  - Add iOS Share Sheet extension ("Protect in Emera") if fast, else Phase 1.
- [ ] **Uncap scanner:** Upgrade SerpAPI to paid ($75/mo = 5,000 searches) and raise `scanLimit` in `apps/api/src/scan.ts`.
- **Exit Gate (Day 3):** App Store 1.1 submitted; `tg-events` + `/admin` recording end-to-end test user from click -> signup -> opt-in -> scan -> takedown; `scanLimit >= 500/mo`.

### Phase 1 — Customer Zero + First 100 Protected (Days 4–14: Dec 25 – Jan 4)
**Goal:** Prove the promise on real theft and break the `0 / 1,415` conversion wall.
- [ ] **Ship Instant Check hero** on `emera.social` (drop image/handle -> live check -> 1-tap Free Shield).
- [ ] **Ship Identity Shield v1:** Official Accounts card (`emera.social/@handle`) + 1-tap Impersonator Report flow.
- [ ] **Roy = Customer Zero:** Protect 25 of Roy's assets, run real scans, file & complete **3+ real takedowns**, generate **3 real Taken-Down Receipts**.
- [ ] **Distribution Wave 1:** Post 3 proof reels on `@techguyver` (using `comment-dm` keyword `SHIELD` -> Apple Campaign Link + web `?ref=`), plus 50 targeted DMs to creators/brands with active copycats found *for them in advance* ("Hey, I found 2 stores selling your design — here's the free takedown ready to file").
- **Exit Gate (Day 14):**
  - Visit-to-signup >= **8%** (from 0%)
  - **100** protected accounts with >=1 asset/handle
  - **10+** real takedowns filed, **50%+** removed within 14 days
  - **3+** paying Creator ($10) or Pro ($100) subscribers
- **Kill/Pivot Trigger:** If visit-to-signup stays <3% after 500 warm visits, rewrite the hero offer & Instant Check before spending another hour on features.

### Phase 2 — 1,000 Protected & $1,000 MRR (Days 15–45: Jan 5 – Feb 4)
**Goal:** Repeatable organic + SEO + viral receipt growth.
- [ ] **Meta App Review & Rights Manager:** Complete Instagram Business/Creator import + submit Meta Rights Manager / IP Reporting API agent application.
- [ ] **iOS Share Sheet + Background Auto-Protect:** Protect any reel/photo in 2 taps from Photos or Instagram share menu.
- [ ] **SEO Expansion:** Publish 20 "How to take down..." guides + auto-indexed Takedown Case Studies + Wall of Shame brand pages.
- [ ] **Outreach Engine:** Proactive "We already found a thief using your face/product" outreach to 200 Shopify/Etsy brands & doctors/coaches (pitching $100/mo Pro).
- **Exit Gate (Day 45):** **1,000** protected users, **100+** completed takedowns, **$1,000 MRR**, K-factor >= `0.25`, cost per protected user < `$0.25/mo`.

### Phase 3 — 10,000 Protected & $10,000 MRR (Days 46–90: Feb 5 – Mar 22)
**Goal:** Scale matching, money recovery, and agency rosters.
- [ ] **Self-Hosted Crop/Flip Matcher Pilot:** Train/evaluate SSCD/local-feature matcher on our labeled takedown dataset (target: 80% recall @ <5% FP) to slash SerpAPI cost per scan by 80%.
- [ ] **Money Recovery Pipeline:** First real commercial settlements / Copyright Claims Board filings (50/50 Free, 80/20 Paid) -> massive press & viral proof.
- [ ] **Agency & Brand Rosters (Enterprise):** Multi-seat dashboard for talent managers & e-com brand aggregators ($500–$2,000/mo).
- **Exit Gate (Day 90):** **10,000** protected users, **$10,000 MRR**, **1,000+** removals, first real creator recovery payout shipped.

---

## 7. Immediate Action Split: Agents vs. Founder

### What Agents Can Execute Autonomously Right Now (Zero Blockers)
1. Merge `fix/scan-exact-needs-two-frames` -> `main`, run full API + mobile checks, deploy staging & prod.
2. Wire `tg-events` beacon + Stripe webhook forwarding + iOS `/v1/events` + `first_ref` persistence + `/admin` Channel Attribution & Unit Economics tab.
3. Build **Instant Check** hero + **Identity Shield** (Official Accounts card + Impersonator Report flow).
4. Build **iOS 1.1** (Shield-first default tab + updated App Store screenshots/metadata) and prepare submission via `apps/mobile/scripts/ios-release.sh`.
5. Update `data/plan.json` and `docs/master-plan.md` to reflect iOS 1.0 live + this Protect-first roadmap.

### The 4 Founder-Only Unlocks (WHEN / WHERE / HOW / IF SKIPPED)

| # | Action | WHEN | WHERE | HOW | IF SKIPPED |
| --- | --- | --- | --- | --- | --- |
| 1 | **Upgrade SerpAPI ($75/mo, 5k scans)** | Now (today) | https://serpapi.com/manage-api-key (sign in with TechGuyver account) | Upgrade Free -> Developer ($75/mo); key stays the same | Scanner stays dead at `5/5` scans/month; zero real copies can be found |
| 2 | **Claim `@emerasocial` handles** | Today | Instagram, TikTok, YouTube (TechGuyver logins) | Create `@emerasocial` on all 3 so official links & tags resolve | Squatters take the handle once proof reels go live |
| 3 | **Meta App Review + Rights Manager** | This week | https://developers.facebook.com/apps (TechGuyver Business) & https://rightsmanager.fb.com | Submit `docs/meta/instagram-app-review.md` + apply as IP agent | Open web scanning works, but automated inside-IG scanning & 1-click IG import stay blocked |
| 4 | **Approve iOS 1.1 Store Copy & Hero** | When Phase 0 build is ready (~48h) | http://agora.localhost:5035 (Dashboard Review tab) | 1-click Approve on Title (`Emera: Protect Your IP & Face`), Subtitle (`Stop Copycats & Fake Accounts`), and Instant Check hero | App Store keeps pitching `"OS Social Network"` and misses search intent for IP/identity protection |
