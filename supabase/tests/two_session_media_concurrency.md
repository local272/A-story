# Two-Session PostgreSQL Concurrency Verification Procedure

Run ONLY against a disposable Postgres/Supabase instance (`READ COMMITTED`) after applying local migrations `001`, `002`, `20261221120000`, `20261222100000`, `20261222100200`, `20261222100300`, and `20261222100400`.

## Test A — Write wins

1. **Session A:**
   ```sql
   BEGIN;
   INSERT INTO public.memories (title, caption, image_path, sort_order, is_published)
   VALUES ('Race A', '', 'memories/race-a.jpg', 0, false);
   -- Hold transaction open to keep advisory lock.
   ```
2. **Session B:**
   ```sql
   SELECT * FROM public.reserve_media_deletion('  memories/race-a.jpg  ', 'owner-b');
   -- Expected: BLOCKS until Session A commits/rolls back.
   ```
3. **Session A:** `COMMIT;`
4. **Expected in Session B:** Resumes and returns `reserved = false, reason = 'referenced_by_memory'` (canonical `btrim()` matches Session A).

## Test B — Deletion wins

1. **Session A:**
   ```sql
   BEGIN;
   SELECT * FROM public.reserve_media_deletion('memories/race-b.jpg', 'owner-a');
   -- Expected: reserved = true, reason = 'reserved'.
   ```
2. **Session B:**
   ```sql
   INSERT INTO public.memories (title, caption, image_path, sort_order, is_published)
   VALUES ('Race B', '', 'memories/race-b.jpg', 0, false);
   -- Expected: BLOCKS waiting for Session A's lock.
   ```
3. **Session A:** `COMMIT;`
4. **Expected in Session B:** Fails with `SQLSTATE 23514` (`Media path "memories/race-b.jpg" is reserved for deletion or already deleted.`).

## Test C — Multiple overlapping paths (deadlock freedom)

1. **Session A:** Insert a `chapter_content` draft with `{"photoSrc": "memories/z.jpg", "nested": [{"imagePath": "memories/a.jpg"}]}` inside an open transaction (locks sorted: `a.jpg`, then `z.jpg`).
2. **Session B:** Insert a `chapter_content` draft with `{"photoSrc": "memories/a.jpg", "nested": [{"imagePath": "memories/z.jpg"}]}` inside an open transaction (also locks sorted: `a.jpg`, then `z.jpg`).
3. **Expected:** Session B blocks cleanly until Session A commits or rolls back — **no `40P01` deadlock**.

## Test D — Archived chapter version reference blocks deletion

1. Create a `chapter_content` row with `status = 'archived'` containing `{"nested": [{"imagePath": "memories/archived-only.jpg"}]}`.
2. Run `SELECT * FROM public.reserve_media_deletion('memories/archived-only.jpg', 'owner-test');`
3. **Expected:** `reserved = false, reason = 'referenced_by_chapter_content'`.

## Test E — Failed deletion retry

1. `SELECT * FROM public.reserve_media_deletion('memories/retry-test.jpg', 'owner-test');` → `reserved = true`.
2. `SELECT public.finalize_media_deletion('memories/retry-test.jpg', false, 'Simulated storage outage');`
3. `SELECT * FROM public.reserve_media_deletion('memories/retry-test.jpg', 'owner-test');`
4. **Expected:** `reserved = true` (retry succeeds, `attempts` increments to `2`).

## Backslash & malformed path check

```sql
SELECT * FROM public.reserve_media_deletion('memories\evil.jpg', 'owner-test');
-- Expected: SQLSTATE 23514 ("Invalid media path.") via position(E'\\' in v_path) > 0.
```

## Cleanup / Reset (disposable database only)

```sql
DELETE FROM public.timeline_events WHERE image_path LIKE 'memories/race-%' OR image_path = 'memories/retry-test.jpg';
DELETE FROM public.memories WHERE title IN ('Race A', 'Race B');
DELETE FROM public.chapter_content
WHERE payload::text LIKE '%memories/a.jpg%'
   OR payload::text LIKE '%memories/z.jpg%'
   OR payload::text LIKE '%memories/archived-only.jpg%';
DELETE FROM public.media_deletion_reservations
WHERE path LIKE 'memories/race-%'
   OR path IN ('memories/retry-test.jpg', 'memories/a.jpg', 'memories/z.jpg', 'memories/archived-only.jpg');
```
