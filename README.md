# Poker

Private no-limit Texas Hold'em. Black and gold, playable from a phone. No install.

Open the site, wait out the splash, and sit with a nickname. Bankroll starts at 24,500. Public tables are High Rollers, Night Owls, Quick Fold, The Regulars, and Beginners. A private table is a six-max 25/50 salon with its own invite link.

Hole cards stay on the server until showdown. Stacks, bets, and history are the hands you actually play.

## Hosting

The app expects `DATABASE_URL` (Postgres, pooled) on Vercel for production, preview, and development. Without it, each server instance keeps its own memory and two phones will not see the same table. Migrations in `migrations/` run on build when that variable is set.
