insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
values ('comp', 'computer', 'vs Computer', 10, 20, 1000, 2, false, true)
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
select 'comp', g.seat, 0
from (select 0 as seat union all select 1) g
on conflict (room_id, seat_index) do nothing;
