# Poker

Private no-limit Texas Hold'em. Black and gold, playable from a phone. No install.

Open the site, wait out the splash, and sit with a nickname. Bankroll starts at 100,000. Three public tables: High Rollers (100,000), The Fifty (50,000), and The Ten (10,000). The room seats six players in total. Sit a computer from the lobby or the table if you are playing alone. A private table is a six-max 50/100 salon with a 10,000 buy-in and its own invite link.

Hole cards stay on the server until showdown. Stacks, bets, and history are the hands you actually play. Friends share a table when the deployment has `DATABASE_URL` (Postgres). Migrations in `migrations/` run on build when that variable is set.