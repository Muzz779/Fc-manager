# Putting Thresh online

## 1. The app alone

Import the repository at [vercel.com/new](https://vercel.com/new) and deploy. No settings are needed. Each visitor's work stays in their own browser.

Add your domain, then set `NEXT_PUBLIC_SITE_URL` to it, for example `https://yourdomain.com`, and redeploy. It is read when the site is built.

## 2. Accounts and sync

1. In the Vercel project, open Storage and add a Postgres database, such as Neon. This sets `DATABASE_URL`. Use the pooled connection if there is a choice.
2. Set `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`. Changing it later signs everyone out.
3. Redeploy. On Vercel the tables are created and updated during the build. Anywhere else, run `DATABASE_URL="..." npm run db:setup` after each update. It is safe to repeat.

Passwords can only be reset if email works. Verify your domain at [resend.com](https://resend.com), then set `RESEND_API_KEY` and `EMAIL_FROM`. Do this before you invite people.

Sign-in works at one address: `NEXT_PUBLIC_SITE_URL`, or `BETTER_AUTH_URL` if you set it. Redirect other domains, such as `www`, to that one.

## 3. The built-in writer and Ask

Turn on [AI Gateway](https://vercel.com/docs/ai-gateway) and add credit. Then set `AI_ENABLED=1` on Vercel, or `AI_GATEWAY_API_KEY` anywhere else.

You pay for every request. By default each account gets 60 a day and the whole site 1,000 a day. Change them with `AI_DAILY_PER_PERSON` and `AI_DAILY_TOTAL` (0 switches it off), and set a budget in the gateway too. Accounts under three days old share half of the site total, so someone opening accounts in bulk cannot use up the whole day. Visitors without an account cannot use AI unless you set `ALLOW_GUEST_AI=1`. If you do, set up a database as well: without a database the limits are counted per server, not across all of them.

## Hosting somewhere else

`npm run build` then `npm start` works on any Node 22.18+ server. Put it behind HTTPS. Limits on visitors use the `x-forwarded-for` header, so your proxy must set it and overwrite whatever the visitor sent.

## Before you announce it

- [ ] The name. "Thresh" has not been checked for trademarks or a free domain.
- [ ] Privacy and Terms. They describe what the code does, but a lawyer has not seen them. Set `NEXT_PUBLIC_OWNER_NAME`, `NEXT_PUBLIC_OWNER_ADDRESS` and `NEXT_PUBLIC_OWNER_EMAIL` so both pages say who runs the site. In South Africa, also register an Information Officer with the Information Regulator.
- [ ] Create an account on the live site, sign in on a second device, reset the password, and delete the account.
- [ ] Ask one question and write one ad with AI on.
- [ ] Turn on database backups.
- [ ] Set spending limits at every company that bills by use: Vercel, the database, AI Gateway and Resend.
- [ ] Check the live address at [securityheaders.com](https://securityheaders.com).
- [ ] Set up an alert for errors in your host's logs.
