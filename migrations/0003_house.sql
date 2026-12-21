alter table poker_players alter column bankroll set default 100000;
alter table poker_players add column if not exists is_bot boolean not null default false;
alter table poker_rooms add column if not exists listed boolean not null default true;

create table if not exists poker_house (
  id integer primary key,
  cap integer not null default 6
);

insert into poker_house (id, cap) values (1, 6)
on conflict (id) do update set cap = 6;

update poker_players
set bankroll = 100000
where is_bot = false
  and bankroll in (24500, 22500)
  and not exists (select 1 from poker_results r where r.player_id = poker_players.id)
  and not exists (
    select 1 from poker_seats s
    where s.player_id = poker_players.id and s.stack > 0
  );

update poker_rooms
set listed = false
where code in ('night-owls', 'quick-fold', 'the-regulars', 'beginners');

update poker_players p
set bankroll = p.bankroll + s.stack
from poker_seats s
where s.player_id = p.id
  and s.room_id = 'hr'
  and s.seat_index >= 6
  and not exists (
    select 1 from poker_hands h
    where h.room_id = 'hr' and h.status in ('active', 'showdown')
  );

delete from poker_seats
where room_id = 'hr'
  and seat_index >= 6
  and not exists (
    select 1 from poker_hands h
    where h.room_id = 'hr' and h.status in ('active', 'showdown')
  );

update poker_rooms
set name = 'High Rollers',
    small_blind = 500,
    big_blind = 1000,
    buy_in = 100000,
    max_seats = 6,
    is_private = false,
    listed = true
where code = 'high-rollers'
  and not exists (
    select 1 from poker_seats s where s.room_id = poker_rooms.id and s.seat_index >= 6
  );

insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
values
  ('mid', 'fifty', 'The Fifty', 250, 500, 50000, 6, false, true),
  ('low', 'the-ten', 'The Ten', 50, 100, 10000, 6, false, true)
on conflict (id) do update set
  code = excluded.code,
  name = excluded.name,
  small_blind = excluded.small_blind,
  big_blind = excluded.big_blind,
  buy_in = excluded.buy_in,
  max_seats = excluded.max_seats,
  is_private = false,
  listed = true;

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
) g on g.seat < r.max_seats
where r.code in ('high-rollers', 'fifty', 'the-ten')
on conflict (room_id, seat_index) do nothing;
