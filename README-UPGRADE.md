# Gamerboost Web + Vouch History upgrade

This upgrade keeps the existing Vercel project and Neon `boost_storage` schema.

## Included in this build
- Adds a Vouch History section to the public website.
- Bot snapshots now include up to 500 anonymous, ticket-verified vouch records (middleman ID + timestamp only).
- Website renders verified records and keeps participant identities private.
- Existing login, owner settings, staff directory, leaderboard, and APIs are retained.
- `/api/stats` now logs the underlying failure server-side while keeping a generic public error.

## Important data integrity note
The current bot does not store a numeric rating or written vouch text for its verified ticket vouches. The website therefore labels these records as `Rating not recorded`; it does not invent ratings or customer statements. Previous-server records must be imported from authentic source records before they can be labelled `Previous Server`.

## Deploy
1. Merge the contents of `Gamerboost-Web/` into the existing cloned `Gamerboost-Web` repository, replacing same-name files.
2. Merge the contents of `Gamerboost/` into the existing bot repository/folder, replacing same-name files.
3. Commit and push each repository as usual. Vercel redeploys from the existing GitHub connection; Railway redeploys from its existing bot repository connection.
4. Keep the current environment variables. `WEBSITE_GUILD_ID`, `DATABASE_URL`, and `DATABASE_CA_CERT` must remain configured on both services as already required.

No database migration is required. The new `vouches` snapshot field is backward-compatible with existing snapshots.
