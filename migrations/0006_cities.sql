update poker_rooms
set listed = false
where code in ('high-rollers', 'fifty', 'the-ten', 'computer', 'night-owls', 'quick-fold', 'the-regulars', 'beginners');

insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
values
  ('paris', 'paris', 'Paris', 1000, 2000, 200000, 6, false, true),
  ('london', 'london', 'London', 750, 1500, 150000, 6, false, true),
  ('dubai', 'dubai', 'Dubai', 500, 1000, 100000, 6, false, true),
  ('tokyo', 'tokyo', 'Tokyo', 250, 500, 50000, 6, false, true),
  ('mumbai', 'mumbai', 'Mumbai', 100, 200, 20000, 6, false, true),
  ('newyork', 'new-york', 'New York', 25, 50, 5000, 6, false, true),
  ('monte', 'monte-carlo', 'Monte Carlo', 500, 1000, 100000, 6, false, true),
  ('vegas', 'las-vegas', 'Las Vegas', 250, 500, 50000, 6, false, true),
  ('singapore', 'singapore', 'Singapore', 50, 100, 10000, 6, false, true),
  ('macau', 'macau', 'Macau', 10, 20, 1000, 2, false, true)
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
where r.code in (
  'paris', 'london', 'dubai', 'tokyo', 'mumbai',
  'new-york', 'monte-carlo', 'las-vegas', 'singapore', 'macau'
)
on conflict (room_id, seat_index) do nothing;

alter table poker_players alter column bankroll set default 1000000;

update poker_players
set bankroll = 1000000
where is_bot = false
  and bankroll <= 100000
  and not exists (select 1 from poker_results r where r.player_id = poker_players.id)
  and not exists (
    select 1 from poker_seats s
    where s.player_id = poker_players.id and s.stack > 0
  );
