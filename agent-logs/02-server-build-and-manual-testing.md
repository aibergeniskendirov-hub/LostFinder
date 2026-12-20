# Session 2 — building the server, and testing it by hand as each piece landed

Tool: Claude Code. This was the longest single stretch of the build: the agent created the
config, SQLite schema and repositories, the embeddings/matching/codes services, the upload and
rate-limit middleware, the routes, and `app.js`, largely in one pass from the original prompt,
then ran the server and tested every endpoint with `curl` before moving on.

**Representative exchange, condensed:**

> **Agent:** Сервер жив, модель эмбеддингов грузится в фоне. Проверяю CRUD объявлений.
>
> ```
> curl -s -X POST http://localhost:3001/api/listings \
>   -F "type=lost" -F "title=Тестовый рюкзак" ... -F "eventDate=2026-11-10"
> ```
> ```json
> {"listing": {"id": 1, "type": "lost", ... "status": "active", ...}, "controlCode": "34XWUWBD"}
> ```
>
> **Agent:** Проверяю валидацию (будущая дата должна отклоняться) и закрытие по коду.
> — future date → `{"error": "Проверьте форму.", "details": ["Дата события не может быть в будущем."]}`
> — wrong close code → `{"error": "Неверный секретный код."}`
> — correct close code → listing status becomes `"returned"`

**Real photo upload, including a deliberately malformed one:**

> ```
> --- real PNG should succeed ---
> {"listing": {... "photoFilename": "da1edfed-...-b9ba6cfb3335.png" ...}, "controlCode": "SKHPRXG4"}
> --- fake jpg (wrong magic bytes, claims image/jpeg) should be rejected ---
> {"error": "Поддерживаются только настоящие файлы JPG или PNG."}
> ```

This confirmed the upload middleware checks the actual byte signature of an uploaded file, not
just its declared MIME type or filename extension — the kind of check that is easy to get wrong
silently (accepting anything with a `.jpg` name) and was deliberately tested with a file that had
the right extension and the wrong contents.

**AI match search, end to end:** a "lost cat" listing and a pre-existing "found cat" listing were
created, and `/api/listings/3/match` returned the found listing with `"score": 0.8646` and
`"reasons": ["совпала категория", "совпало место", "близкие даты"]` — the first real evidence the
embedding-based scoring was doing something sensible, not just returning the first candidate.
