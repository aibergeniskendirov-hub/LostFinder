# Session 4 — demo data and the AI-feature evaluation

Tool: Claude Code. Building the 30-listing seed set (10 genuine lost/found pairs, 10 "similar but
wrong" distractors, mixed Russian/English/cross-lingual) and the Recall@5 evaluation script
against a naive keyword baseline.

**Design note the agent made explicit before writing the data (from the session):**

> Я спроектирую: 10 genuine pairs (20 listings) + 10 distractor listings (true negatives) = 30
> total... Mix RU and English across items: alternating per pair (some pairs entirely in RU, some
> entirely in EN, some cross-lingual — lost report in Russian, found report in English) to
> stress-test the multilingual aspect.

**Idempotency check, run twice on purpose:**

> ```
> $ node scripts/seed.js
> Готово: создано 30 демо-объявлений (10 размеченных пар + 10 дистракторов).
> $ node scripts/seed.js        # run again, deliberately
> Демоданные уже были загружены ранее (отметка в seed_meta). Пропускаю, дубликаты не создаются.
> $ node -e "... db.prepare('SELECT COUNT(*) n FROM listings').get().n ..."
> total listings: 30
> ```

**The evaluation itself, the number this project's AI-feature claim rests on:**

> ```
> $ node scripts/evaluate.js
> Предвычисляю эмбеддинги для всех объявлений (одна модель, один проход)...
> Запросов: 20 (из 10 размеченных пар, обе стороны)
> Смысловой поиск   Recall@5: 20/20 = 100.0%
> Поиск по словам   Recall@5: 16/20 = 80.0%
>
> Внимание: выборка небольшая и полностью синтетическая (10 размеченных пар). Это предварительная
> оценка направления эффекта, а не статистически надёжное измерение качества.
> ```

The script prints its own caveat about sample size; we are repeating it here rather than quoting
only the 100%/80% headline, because the headline is exactly the kind of number that is easy to
over-claim from in a demo. See `REFLECTION.md` point 3 for the follow-on concern (the matching
*weights* used in the live app were never independently validated against a second, held-out set
beyond this one).
