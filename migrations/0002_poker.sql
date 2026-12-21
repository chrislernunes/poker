create table if not exists poker_players (
  id text primary key,
  token text not null unique,
  nickname text not null default '',
  bankroll integer not null default 24500,
  created_at timestamptz not null default now()
);

create table if not exists poker_rooms (
  id text primary key,
  code text not null unique,
  name text not null,
  small_blind integer not null,
  big_blind integer not null,
  buy_in integer not null,
  max_seats integer not null,
  is_private boolean not null default false,
  button_seat integer,
  created_at timestamptz not null default now()
);

create table if not exists poker_seats (
  room_id text not null references poker_rooms (id) on delete cascade,
  seat_index integer not null,
  player_id text references poker_players (id),
  stack integer not null default 0,
  sitting_out boolean not null default false,
  leaving boolean not null default false,
  primary key (room_id, seat_index)
);

create unique index if not exists poker_player_one_seat
  on poker_seats (player_id)
  where player_id is not null;

create table if not exists poker_hands (
  id text primary key,
  room_id text not null references poker_rooms (id) on delete cascade,
  hand_no integer not null,
  status text not null,
  stage text not null,
  dealer_seat integer not null,
  sb_seat integer not null,
  bb_seat integer not null,
  to_act integer,
  board text not null default '',
  deck text not null default '',
  current_bet integer not null default 0,
  last_raise integer not null default 0,
  message text not null default '',
  revealed boolean not null default false,
  deadline timestamptz,
  reveal_until timestamptz,
  sb integer not null,
  bb integer not null,
  started_at timestamptz not null default now()
);

create unique index if not exists poker_one_live_hand
  on poker_hands (room_id)
  where status in ('active', 'showdown');

create table if not exists poker_hand_seats (
  hand_id text not null references poker_hands (id) on delete cascade,
  seat_index integer not null,
  player_id text not null,
  nickname text not null,
  hole text not null,
  street_commit integer not null default 0,
  total_commit integer not null default 0,
  stack integer not null,
  start_stack integer not null,
  folded boolean not null default false,
  all_in boolean not null default false,
  acted boolean not null default false,
  last_action text not null default '',
  primary key (hand_id, seat_index)
);

create table if not exists poker_actions (
  id bigserial primary key,
  hand_id text not null,
  seat_index integer not null,
  street text not null,
  kind text not null,
  amount integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists poker_results (
  id bigserial primary key,
  hand_id text not null,
  player_id text not null,
  room_name text not null,
  hole text not null,
  delta integer not null,
  pot integer not null,
  created_at timestamptz not null default now()
);

create index if not exists poker_results_player_idx
  on poker_results (player_id, created_at desc);

insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private)
values
  ('hr', 'high-rollers', 'High Rollers', 500, 1000, 100000, 9, false),
  ('no', 'night-owls', 'Night Owls', 50, 100, 2000, 9, false),
  ('qf', 'quick-fold', 'Quick Fold', 25, 50, 1000, 6, false),
  ('tr', 'the-regulars', 'The Regulars', 10, 20, 400, 9, false),
  ('bg', 'beginners', 'Beginners', 5, 10, 200, 6, false)
on conflict (id) do nothing;

insert into poker_seats (room_id, seat_index, stack)
select r.id, g.seat, 0
from poker_rooms r
join (
  select 0 as seat
  union all select 1
  union all select 2
  union all select 3
  union all select 4
  union all select 5
  union all select 6
  union all select 7
  union all select 8
) g on g.seat < r.max_seats
where r.is_private = false
on conflict (room_id, seat_index) do nothing;
