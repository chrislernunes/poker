delete from poker_results a
using poker_results b
where a.hand_id = b.hand_id
  and a.player_id = b.player_id
  and a.id > b.id;

create unique index if not exists poker_results_hand_player_uidx
  on poker_results (hand_id, player_id);
