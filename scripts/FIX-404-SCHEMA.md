# Fix 404 on `profiles` / `user_sessions` / `communities`

Those 404s mean your cloud project has **Auth enabled** but **no app tables** yet.

## Do this once (2 minutes)

1. Open the SQL editor:  
   https://supabase.com/dashboard/project/whcyhnpcolygkvzlxmne/sql/new

2. Open this file from the repo:  
   `scripts/apply-all-migrations.sql`  
   (166KB — all migrations 00001→00024)

3. Copy **all** of its contents into the SQL editor and click **Run**.

4. Soft-refresh the app (`Cmd+Shift+R`). The 404 spam should stop and create/join community will work.

## Or use CLI

```bash
npx supabase login
npx supabase link --project-ref whcyhnpcolygkvzlxmne
npx supabase db push
```

## Verify

After running, this should return `[]` (not an error):

https://supabase.com/dashboard/project/whcyhnpcolygkvzlxmne/editor  
→ open table `profiles` / `communities`
