# Apply HomeCircle migrations to Supabase

Your project returns `PGRST205` because tables like `communities` and `profiles` do not exist yet.
Auth can create users, but app features need the SQL in `supabase/migrations/`.

## Option A — Supabase CLI (recommended)

```bash
# 1. Login (opens browser)
npx supabase login

# 2. Link this repo to your cloud project
# Project ref from URL: https://whcyhnpcolygkvzlxmne.supabase.co → whcyhnpcolygkvzlxmne
npx supabase link --project-ref whcyhnpcolygkvzlxmne

# 3. Push all migrations
npx supabase db push
```

## Option B — Dashboard SQL editor

1. Open [Supabase SQL Editor](https://supabase.com/dashboard/project/whcyhnpcolygkvzlxmne/sql)
2. Run each file in `supabase/migrations/` **in order** (`00001` → `00024`)
3. After finishing, run:

```sql
NOTIFY pgrst, 'reload schema';
```

## Verify

```bash
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/communities?select=id&limit=1" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $NEXT_PUBLIC_SUPABASE_ANON_KEY"
```

Success is `[]` or rows — not `PGRST205`.
