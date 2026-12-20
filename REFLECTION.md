# REFLECTION — working with Claude Code on LostFinder

## What we delegated

Almost everything at the implementation level: the module layout, every server route and
middleware, the SQLite schema, the matching/scoring logic, the whole React client, the seed data
and the evaluation script, dependency installation, and the GitHub push. This was done in one
extended, continuous session rather than many short ones. Our own work was at the level above the
code: writing the original requirements prompt (reproduced in `CLAUDE.md`), deciding what the MVP
actually needed to include (and, just as importantly, what it should explicitly exclude — no
chat, no email, no Docker, no real accounts), reading and testing the real output rather than
trusting the agent's own summary of it, and making the handful of calls the agent would not make
on its own (confirming the repository should be public, approving dependency major-version
bumps).

We are stating this plainly rather than dressing it up, because the honest answer to "what did
you delegate" is "most of the typing", and the more useful reflection is on what that does and
does not mean for how much we understand the result — see the next section.

## Where the agent failed, and where it did not

**It did not fail at producing working code on the first pass.** Every piece of functionality we
tested by hand (listing creation with and without a photo, validation on both client and server,
real-vs-fake image upload, the semantic match search including that closed listings are excluded,
the wrong/right control-code flow, rate limiting after repeated wrong attempts, data surviving a
server restart) worked the first time we ran it. We do not take this as proof the code is
correct — only as proof it passed the specific checks we happened to run; see "what we would do
differently" below.

**It did fail, in a small but real way, at picking safe dependency versions up front.**
`multer@1.x`, an old `react-router-dom@6.x`, and an old `file-type@19.x` were all installed
without comment, and all three turned out to have known vulnerabilities, caught only because we
told the agent to run `npm audit` afterward rather than treat installation as finished the moment
`npm install` exited zero. Once flagged, fixing each one was quick and the agent correctly
checked API compatibility before the `react-router` major-version bump rather than upgrading
blind — but the *first* instinct was "install the first version that resolves", not "install the
currently-recommended one." Full account in `DECISIONS.md`.

**The tool's own safety layer, not its code generation, was the other real point of friction**:
an autonomous attempt to flip the GitHub repository's visibility to public was blocked and asked
for human confirmation, and one `git push` was denied once for no stated code reason and succeeded
on an identical retry. Neither is a flaw in what the agent built, but both are reminders that
"the agent did it" does not mean "unattended" — a human was in the loop at exactly the points
where the tool itself declined to act alone.

## What we would do differently

1. **Write tests before, not after, calling a feature done.** We tested manually with `curl` as
   we went, which caught real bugs in the moment but leaves nothing to catch a regression later;
   `tests/` was added afterward specifically to close that gap before the checkpoint.
2. **Make "run `npm audit` and resolve every finding" a standing instruction from the start**
   (now in `CLAUDE.md`), instead of a step we happened to think to ask for.
3. **Have a second person read the matching weights (`WEIGHTS`, `MATCH_THRESHOLD` in
   `server/src/config/matching.js`) independently before accepting them**, rather than accepting
   the agent's first proposed numbers once they produced a plausible-looking demo result. A
   threshold and weights that were only ever checked against the ten pairs they were partly tuned
   against is a narrower claim than it can sound like in a two-line README mention.
4. **Keep the planning documents (`PLAN.md`, this file) live from day one**, not reconstructed
   afterward. We are confident the reconstruction here is accurate to what actually happened
   (it was written from the real build, not invented), but "accurate reconstruction" is a weaker
   claim than "written as we went", and we would rather not need the distinction next time.

## What we think of the tools

Claude Code was fast and, on the evidence of this project, capable of carrying a full-stack build
(React, Express, SQLite, a local embedding model, a working REST API) from a single long prompt to
a running, testable product without us writing implementation code by hand. The two places it was
genuinely wrong (dependency versions) were both the kind of thing a human engineer would also
plausibly miss without a deliberate audit step, and both were caught by adding one, not by
reading the generated code line by line looking for the error. The two places its own safety
checks intervened are, on reflection, the right design: an action with external, hard-to-reverse
consequences (a public repository, a push to a remote) asking a human to confirm is a sane
default, not a limitation we would want removed. The main risk we see in how we used the tool is
not that it produced wrong code, but that moving this fast makes it easy to under-invest in the
parts that do not show up in a demo — tests, and an honestly-scoped evaluation — which is exactly
why this file and `tests/` exist as separate, deliberate additions rather than being folded
silently into "the agent built it."
