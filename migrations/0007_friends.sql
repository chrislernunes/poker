create table if not exists poker_friendships (
  id text primary key,
  from_id text not null references poker_players (id) on delete cascade,
  to_id text not null references poker_players (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique (from_id, to_id)
);

create index if not exists poker_friendships_to_idx
  on poker_friendships (to_id, status);
