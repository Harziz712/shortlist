# Putting Landoro online

## 1. Vercel

1. Add New, Project, then import this repository.
2. Set **Root Directory** to `apps/web`. Leave the other settings alone.
3. Before deploying, open **Storage** (or the Marketplace), choose **Supabase**, and connect it to the project. It creates the database and fills in every Supabase setting, so no password is copied by hand.
4. Deploy. The build creates the tables.

## 2. Supabase sign-in settings

In **Authentication, URL Configuration**:

- Site URL: `https://your-site`
- Redirect URLs: `https://your-site/auth/callback**`

Supabase's built-in email only reaches members of your own Supabase team, and only a couple of messages an hour. Before inviting anyone else, connect an email service under **Authentication, Emails, SMTP Settings**.

## 3. Daily automatic searches (optional)

Free Vercel projects can't run something every hour, so Supabase does it.

1. Make a long random text, for example with `openssl rand -hex 32`.
2. Add it in Vercel as `CRON_SECRET` and redeploy.
3. In Supabase, turn on the `pg_cron` and `pg_net` extensions, then run this in the SQL editor with your own address and secret:

```sql
select vault.create_secret('PASTE_THE_SECRET', 'landoro_cron');

select cron.schedule('landoro-search', '5 * * * *', $$
  select net.http_post(
    url := 'https://your-site/api/cron/search',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'landoro_cron')),
    timeout_milliseconds := 290000
  );
$$);
```

## Before opening it to everyone

- Ask Himalayas about using their jobs in a product for many people.
- Connect an email service (step 2).
- Have someone check the privacy page against the law where your users live.
