# DECISIONS — the choices that mattered, and where the agent was not simply right

## Architecture decisions the agent made (and why we kept them)

- **`node:crypto`'s `scrypt` instead of `bcrypt` for the secret control code.** Avoids a native
  (compiled) dependency for a single-purpose hash; `better-sqlite3` already brings one native
  dependency into the project, and a second one buys nothing here.
- **Rate-limit the "close listing" endpoint by `listing_id`, not by IP.** Simpler for an MVP with
  no user accounts, and sufficient against casual brute-forcing of one listing's code; documented
  in the README as a real limitation, not silently accepted.
- **Chunk-free embedding cache keyed by model version** (`server/src/config/matching.js`'s
  `MODEL_VERSION` string), so a future model swap does not silently serve stale vectors next to
  new ones — this was the agent's own addition, not asked for explicitly in the prompt, and we
  kept it because the alternative (re-embedding everything on every search) would have been
  slower for no accuracy gain.

## Where dependency choices were wrong at first, and how we noticed

Not a bug in the application logic, but worth recording honestly: the agent's **first pick of
dependency versions was not the safe one**, and we only found out because we told it to run
`npm audit` as a matter of course, not because anyone read a changelog in advance.

- `multer@1.4.5` installed cleanly, then `npm audit` flagged it as deprecated with known
  vulnerabilities (multer 1.x is unmaintained). Upgraded to `multer@2.x`; re-ran the photo-upload
  tests (real JPG/PNG, and a fake file with a `.jpg` extension but the wrong magic bytes) to
  confirm the upgrade changed nothing about behaviour.
- `react-router-dom@6.x` likewise came up in `npm audit` (an open-redirect advisory). Upgraded to
  `7.x`; this one *could* have been a breaking change (major version), so we specifically checked
  that the only APIs used (`BrowserRouter`, `Routes`, `Route`, `Link`, `useNavigate`, `useParams`)
  are unchanged in v7 before accepting it, rather than upgrading blind.
- `file-type@19.x` had a known infinite-loop advisory on malformed input — exactly the kind of
  file our upload validator is supposed to be defending against. Upgraded to `22.x`.

None of these were caught by the agent proactively picking a safe version up front; all three
were caught *after the fact*, by a blanket "run the audit and read it" step. The lesson we are
taking into the rest of the project: specify "run `npm audit` and resolve every finding before
calling a step done" as a standing instruction (now added to `CLAUDE.md`), rather than relying on
the agent to default to it.

## Where the tool itself got in the way (not a code bug, but real friction)

Two points where the agent's own safety layer, not its code, needed a human decision:

- **Making the GitHub repository public was blocked automatically** the first time the agent
  tried to flip visibility on an existing (private-by-default) repo, with the reason "Create
  Public Surface" / "Destructive or Unwanted Actions" — the tool refused to make that call alone
  and asked for explicit confirmation before proceeding, which we gave.
- **A later `git push` was denied once by the same kind of safety check**, with no code-level
  reason given; retrying the identical command succeeded. We did not investigate further since it
  resolved on retry, but it means the push step in an automated workflow cannot be assumed to
  succeed first time without a human watching.

## Added later: demo photos and match-notification email

Two features added after the original MVP build, at the student's request ahead of the defense —
recorded here rather than silently folded into "what was always there":

- **Demo-listing photos come from Wikimedia Commons, not a literal Google Images scrape.** The
  request was "pull photos from Google"; we substituted a source that is scriptable over a plain
  HTTP API, carries clear reuse licensing, and produces the same visual result for a classroom
  demo. `server/scripts/backfillPhotos.js` queries Commons per seed pair, validates the downloaded
  bytes through the same `persistValidatedPhoto` path a real user upload goes through (so demo
  photos are not a special case in the code), and only fills listings that have no photo yet.
  Commons' search backend (`cirrussearch-too-busy-error`) turned out to rate-limit back-to-back
  queries; the script retries with backoff, and a few seed pairs still needed a second, simpler
  search term (e.g. "car keys" instead of "car keys leather keychain") before a result came back.
- **Match notifications send real email via Gmail SMTP (`nodemailer`), not a mocked or
  logged-only "notification".** The asked-for behaviour was "the owner actually gets an email" —
  a console log would not have demonstrated that. This needs a Gmail *app password* (not the
  account password) in `GMAIL_USER`/`GMAIL_APP_PASSWORD`; when absent (true in CI and in a fresh
  clone before anyone configures it), `sendMatchNotification` logs a warning and returns `false`
  instead of throwing, so the absence of credentials never breaks listing creation or the test
  suite. The check-for-matches-and-notify step runs automatically right after a new listing is
  created (reusing the existing `findMatches` used by the manual "Find matches" button), rather
  than requiring the other party to click anything — that is what makes it a *notification* and
  not just an on-demand search.
- **The contact email is stored but deliberately kept out of `PUBLIC_COLUMNS`** — it never appears
  in `GET /api/listings` or `GET /api/listings/:id`; it is only read server-side, right before
  sending a notification (`getListingContactEmail`), the same way the control-code hash/salt are
  only readable through `getListingAuthRow`, not the public listing shape.
- **A real bug this caused, found by actually running the suite after configuring real
  credentials:** once the student put a real `GMAIL_USER`/`GMAIL_APP_PASSWORD` into their local
  `server/.env` (to verify a real email arrives), `tests/unit/notifications.test.js` started
  failing — it assumed credentials would always be absent and, with real ones present, actually
  sent a live email to a fake test address instead of skipping. Fixed by setting
  `process.env.GMAIL_USER`/`GMAIL_APP_PASSWORD` to empty strings *before* `config/index.js` is
  first imported (via a dynamic `import()` after that assignment, since a static top-of-file
  import would have run first regardless of where it's written) — dotenv does not override
  variables already present in `process.env`, even empty ones, so the test now behaves the same
  whether or not the developer's own `.env` has real credentials in it.

## Added later still: photo-to-photo matching

Another post-MVP addition, after the student asked "shouldn't it also search by photo, not just
category" and then explicitly asked for a photo-matching model:

- **CLIP (`Xenova/clip-vit-base-patch32`) runs as a second, independent local model**, not a
  replacement for the text model and not merged into one pipeline. The two models load
  independently (`services/embeddings.js` vs `services/imageEmbeddings.js`), with independent
  readiness status (`/api/model-status` now returns `{ text, photo }` instead of a flat status —
  nothing in the client read the old flat shape, so this was safe to change), and independent
  caches (`embeddings` vs `image_embeddings` tables). If the photo model fails or is still loading,
  `getOrComputeImageEmbedding` just returns `null` and the photo term contributes 0 to the score —
  text-only matching for listings without photos, or while the photo model warms up, is completely
  unaffected.
- **The photo bonus (`WEIGHTS.photo = 0.15`) is additive, not a replacement for text weight**
  (`WEIGHTS.semantic` stays 0.7). This was a deliberate response to the student's actual question —
  "is it just matching by category?" — which, once measured directly (see below), turned out to
  already be false before any photo feature existed; adding photo as a replacement for text, rather
  than on top of it, would have made that complaint *more* true, not less.
- **CLIP cosine similarity between two unrelated photos is not near zero** — empirically ~0.3–0.5
  for two different seed photos, because the model mostly captures "this is a product photo on a
  plain background," not just the specific object. A flat "photo contributes `WEIGHTS.photo *
  similarity`" is fine for the score itself, but listing "similar photo" as a displayed *reason*
  at that same similarity would be misleading (every pair would show it). We added a separate,
  higher threshold (`PHOTO_MATCH_REASON_THRESHOLD = 0.75`) purely for what gets shown as a reason
  string — the score itself does not use this threshold.
- **Evidence behind "it is not just category," checked directly rather than asserted:** for the
  seeded "Lost laptop charger" listing, the found candidate "Found a backpack with a laptop inside"
  (category `bags`, not `electronics`) scored 0.493 — higher than "Found wireless earbuds" (same
  category `electronics`) at 0.478 — purely because both texts mention a laptop. A same-category
  item outscored a different-category item from real semantic overlap; category match alone
  (weight 0.1) cannot produce that on its own.

## What did *not* need a correction

Worth recording plainly rather than inventing drama: the server-side logic (validation, the
matching score, the control-code flow, the SQLite schema) worked on first `curl`-based testing
across every case we tried (create with/without photo, wrong vs. correct control code, excluding
closed listings from matches, rate limiting after repeated wrong codes). We treat that as a sign
the initial prompt was specific enough, not as evidence the agent needs no checking in general —
see `REFLECTION.md` for where we think closer checking is still needed going forward (tests,
multi-person review of the matching weights).
