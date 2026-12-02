# Grammar pack — December 2026

16 decks (256 items) for the Teacher Maylton account, all playable in the 8
authorable modes and the 7 derived Arcade modes.

- `decks.json` — the content: prompt, answer, example, gap sentence, distractors.
- `payloads.json` — the same decks prepared by `prepareActivityForSave`, with fixed
  activity and item ids. Images are stored under these ids.
- `load.sql` — all 16 decks. Paste into Supabase → SQL Editor and run. It saves each
  deck through `public.save_activity` as the account, publishes it to Community and
  marks it as AI-generated. Re-running updates instead of duplicating, and keeps the
  image references below.
- `participles.sql` — only the three past participle decks (Sets 1–3), each paired
  with the past simple set of the same verbs. Set 1 reuses the id of the earlier
  "Irregular Verbs — Past Participles" deck and replaces its items.
- `CREDITS.md` — author and licence of the 12 Wikimedia Commons pictures in
  "Irregular Verbs — Past Simple (Set 2)". The other irregular-verb items have no
  picture yet.
