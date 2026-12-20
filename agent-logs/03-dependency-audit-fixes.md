# Session 3 — npm audit catches three vulnerable dependencies, after the fact

Tool: Claude Code. This log is the primary evidence behind `DECISIONS.md`'s "where dependency
choices were wrong at first" section.

**server side — multer:**

> ```
> npm warn deprecated multer@1.4.5-lts.2: Multer 1.x is impacted by a number of vulnerabilities,
> which have been patched in 2.x. You should upgrade to the latest 2.x version.
> ```
> **Agent:** Теперь обновлю multer до 2.x — 1.x имеет известные уязвимости, а это критично для
> проекта с загрузкой файлов.
>
> After bumping to `multer@2.0.1` and re-running `npm install`: `found 0 vulnerabilities` was
> still not quite true — `file-type` then showed up:
> ```
> file-type  13.0.0 - 21.3.0
> Severity: moderate
> file-type affected by infinite loop in ASF parser on malformed input with zero-size sub-header
> ```
> Bumped to `file-type@22.3.0` directly in `package.json` rather than blindly running
> `npm audit fix --force`, then re-ran: `found 0 vulnerabilities`.

**client side — react-router-dom:**

> ```
> react-router  6.0.0 - 7.17.0
> React Router: Open redirect via backslash in <Link> and useNavigate ...
> fix available via `npm audit fix --force`
> Will install react-router-dom@7.18.5, which is a breaking change
> ```
> **Agent:** react-router-dom v7 might require react-dom/client import differently... given we
> use basic APIs only, v7 should work fine with React 18 too (react-router v7 supports React 18+).
>
> Bumped directly to `^7.18.5` (not via the `--force` auto-fix, to control exactly what changed),
> reinstalled, re-ran `npm run build`: `✓ 47 modules transformed... built in 376ms`, confirming the
> major-version bump did not break the client build before accepting it.

**Why this is in the logs rather than just the summary in `DECISIONS.md`:** the pattern each time
was *install → forget about it → `npm audit` surfaces it → fix → re-verify the specific thing
that could have broken*. None of these three were anticipated before installing; all three were
caught by a generic audit step, not by the agent choosing carefully up front.
