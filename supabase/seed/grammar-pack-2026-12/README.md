# Grammar pack — December 2026

14 decks (224 items) for the Teacher Maylton account, all playable in the 8
authorable modes and the 7 derived Arcade modes.

- `decks.json` — the content: prompt, answer, example, gap sentence, distractors.
- `payloads.json` — the same decks prepared by `prepareActivityForSave`, with fixed
  activity and item ids. Keep these ids: images are stored under them.
- `load.sql` — paste into Supabase → SQL Editor and run. It saves each deck through
  `public.save_activity` as the account, publishes it to Community and marks it as
  AI-generated. Re-running updates instead of duplicating.

Next step: free-licence images (Wikimedia Commons) for the three irregular-verb
decks, uploaded to the `activity-media` bucket under
`<owner>/<activity>/<item>/<file>.webp`.
