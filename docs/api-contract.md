# API contract v0

The app (`apps/mobile`) and the API (`apps/api`) both build against this. Change it here first, then in both.

Base URL in dev: `http://agora-api.localhost:5036` (port claimed with `ports claim agora-api`). JSON everywhere. Auth is a bearer token: `Authorization: Bearer <token>`. Errors look like `{ "error": { "code": "string", "message": "plain words" } }`.

The brand name is never hardcoded. Read it from `packages/brand/brand.json`.

## Accounts (our own, passkeys next)

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/auth/start` | `{ email }` | `{ ok: true }` - emails a 6-digit code (dev: code printed to the API log, no email sent) |
| POST | `/v1/auth/verify` | `{ email, code }` | `{ token, user, isNew }` |
| POST | `/v1/auth/handle` | `{ handle, displayName }` | `{ user }` - first sign-in picks a handle (`[a-z0-9_]{3,20}`) |
| GET | `/v1/me` | - | `{ user }` |
| POST | `/v1/auth/logout` | - | `{ ok: true }` |

`user` = `{ id, handle, displayName, bio, links, avatarUrl, role, createdAt }` (`links` is a list of up to 5 http(s) URLs; `role` is `admin`, `mod`, `creator` or null, shown as a badge by the name; `admin` and `mod` can delete any channel message)

## Media (our storage, R2)

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/uploads` | `{ contentType, bytes, seconds? }` | `{ uploadId, uploadUrl }` |
| PUT | `uploadUrl` | raw file bytes | `{ media }` |
| PUT | `uploadUrl/parts/:n` | raw bytes of part `n` (1 to `partCount`) | `{ partNumber, etag }` |
| POST | `uploadUrl/complete` | `{ parts: [{ partNumber, etag }] }` | `{ media }` |

`media` = `{ id, kind: "image"|"video", contentType, width, height, alt, url, sha256, proof }`. `alt` is the description for people who cannot see it, an empty string when none was given. Images posted without an alt get one written automatically a few seconds after the post is created (Workers AI `@cf/moondream/moondream3.1-9B-A2B`, one sentence under 150 characters, also added to post search); an alt a person or import set is never overwritten, videos are skipped, and with no AI binding or on a model error the alt stays empty. Clients send no extra field and re-read the post to see it. `proof` = `{ sha256, signedAt, signer }` - who uploaded it, and when, signed by the server. C2PA comes later.

Images (jpeg, png, webp, heic, up to 20 MB) are re-encoded on upload to WebP, longest side at most 2048 px, quality 82, with all metadata (EXIF, GPS) removed; `contentType` and `url` then say `image/webp`. `proof.sha256` is the stored file anyone can download; `proof.sourceSha256` is the file the creator sent. If the re-encoder is down, the original is stored and both hashes match. Videos get `width`/`height` read from the file (phone rotation applied). A video longer edge over 1920 px, up to 60 s and under 100 MB, is re-encoded in the background to H.264 1080p MP4 a minute or so after upload: the `url`, `sha256` and `signature` then change, `signedAt` and `sourceSha256` stay. Every video gets `posterUrl`, a JPEG frame at 1 s (0 s for shorter clips, longest side 1280 px), filled in by the same background job seconds after upload; until then it is `null` and the app shows the first frame of the video itself. Images have `posterUrl: null`. Every video with speech also gets `captionsUrl`, a WebVTT file (`text/vtt`) written by Workers AI Whisper (`@cf/openai/whisper-large-v3-turbo`, spoken language detected) in the same background job; short lines of up to ~7 words. It is `null` for images, for videos nobody speaks in, and until the job finishes. The app shows captions only when the viewer turns them on (CC button, remembered like sound); the public post page adds them as a `<track kind="captions">`. Notification `thumbUrl` uses the poster for a video post.

Limits v0: images up to 20 MB (jpeg, png, webp, heic), video up to 2 GB and 10 minutes (mp4, mov). 100 MB (104,857,600 bytes) is the Cloudflare request body cap on the Free plan for `api.emera.social`; a bigger request gets a 413 from Cloudflare before the Worker runs, so no request body is ever bigger than 100 MB. `seconds` on `POST /v1/uploads` is optional: over 600 it is refused right away with 413 `too_long`. The PUT reads the length from the file itself and refuses a video over 600 s the same way, deleting the upload.

Videos over 100 MB (104,857,600 bytes) upload in parts of 50 MB, so app builds that only know the single PUT keep working up to 100 MB. `POST /v1/uploads` then also returns `partSize` (52,428,800) and `partCount`, and the single PUT answers 409 `use_parts`. Send part `n` as bytes `(n-1)*partSize` up to `n*partSize` (the last part is the rest) with `PUT uploadUrl/parts/:n`; a wrong size is 400 `bad_part_size`, part 1 that is not a video is 415 `bad_file`. Parts can go in any order and a failed part can be sent again. Then `POST uploadUrl/complete` with every `{ partNumber, etag }` the part PUTs returned (400 `bad_parts` if any is missing, 400 `parts_missing` if R2 does not have them); it runs the same checks as the single PUT (10 minute rule, sha256, signature, background job) and returns `{ media }`. Unfinished part uploads are dropped by R2 after 7 days. Videos of 100 MB or more get no poster and are not shrunk (Media Transformations takes up to 100 MB in), so `posterUrl` stays `null` and the app shows the video's first frame.

## Posts

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/posts` | `{ mediaIds: [], caption, alt?, createdAt? }` | `{ post }` - `alt` is an object `{ "<mediaId>": "description" }`, up to 1000 characters each, only for files in this post (`bad_alt` otherwise) | `createdAt` (ISO, past only) is for imports.
| GET | `/v1/posts/:id` | - | `{ post }` |
| PATCH | `/v1/posts/:id` | `{ caption }` | `{ post }` - owner only (404 for anyone else), same caption rules as create (`bad_caption`); sets `editedAt`, re-indexes search |
| DELETE | `/v1/posts/:id` | - | `{ ok: true }` (owner only) |
| PATCH | `/v1/posts/:id/labels` | `{ aiMade?, sensitive? }` (booleans) | `{ post }` - owner only (404 for anyone else, 401 signed out); omitted keys stay as they were |
| POST | `/v1/posts` with `draft: true` | `{ mediaIds: [], caption?, alt?, draft: true }` | `201 { post }` saved as a draft: no daily-cap count, not searchable, no notifications, `createdAt` is the save time and `createdAt` in the body is ignored |
| GET | `/v1/me/drafts` | - | `{ posts: [post] }` your drafts, newest first (up to 100); `GET /v1/posts/:id` on a draft is 404 for everyone but you |
| POST | `/v1/posts/:id/publish` | `{ caption? }` | `{ post }` owner only, draft only (404 `not_found` otherwise); sets `createdAt` to now, counts toward `POSTS_PER_DAY` (429 `daily_posts`), indexes it for search |
| GET | `/v1/users/:handle` | - | `{ user, posts: [] }` newest first, `?cursor=` pages |
| GET | `/v1/feed` | - | `{ posts: [], cursor }` - newest first from everyone (chronological; ranking comes later). `?mode=following` (sign-in required) returns only people you follow. Signed-in viewers never see posts from accounts they blocked or muted, or that blocked them |
| GET | `/v1/feed/rules` | - | `{ rules: [{ id, template, source, emittedBy }] }` public, cacheable (1 hour). Every reason a post can be in a feed, in plain words, with a link to the source file on GitHub. `emittedBy` is `api` or `app` (the app places sponsor cards itself) |

`post` = `{ id, author: user, caption, media: [media], createdAt, editedAt, url }` - `editedAt` is an ISO time after the owner changed the caption, else `null`; the app and `/p/:id` show a small "Edited" mark. The signed proof covers the files, never the caption, so edits do not touch it.

Posts from `GET /v1/feed`, `GET /v1/search?type=posts` and `GET /v1/users/:handle` also carry `why: { rule, text }`: the rule that put the post there (`following`, `newest`, `search`, `profile`; the app adds `sponsor` for sponsor cards) and a plain sentence that is true for that code path, e.g. `You follow @maker`. Nothing is ranked, so no text says "recommended". Single-post responses carry no `why`.

Labels: every `post` also carries `labels: { aiMade, sensitive }` (both default false). `POST /v1/posts` takes optional `aiMade` and `sensitive` booleans (`bad_labels` if not boolean). They are what the maker says, never a detection result. `GET /v1/posts/:id/proof` adds `aiMade` (the maker said it was made with AI). Sensitive posts render blurred with a tap to show on the app and `/p/:id`; their link-preview card and embed carry no picture of the post.

## Reports (copies of your work)

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/reports` | `{ postId, url, note? }` | `201 { report: { id, status } }` |
| GET | `/v1/reports` | - | `{ reports: [{ id, postId, url, note, status, createdAt }] }` the caller's own, newest first |
| GET | `/v1/posts/:id/proof` | - | `{ proof: { postId, author: { handle, displayName, role, verifiedBy }, firstPostedAt, files: { total, intact }, imported: { from, link, originalDate } \| null } }` public; `intact` counts files whose stored signature still matches (HMAC with `PROOF_SECRET`) |
| GET | `/v1/mod/reports` | - | every report, newest first, with `reporter`; admin or mod only (403 otherwise) |
| PATCH | `/v1/mod/reports/:id` | `{ status }` | `{ report }`; `status` is `sent`, `filing`, `taken_down` or `not_removed` (`bad_status`); admin or mod only |

Only the post's author can report a copy of it (403 `forbidden` otherwise). `url` must be http(s), up to 2048 characters; `note` up to 2000. Unknown post is 404, bad input 400 (`bad_post`, `bad_url`, `bad_note`). `status` starts as `sent` (rows from before migration 0022 read `new`, returned as `sent`); report rows also carry `updatedAt` and `thumbUrl`. Each report is also emailed to `REPORTS_TO` when that variable is set.

`user` also carries `followers`, `following` and, when the request is signed in, `viewer: { following, blocked, muted }`.

## Moderation log and appeals

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/v1/mod/log` | - | public, newest first, `?cursor=&limit=` (max 50): `{ actions: [{ id, action, targetKind, target, rule, reason, moderator, createdAt, appealOf, appeal }], cursor }` |
| GET | `/v1/mod/actions/:id` | - | `{ action, canAppeal }`; only the affected person (404 for anyone else) |
| POST | `/v1/mod/actions/:id/appeal` | `{ text }` | `201 { appeal: { id, actionId, status: "open" } }`; 401 signed out, 403 not the affected person, 409 already appealed or a decision (`already_appealed`, `not_appealable`), 400 `bad_text` (3 to 1000 characters) |
| GET | `/v1/mod/appeals` | - | `{ appeals: [{ id, text, createdAt, action }] }` open ones, oldest first; admin or mod only |
| POST | `/v1/mod/appeals/:id` | `{ decision, reason }` | `{ appeal: { id, status, decidedAt, decisionReason }, restored }`; `decision` is `upheld` or `reversed`; 409 `already_decided`; admin or mod only |
| POST | `/v1/mod/queue/flag/:id` | `{ action: "remove", rule, reason }` | removes the flagged post and its files, resolves its open flags, writes the log row, notifies the author; `rule` is one flag reason (`bad_rule`), `reason` 3 to 500 characters (`bad_reason`); returns `{ item, modActionId }` |

`action` is `remove_post`, `appeal_upheld` or `appeal_reversed`. `target` reads "a post by @handle": removed content, reporters, appeal text and moderator identity (only `moderator`: `mod` or `admin`) are never in the log. `appeal` is `null` or `{ status: "open"|"upheld"|"reversed", decidedAt }`; a decision is its own row with `appealOf` set to the original. A removal deletes the post and its files like an author delete, so `restored` is always `false`: a `reversed` decision is recorded, logged and sent to the person, but nothing is put back.

## Follow, block and mute

All writes need a signed-in user with a handle. Each returns `{ user }` with fresh counts and `viewer` flags. Repeating a call is safe.

| Method | Path | Returns |
| --- | --- | --- |
| POST | `/v1/follows/:handle` | follow. 400 `self` for your own handle, 403 `blocked` if you blocked them, 404 if they blocked you |
| DELETE | `/v1/follows/:handle` | unfollow |
| GET | `/v1/users/:handle/followers` | `{ users: [], cursor }` newest first, `?cursor=&limit=` pages |
| GET | `/v1/users/:handle/following` | `{ users: [], cursor }` same shape |
| GET | `/v1/suggestions` | sign-in required. `{ users: [] }` up to 20 people to follow, each a `user` plus one `reason` stating the rule that picked them: `Followed by @a` / `Followed by @a and N other(s)` (followed by people you follow, most shared first), then `Posting this week` (posted in the last 7 days, newest first), then `New on Emera` (joined in the last 30 days). Only people with a handle and at least one post; never you, people you follow, blocked either way, or muted |
| POST | `/v1/blocks/:handle` | block: removes follows in both directions |
| DELETE | `/v1/blocks/:handle` | unblock |
| GET | `/v1/me/blocks` | `{ users: [], cursor }` accounts you blocked |
| POST | `/v1/mutes/:handle` | mute: their posts leave your feeds, nothing else changes |
| DELETE | `/v1/mutes/:handle` | unmute |
| GET | `/v1/me/mutes` | `{ users: [], cursor }` accounts you muted |

Lists and feeds hide accounts that are blocked in either direction with the viewer. A profile or list owned by someone who blocked you returns 404.

## Public pages (served by the API Worker, server-rendered, no login)

| Path | What |
| --- | --- |
| `/@:handle` | Profile grid, with `og:` tags so a shared link shows a preview |
| `/p/:id` | One post, big, with `og:image` set to its share card, `twitter:card=summary_large_image` and an oEmbed `<link rel="alternate">` |
| `/p/:id/card.png` | 1200x630 PNG share card: the post's first photo (or video poster), maker name and handle, a proof line in words. Cached 1 h in the browser, 1 day at the edge. 404 for an unknown post |
| `/oembed?url=` | oEmbed 1.0 JSON (`type: "rich"`, iframe `html`, `thumbnail_url` = the card) for a `/p/:id` link on `emera.social`, `www.`, `api.`, `app.` or the request host. 400 with no or a malformed `url`, 404 for a non-Emera link or unknown post, 501 for `format=xml`. `maxwidth` (240 to 550) and `maxheight` shrink the iframe |
| `/embed/:id` | Small iframe-safe page for one post (first media, name, caption, link back to `/p/:id`); no download controls; any site may frame it |
| `/@:handle/feed.xml` | Atom feed of that creator's 50 newest posts, one `rel="enclosure"` link per file. 404 for an unknown handle |
| `/feed.xml` | Atom feed of the 50 newest posts from everyone |

## Invites

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/invites` | `{ maxUses? }` (1 to 10, default 1) | `{ code, url }` - signed-in users make invite links; 409 `invite_limit` after 20 invites, 429 after 10 in a day |
| GET | `/v1/invites` | - | `{ invites: [{ code, url, uses, maxUses, createdAt, joined: [{ handle, displayName }] }], limit }` - newest first, only the caller's own |
| GET | `/v1/invites/:code` | - | `{ valid, invitedBy }` |

Sign-up needs an invite code while invites are on (`INVITES_REQUIRED=true`). With invites off (every env today) anyone can sign up; an invite code sent to `/v1/auth/start` still records who joined from that link (no use cap). `GET /v1/invites` also returns `open: true` then.

## Likes, comments, notifications

Post JSON also carries `likeCount`, `commentCount`, `viewCount` (people who watched, see `/view`) and `viewer: { liked }` (`liked` is false when the request has no sign-in).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/posts/:id/like` | - | `{ liked: true, likeCount }` - safe to repeat |
| DELETE | `/v1/posts/:id/like` | - | `{ liked: false, likeCount }` |
| POST | `/v1/posts/:id/view` | - | body `{ device? }` (install id, 8-64 word chars). `{ viewCount }` - video posts only (`400 not_video` otherwise); counts each signed-in person once, never the maker; a repeat 60 s or more after that person's last play adds a play; the app sends it after 2 s of play with the video at least 60% on screen |
| GET | `/v1/posts/:id/views` | public | `{ postId, viewCount, plays, followers, newAccounts, sameDevice, sameNetwork, rule, ledger: [{ viewer, hour, follower, accountAge, plays, sameDevice, sameNetwork }], more }` - every view, newest first (up to 500), `viewer` is a 12-hex code unique to that person on that post only, `hour` rounded down, `accountAge` is `under a week` / `under a month` / `a month or more` at the time of the view. Rule and research: `docs/views.md` |
| GET | `/v1/posts/:id/comments` | - | `{ comments: [comment], cursor, total }` - top-level comments oldest first, each with its `replies` (oldest first); `?cursor=&limit=` pages, `total` counts replies too |
| POST | `/v1/posts/:id/comments` | `{ body, parentId? }` | `{ comment }` (201) |
| DELETE | `/v1/comments/:id` | - | `{ ok: true }` - the commenter or the post author; replies go with it |
| GET | `/v1/notifications` | - | `{ notifications: [notification], cursor, unread }` newest first, `?cursor=&limit=` pages |
| GET | `/v1/notifications/unread-count` | - | `{ unread }` |
| POST | `/v1/notifications/read` | `{ ids? }` | `{ ok: true, unread }` - no `ids` marks everything read |

`comment` = `{ id, postId, parentId, author: user, body, createdAt, replies: [comment] }`. `body` is 1 to 500 characters after trimming. `parentId` must be a top-level comment on the same post, so threads are one level deep (`bad_parent` otherwise). More than 10 comments in a minute from one person returns 429 `slow_down`. Errors: `bad_comment`, `comment_too_long`, `bad_parent`.

`notification` = `{ id, kind: "like"|"comment"|"reply"|"follow"|"spotted"|"checked"|"mention"|"repost"|"mod_action", actor: user, count, postId, thumbUrl, commentId, modActionId, preview, createdAt, read }`. Likes on the same post fold into one unread notification (`count` grows, `actor` is the latest person). Nobody is notified of their own actions. `follow` notifications are created by the follow endpoints through `notify()` in `apps/api/src/notifications.ts`. `checked` is written by the monthly free scan (`actor` is the user, `count` = copies found, `preview` = the sentence to show, no post).

## Reposts

Post JSON also carries `repostCount` and `viewer.reposted`. Reposting puts someone else's post in your followers' Following feed, always credited to the maker and never copied. No quote-posts.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/posts/:id/repost` | - | `{ reposted: true, repostCount }` - safe to repeat; `401` signed out; `404` unknown post or one whose author blocked you or you blocked; `400 own_post` for your own post |
| DELETE | `/v1/posts/:id/repost` | - | `{ reposted: false, repostCount }` - safe to repeat |

`GET /v1/feed?mode=following` also returns posts reposted by people you follow. Each item is the original post (`author` is always the maker) and, when the repost is why it is there, carries `repostedBy: { handle, name }` (the most recent follower who reposted it). An item shows once, ordered by the newest of its post time (if you follow the maker) and its latest repost time; `cursor` pages that order. Reposts by blocked or muted people, and posts by blocked or muted makers, are left out. The Everyone feed (`mode=all`), profiles and search do not change. The maker gets a `repost` notification (`kind: "repost"`, folded per post like likes); deleting the post or the account removes the reposts.

## Spotted a copy, and the protected badge

Fans are the best way to find copies inside other apps. Anyone can tell a creator where they saw a copy; nothing is filed until the creator confirms.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/posts/:id/spotted` | `{ url, email? }` (no sign-in needed; a signed-in caller is stored as the reporter) | `201 { spotted: { id, status: "new" }, duplicate: false }`; the same link on the same post again is `200 ... duplicate: true` and changes nothing. 400 `bad_url` (not http/https, or on emera.social), 400 `bad_email`, 404 `not_found`, 429 `too_many` (1 per network per post per hour, 20 per network per day) |
| GET | `/v1/me/spotted` | - | `{ spotted: [{ id, postId, url, email, status: "new"\|"filed"\|"dismissed", reportId, createdAt, updatedAt, thumbUrl }] }` copies fans sent about the caller's posts, newest first |
| POST | `/v1/me/spotted/:id` | `{ action: "file"\|"dismiss" }` | `{ spotted }`; `file` makes a normal copy report through the same code as `POST /v1/reports` (`reportId` points at it); 403 `forbidden` for anyone but the post's creator, 409 `already_handled`, 400 `bad_action` |

The network is stored only as an HMAC (`ip_hash`) salted with `PROOF_SECRET`, never the raw address. Each new copy adds a `spotted` notification for the creator (`actor` is the creator, `postId` is the post), and every receive, file and dismiss is logged as `[spotted] <event> {json}`. The public form lives at `GET/POST /p/:id/spotted` (linked as "Spotted a copy?" under every post page) and uses the same code.

`GET /badge/@:handle.svg` returns a small "Protected by Emera" SVG (cached 1 day) for an existing handle, 404 otherwise. Embed snippet:

```html
<a href="https://emera.social/@handle?ref=badge"><img src="https://api.emera.social/badge/@handle.svg" alt="Protected by Emera"></a>
```

The post page already shows the proof line ("Proof of origin. Uploaded by @handle on <date>, signed by Emera.").

## Search, profile edit, reports on posts and accounts

Search uses SQLite FTS5 (`users_fts`, `posts_fts`, migration `0006`). Each word is matched as a prefix and all words must match. Post search covers the caption and every image description.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/v1/search?q=&type=people` | - | `{ users: [user], cursor }` ranked by handle, then name, then bio |
| GET | `/v1/search?q=&type=posts` | - | `{ posts: [post], cursor }` ranked by caption, then description |
| PATCH | `/v1/me` | any of `{ displayName, bio, links, avatarMediaId }` | `{ user }` |
| POST | `/v1/flags` | `{ targetType: "post"\|"user", targetId, reason, note? }` | `201 { flag, duplicate: false }`, or `200 { flag, duplicate: true }` if you already reported it |
| GET | `/v1/flags` | - | `{ flags: [flag] }` the caller's own, newest first |

Search needs no sign-in. `q` is 1 to 100 characters (`bad_query`), `type` defaults to `people` (`bad_type`). `cursor` is the opaque value from the previous page, 20 results per page.

`PATCH /v1/me` needs a signed-in user with a handle and at least one field (`nothing_to_change`). `displayName` 1 to 50 characters (`bad_name`), `bio` up to 280 (`bad_bio`), `links` up to 5 http(s) URLs of up to 200 characters (`bad_links`). `avatarMediaId` is the `media.id` of one of your finished image uploads that is not in a post, or `null` to remove the avatar (`bad_avatar`). Upload the picture first with `POST /v1/uploads`, then send its id.

`/v1/flags` is the safety report on any post or account, separate from `POST /v1/reports` (a creator reporting a copy of their own work). `reason` is one of `spam`, `harassment`, `hate`, `violence`, `nudity`, `self_harm`, `impersonation`, `scam`, `other` (`bad_reason`). `targetId` is a post id or a user id (`bad_target`, 404 `not_found`). Reporting your own post or account is 400 `own_content`. More than 20 new reports in an hour is 429 `too_many`. `note` up to 1000 characters (`bad_note`).

`flag` = `{ id, targetType, targetId, reason, note, status, createdAt }`. `status` starts as `sent` (rows from before migration 0022 read `new`, returned as `sent`); report rows also carry `updatedAt` and `thumbUrl`.

## Fund: sponsors, watch time, creator earnings

Rules and every number: `docs/mission/funding-rules.md`. Constants live in `apps/api/src/fundRules.ts` and are echoed in `rules` below, so screens never hardcode them. Months are UTC `YYYY-MM`. Money is integer cents (USD).

**Switch:** the whole feature is on only when the API var `FUNDING` is `"on"` (on in dev, staging and production). When off, every route in this section returns 404 `not_found`, and the app hides the fund and earnings screens after one `GET /v1/fund` 404.

| Method | Path | Auth | Body | Returns |
| --- | --- | --- | --- | --- |
| POST | `/v1/watch` | user | `{ postId, seconds }` | `{ counted }` - seconds 1 to 30 (`bad_seconds`); `counted` is what survived the caps (0 for own posts, young accounts, capped) |
| GET | `/v1/fund` | - | - | `{ rules, month: monthSummary, sponsors: [sponsor], history: [monthSummary] }` - `month` is the open month, `history` closed months newest first (max 24) |
| GET | `/v1/fund/months/:month` | - | - | `{ statement }` - 404 if the month has no money and no watch time |
| GET | `/v1/me/earnings` | user | - | `{ rules, thisMonth: { month, seconds, totalSeconds, sharePpm, estimateCents }, months: [{ month, seconds, sharePpm, amountCents }], balanceCents, topPosts: [{ post, seconds }] }` - `topPosts` = your 5 most-watched posts this month |
| POST | `/v1/admin/fund/sponsorships` | admin | `{ sponsorName, sponsorUrl?, contactEmail?, amountCents, months: ["YYYY-MM"], status?: "paid"\|"pledged" }` | `201 { sponsorships: [sponsorship] }` - amount split equally across `months`, leftover cent on the earliest; 409 `month_closed` if a month is already closed |
| POST | `/v1/admin/fund/sponsorships/:id/refund` | admin | - | `{ sponsorship }` |
| POST | `/v1/admin/fund/close` | admin | `{ month }` | `{ statement }` - safe to run twice (returns the frozen one); 400 `month_open` if the month has not ended |
| POST | `/v1/fund/checkout` | - | `{ sponsorName, contactEmail, monthlyCents, months?: 1-12, sponsorUrl?, line?: max 80 }` | `201 { url }` - Stripe Checkout (promotion codes on); 503 `payments_off` without Stripe config or when the key is not the `STRIPE_ACCOUNT_ID` account; every start is saved in `fund_checkouts` |
| GET | `/v1/fund/checkout/:sessionId` | - | - | `{ paid: false }` or `{ paid: true, sponsorName, amountCents, months, banner }` - for the thank-you note on the fund page |
| POST | `/v1/stripe/webhook` | Stripe signature | Stripe event | `{ received, result }` - books `checkout.session.completed` (paid or 100% off), marks `checkout.session.expired` as left, refunds on full `charge.refunded`; ignores events without `metadata.project = "emera"` |
| POST | `/v1/protect/checkout` | user | `{ plan: "creator"\|"pro" }` | `201 { url }` - Stripe Checkout subscription, price found by lookup key `protect_creator_monthly` / `protect_pro_monthly`; 400 `bad_plan`; 503 `payments_off` without config or on a key from another account |
| GET | `/v1/protect/me` | user | - | `{ plan: "free"\|"creator"\|"pro", planUntil: ISO\|null, optedIn: boolean, split: 50\|80 }` - `split` is the creator's share of money we recover: 80 while a paid plan is live, else 50 |
| POST | `/v1/protect/opt-in` | user | - | `{ plan, planUntil, optedIn: true, split }` - free protection on: sets `users.protect_opt_in_at` and `protect_terms` (`free-2026-11-26`), idempotent (first time wins), logs `plan_events` kind `opt_in` |
| POST | `/v1/protect/opt-out` | user | - | same shape with `optedIn: false` - clears both columns, idempotent, logs kind `opt_out` |
| POST | `/v1/protect/portal` | user | - | `{ url }` - Stripe billing portal; 404 `no_subscription` before the first checkout |
| GET | `/v1/protect/matches` | user | - | `{ matches: [{ id, postId, url, title, site, thumbnail, reason, status: "new"\|"reported", reportId, foundAt }] }` newest first, dismissed hidden. Found by the */30 min cron (Google Lens via SerpAPI, secret `SERP_API_KEY`) on posts of live creator/pro plans: creator weekly, pro daily for posts under 30 days old; `reason` says why ("Lens visual match on <site>"); emera.social and the creator's own links are dropped. Free users who opted in (`/v1/protect/opt-in`) are scanned too, on the Free limits in `protection-plan.md` Tiers. Budget `SCAN_MONTHLY_LIMIT` (default 200 calls) |
| POST | `/v1/protect/matches/:id/dismiss` | user | - | `{ match }`; 404 `not_found` (also for another user's match); 409 `already_reported` |
| POST | `/v1/protect/matches/:id/takedown` | user | - | `201 { match, report: { id, status } }` - same report as `POST /v1/reports` (note starts "Found by Emera scan"); repeat call returns the same report |
| POST | `/v1/protect/scan-now` | user | - | `202 { queued, rescan }` re-queues your posts for the next cron run; paid plans: 429 `too_soon` (once an hour); free and opted in: once per 30 days, then 403 `free_scan_limit`; free and not opted in: 403 `plan_required` "Turn on free protection first." |
| POST | `/v1/protect/authorize` | user | `{ name, agree: true, version }` | `201 { authorization }` - the creator's one-time statement (good faith, accuracy, under penalty of perjury, authorizes Emera to send notices); stored with name, text, version, time and IP country (`CF-IPCountry`); 400 `not_agreed` / `bad_name` (full name, two words); 409 `text_changed` when `version` is not the current text (`2026-11-23.1`) |
| GET | `/v1/reports/:id/takedown` | user | - | `{ takedown: null\|takedown, authorization: { required, version, text, name }, recipient: { site, method: "form"\|"email" }, notice }` - the confirm step's preview; 404 `not_found` for another user's report |
| POST | `/v1/reports/:id/confirm` | user | `{ authorization?: same body as authorize }` | `201 { takedown }` status `ready` (waits for the desk; nothing leaves Emera before a person approves it); 403 `authorization_required` when never signed and no inline `authorization`; repeat call returns the same takedown |
| GET | `/v1/protect/takedowns` | user | - | `{ takedowns: [{ id, reportId, postId, url, site, method, status: "ready"\|"sent"\|"removed"\|"still_up"\|"counter_notice"\|"rejected", rejectReason, createdAt, sentAt, removedAt, daysToRemoval, lastCheck: { at, http, reason }\|null, receiptUrl }] }` newest first; `receiptUrl` (`/takedown/<id>`, public, handle + site + days only) is set once removed |
| GET | `/v1/admin/takedowns?status=ready\|sent\|all` | admin key | - | `{ takedowns: [... + handle, target, recipientNote, notice, signerName] }` oldest first (admin key = `FUND_ADMIN_KEY` as Bearer, 404 otherwise) |
| POST | `/v1/admin/takedowns/:id/send-email` | admin key | - | email takedowns only: sends the notice from `Emera Takedowns <takedowns@emera.social>` (reply-to takedowns@emera.social) to the host's RDAP abuse contact, status `sent`; 409 `not_email` / `not_ready`; 503 `email_off` without `RESEND_API_KEY`; 502 `send_failed` leaves it `ready` |
| POST | `/v1/admin/takedowns/:id/mark-filed` | admin key | - | the desk filed the host's form by hand: `ready` to `sent` |
| POST | `/v1/admin/takedowns/:id/reject` | admin key | `{ reason }` | status `rejected`; the creator sees `rejectReason` |
| POST | `/v1/admin/takedowns/:id/counter-notice` | admin key | - | `sent`/`still_up` to `counter_notice` |
| GET | `/takedown/:id` | - | - | public HTML receipt (OG tags) for a removed takedown, no personal data beyond the handle; 404 otherwise |
| GET | `/v1/admin/fund/sponsors` | admin | - | `{ sponsors: [{ id, name, url, line, banner, email, paid_cents }] }` |
| POST | `/v1/admin/fund/sponsors/:id/banner` | admin | `{ banner: "approved"\|"rejected"\|"pending" }` | `{ id, banner }` |
| GET | `/v1/admin/fund/checkouts` | admin | - | `{ checkouts: [...] }` - started, paid, expired, with promo code and discount |

Recipients: instagram, facebook, tiktok, youtube, pinterest, etsy, redbubble, amazon, x/twitter and reddit are `form` (desk files by hand). Any other host is `email` to the abuse contact in `https://rdap.org/domain/<domain>`, else `form` with no target. Daily cron `0 3 * * *` re-fetches every `sent` copy URL (20 h apart, 30 days): HTTP 404/410, or a 200 page that no longer contains the page's `og:image` seen on the first check, marks it `removed`; the deciding HTTP status is stored. After 30 days it becomes `still_up`.

The webhook also handles Protect: `checkout.session.completed` (mode subscription), `customer.subscription.updated` / `deleted` and `invoice.paid` set `users.plan` / `plan_until`, only when the subscription carries `metadata.project = "emera"`.

`GET /v1/fund` also returns `banners: [{ name, url, line }]` (approved sponsors paid for this month, biggest first) and `feedCards: { on, posts, needed, every }` (in-feed sponsor cards only when `on`).

Admin auth = `Authorization: Bearer <FUND_ADMIN_KEY>` (a wrangler secret; dev default `dev-fund-admin`). Wrong or missing key is 404, not 401.

`rules` = `{ version, creatorShare, photoCapS, videoCapS, creatorCapS, minViewerAgeH, heartbeatMaxS, payoutMinCents, closeDay }`.

`monthSummary` = `{ month, status: "open"|"closed", sponsoredCents, carryInCents, creatorPoolCents, emeraCents, totalSeconds, creators, sponsors, closedAt, sha256 }`. `creatorPoolCents` = carry in + creator share of sponsored. `creators` = how many creators have counted seconds.

`sponsor` = `{ name, url, amountCents }` for the open month, biggest first.

`sponsorship` = `{ id, sponsorName, sponsorUrl, month, amountCents, status: "pledged"|"paid"|"refunded", createdAt }`. Only `paid` counts toward the pool; `pledged` shows on the fund page as pledged. `contactEmail` is never returned.

`statement` = `monthSummary` plus `{ rulesVersion, sponsorships: [sponsorship], refunds: [sponsorship], shares: [{ handle, seconds, sharePpm, amountCents }], carryOutCents }`. `refunds` = sponsorships from an already-closed month refunded out of this one (their `month` is the month they were booked to); `sponsoredCents` is paid minus those refunds. `shares` biggest first; `handle` is `null` for creators who asked not to be named. `sha256` is over the canonical JSON of the statement without `sha256` and `closedAt`, keys sorted, so anyone can re-check it. Open-month statements are live estimates with `sha256: null`.

## Connect an AI app, import, auto-post

`/mcp` is an MCP server (Streamable HTTP, stateless JSON-RPC, protocol `2025-11-25` back to `2024-11-05`). Add `https://api.emera.social/mcp` as a connector in claude.ai, ChatGPT, Claude Code or Cursor; the app signs in with OAuth 2.1 (dynamic client registration + PKCE S256) and the person approves with an email code on `/oauth/authorize`. Access tokens are `sessions` rows with `client_id` set (30 days), refresh tokens rotate (1 year). Tools: `whoami`, `preview_import`, `import_posts`, `auto_post`, `list_connections`, `create_post`, `list_my_posts`.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/.well-known/oauth-protected-resource` | - | `{ resource, authorization_servers }` |
| GET | `/.well-known/oauth-authorization-server` | - | OAuth metadata |
| POST | `/oauth/register` | `{ client_name, redirect_uris }` | `201 { client_id, ... }` public client, no secret |
| GET | `/oauth/authorize` | query: `response_type=code, client_id, redirect_uri, code_challenge, code_challenge_method=S256, state` | sign-in + Allow page |
| POST | `/oauth/token` | form: `authorization_code` or `refresh_token` grant | `{ access_token, refresh_token, expires_in }` |
| POST | `/mcp` | JSON-RPC | `401` + `WWW-Authenticate: Bearer resource_metadata=...` without a token |
| POST | `/v1/import/preview` | `{ from, limit? }` | `{ source, items: [{ id, url, date, caption, photos, videos, thumb, onEmera }] }` |
| POST | `/v1/import` | `{ from, limit?, only?, autoPost? }` | `{ imported: [{ item, post }], skipped: [{ item, why }] }` |
| GET | `/v1/sources` | - | `{ sources: [source] }` |
| POST | `/v1/sources` | `{ from, autoPost?, rules? }` | `{ source }` turns auto-post on (default) or off; `rules` = `{ media: any\|photos\|videos, tag? }` |
| DELETE | `/v1/sources/:id` | - | `{ ok: true }` |
| GET | `/v1/connectors` | - | `{ connectors: [{ id, name, example }], locked: [{ name, why }] }` |

`from` is a Bluesky handle (`@name.bsky.social`, a `bsky.app/profile/` link or a did), a Mastodon profile link (`/@name` gets `.rss`), or any RSS/Atom feed or page that links one. Instagram, TikTok, X and Facebook links return 422 `source_locked` with what to do instead. Only items with photos or videos come over; captions keep up to 2200 characters, dates keep the original time. Each source item is imported once per person (`imported_items`). Up to 25 posts per import call.

`source` = `{ id, from, kind, label, autoPost, rules, since, lastChecked, lastError }`. Each place to import from is a connector, one file in `apps/api/src/connectors/`; see `docs/connectors.md`. `POST /v1/import` takes `only: [itemId]` from the preview to bring over just those. A cron every 15 minutes reads the 10 newest items of each auto-post source and posts those made after `since` (the moment auto-post was turned on).

## Chat: channels and messages

Design and rules: `docs/chat.md`. Everything needs sign-in; sending needs a handle. 20 messages a minute per person across all chat (429 `too_fast`), bodies 1 to 2000 characters (`bad_message`, `message_too_long`).

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/v1/channels` | - | `{ channels: [channel] }` |
| GET | `/v1/channels/:id/messages?after=&before=` | - | `{ channel, messages: [message], before, latest, moderator }` |
| POST | `/v1/channels/:id/messages` | `{ body }` | `201 { message }`; slow mode is 429 `slow_mode` |
| DELETE | `/v1/channels/:id/messages/:mid` | - | `{ ok: true }` own message, or any if you moderate the channel |
| POST | `/v1/channels/:id/read` | - | `{ ok: true }` |
| GET | `/v1/dms?box=inbox\|requests` | - | `{ threads: [thread] }` newest first, 50 max |
| GET | `/v1/dms/unread` | - | `{ inbox, requests }` threads with unread messages; muted threads don't count |
| GET | `/v1/dms/with/:handle` | - | `{ user, thread \| null, canMessage, reason \| null }` |
| POST | `/v1/dms` | `{ handle, body?, postId? }` | `201 { thread, message }` opens or reuses the one thread between two people |
| GET | `/v1/dms/:id/messages?after=&before=` | - | `{ thread, messages, before, latest }` |
| POST | `/v1/dms/:id/messages` | `{ body?, postId? }` | `201 { message }` |
| DELETE | `/v1/dms/:id/messages/:mid` | - | `{ ok: true }` own messages only |
| POST | `/v1/dms/:id/read` | - | `{ ok: true }` |
| POST | `/v1/dms/:id/accept` | - | `{ thread }` moves a request to the inbox |
| POST | `/v1/dms/:id/mute` | `{ muted: boolean }` | `{ thread }` |
| DELETE | `/v1/dms/:id` | - | `{ ok: true }` hides it for you; they keep their copy |
| GET | `/v1/chat/settings` | - | `{ settings: { dmFrom, channelsHidden } }` |
| PUT | `/v1/chat/settings` | any of `{ dmFrom: "everyone"\|"following"\|"nobody", channelsHidden }` | `{ settings }` |
| POST | `/v1/chat/flags` | `{ kind: "channel"\|"dm", messageId, reason, note? }` | `201 { ok, duplicate: false }` |
| POST | `/v1/chat/live` | `{ kind: "channel"\|"dm"\|"me", id? }` | `{ path, room }` a WebSocket path with a 60 s ticket |
| GET (WebSocket) | `/v1/chat/live?ticket=` | - | `101`; then `{ t: "new"\|"deleted", room }` per change, `pong` for `ping` |

`message` = `{ id, user: { id, handle, displayName, avatarUrl, role }, body, createdAt, mine, deleted, postId, post: post \| null }`. A message must have words, a `postId`, or both; a post that no longer exists is 404 `not_found` on send and `post: null` later.

`thread` = `{ id, with, accepted, theyAccepted, muted, lastAt, last: { body, mine, deleted } \| null, unread }`. A message from someone the recipient doesn't follow is a request (`accepted: false` for them); the sender can send 3 until it's accepted (403 `request_pending`). `dmFrom` decides who can start a request: `following` lets only people you follow in, `nobody` stops every new conversation (403 `cant_message` with the reason). Existing accepted conversations keep working. Blocks hide the thread both ways and the error never says who blocked whom.

Paging: `latest` is the cursor for `?after=` (new messages, oldest first); `before` is for older history (50 per page). The live socket never carries message text, only that something changed; the app then calls `?after=latest`. `kind: "me"` is your own room: it pings whenever someone messages you, for the unread badge.

## Download my data

`GET /v1/me/export` (signed in, 401 otherwise): one JSON file sent as an attachment (`emera-<handle>-YYYY-MM-DD.json`). Fields: `format` ("emera-export"), `version` (1), `exportedAt`, `profile` (handle, displayName, bio, links, avatarUrl, your own email, createdAt), `posts` (id, caption, createdAt, url, media with absolute URLs, alt, kind, proof), `comments` you wrote, `likes` (post id, url, author handle), `following`, `followers`, `blocks`, `mutes` (handles and time), `messages` (your direct messages in both directions: `with` handle, `direction` sent or received, `text`, `at`), `channelMessages`, `reports` (`copies`, `flags`), `protect` (plan, optedIn, optedInAt), `sources`. Never includes other people's emails, session tokens or moderation notes. Each list is capped at 20000 items, newest first. 429 `slow_down` when the per-minute limiter trips.

## Hashtags and mentions

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/v1/tags/:tag` | - | `{ tag, posts: [post], cursor }` newest first, `?cursor=&limit=` pages; blocked and muted authors are hidden for a signed-in viewer; 400 `bad_tag` |

Tags in a post caption (`#Sunset`) are stored lowercased in `post_tags` when the post is created: letters, numbers and underscores (Unicode letters allowed), up to 50 characters each, up to 30 per post, digits-only tags and `#` inside links ignored. They go when the post goes. Existing captions are not backfilled.

`@handle` in a caption or comment notifies that person once with `notification.kind = "mention"` (`postId`, plus `commentId` and `preview` for comments). Nobody is notified for mentioning themselves, for a handle that does not exist, across a block in either direction, past the first 10 handles in one caption or comment, or when they already get a `comment` or `reply` notification for that same comment. Public `/p/:id` pages link `@handle` in the caption to `/@handle`.

## Automated accounts

`PATCH /v1/me` also takes `automated: boolean` (`bad_automated`), the account saying it is run by software. `PUT /v1/mod/users/:handle/automated` with `{ "automated": boolean }` lets a moderator or admin label an account (403 `forbidden` for anyone else, 404 `not_found`); it sets a separate flag the owner cannot clear. Every `user` has `automated: boolean`, true when either flag is set.

Every `post` has `via`: `"agent"` when it was created with an AI app's OAuth token (MCP `create_post`, or `POST /v1/posts` with that token), otherwise `"app"`. Imports (`import_posts`, `POST /v1/import`, auto-post) stay `"app"`: they copy the person's own archive. `GET /v1/posts/:id/proof` adds `proof.author.automated` and `proof.via`. Public `/@handle` and `/p/:id` pages show an "Automated" badge, and `/p/:id` says "Posted through an agent" when `via` is `agent`.

## Limits

Every write from the internet (POST, PUT, PATCH, DELETE) is limited to 120 a minute per sign-in (per network when signed out): 429 `slow_down`. `POST /v1/auth/start` and `/oauth/register` allow 5 a minute per network: 429 `slow_down`. Each account can share `POSTS_PER_DAY` posts dated within the last 24 hours (default 5; backdated imports don't count): 429 `daily_posts`. Uploads: `UPLOADS_PER_DAY` (default 300): 429 `daily_uploads`. Sign-in emails stop at `SIGNIN_EMAILS_PER_DAY` across everyone (default 20000): 503 `busy`. The Cloudflare zone also blocks an IP that sends more than 8 sign-in, site sign-up box or OAuth POSTs in 10 seconds.

## Saved posts

Post JSON `viewer` also carries `saved` (false when the request has no sign-in). Saving is private: the author is never notified and no count is shown anywhere. Named collections do not exist yet.

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/v1/posts/:id/save` | - | `{ saved: true }` - safe to repeat; 401 signed out; 404 unknown post or one from a blocked account |
| DELETE | `/v1/posts/:id/save` | - | `{ saved: false }` - safe to repeat; 404 unknown post |
| GET | `/v1/me/saved` | - | `{ posts: [post], cursor }` - newest saved first, `?cursor=&limit=` pages (limit up to 50, default 24); posts from blocked accounts and deleted posts are left out |
