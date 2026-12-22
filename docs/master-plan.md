# Emera master plan

Written 2026-11-13 (Bangkok). Replaces the one-pager as the plan; the one-pager stays as the idea record. Facts have a link. `[inferred]` = my reasoning, not read in a source. `[target]` = a goal, not a forecast. What the founder must do or decide is on the Review screen of the dashboard (`data/plan.json` `review`).

**Founder decision folded in (2026-11-13):** no automatic copy-watch for now. Protection v1 is manual. A creator reports a copy they found (link + screenshot), we help file the takedown, and every report goes into a dataset that later trains and tests automatic matching. Automatic scanning is not part of M0 to M2 (changed 2026-11-23: open-web scanning now runs, see `protection-plan.md`). The ~$31k/month scan bill in `architecture.md` is out of the early milestones and comes back only when the dataset can prove a matcher works (M3 pilot, M4 at scale).

## What we are building

Emera. Where humanity comes together. The open source social network (`brand.line`); mission and values: [mission/mission.md](mission/mission.md). Our own network with our own accounts and our own R2 storage, phone app and web together. Four promises, none of which a network built on ad attention can truthfully copy: proof of who made it, help when your work is copied, an open algorithm, and you own your account.

What exists: an API Worker (accounts, uploads, posts, profile pages, invites), an Expo app in progress, a landing page with an early-access list, both deployed to staging, and a provenance spike (C2PA signing works; the perceptual hash PDQ survives resize and recompress, tolerates about 1% crop, fails at 2% crop and on a mirror flip). Nothing public yet: no users, no press, no partners. Copy must not imply any.

## 1. The ambition

Targets, not forecasts. Each number has a unit and a reason it is not fantasy.

| Measure | Year 1 (Nov 2027) | Year 3 (Nov 2029) | Year 10 (2036) |
| --- | --- | --- | --- |
| Creators with an account | 10,000 | 300,000 | 10,000,000 |
| Posts signed and registered ("protected") | 1 million | 40 million | 5 billion |
| Takedowns filed (manual, then assisted, then automatic) | 2,000 | 150,000 | 5 million |
| Share of filed takedowns that end in removal | 60% | 70% | 80% |
| Reports in the copy dataset (confirmed, labeled) | 5,000 | 400,000 | 20 million |
| Money paid to creators, per year | $20k | $2M | $60M ($200M cumulative) |
| Outside contributors with a merged change | 150 | 1,500 | 10,000 |
| All-in cost per creator per month, people included | under 15 cents | under 10 cents | under 6 cents |
| Paying Premium members | 3% of creators | 4% | 5% |

How the numbers hang together:
- Cost. Hosting is about 3.6 to 4 cents per creator per month ([architecture.md](architecture.md) section 5). The one-pager's target at scale is 5.6 cents with safety staff. Year 1 is higher per head because fixed costs (people, counsel) are spread over few creators.
- Creator payouts. The one-pager proposes giving surplus back each quarter: about 40% to creators. $60M a year at 10M creators is a $6 average a year per creator, so it only works if revenue is about $150M a year. That is the Wikipedia-scale end of donations plus Premium (10M creators x 5% Premium x $48 = $24M; the rest must come from donations, licensing fees and institutional gifts). Treat year 10 as the stretch it is `[inferred]`.
- Creators. Proof this audience moves fast when angry: Cara went from about 40,000 to about 650,000 users in one week in June 2024 when Meta's AI-training plan landed ([Dataconomy](https://dataconomy.com/2024/06/07/what-is-cara-app-and-how-to-use-it)). Figures vary by source (300,000 to 700,000). Proof it is also fragile: Cara's founder was self-funding it ([Creative Bloq](https://creativebloq.com/creative-inspiration/artists-stand-up-for-their-rights-against-ai-threats)). Our answer is the nonprofit with public books.
- "Protected" means signed at upload and registered, not "watched everywhere". We never claim more.

## 2. The wedge

**Who: independent illustrators and designers who sell prints, stickers and merch** (their own shop, Etsy, Redbubble, Society6, Gumroad). Pick, not a list.

Why them first, even though the product is for every creator:
- Theft has a price tag for them. A stolen design sold on a print-on-demand shop or a knock-off store is lost income, found by a link, and reportable today. A stolen post is an annoyance; a stolen product is a bill.
- They already organize and talk. Artist communities moved fast on AI scraping (Cara, 2024) and artist coalitions lobby on it: the Authors Guild-led group with the Graphic Artists Guild, Concept Art Association, Professional Photographers of America and others says it represents "hundreds of thousands of creators" ([Publishers Weekly](https://www.publishersweekly.com/pw/by-topic/industry-news/licensing/article/91920-authors-guild-meets-with-legislators-over-generative-ai-concerns.html)).
- The copies they care about sit on the open web and in shops, which manual reports and DMCA email to a host's agent can reach. We are not promising to see inside Instagram or TikTok feeds.
- Illustrators spill over: the same people are friends with video makers, tattoo artists, musicians and designers. The wedge is the first door, not the fence.

Where the first 1,000 come from, in order:
1. Art communities already posting on other platforms (they can import what they made in one step). Founder and team DM 200 by hand.
2. Artist hubs: r/ArtistLounge, illustration Discords, the people who joined Cara in 2024 `[inferred: they are reachable in the same threads]`.
3. Instagram and TikTok illustrators with 5k to 100k followers, who have the most to lose and the most reach. 100 hand-written DMs offering to file their first takedown free.
4. Creator orgs (section 4).

**The one feature: "Report a copy", with a Taken-down receipt.** A creator pastes a link to a copy and adds a screenshot (30 seconds, in the app or on the web). We check the creator's original (signed at upload, dated), prepare the takedown notice with their recorded authorization, the creator confirms, we send it to the host's DMCA agent or fill the platform's form, and track the outcome. When it is removed, the creator gets a shareable card: "Copy of my work removed from <site>, filed by Emera in <n> days". That card is what gets posted. Every filed notice is free in year one.

Why this one feature tells others: it is a result you can show, it costs a creator 30 seconds, and it is the moment they feel the product works. A creator who gets one removal tells 5 friends. Target: invites sent per creator at least 2 by M1.

Why manual first is the right order, not a downgrade:
- It is true today. The architecture doc's own risk number one: reverse search sees the open web, not the inside of Instagram, TikTok or YouTube, and scans are 88% of cost at full cadence.
- A human report is a labeled example. Link, screenshot, the creator's confirmation, the outcome. A few thousand of these are the training and test set we do not have, including the crops and flips that PDQ misses.
- It sidesteps the legal risk of sending a notice on a machine's guess. 17 U.S.C. 512(f) makes the sender liable for knowing misrepresentation, and the creator must confirm each report ([statute](https://www.law.cornell.edu/uscode/text/17/512)).

The dataset (build it from the first report):
- Fields: report id, creator account, original post and its signed hash, copy URL, platform, screenshot, copy kind (exact, crop, flip, recolor, AI re-creation, physical product), creator confirmation, notice sent date, outcome (removed, ignored, counter-notice), days to outcome.
- Consent: reports enter the dataset only under terms the creator accepts, shown when they file. Screenshots of third parties are kept private. A cleaned public version comes later, which also reads well to grant funders. Counsel reviews the terms `[inferred: needed]`.
- Rule for starting automatic matching: at least 2,000 confirmed reports, at least 500 from sites outside the open web or from crops and flips, then a matcher must reach recall 80% at false positives under 5% on a held-out 20%. Until then no automatic scanning. Candidates to test: SSCD, local-feature matching, a second hash layer; the CLIP test already failed to separate crops from other shots (architecture section 4).

## 3. Milestones

Each has what we build, what we prove, what it costs, the risk that kills it, and an exit test: yes or no from a number.

### M0 - this week (Nov 16 to Nov 20, 2026)

- Build: production go-live on emera.social and api.emera.social; real sign-in email; the four handles claimed; DMCA agent filed; "Report a copy" spec and the first form on the web (a Worker route that saves a report and emails us); founder's own profile.
- Prove: the pipe works end to end on a real domain with a real inbox.
- Cost: about $6 (DMCA agent) plus domain, already bought. Email on Resend free tier: 3,000 per month, 100 per day, see [Resend pricing](https://resend.com/pricing) (sources agree; confirm on the page). Infra: Cloudflare free tier `[inferred]`.
- Kill risk: a signup wall or deliverability problem (codes go to spam) that blocks the first creators.
- **Exit test:** (a) emera.social, api.emera.social and `/@roy` return HTTP 200; (b) a sign-in code reaches an outside Gmail inbox, not spam, in under 60 seconds, 3 of 3 tries; (c) @emerasocial claimed on TikTok, YouTube and Instagram (3 of 3); (d) DMCA agent confirmation number in hand; (e) every Review card for M0 answered.

### M1 - first 100 creators (about 6 weeks, by Dec 31, 2026)

- Build: invite links; "Report a copy" in the app and web with the notice builder (creator confirms, we send); a small ops page for us to file and track; dataset table; profile import (bring old posts over); public repo with CONTRIBUTING and 10 starter issues; error alerts and visitor numbers; manual CSAM and abuse basics (below).
- Prove: creators will report copies and the notices work.
- Cost: infra under $60 per month `[inferred, free tier plus small extras $5 to $20, architecture section 2]`; counsel for terms and notice template $1,500 to $3,000 one-off `[inferred]`; the founder's and our time filing about 100 notices.
- Kill risk: creators have no copies to report, or hosts ignore us. If fewer than 10 reports come from 100 creators in 30 days, the wedge or the promise is wrong and we rewrite it before M2.
- **Exit test:** 100 creators each with at least 3 posts; at least 40 reports filed and 30 notices sent; at least 50% of sent notices end in removal within 14 days; median time from report to notice sent under 24 hours; at least 30% of creators have invited someone who signed up; zero unreviewed CSAM reports older than 24 hours.

### M2 - 1,000 creators (about 14 weeks, by mid-Feb 2027, stretch to Mar)

- Build: export of everything you made and your follower list; passkeys; creator dashboard (your reports, outcomes, receipts); public cost page and donate button; open feeds with "why this post"; 12-month plan for the nonprofit home; contributor program with bounties.
- Prove: creators stay, report volume scales on a small team, outsiders contribute.
- Cost: hosting about $40 to $60 per month at 1,000 creators ([architecture.md](architecture.md): $40), 0 for scans, manual takedown help about 8 hours a week `[inferred: 30 to 100 reports a month]`, counsel retainer `[inferred]`.
- Kill risk: a moderation or safety incident (CSAM, harassment) with no staff, or losing accounts. Mitigation in section 6.
- **Exit test:** 1,000 creators; 30-day retention (posted at least once in days 23 to 30) at least 35% `[target, inferred]`; at least 300 reports in the dataset with at least 100 from outside the open web; 5 outside contributors with merged changes; a 501(c)(3) host or filed Form 1023 in writing; hosting under $150 per month; export-and-leave tested by 10 people.

### M3 - 10,000 creators (about Q3 2027)

- Build: automatic matcher pilot on opt-in creators only, trained on the dataset; tips and Premium on Stripe Connect; first payouts; video on our own HLS encoding; hired trust-and-safety and takedown contractor.
- Prove: a matcher that beats our own bar, and money flows to creators.
- Cost: hosting $359 per month at 10,000 creators; light scans $697 per month if the matcher uses a paid API, less if self-hosted ([architecture.md](architecture.md) section 5); one contractor about $3,000 per month ([architecture.md](architecture.md): $0.5 person at 10k); total about $4,000 to $4,500 per month `[inferred sum]`.
- Kill risk: the matcher misses the copies that matter (inside closed platforms stay invisible), so the "protected everywhere" line must stay "the open web and what you report".
- **Exit test:** matcher recall at least 80% at false positives at most 5% on the 20% hold-out (at least 400 confirmed reports in it); 3% of creators on Premium; first $10,000 paid to creators; 10,000 creators; cost per creator per month under 40 cents with people included.

### M4 - 100,000 creators (about Q2 2028)

- Build: automatic scanning for everyone at light cadence, full cadence for Premium; video matching; platform integrations (Meta IP Reporting API if approved: [Meta](https://developers.facebook.com/blog/post/2022/10/25/introducing-intellectual-property-reporting-api/)); election of board seats; licensing marketplace.
- Prove: cost per creator holds, and protection pays for itself.
- Cost, from [architecture.md](architecture.md) section 5 at 100,000 creators: hosting $3,586 per month; light scans $6,997; full scans for all would be $27,997, so full cadence is Premium only (3,000 Premium x 80 units x $3.50 per 1,000 = about $840); people: 2 to 4 on takedowns and trust-and-safety at $6,000 each, so about $25,000 to $45,000 per month all-in `[inferred]`.
- Kill risk: donations and Premium do not cover people. Premium at 3% is $12,000 per month; 1.5% donating $5 is $7,500 per month; the gap is a grant or fiscal-host line item.
- **Exit test:** 100,000 creators; cost per creator per month under 30 cents; monthly income at least 100% of monthly cost for 3 months in a row; at least 15,000 takedowns filed in a quarter with at least 65% removed; 12 months of costs in reserve or committed.

## 4. Growth engine

A loop, in order of strength:

```
creator finds a copy -> Report a copy -> removed -> Taken-down receipt posted
      ^                                                     |
      +---- friends ask "how?" -> invite link -> signs up --+
```

| Lever | How it compounds | First target |
| --- | --- | --- |
| Invites | Every creator gets invite links (API has them; 10 per user per day). A removal receipt carries the link. | 2 invites per creator by M1 |
| Creator protection | The receipt, plus a public "removed this week" counter (with consent). Proof, not claims. | 100 receipts shared by M2 |
| Open source | Public repo at M1, AGPL servers, MIT client SDKs. 10 starter issues, bounties from the community share of surplus at M3. Contributors also write the platform connectors (one per marketplace). | 5 outside contributors by M2, 150 by Y1 |
| Press | Three honest stories: "the stolen-art takedown desk run by a nonprofit", the public dataset, the public cost page. One story per milestone, no launch hype. Never a rival pitch. | 1 piece per milestone |
| Creator orgs and unions | The Authors Guild-led coalition, the Graphic Artists Guild, Concept Art Association, Professional Photographers of America ([source](https://www.publishersweekly.com/pw/by-topic/industry-news/licensing/article/91920-authors-guild-meets-with-legislators-over-generative-ai-concerns.html)). Offer: free takedown help for members, their members are our first cohort. Needs an intro. | 1 org partner by M2 |
| Other open social projects | Our dataset and takedown help usable by any app; the Social Web Foundation as an ally ([Interledger gave $200,000 to the Social Web Foundation](https://interledger.org/es/node/1653)). | 1 joint post by M2 |

Cold-start rule: no feature goes in the app that does not serve post, report, or invite. Everything else waits.

## 5. Money

Nonprofit funding, in order of when it kicks in. Costs come from [architecture.md](architecture.md) section 5 (hosting about 4 cents per creator per month; people are the biggest line).

Corrections to the one-pager: NLnet's NGI Zero Commons Fund closed its final call on June 1, 2026 and paused open calls while it reviews the programme ([NLnet](https://www.nlnet.nl/commonsfund)), so do not count on it. Open Collective Foundation, the 501(c)(3) host, dissolved at the end of 2024 ([Open Collective statement](https://blog.opencollective.com/open-collective-official-statement-ocf-dissolution/)).

| Source | What it is | Link | Kicks in | Status |
| --- | --- | --- | --- | --- |
| Cloudflare for Startups credits | Credits for hosting; amounts sources disagree on ($10,000 to $250,000+), usually 1 year | [cloudflare.com/startups](https://cloudflare.com/startups/) | M0 apply, M1 to M3 use | Needs the LLC or entity; nonprofit eligibility unconfirmed |
| Donations | Open Collective / GitHub Sponsors / own page with the live cost page | [Open Source Collective](https://opencollective.com/opensource/updates/fees-arent-changing-but-how-we-show-them-is) (10% fee, a 501(c)(6), so gifts are not tax-deductible) | M2 (cost page + button) | 1.5% of users x $5 per month covers costs from about 30k users (one-pager) |
| NLnet Open Social / other NLnet calls | Fediverse and open-social grants | [NLnet Open Social](https://nlnet.nl/opensocial/) | Next call, date unknown | Commons Fund paused; check when the successor opens |
| OpenAI Foundation Frontier for All | $100M total: 2-year funded AI-engineer Fellows at nonprofits, then grants and OpenAI expert help (announced 2026-12-03) | [announcement](https://openaifoundation.org/news/introducing-frontier-for-all), [future hosts form](https://fellowship.sites.openaifoundation.org/future-hosts) | After the 501(c)(3) at M2 | Not eligible while under the LLC: hosts must be nonprofits that hire full-time engineers; cohort 1 was invite-only (30 orgs) |
| Interledger Grant for the Web | Web Monetization grants; 2025 round was $400,000 total | [interledger.org/grant-web](https://interledger.org/grant-web) | Next call, status unconfirmed | Fit: creator payouts via Web Monetization `[inferred]` |
| Open Technology Fund, Internet Freedom Fund | Rolling, up to $900,000 | [OTF](https://www.opentech.fund/) `[inferred url]` | Apply at M2 | Fit weak: needs an internet-freedom angle (own accounts, no platform lock-in) |
| Internet Society Foundation | "Beyond the Net" program listed as open | [isocfoundation.org](https://www.isocfoundation.org/) | Apply at M2 | Scope unconfirmed |
| Sovereign Tech Agency | Germany; funds critical open-source infrastructure, Standards program paid ~EUR 5,000 a month stipends (closed May 2026) | [sovereign.tech](https://www.sovereign.tech/) | Year 2 | Fit: only the protocol-level parts, not the app |
| Mozilla Open Web Fund | Open-web projects; no 2026 deadline found | [grantedai listing](https://grantedai.com/grants/open-web-fund-mozilla-foundation-c7b819e6) | Check | Unverified, third-party listing |
| Foundation funds (Knight, Ford, Omidyar, others) | Not found in search this run | - | Year 2 | `[inferred]` they fund creators' rights and open social web; research before pitching |
| Premium | $4 per month: storage, rescans, notice builder, analytics | one-pager | M3 | 3% of creators |
| Creator fees | 5% on tips, subscriptions, licensing | one-pager | M3 | Revenue is tiny until creators earn through us |
| Hosted servers for brands and communities | one-pager | | M4 | `[inferred]` |

Cost-to-income by milestone (monthly): M1 about $60, covered by credits and founder; M2 about $150 plus counsel, covered by credits and founder; M3 about $4,500, needs $4,500 (grants, donations, Premium at 3% of 10,000 x $4 = $1,200); M4 about $25,000 to $45,000, needs $25,000 to $45,000 (Premium $12,000, donations $7,500, the rest grants or licensing).

Who holds the money (decided: `entity` in `data/plan.json`): start under Techguyver Labs LLC (the plan page default), move to a 501(c)(3) at M2. Options: Software in the Public Interest (a 501(c)(3) that took in projects after Open Collective Foundation closed, [source](https://opencollective.com/rwf2/updates/fiscal-host-transition); fit unconfirmed), your own 501(c)(3) (months), Open Source Collective (10%, not a charity). Hack Club's HCB is for teen-led projects, so it is out ([HCB](https://help.hcb.hackclub.com/en/articles/15409923-who-can-apply-for-fiscal-sponsorship)). Warning: creator payouts through a fiscal host may be restricted `[inferred]`; ask each host before applying.

## 6. The hard problems

| Problem | Our answer | Honest limit |
| --- | --- | --- |
| Copies inside closed platforms (Instagram, TikTok feeds) | Creators report what they see; we file with the platform's form or API. Meta's IP Reporting API is open to rights holders and their agents by application ([Meta](https://developers.facebook.com/blog/post/2022/10/25/introducing-intellectual-property-reporting-api/)); apply at M1. Agents on TikTok need a signed authorization letter (secondary source, architecture section 4). We never say "we watch Instagram". | We will not see them without the creator. YouTube Content ID is closed to individuals ([YouTube](https://support.google.com/youtube/answer/1311402)). |
| Crop-proof matching | Dataset first. Test a second matcher (SSCD, local features) against real crops and flips once there are 2,000 confirmed reports. Add flipped-hash lookup at once. | PDQ fails at 2% crop and on a flip (spike). CLIP failed. No promise until the hold-out test passes. |
| Moderation and CSAM | Day 0: no uploads public until a hash check runs. Cloudflare's free CSAM Scanning Tool on images served from the cache ([docs](https://developers.cloudflare.com/cache/reference/csam-scanning/)), PhotoDNA application, NCMEC CyberTipline registration; 18 U.S.C. 2258A makes reporting known CSAM a legal duty. Report button, public moderation log, a trust-and-safety contractor by M3, stackable labelers. | Whether Cloudflare's tool alone meets our 2258A duty needs counsel (sources conflict). Staff is the biggest cost at scale. |
| AI-generated fakes | Signed capture where a camera signs (Pixel, Leica, Canon), sign at upload otherwise, label unverified media in words. Tiers say exactly what was checked. | C2PA is stripped by re-encoding; most phones do not sign at capture. |
| Registry poisoning (a thief uploads first) | A near match to an earlier hash is held for review, not auto-credited. Earlier public date or camera credential wins. Counter-notice path from day one. | Review is human work. |
| Cold start | One wedge (section 2), 200 hand-sent DMs, 20 founding creators, free takedowns, invites with receipts. Import brings over posts people already made elsewhere (Bluesky, Mastodon, feeds). | A feed with 100 people is quiet. Profile pages and shareable receipts work without a feed. |
| Legal: DMCA agent | Register a designated agent with the Copyright Office: $6 per designation, renew every 3 years ([FAQ](https://www.copyright.gov/rulemaking/onlinesp/NPR/faq.html), [directory](https://www.copyright.gov/dmca-directory/)); needed to keep safe harbor under 17 U.S.C. 512(c)(2). Do it before any user uploads go public. | Fee and cycle come from the Office FAQ and law-firm summaries; confirm on the filing page. |
| Legal: wrong takedowns | Creator confirms every report; recorded authorization; counsel-reviewed template; fair-use check; never send on a match alone. Registration is not needed to send a notice but is needed to sue for US works `[inferred]`; "help them sue" is a referral. | Liability under 512(f) is ours as sender. |
| Legal: nonprofit | LLC now, 501(c)(3) via host or own filing by M2; AGPL code; no equity. | Own 501(c)(3) takes months `[inferred]`. |
| Legal: name | US search found no live EMERA mark in classes 9, 38, 41, 42, 45; Canada and EU unchecked; Emera Inc. (a big Canadian utility) is the likely objector; an App Store app "Emera" by Emera AI Inc. exists ([emera-checks.md](emera-checks.md)). | Get Canada and EU checked before spending on brand; use "Emera Social" or a descriptor in store listings. |
| Data and key custody | D1 and R2 only; signing key kept offline as a copy; hourly backups to R2. | Backups are tested by restoring into an empty database. |

## 7. First 90 days, by week

Week 1 starts Monday 2026-11-16. M0 ends week 1. M1 target is week 7. M2 begins in week 13.

| Week | Dates | Do |
| --- | --- | --- |
| 1 | Nov 16 | M0: go live on emera.social; Resend sign-in email; handles claimed; DMCA agent filed; brand pick answered; Cloudflare for Startups applied; Canada/EU trademark looked up |
| 2 | Nov 23 | "Report a copy" form + saved report + email to us; ops page; dataset table; founder's profile and 10 posts; counsel booked |
| 3 | Nov 30 | Invite links live; app build on TestFlight and a web build; DMs to the first 20 founding creators (founder's list); privacy and terms for reports |
| 4 | Dec 7 | 20 founding creators in; we file their first notices by hand; CSAM hash check on upload; report button; public moderation log skeleton |
| 5 | Dec 14 | Notice builder (creator confirms); counsel-approved template; error alerts and visitor numbers; profile import; Meta IP Reporting API application |
| 6 | Dec 21 | 50 creators; first Taken-down receipts; open-source repo (leak scan first), CONTRIBUTING, 10 starter issues |
| 7 | Dec 28 | M1 check: 100 creators, 40 reports, 50% removal. Rewrite the wedge if the kill test hit |
| 8 | Jan 4 | Load test; export of posts and followers; dataset terms live |
| 9 | Jan 11 | 300 creators; first creator-org intro calls; one press story (dataset + takedown desk) |
| 10 | Jan 18 | Passkeys; dashboard (reports, outcomes, receipts); public cost page and donate button |
| 11 | Jan 25 | 600 creators; fiscal-host applications sent (2 to 3); first grant applications (Open Technology Fund, Internet Society Foundation, Interledger if open) |
| 12 | Feb 1 | Open feeds with "why this post"; contributor bounties; export-and-leave test with 10 people |
| 13 | Feb 8 | M2 check: 1,000 creators, 300 reports, 5 outside contributors, host in writing. Decide whether to start the matcher pilot |

## 8. App Review log

Live state of the iOS app (app id `6834311747`). Update here, never in CLAUDE.md. Checked in App Store Connect 2026-12-11.

| Build | Date | What happened |
| --- | --- | --- |
| 1 | 2026-11-13 | Version 1.0 rejected 2026-11-14 under 2.1 Information Needed (video, demo login, account deletion) |
| 2 | 2026-11-13 | Uploaded; App Store Connect lists no submission of its own (only 3c2f646f and fb831508 exist) |
| 3 | 2026-11-17 | Submission `fb831508` for 1.0, set A screenshots, waiting for review since 17 Nov |
| 4 | 2026-11-24 | Uploaded, never submitted |
| 5 | 2026-11-28 | Commit 05d9fa8. Roy 9:57 AM Bangkok: release now. Submission fb831508 (build 3) canceled, build 5 attached to 1.0, notes gained "Changes in build 5", new submission `8fadfe8e` waiting for review; releases by itself on approval |
| 6 | 2026-12-19 | Approved & `READY_FOR_SALE` (`READY_FOR_DISTRIBUTION`) on App Store Connect (verified 2026-12-22). Next: iOS 1.1 Protect-first positioning (`apps/mobile/scripts/ios-1.1-metadata.json`) + Shield Tab 1. |
| 6 | 2026-12-10 | Commit 30d3415 (PR #17 Dec 4 sprint: saves, repost, drafts, caption edit, tags + mentions, data export, AI/sensitive/bot labels, mod log + appeals, why this post, suggestions; PR #18 Protect strip + Spotted a copy). Roy 7:25 PM Bangkok: build 5 waited 12 days, resubmit with improvements. 7:57 PM: submission 8fadfe8e canceled, build 6 attached, notes gained "Changes in build 6", new submission `260fd6a8` waiting for review |

### Submission 260fd6a8 (1.0 build 6, sent 2026-12-10 12:57Z) - unresolved issues 2026-12-10 9:15 PM Bangkok

Read 2026-12-11 with `ShowAndTell/bin/asc-rejection 260fd6a8-02d8-4353-86ee-b0d55ca6ebbe`. Reviewed on iPad Air 11-inch (M3). Reason code: **2.3 Performance: Accurate Metadata 2.3.6**. Apple's text, verbatim:

> The capability selected for the app's Age Rating is inconsistent with the content of the app. Since the app includes messaging and chat functionality, you must select "Yes" for "Messaging and Chat" in App Store Connect.
>
> Update the Age Rating selections to select "Yes" for "Messaging and Chat." The Age Rating selections can be found on the App Information page after selecting the app in App Store Connect.

Cause: age rating declaration `a76b94d9` had `messagingAndChat: false` while the app ships direct messages (`apps/api/src/chat.ts`). Fixed 2026-12-11 12:55 AM Bangkok by API PATCH; re-read shows `messagingAndChat: true` (social media and user content stay Yes). No new build needed. Left for Roy: reply in the App Review thread (text in `.claude/artifacts/app-review/260fd6a8-reply.txt`) and resubmit build 6.

### Submission 3c2f646f (1.0 build 1, sent 2026-11-13 14:27Z) - rejected 2026-11-14 3:29 AM Bangkok

Read 2026-11-28 with `ShowAndTell/bin/asc-rejection 3c2f646f-bcdc-4ffa-9447-c3fdf516879b`. Reason code: **2.1 Performance: App Completeness 2.1.0**. Apple's text, verbatim:

> Guideline 2.1 - Information Needed - New App Submission
>
> We need additional information to better understand the app and complete the review.
>
> Note: Before submitting, run the submitted build through your own testing and quality assurance process on supported physical devices. App Review is intended for apps and metadata that are complete and ready for App Store customers.
>
> If the app is ready for review, follow the directions below.
>
> Next Steps
>
> Add all of the following information to the Notes field of the App Review Information section in App Store Connect and resubmit your app for Review:
>
> 1. A screen recording captured on a physical device, running the latest operating system, demonstrating the app's functionality. The recording must begin with launching the app and show the typical user flow. If the app has any of the following, include them in the recording:
>
> - Account registration, login, and account deletion flows. Account deletion is required in apps that support account creation.
> - Any user-generated content, including the required content reporting and blocking mechanisms.
> - Accessing paid content or features within the app.
>
> 2. A description of the app's purpose and target audience, including the problem it solves and the value it provides
> 3. Instructions for setting up and accessing the app's main features, including any required login credentials or sample files
> 4. A list of the external services, tools, or platforms the app uses to deliver its core functionality (for example, data providers, authentication services, payment processors, or AI services)
> 5. Describe any regional differences in the app's features or content, or confirm that the app functions consistently across all regions
> 6. If the app operates in a highly regulated industry or includes protected third-party material, provide any relevant documentation or credentials to demonstrate you are authorized to provide these services or protected material
>
> Prevent Common Issues
>
> - Guideline 2.1 - Bugs and crashes: Apps are reviewed on physical devices to mirror real-world conditions. Test the app on each supported device platform before submitting. Use TestFlight to distribute builds for beta testing on real devices.
> - Guideline 2.1 - Accessing the app: If the app includes account-based features, provide up-to-date login credentials for a demo account in App Store Connect. If the app has multiple account types, provide credentials for each type in the Notes field.
> - Guideline 2.3.3 - Screenshots: App screenshots on the App Store must show the actual app in use, and not merely the title art, login page, or splash screen.
> - Guideline 3.1.1 - In-App Purchase: In-App Purchase products should be configured and submitted alongside the app.
> - Guideline 3.2 - Other Business Models: If your app is intended to be used by specific businesses, organizations or employees then use one of the other distribution options available to you through the Apple Developer Program Account.

Already fixed, checked against App Store Connect 2026-11-28:

| Apple ask | Where it is answered now |
| --- | --- |
| 1 Screen recording (launch, sign-up, login, UGC report + block, delete account) | Review notes link https://api.emera.social/media/AppReview-b2.mp4 (HTTP 200); delete account shipped in build 2 |
| 2 Purpose and audience | Notes section "1. What Emera is for" |
| 3 Setup + login | Notes "2. How to use it" + demo login `review@emera.social` (code in key `EMERA_REVIEW_CODE`, `demoAccountRequired: true`) |
| 4 Outside services | Notes "3. Outside services" (Cloudflare, Resend, Sentry, optional Bluesky/blog import) |
| 5 Regions | Notes "4. Regions" |
| 6 Regulated / third-party material | Notes "5. Regulated industry or third-party material" |
| 2.3.3 Screenshots | Set A uploaded with build 3 (plan.json done ref 74376b8) |

Superseded by submission `fb831508` (1.0 build 3, sent 2026-11-17 2:18 PM Bangkok), state WAITING_FOR_REVIEW, item READY_FOR_REVIEW. Nothing to resubmit for 3c2f646f.

## Sources

Read this run (2026-11-13): [NLnet Commons Fund](https://www.nlnet.nl/commonsfund), [NLnet Open Social](https://nlnet.nl/opensocial/), [Copyright Office FAQ](https://www.copyright.gov/rulemaking/onlinesp/NPR/faq.html), [Open Source Collective fees](https://opencollective.com/opensource/updates/fees-arent-changing-but-how-we-show-them-is), [Open Collective on OCF dissolution](https://blog.opencollective.com/open-collective-official-statement-ocf-dissolution/), [HCB eligibility](https://help.hcb.hackclub.com/en/articles/15409923-who-can-apply-for-fiscal-sponsorship), [Interledger Grant for the Web](https://interledger.org/grant-web), [Interledger to Social Web Foundation](https://interledger.org/es/node/1653), [Cloudflare for Startups](https://cloudflare.com/startups/), [Cloudflare CSAM Scanning Tool](https://developers.cloudflare.com/cache/reference/csam-scanning/), [Meta IP Reporting API](https://developers.facebook.com/blog/post/2022/10/25/introducing-intellectual-property-reporting-api/), [Free Our Feeds (TechCrunch)](https://techcrunch.com/2025/01/13/a-new-campaign-aims-to-safeguard-social-media-from-billionaires-using-blueskys-underlying-tech), [Cara growth (Dataconomy)](https://dataconomy.com/2024/06/07/what-is-cara-app-and-how-to-use-it), [creator coalition (Publishers Weekly)](https://www.publishersweekly.com/pw/by-topic/industry-news/licensing/article/91920-authors-guild-meets-with-legislators-over-generative-ai-concerns.html), [Resend pricing](https://resend.com/pricing). Search results were summaries of pages, not the pages: grant amounts and deadlines need a check on the funder's own site before any application.
