import { createServerFn } from "@tanstack/react-start";
import { dbSource, withTransaction, type Sql } from "@/lib/db";
import {
  applyAction,
  autoAct,
  botDecision,
  describeHolding,
  forceFold,
  legalActions,
  repairHand,
  sanitizeHand,
  startHand,
  type Card,
  type Hand,
} from "./engine";
import { CITY_ORDER, CITIES, cityByCode } from "./cities";

const TURN_MS = 20_000;
const BOT_THINK_MS = 2_200;
const SHOW_MS = 5_200;
const FOLD_MS = 2_600;
const START_BANKROLL = 250_000;
const HOUSE_CAP = 6;
const PRIVATE_BUY = 10_000;

const CPU_NAMES = ["Marcus", "Meera", "Sofia", "Zara", "Viktor", "Kenji", "Rafael", "Isla", "Noor", "Omar", "Lina", "Ravi"];

const CPU_LETTER: Record<string, string> = {
  paris: "p",
  london: "l",
  dubai: "d",
  tokyo: "t",
  mumbai: "m",
  "new-york": "n",
  "monte-carlo": "c",
  "las-vegas": "v",
  singapore: "s",
  macau: "u",
};

export type LobbyTable = {
  code: string;
  name: string;
  sb: number;
  bb: number;
  buyIn: number;
  seated: number;
  max: number;
};

export type LobbyView = {
  bankroll: number;
  nickname: string;
  houseSeated: number;
  houseMax: number;
  tables: LobbyTable[];
};

export type HistoryRow = {
  id: number;
  hole: [string, string];
  room: string;
  at: string;
  delta: number;
};

export type HistoryView = {
  net: number;
  hands: number;
  winRate: number | null;
  biggest: number;
  series: number[];
  rows: HistoryRow[];
};

export type SeatView = {
  seat: number;
  empty: boolean;
  nickname: string;
  stack: number;
  sittingOut: boolean;
  folded: boolean;
  allIn: boolean;
  streetCommit: number;
  lastAction: string;
  hole: [string, string] | null;
  isHero: boolean;
  isDealer: boolean;
  isSB: boolean;
  isBB: boolean;
  isToAct: boolean;
  computer: boolean;
};

export type TableView = {
  code: string;
  name: string;
  sb: number;
  bb: number;
  buyIn: number;
  maxSeats: number;
  private: boolean;
  canAddComputer: boolean;
  you: {
    nickname: string;
    bankroll: number;
    seat: number | null;
    stack: number;
    sittingOut: boolean;
  };
  seats: SeatView[];
  hand: null | {
    stage: string;
    board: string[];
    pot: number;
    yourTurn: boolean;
    handName: string | null;
    actorName: string | null;
    message: string;
    deadline: string | null;
    revealed: boolean;
    legal: null | {
      fold: boolean;
      check: boolean;
      call: number;
      minTo: number | null;
      maxTo: number;
    };
  };
};

type Player = { id: string; token: string; nickname: string; bankroll: number };
type Room = {
  id: string;
  code: string;
  name: string;
  small_blind: number;
  big_blind: number;
  buy_in: number;
  max_seats: number;
  is_private: boolean;
  button_seat: number | null;
};
type SeatRow = {
  seat_index: number;
  player_id: string | null;
  stack: number;
  sitting_out: boolean;
  leaving: boolean;
  nickname: string | null;
  is_bot: boolean;
};
type HandRow = {
  id: string;
  room_id: string;
  status: string;
  stage: string;
  dealer_seat: number;
  sb_seat: number;
  bb_seat: number;
  to_act: number | null;
  board: string;
  deck: string;
  current_bet: number;
  last_raise: number;
  message: string;
  revealed: boolean;
  deadline: string | Date | null;
  reveal_until: string | Date | null;
  sb: number;
  bb: number;
};
type HSRow = {
  seat_index: number;
  player_id: string;
  nickname: string;
  hole: string;
  street_commit: number;
  total_commit: number;
  stack: number;
  start_stack: number;
  folded: boolean;
  all_in: boolean;
  acted: boolean;
  last_action: string;
};

function fail(message: string): never {
  throw new Error(message);
}

function cleanToken(token: unknown): string {
  if (typeof token !== "string" || !/^[a-zA-Z0-9-]{16,80}$/.test(token)) fail("Missing session");
  return token;
}

function cleanName(name: unknown): string {
  if (typeof name !== "string") fail("Enter a name");
  const t = name.replace(/\s+/g, " ").trim().slice(0, 14);
  if (!/^[A-Za-z0-9][A-Za-z0-9 .'-]{0,13}$/.test(t) || t.length < 2) fail("Use 2–14 letters");
  return t;
}

function optionalName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const t = name.replace(/\s+/g, " ").trim().slice(0, 14);
  if (!/^[A-Za-z0-9][A-Za-z0-9 .'-]{0,13}$/.test(t) || t.length < 2) return null;
  return t;
}

function cleanCode(code: unknown): string {
  if (typeof code !== "string") fail("Missing table");
  const c = code.trim().toLowerCase();
  if (!/^[a-z0-9-]{2,16}$/.test(c)) fail("Unknown table");
  return c;
}

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function flag(v: unknown): boolean {
  return v === true || v === "t" || v === "true" || v === 1;
}

function stamp(v: unknown): number {
  if (v == null) return 0;
  if (v instanceof Date) return v.getTime();
  const t = Date.parse(String(v));
  return Number.isNaN(t) ? 0 : t;
}

function iso(v: unknown): string | null {
  const t = stamp(v);
  return t ? new Date(t).toISOString() : null;
}

function cardsTo(cards: Card[]): string {
  return cards.join(" ");
}

function cardsFrom(text: string | null): Card[] {
  if (!text) return [];
  return text.trim().split(/\s+/).filter(Boolean);
}

function holePair(text: string): [string, string] {
  const cards = cardsFrom(text);
  return [cards[0] ?? "", cards[1] ?? ""];
}

async function ensure(sql: Sql, token: string, nickname: string | null): Promise<Player> {
  const id = crypto.randomUUID();
  const rows = await sql<Player>`
    insert into poker_players (id, token, nickname, bankroll)
    values (${id}, ${token}, ${nickname ?? ""}, ${START_BANKROLL})
    on conflict (token) do update set
      nickname = case
        when ${nickname}::text is null or ${nickname} = '' then poker_players.nickname
        else ${nickname}
      end
    returning id, token, nickname, bankroll
  `;
  const row = rows[0];
  if (!row) fail("Could not open a seat");
  if (num(row.bankroll) === 1_000_000) {
    await sql`update poker_players set bankroll = ${START_BANKROLL} where id = ${row.id} and bankroll = 1000000`;
    row.bankroll = START_BANKROLL;
  }
  return { ...row, bankroll: num(row.bankroll) };
}

async function ensureCityRooms(sql: Sql): Promise<void> {
  for (const city of CITIES) {
    await sql`
      insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
      values (${city.code}, ${city.code}, ${city.name}, ${city.sb}, ${city.bb}, ${city.buyIn}, ${city.max}, false, true)
      on conflict (code) do update set
        name = excluded.name,
        small_blind = excluded.small_blind,
        big_blind = excluded.big_blind,
        buy_in = excluded.buy_in,
        max_seats = excluded.max_seats,
        is_private = false,
        listed = true
    `;
  }
  await sql.query(
    `insert into poker_seats (room_id, seat_index, stack)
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
     where r.code in ('paris','london','dubai','tokyo','mumbai','new-york','monte-carlo','las-vegas','singapore','macau')
     on conflict (room_id, seat_index) do nothing`,
  );
}

async function roomByCode(sql: Sql, code: string): Promise<Room> {
  await ensureCityRooms(sql);
  const rows = await sql<Room>`select * from poker_rooms where code = ${code} limit 1`;
  const room = rows[0];
  if (!room) fail("Table not found");
  return {
    ...room,
    small_blind: num(room.small_blind),
    big_blind: num(room.big_blind),
    buy_in: num(room.buy_in),
    max_seats: num(room.max_seats),
    button_seat: room.button_seat == null ? null : num(room.button_seat),
    is_private: flag(room.is_private),
  };
}

async function loadSeats(sql: Sql, roomId: string): Promise<SeatRow[]> {
  const rows = await sql<SeatRow>`
    select s.seat_index, s.player_id, s.stack, s.sitting_out, s.leaving, p.nickname,
           coalesce(p.is_bot, false) as is_bot
    from poker_seats s
    left join poker_players p on p.id = s.player_id
    where s.room_id = ${roomId}
    order by s.seat_index
  `;
  return rows.map((r) => ({
    ...r,
    seat_index: num(r.seat_index),
    stack: num(r.stack),
    sitting_out: flag(r.sitting_out),
    leaving: flag(r.leaving),
    is_bot: flag(r.is_bot),
  }));
}

async function loadLive(sql: Sql, roomId: string): Promise<{ row: HandRow; seats: HSRow[] } | null> {
  const rows = await sql<HandRow>`
    select id, room_id, status, stage, dealer_seat, sb_seat, bb_seat, to_act, board, deck,
           current_bet, last_raise, message, revealed, deadline, reveal_until, sb, bb
    from poker_hands
    where room_id = ${roomId} and status in ('active', 'showdown')
    limit 1
  `;
  const row = rows[0];
  if (!row) return null;
  const seats = await sql<HSRow>`
    select seat_index, player_id, nickname, hole, street_commit, total_commit, stack,
           start_stack, folded, all_in, acted, last_action
    from poker_hand_seats where hand_id = ${row.id} order by seat_index
  `;
  return {
    row: {
      ...row,
      dealer_seat: num(row.dealer_seat),
      sb_seat: num(row.sb_seat),
      bb_seat: num(row.bb_seat),
      to_act: row.to_act == null ? null : num(row.to_act),
      current_bet: num(row.current_bet),
      last_raise: num(row.last_raise),
      revealed: flag(row.revealed),
      sb: num(row.sb),
      bb: num(row.bb),
    },
    seats: seats.map((s) => ({
      ...s,
      seat_index: num(s.seat_index),
      street_commit: num(s.street_commit),
      total_commit: num(s.total_commit),
      stack: num(s.stack),
      start_stack: num(s.start_stack),
      folded: flag(s.folded),
      all_in: flag(s.all_in),
      acted: flag(s.acted),
    })),
  };
}

function toHand(live: { row: HandRow; seats: HSRow[] }): Hand {
  const row = live.row;
  return {
    stage: row.stage as Hand["stage"],
    board: cardsFrom(row.board),
    deck: cardsFrom(row.deck),
    dealer: row.dealer_seat,
    sbSeat: row.sb_seat,
    bbSeat: row.bb_seat,
    toAct: row.to_act,
    currentBet: row.current_bet,
    lastRaise: row.last_raise,
    sb: row.sb,
    bb: row.bb,
    message: row.message,
    winners: [],
    settled: row.status !== "active",
    revealed: row.revealed,
    seats: live.seats.map((s) => ({
      seat: s.seat_index,
      playerId: s.player_id,
      nickname: s.nickname,
      stack: s.stack,
      startStack: s.start_stack,
      hole: holePair(s.hole),
      streetCommit: s.street_commit,
      totalCommit: s.total_commit,
      folded: s.folded,
      allIn: s.all_in,
      acted: s.acted,
      lastAction: s.last_action,
    })),
  };
}

async function writeSeats(sql: Sql, handId: string, hand: Hand) {
  await sql`delete from poker_hand_seats where hand_id = ${handId}`;
  for (const s of hand.seats) {
    await sql`
      insert into poker_hand_seats (
        hand_id, seat_index, player_id, nickname, hole, street_commit, total_commit,
        stack, start_stack, folded, all_in, acted, last_action
      ) values (
        ${handId}, ${s.seat}, ${s.playerId}, ${s.nickname}, ${`${s.hole[0]} ${s.hole[1]}`},
        ${s.streetCommit}, ${s.totalCommit}, ${s.stack}, ${s.startStack},
        ${s.folded}, ${s.allIn}, ${s.acted}, ${s.lastAction}
      )
    `;
  }
}

async function persist(sql: Sql, handId: string, hand: Hand) {
  const show = hand.settled;
  const deadline = !show && hand.toAct != null ? new Date(Date.now() + TURN_MS).toISOString() : null;
  const reveal = show ? new Date(Date.now() + (hand.revealed ? SHOW_MS : FOLD_MS)).toISOString() : null;
  await sql`
    update poker_hands set
      status = ${show ? "showdown" : "active"},
      stage = ${hand.stage},
      board = ${cardsTo(hand.board)},
      deck = ${cardsTo(hand.deck)},
      to_act = ${hand.toAct},
      current_bet = ${hand.currentBet},
      last_raise = ${hand.lastRaise},
      message = ${hand.message},
      revealed = ${hand.revealed},
      dealer_seat = ${hand.dealer},
      sb_seat = ${hand.sbSeat},
      bb_seat = ${hand.bbSeat},
      deadline = ${deadline},
      reveal_until = ${reveal}
    where id = ${handId}
  `;
  await writeSeats(sql, handId, hand);
}

async function completeHand(sql: Sql, room: Room, live: { row: HandRow; seats: HSRow[] }) {
  const closed = await sql<{ id: string }>`
    update poker_hands set status = 'complete', to_act = null, deadline = null
    where id = ${live.row.id} and status = 'showdown'
    returning id
  `;
  if (closed.length === 0) return;
  const pot = live.seats.reduce((sum, s) => sum + num(s.total_commit), 0);
  const voided = live.row.message === "Hand voided";
  for (const s of live.seats) {
    const stack = num(s.stack);
    const start = num(s.start_stack);
    await sql`
      update poker_seats set stack = ${stack}
      where room_id = ${room.id} and seat_index = ${num(s.seat_index)} and player_id = ${s.player_id}
    `;
    if (voided) continue;
    await sql`
      insert into poker_results (hand_id, player_id, room_name, hole, delta, pot)
      select ${live.row.id}, ${s.player_id}, ${room.name}, ${s.hole}, ${stack - start}, ${pot}
      where not exists (
        select 1 from poker_results r
        where r.hand_id = ${live.row.id} and r.player_id = ${s.player_id}
      )
    `;
  }
}

async function sweepRoom(sql: Sql, roomId: string) {
  const rows = await sql<{ seat_index: number; player_id: string; stack: number; leaving: boolean }>`
    select seat_index, player_id, stack, leaving
    from poker_seats
    where room_id = ${roomId} and player_id is not null and (leaving = true or stack <= 0)
  `;
  for (const s of rows) {
    const stack = num(s.stack);
    const taken = await sql<{ player_id: string }>`
      update poker_seats
      set player_id = null, stack = 0, sitting_out = false, leaving = false
      where room_id = ${roomId} and seat_index = ${num(s.seat_index)} and player_id = ${s.player_id}
      returning player_id
    `;
    if (taken.length === 0) continue;
    if (stack > 0) {
      await sql`update poker_players set bankroll = bankroll + ${stack} where id = ${s.player_id}`;
    }
  }
}

async function lockHouse(sql: Sql) {
  await sql`insert into poker_house (id, cap) values (1, ${HOUSE_CAP}) on conflict (id) do nothing`;
  await sql`select id from poker_house where id = 1 for update`;
}

async function seatedCount(sql: Sql): Promise<number> {
  const rows = await sql<{ n: number }>`select count(*)::int as n from poker_seats where player_id is not null`;
  return num(rows[0]?.n);
}

async function humanCount(sql: Sql, roomId: string): Promise<number> {
  const rows = await sql<{ n: number }>`
    select count(*)::int as n
    from poker_seats s
    join poker_players p on p.id = s.player_id
    where s.room_id = ${roomId} and coalesce(p.is_bot, false) = false
  `;
  return num(rows[0]?.n);
}

async function clearBots(sql: Sql, roomId: string) {
  const rows = await sql<{ seat_index: number; player_id: string; stack: number }>`
    select s.seat_index, s.player_id, s.stack
    from poker_seats s
    join poker_players p on p.id = s.player_id
    where s.room_id = ${roomId} and p.is_bot = true
  `;
  for (const s of rows) {
    const stack = num(s.stack);
    const taken = await sql<{ player_id: string }>`
      update poker_seats
      set player_id = null, stack = 0, sitting_out = false, leaving = false
      where room_id = ${roomId} and seat_index = ${num(s.seat_index)} and player_id = ${s.player_id}
      returning player_id
    `;
    if (taken.length === 0 || stack <= 0) continue;
    await sql`update poker_players set bankroll = bankroll + ${stack} where id = ${s.player_id}`;
  }
}

async function topUpBots(sql: Sql, room: Room) {
  const rows = await sql<{ player_id: string; stack: number }>`
    select s.player_id, s.stack
    from poker_seats s
    join poker_players p on p.id = s.player_id
    where s.room_id = ${room.id} and p.is_bot = true and s.stack < ${room.big_blind}
  `;
  for (const s of rows) {
    const have = num(s.stack);
    const add = room.buy_in - have;
    if (add <= 0) continue;
    await sql`
      update poker_players
      set bankroll = greatest(bankroll, ${room.buy_in * 20})
      where id = ${s.player_id}
    `;
    const paid = await sql`
      update poker_players set bankroll = bankroll - ${add}
      where id = ${s.player_id} and bankroll >= ${add}
      returning id
    `;
    if (paid.length === 0) continue;
    await sql`
      update poker_seats set stack = stack + ${add}
      where room_id = ${room.id} and player_id = ${s.player_id}
    `;
  }
}

async function wealth(sql: Sql, playerId: string, bankroll: number): Promise<number> {
  const rows = await sql<{ n: number }>`
    select coalesce(sum(
      case
        when h.status = 'showdown' and hs.stack is not null then hs.stack
        else s.stack
      end
    ), 0)::int as n
    from poker_seats s
    left join poker_hands h
      on h.room_id = s.room_id and h.status in ('active', 'showdown')
    left join poker_hand_seats hs
      on hs.hand_id = h.id and hs.player_id = s.player_id
    where s.player_id = ${playerId}
  `;
  return bankroll + num(rows[0]?.n);
}

async function settleSeated(sql: Sql, playerId: string) {
  const rooms = await sql<{ id: string }>`
    select room_id as id from poker_seats where player_id = ${playerId}
  `;
  for (const room of rooms) {
    await sql.query("savepoint room_step");
    try {
      await progress(sql, room.id);
      await sql.query("release savepoint room_step");
    } catch {
      await sql.query("rollback to savepoint room_step");
    }
  }
}

function playActor(hand: Hand, bot: boolean): Hand {
  const before = hand.toAct;
  const apply = (next: Hand) => {
    if (!next.settled && next.toAct === before) return repairHand(next);
    return next;
  };
  try {
    if (!bot) return apply(autoAct(hand));
    const legal = hand.toAct == null ? null : legalActions(hand, hand.toAct);
    const action = botDecision(hand);
    const ok =
      legal != null &&
      ((action.type === "fold" && legal.fold) ||
        (action.type === "check" && legal.check) ||
        (action.type === "call" && legal.call > 0) ||
        (action.type === "raiseTo" && legal.minTo != null && action.to >= legal.minTo && action.to <= legal.maxTo));
    if (ok && hand.toAct != null) return apply(applyAction(hand, hand.toAct, action));
    return apply(autoAct(hand));
  } catch {
    try {
      return apply(autoAct(hand));
    } catch {
      return repairHand(hand);
    }
  }
}

async function progress(sql: Sql, roomId: string) {
  await sql`select id from poker_rooms where id = ${roomId} for update`;
  const bots = await sql<{ id: string }>`select id from poker_players where is_bot = true`;
  const botIds = new Set(bots.map((b) => b.id));
  for (let guard = 0; guard < 16; guard += 1) {
    const room = await roomById(sql, roomId);
    const live = await loadLive(sql, roomId);
    if (!live) {
      await sweepRoom(sql, roomId);
      if ((await humanCount(sql, roomId)) === 0) {
        await clearBots(sql, roomId);
        return;
      }
      await topUpBots(sql, room);
      const started = await tryStart(sql, room);
      if (!started) return;
      continue;
    }
    if (live.row.status === "showdown") {
      const checked = sanitizeHand(toHand(live));
      if (checked.message === "Hand voided") {
        await persist(sql, live.row.id, checked);
        const again = await loadLive(sql, roomId);
        if (again) await completeHand(sql, room, again);
        continue;
      }
      if (Date.now() < stamp(live.row.reveal_until)) return;
      await completeHand(sql, room, live);
      continue;
    }
    const original = toHand(live);
    let hand = sanitizeHand(original);
    if (hand.message === "Hand voided") {
      await persist(sql, live.row.id, hand);
      const again = await loadLive(sql, roomId);
      if (again) await completeHand(sql, room, again);
      continue;
    }
    const moved =
      hand.settled ||
      hand.stage !== original.stage ||
      hand.toAct !== original.toAct ||
      cardsTo(hand.board) !== cardsTo(original.board);
    if (moved) {
      await persist(sql, live.row.id, hand);
      if (!hand.settled && (hand.stage !== original.stage || cardsTo(hand.board) !== cardsTo(original.board))) {
        await sql`
          update poker_hands set deadline = ${new Date(Date.now() + BOT_THINK_MS).toISOString()}
          where id = ${live.row.id}
        `;
        return;
      }
      if (hand.settled) continue;
    }
    const actorNow = hand.toAct == null ? null : hand.seats.find((s) => s.seat === hand.toAct);
    if (hand.toAct == null || !actorNow || actorNow.folded || actorNow.allIn) {
      hand = repairHand(hand);
      await persist(sql, live.row.id, hand);
      continue;
    }
    let steps = 0;
    while (steps < 16 && !hand.settled && hand.toAct != null) {
      const actor = hand.seats.find((s) => s.seat === hand.toAct);
      const bot = actor ? botIds.has(actor.playerId) : false;
      if (bot && steps === 0) {
        const due = stamp(live.row.deadline);
        const needsThink = due === 0 || due > Date.now() + 4_000;
        if (needsThink || Date.now() < due) {
          if (needsThink) {
            await sql`
              update poker_hands set deadline = ${new Date(Date.now() + BOT_THINK_MS).toISOString()}
              where id = ${live.row.id}
            `;
          }
          return;
        }
      }
      const timedOut =
        !moved && steps === 0 && stamp(live.row.deadline) > 0 && Date.now() >= stamp(live.row.deadline);
      if (!bot && !timedOut) break;
      const next = playActor(hand, bot);
      if (!next.settled && next.toAct === hand.toAct && next.stage === hand.stage) break;
      hand = next;
      steps += 1;
      if (bot) break;
    }
    if (steps === 0) {
      if (stamp(live.row.deadline) === 0 && hand.toAct != null) {
        await sql`
          update poker_hands set deadline = ${new Date(Date.now() + TURN_MS).toISOString()}
          where id = ${live.row.id}
        `;
      }
      return;
    }
    await persist(sql, live.row.id, hand);
    if (!hand.settled && hand.toAct != null) {
      const nextActor = hand.seats.find((seat) => seat.seat === hand.toAct);
      if (nextActor && botIds.has(nextActor.playerId)) {
        await sql`
          update poker_hands set deadline = ${new Date(Date.now() + BOT_THINK_MS).toISOString()}
          where id = ${live.row.id}
        `;
      }
    }
    if (!hand.settled) return;
  }
}

async function seatHuman(sql: Sql, player: Player, room: Room, wantedSeat: number | null) {
  const mine = await sql<{ room_id: string; seat_index: number }>`
    select room_id, seat_index from poker_seats where player_id = ${player.id}
  `;
  const here = mine.find((s) => s.room_id === room.id);
  if (here) {
    await sql`
      update poker_seats set leaving = false, sitting_out = false
      where room_id = ${room.id} and player_id = ${player.id}
    `;
    return;
  }
  if (mine.length > 0) {
    // Clear any previous seats so switching tables always works
    for (const s of mine) {
      const stackRows = await sql<{ stack: number }>`
        select stack from poker_seats where room_id = ${s.room_id} and seat_index = ${s.seat_index} and player_id = ${player.id}
      `;
      const stack = stackRows[0] ? num(stackRows[0].stack) : 0;
      await sql`
        update poker_seats
        set player_id = null, stack = 0, sitting_out = false, leaving = false
        where room_id = ${s.room_id} and seat_index = ${s.seat_index} and player_id = ${player.id}
      `;
      if (stack > 0) {
        await sql`update poker_players set bankroll = bankroll + ${stack} where id = ${player.id}`;
      }
    }
  }
  if (player.bankroll < room.buy_in) fail(`Buy-in is ${room.buy_in.toLocaleString("en-US")}`);
  const open = await loadSeats(sql, room.id);
  const wanted =
    wantedSeat != null && open.some((s) => s.seat_index === wantedSeat && !s.player_id)
      ? wantedSeat
      : open.find((s) => !s.player_id)?.seat_index;
  if (wanted == null) fail("The table is full");
  const paid = await sql<{ id: string }>`
    update poker_players set bankroll = bankroll - ${room.buy_in}
    where id = ${player.id} and bankroll >= ${room.buy_in}
    returning id
  `;
  if (paid.length === 0) fail(`Buy-in is ${room.buy_in.toLocaleString("en-US")}`);
  const took = await sql<{ seat_index: number }>`
    update poker_seats
    set player_id = ${player.id}, stack = ${room.buy_in}, sitting_out = false, leaving = false
    where room_id = ${room.id} and seat_index = ${wanted} and player_id is null
    returning seat_index
  `;
  if (took.length === 0) fail("That seat was just taken");
}

async function seatFreshBot(sql: Sql, room: Room, seatIndex: number, nickname: string) {
  const bare = room.id.replace(/[^a-z0-9]/gi, "").slice(0, 24);
  const id = `b${bare}${seatIndex}`;
  const token = `t${bare}${seatIndex}botseat01`;
  await sql`
    insert into poker_players (id, token, nickname, bankroll, is_bot)
    values (${id}, ${token}, ${nickname}, ${room.buy_in * 40}, true)
    on conflict (id) do update set
      is_bot = true,
      nickname = excluded.nickname,
      bankroll = greatest(poker_players.bankroll, ${room.buy_in * 20})
  `;
  const already = await sql`select room_id from poker_seats where player_id = ${id}`;
  if (already.length > 0) return;
  const paid = await sql`
    update poker_players set bankroll = bankroll - ${room.buy_in}
    where id = ${id} and bankroll >= ${room.buy_in}
    returning id
  `;
  if (paid.length === 0) return;
  const took = await sql`
    update poker_seats
    set player_id = ${id}, stack = ${room.buy_in}, sitting_out = false, leaving = false
    where room_id = ${room.id} and seat_index = ${seatIndex} and player_id is null
    returning seat_index
  `;
  if (took.length === 0) {
    await sql`update poker_players set bankroll = bankroll + ${room.buy_in} where id = ${id}`;
  }
}

async function seatOneBot(sql: Sql, room: Room) {
  const humans = await humanCount(sql, room.id);
  if (humans < 1) fail("Sit down before adding a computer");
  const open = await loadSeats(sql, room.id);
  const seat = open.find((s) => !s.player_id);
  if (!seat) fail("The table is full");
  await seatFreshBot(sql, room, seat.seat_index, CPU_NAMES[seat.seat_index % CPU_NAMES.length] ?? "Nash");
}

function nextButton(seats: number[], prev: number | null): number {
  if (prev == null) return seats[0]!;
  return seats.find((s) => s > prev) ?? seats[0]!;
}

async function tryStart(sql: Sql, room: Room): Promise<boolean> {
  const rows = await sql<{
    seat_index: number;
    player_id: string;
    stack: number;
    nickname: string;
    sitting_out: boolean;
    leaving: boolean;
  }>`
    select s.seat_index, s.player_id, s.stack, s.sitting_out, s.leaving, p.nickname
    from poker_seats s
    join poker_players p on p.id = s.player_id
    where s.room_id = ${room.id} and s.player_id is not null
    order by s.seat_index
  `;
  const playing = rows.filter((r) => !flag(r.sitting_out) && !flag(r.leaving) && num(r.stack) > 0);
  if (playing.length < 2) return false;
  const dealer = nextButton(playing.map((r) => num(r.seat_index)), room.button_seat);
  const hand = startHand({
    players: playing.map((r) => ({
      seat: num(r.seat_index),
      playerId: r.player_id,
      nickname: r.nickname || "Player",
      stack: num(r.stack),
    })),
    dealerSeat: dealer,
    sb: room.small_blind,
    bb: room.big_blind,
  });
  const nRows = await sql<{ n: number }>`
    select coalesce(max(hand_no), 0) + 1 as n from poker_hands where room_id = ${room.id}
  `;
  const id = crypto.randomUUID();
  const show = hand.settled;
  await sql`
    insert into poker_hands (
      id, room_id, hand_no, status, stage, dealer_seat, sb_seat, bb_seat, to_act,
      board, deck, current_bet, last_raise, message, revealed, deadline, reveal_until, sb, bb
    ) values (
      ${id}, ${room.id}, ${num(nRows[0]?.n)}, ${show ? "showdown" : "active"}, ${hand.stage},
      ${hand.dealer}, ${hand.sbSeat}, ${hand.bbSeat}, ${hand.toAct},
      ${cardsTo(hand.board)}, ${cardsTo(hand.deck)}, ${hand.currentBet}, ${hand.lastRaise},
      ${hand.message}, ${hand.revealed},
      ${!show && hand.toAct != null ? new Date(Date.now() + TURN_MS).toISOString() : null},
      ${show ? new Date(Date.now() + (hand.revealed ? SHOW_MS : FOLD_MS)).toISOString() : null},
      ${hand.sb}, ${hand.bb}
    )
  `;
  await writeSeats(sql, id, hand);
  await sql`update poker_rooms set button_seat = ${hand.dealer} where id = ${room.id}`;
  return true;
}

async function roomById(sql: Sql, id: string): Promise<Room> {
  const rows = await sql<Room>`select * from poker_rooms where id = ${id} limit 1`;
  const room = rows[0];
  if (!room) fail("Table not found");
  return {
    ...room,
    small_blind: num(room.small_blind),
    big_blind: num(room.big_blind),
    buy_in: num(room.buy_in),
    max_seats: num(room.max_seats),
    button_seat: room.button_seat == null ? null : num(room.button_seat),
    is_private: flag(room.is_private),
  };
}

async function buildView(sql: Sql, room: Room, player: Player): Promise<TableView> {
  const seats = await loadSeats(sql, room.id);
  const live = await loadLive(sql, room.id);
  const hand = live && live.row.status !== "complete" ? toHand(live) : null;
  const heroSeatRow = seats.find((s) => s.player_id === player.id) ?? null;
  const heroHand = hand?.seats.find((s) => s.playerId === player.id) ?? null;
  const fresh = await sql<{ bankroll: number; nickname: string }>`
    select bankroll, nickname from poker_players where id = ${player.id}
  `;
  const bankroll = num(fresh[0]?.bankroll);
  const nickname = fresh[0]?.nickname ?? "";
  const views: SeatView[] = Array.from({ length: room.max_seats }, (_, seat) => {
    const row = seats.find((s) => s.seat_index === seat);
    const hs = hand?.seats.find((s) => s.seat === seat);
    const occupied = Boolean(row?.player_id);
    if (!occupied || !row) {
      return {
        seat, empty: true, nickname: "", stack: 0, sittingOut: false, folded: false,
        allIn: false, streetCommit: 0, lastAction: "", hole: null, isHero: false,
        isDealer: false, isSB: false, isBB: false, isToAct: false, computer: false,
      };
    }
    const isHero = row.player_id === player.id;
    const showHole = Boolean(hs && (isHero || (hand?.revealed && !hs.folded)));
    return {
      seat,
      empty: false,
      nickname: isHero ? "You" : row.nickname || "Player",
      stack: hs ? hs.stack : row.stack,
      sittingOut: row.sitting_out,
      folded: hs ? hs.folded : false,
      allIn: hs ? hs.allIn : false,
      streetCommit: hs ? hs.streetCommit : 0,
      lastAction: hs ? hs.lastAction : "",
      hole: showHole && hs ? hs.hole : null,
      isHero,
      isDealer: hand ? hand.dealer === seat : room.button_seat === seat,
      isSB: hand ? hand.sbSeat === seat : false,
      isBB: hand ? hand.bbSeat === seat : false,
      isToAct: hand ? hand.toAct === seat : false,
      computer: row.is_bot,
    };
  });
  let handView: TableView["hand"] = null;
  if (hand && live) {
    const pot = hand.seats.reduce((sum, s) => sum + s.totalCommit, 0);
    const actor = hand.toAct == null ? null : hand.seats.find((s) => s.seat === hand.toAct) ?? null;
    const yourTurn = Boolean(heroHand && hand.toAct === heroHand.seat && !hand.settled);
    const legal = yourTurn && heroHand ? legalActions(hand, heroHand.seat) : null;
    const handName = heroHand && !heroHand.folded ? describeHolding(heroHand.hole, hand.board) : null;
    handView = {
      stage: hand.stage,
      board: hand.board,
      pot,
      yourTurn,
      handName,
      actorName: actor ? (actor.playerId === player.id ? "you" : actor.nickname) : null,
      message: hand.message,
      deadline: yourTurn || hand.toAct != null ? iso(live.row.deadline) : null,
      revealed: hand.revealed,
      legal: legal
        ? { fold: legal.fold, check: legal.check, call: legal.call, minTo: legal.minTo, maxTo: legal.maxTo }
        : null,
    };
  }
  return {
    code: room.code,
    name: room.name,
    sb: room.small_blind,
    bb: room.big_blind,
    buyIn: room.buy_in,
    maxSeats: room.max_seats,
    private: room.is_private,
    canAddComputer: false,
    you: {
      nickname,
      bankroll,
      seat: heroSeatRow ? heroSeatRow.seat_index : null,
      stack: heroHand ? heroHand.stack : heroSeatRow ? heroSeatRow.stack : 0,
      sittingOut: heroSeatRow ? heroSeatRow.sitting_out : false,
    },
    seats: views,
    hand: handView,
  };
}

function locked<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  if (dbSource === "neon" || !process.env.BLOB_READ_WRITE_TOKEN) return withTransaction(fn);
  return import("./ledger").then((mod) => mod.withLedger(fn));
}

async function sync(sql: Sql, code: string, token: string, nickname: string | null): Promise<TableView> {
  const player = await ensure(sql, token, nickname);
  const room = await roomByCode(sql, code);
  await sql`select id from poker_rooms where id = ${room.id} for update`;
  await progress(sql, room.id);
  const fresh = await roomById(sql, room.id);
  const again = await ensure(sql, token, null);
  return buildView(sql, fresh, { ...player, bankroll: again.bankroll, nickname: again.nickname });
}

export const fetchLobby = createServerFn({ method: "POST" })
  .validator((data: { token?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }): Promise<LobbyView> => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      await settleSeated(sql, player.id);
      const fresh = await ensure(sql, data.token, null);
      const tables = await sql<{
        code: string; name: string; small_blind: number; big_blind: number;
        buy_in: number; max_seats: number; seated: number;
      }>`
        select r.code, r.name, r.small_blind, r.big_blind, r.buy_in, r.max_seats,
               count(s.player_id)::int as seated
        from poker_rooms r
        left join poker_seats s on s.room_id = r.id
        where r.is_private = false and r.listed = true
        group by r.id
        order by r.big_blind desc, r.name asc
      `;
      const order = CITY_ORDER as readonly string[];
      tables.sort((a, b) => {
        const ia = order.indexOf(a.code);
        const ib = order.indexOf(b.code);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      return {
        bankroll: await wealth(sql, fresh.id, fresh.bankroll),
        nickname: fresh.nickname,
        houseSeated: await seatedCount(sql),
        houseMax: HOUSE_CAP,
        tables: tables.map((t) => ({
          code: t.code,
          name: t.name,
          sb: num(t.small_blind),
          bb: num(t.big_blind),
          buyIn: num(t.buy_in),
          seated: num(t.seated),
          max: num(t.max_seats),
        })),
      };
    });
  });

export const fetchHistory = createServerFn({ method: "POST" })
  .validator((data: { token?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }): Promise<HistoryView> => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      await settleSeated(sql, player.id);
      const stats = await sql<{ hands: number; wins: number; biggest: number; net: number }>`
        select count(*)::int as hands,
               coalesce(sum(case when delta > 0 then 1 else 0 end), 0)::int as wins,
               coalesce(max(pot), 0)::int as biggest,
               coalesce(sum(case when created_at > now() - interval '7 days' then delta else 0 end), 0)::int as net
        from poker_results
        where player_id = ${player.id}
      `;
      const seriesRows = await sql<{ delta: number }>`
        select delta from poker_results
        where player_id = ${player.id} and created_at > now() - interval '7 days'
        order by created_at asc
        limit 40
      `;
      const list = await sql<{ id: number; hole: string; room_name: string; delta: number; created_at: string | Date }>`
        select id, hole, room_name, delta, created_at
        from poker_results
        where player_id = ${player.id}
        order by created_at desc
        limit 30
      `;
      let run = 0;
      const series = seriesRows.map((r) => {
        run += num(r.delta);
        return run;
      });
      const hands = num(stats[0]?.hands);
      const wins = num(stats[0]?.wins);
      return {
        net: num(stats[0]?.net),
        hands,
        winRate: hands > 0 ? Math.round((wins / hands) * 100) : null,
        biggest: num(stats[0]?.biggest),
        series,
        rows: list.map((r) => ({
          id: num(r.id),
          hole: holePair(r.hole),
          room: r.room_name,
          at: iso(r.created_at) ?? new Date().toISOString(),
          delta: num(r.delta),
        })),
      };
    });
  });

export const fetchTable = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    code: cleanCode(data?.code),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }) => locked((sql) => sync(sql, data.code, data.token, data.nickname)));

export const findPlayer = createServerFn({ method: "POST" })
  .validator((data: { token?: string; name?: string } | undefined) => ({
    token: cleanToken(data?.token),
    name: typeof data?.name === "string" ? data.name.replace(/\s+/g, " ").trim().slice(0, 14) : "",
  }))
  .handler(async ({ data }): Promise<{ ok: true; id: string; nickname: string } | { ok: false; reason: "missing" | "self" }> => {
    return locked(async (sql) => {
      const me = await ensure(sql, data.token, null);
      if (data.name.length < 2) return { ok: false, reason: "missing" };
      const rows = await sql<{ id: string; nickname: string }>`
        select id, nickname
        from poker_players
        where coalesce(is_bot, false) = false
          and nickname <> ''
          and lower(nickname) = lower(${data.name})
        order by created_at asc
        limit 8
      `;
      const exact = rows.find((row) => row.nickname === data.name) ?? rows[0];
      if (!exact) return { ok: false, reason: "missing" };
      if (exact.id === me.id) return { ok: false, reason: "self" };
      return { ok: true, id: exact.id, nickname: exact.nickname };
    });
  });

type SocialPerson = { id: string; nickname: string };

export const fetchSocial = createServerFn({ method: "POST" })
  .validator((data: { token?: string } | undefined) => ({ token: cleanToken(data?.token) }))
  .handler(async ({ data }): Promise<{ friends: SocialPerson[]; incoming: SocialPerson[]; outgoing: SocialPerson[] }> => {
    return locked(async (sql) => {
      const me = await ensure(sql, data.token, null);
      const friends = await sql<SocialPerson>`
        select p.id, p.nickname
        from poker_friendships f
        join poker_players p on p.id = case when f.from_id = ${me.id} then f.to_id else f.from_id end
        where f.status = 'accepted' and (f.from_id = ${me.id} or f.to_id = ${me.id})
        order by p.nickname
      `;
      const incoming = await sql<SocialPerson>`
        select p.id, p.nickname
        from poker_friendships f
        join poker_players p on p.id = f.from_id
        where f.to_id = ${me.id} and f.status = 'pending'
        order by f.created_at desc
      `;
      const outgoing = await sql<SocialPerson>`
        select p.id, p.nickname
        from poker_friendships f
        join poker_players p on p.id = f.to_id
        where f.from_id = ${me.id} and f.status = 'pending'
        order by f.created_at desc
      `;
      return { friends, incoming, outgoing };
    });
  });

export const requestFriend = createServerFn({ method: "POST" })
  .validator((data: { token?: string; name?: string } | undefined) => ({
    token: cleanToken(data?.token),
    name: typeof data?.name === "string" ? data.name.replace(/\s+/g, " ").trim().slice(0, 14) : "",
  }))
  .handler(async ({ data }): Promise<{ ok: true; status: "sent" | "friends" | "pending"; id: string; nickname: string } | { ok: false; reason: "missing" | "self" }> => {
    return locked(async (sql) => {
      const me = await ensure(sql, data.token, null);
      if (data.name.length < 2) return { ok: false, reason: "missing" };
      const rows = await sql<{ id: string; nickname: string }>`
        select id, nickname
        from poker_players
        where coalesce(is_bot, false) = false
          and nickname <> ''
          and lower(nickname) = lower(${data.name})
          and id <> ${me.id}
        order by created_at asc
        limit 8
      `;
      const exact = rows.find((row) => row.nickname === data.name) ?? rows[0];
      if (!exact) {
        const self = await sql<{ id: string }>`
          select id from poker_players
          where id = ${me.id} and lower(nickname) = lower(${data.name})
        `;
        return { ok: false, reason: self.length ? "self" : "missing" };
      }
      const link = await sql<{ from_id: string; to_id: string; status: string }>`
        select from_id, to_id, status from poker_friendships
        where (from_id = ${me.id} and to_id = ${exact.id})
           or (from_id = ${exact.id} and to_id = ${me.id})
      `;
      const accepted = link.some((row) => row.status === "accepted");
      if (accepted) return { ok: true, status: "friends", id: exact.id, nickname: exact.nickname };
      const inbound = link.find((row) => row.from_id === exact.id && row.to_id === me.id && row.status === "pending");
      if (inbound) {
        await sql`update poker_friendships set status = 'accepted' where from_id = ${exact.id} and to_id = ${me.id}`;
        return { ok: true, status: "friends", id: exact.id, nickname: exact.nickname };
      }
      const outbound = link.find((row) => row.from_id === me.id && row.to_id === exact.id);
      if (outbound) return { ok: true, status: "pending", id: exact.id, nickname: exact.nickname };
      await sql`
        insert into poker_friendships (id, from_id, to_id, status)
        values (${crypto.randomUUID()}, ${me.id}, ${exact.id}, 'pending')
      `;
      return { ok: true, status: "sent", id: exact.id, nickname: exact.nickname };
    });
  });

export const respondFriend = createServerFn({ method: "POST" })
  .validator((data: { token?: string; id?: string; accept?: boolean } | undefined) => ({
    token: cleanToken(data?.token),
    id: typeof data?.id === "string" ? data.id.slice(0, 80) : "",
    accept: Boolean(data?.accept),
  }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const me = await ensure(sql, data.token, null);
      if (!data.id) return { ok: false };
      if (data.accept) {
        await sql`
          update poker_friendships set status = 'accepted'
          where from_id = ${data.id} and to_id = ${me.id} and status = 'pending'
        `;
      } else {
        await sql`
          delete from poker_friendships
          where from_id = ${data.id} and to_id = ${me.id} and status = 'pending'
        `;
      }
      return { ok: true };
    });
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .validator((data: { token?: string } | undefined) => ({ token: cleanToken(data?.token) }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const me = await ensure(sql, data.token, null);
      const live = await sql<{ room_id: string; seat_index: number }>`
        select room_id, seat_index from poker_seats where player_id = ${me.id}
      `;
      for (const seat of live) {
        try {
          const room = await roomById(sql, seat.room_id);
          const hand = await loadLive(sql, room.id);
          if (hand && hand.row.status === "active") {
            const mine = hand.seats.find((row) => row.player_id === me.id);
            if (mine && !mine.folded && !mine.all_in) {
              await persist(sql, hand.row.id, forceFold(toHand(hand), mine.seat_index));
            }
          }
        } catch {
          /* still remove the seat below */
        }
      }
      await sql`
        update poker_seats
        set player_id = null, stack = 0, sitting_out = false, leaving = false
        where player_id = ${me.id}
      `;
      await sql`delete from poker_friendships where from_id = ${me.id} or to_id = ${me.id}`;
      await sql`delete from poker_players where id = ${me.id}`;
      return { ok: true };
    });
  });

export const joinComputer = createServerFn({ method: "POST" })
  .validator((data: { token?: string; city?: string; nickname?: string; opponents?: number } | undefined) => ({
    token: cleanToken(data?.token),
    city: cleanCode(data?.city),
    nickname: cleanName(data?.nickname),
    opponents: Number.isInteger(data?.opponents) ? Number(data?.opponents) : 1,
  }))
  .handler(async ({ data }): Promise<{ code: string }> => {
    return locked(async (sql) => {
      await lockHouse(sql);
      const city = cityByCode(data.city);
      if (!city) fail("Unknown table");
      const opponents = Math.max(1, Math.min(city.max - 1, data.opponents));
      const seatsWanted = opponents + 1;
      const player = await ensure(sql, data.token, data.nickname);
      const code = `${CPU_LETTER[city.code] ?? "x"}${player.id.replace(/-/g, "").toLowerCase().slice(0, 12)}`;
      await sql`
        insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
        values (${code}, ${code}, ${city.name}, ${city.sb}, ${city.bb}, ${city.buyIn}, ${seatsWanted}, true, false)
        on conflict (code) do update set
          name = excluded.name,
          small_blind = excluded.small_blind,
          big_blind = excluded.big_blind,
          buy_in = excluded.buy_in,
          max_seats = excluded.max_seats,
          is_private = true,
          listed = false
      `;
      for (let seat = 0; seat < seatsWanted; seat += 1) {
        await sql`
          insert into poker_seats (room_id, seat_index, stack)
          values (${code}, ${seat}, 0)
          on conflict (room_id, seat_index) do nothing
        `;
      }
      const room = await roomByCode(sql, code);
      room.max_seats = seatsWanted;
      let seated = await loadSeats(sql, room.id);
      const bots = seated.filter((seat) => seat.is_bot && seat.player_id);
      if (bots.length !== opponents) {
        const live = await loadLive(sql, room.id);
        if (live) {
          for (const seat of live.seats) {
            const back = num(seat.stack) + num(seat.total_commit);
            await sql`
              update poker_seats set stack = ${back}
              where room_id = ${room.id} and seat_index = ${num(seat.seat_index)} and player_id = ${seat.player_id}
            `;
          }
          await sql`
            update poker_hands set status = 'complete', to_act = null, deadline = null
            where id = ${live.row.id}
          `;
        }
        seated = await loadSeats(sql, room.id);
        const extras = seated.filter((seat) => seat.is_bot && seat.player_id).slice(opponents);
        for (const seat of extras) {
          if (!seat.player_id) continue;
          await sql`
            update poker_seats
            set player_id = null, stack = 0, sitting_out = false, leaving = false
            where room_id = ${room.id} and seat_index = ${seat.seat_index} and player_id = ${seat.player_id}
          `;
          if (seat.stack > 0) {
            await sql`update poker_players set bankroll = bankroll + ${seat.stack} where id = ${seat.player_id}`;
          }
        }
        const overflow = (await loadSeats(sql, room.id)).filter((seat) => seat.seat_index >= seatsWanted && seat.player_id);
        for (const seat of overflow) {
          if (!seat.player_id) continue;
          await sql`
            update poker_seats
            set player_id = null, stack = 0, sitting_out = false, leaving = false
            where room_id = ${room.id} and seat_index = ${seat.seat_index}
          `;
          if (seat.stack > 0 && !seat.is_bot) {
            await sql`update poker_players set bankroll = bankroll + ${seat.stack} where id = ${seat.player_id}`;
          }
        }
        await sql`delete from poker_seats where room_id = ${room.id} and seat_index >= ${seatsWanted}`;
      }
      const beforeSit = await loadSeats(sql, room.id);
      if (!beforeSit.some((seat) => seat.player_id === player.id) && !beforeSit.some((seat) => !seat.player_id)) {
        const bot = beforeSit.find((seat) => seat.is_bot && seat.player_id);
        if (bot?.player_id) {
          await sql`
            update poker_seats
            set player_id = null, stack = 0, sitting_out = false, leaving = false
            where room_id = ${room.id} and seat_index = ${bot.seat_index} and player_id = ${bot.player_id}
          `;
          if (bot.stack > 0) {
            await sql`update poker_players set bankroll = bankroll + ${bot.stack} where id = ${bot.player_id}`;
          }
        }
      }
      await seatHuman(sql, player, room, null);
      const open = await loadSeats(sql, room.id);
      let filled = open.filter((seat) => seat.is_bot).length;
      for (const seat of open) {
        if (filled >= opponents) break;
        if (seat.player_id || seat.seat_index >= seatsWanted) continue;
        await seatFreshBot(sql, room, seat.seat_index, CPU_NAMES[seat.seat_index % CPU_NAMES.length] ?? "Nash");
        filled += 1;
      }
      await progress(sql, room.id);
      return { code };
    });
  });

export const joinTable = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; nickname?: string; seat?: number } | undefined) => {
    const seat = data?.seat;
    if (seat != null && (!Number.isInteger(seat) || seat < 0 || seat > 8)) fail("That seat is closed");
    return {
      token: cleanToken(data?.token),
      code: cleanCode(data?.code),
      nickname: cleanName(data?.nickname),
      seat: seat ?? null,
    };
  })
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      await lockHouse(sql);
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      await seatHuman(sql, player, room, data.seat);
      if (room.code === "macau" || room.code === "computer") {
        const bots = await sql`
          select s.seat_index from poker_seats s
          join poker_players p on p.id = s.player_id
          where s.room_id = ${room.id} and p.is_bot = true
        `;
        if (bots.length === 0) await seatOneBot(sql, room);
      }
      await progress(sql, room.id);
      const fresh = await roomById(sql, room.id);
      const again = await ensure(sql, data.token, null);
      return buildView(sql, fresh, again);
    });
  });

export const leaveTable = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    code: cleanCode(data?.code),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      const live = await loadLive(sql, room.id);
      if (live && live.row.status === "active") {
        const mine = live.seats.find((s) => s.player_id === player.id);
        if (mine && !mine.folded && !mine.all_in) {
          await persist(sql, live.row.id, forceFold(toHand(live), mine.seat_index));
        }
      }
      const seats = await sql<{ seat_index: number; stack: number }>`
        select seat_index, stack from poker_seats
        where room_id = ${room.id} and player_id = ${player.id}
      `;
      for (const s of seats) {
        const stack = num(s.stack);
        await sql`
          update poker_seats
          set player_id = null, stack = 0, sitting_out = false, leaving = false
          where room_id = ${room.id} and seat_index = ${num(s.seat_index)} and player_id = ${player.id}
        `;
        if (stack > 0) {
          await sql`update poker_players set bankroll = bankroll + ${stack} where id = ${player.id}`;
        }
      }
      await progress(sql, room.id);
      return buildView(sql, await roomById(sql, room.id), await ensure(sql, data.token, null));
    });
  });

export const setSittingOut = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; out?: boolean; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    code: cleanCode(data?.code),
    out: Boolean(data?.out),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      const seats = await loadSeats(sql, room.id);
      const mine = seats.find((s) => s.player_id === player.id);
      if (!mine) fail("You are not seated");
      await sql`
        update poker_seats set sitting_out = ${data.out}, leaving = false
        where room_id = ${room.id} and player_id = ${player.id}
      `;
      if (data.out) {
        const live = await loadLive(sql, room.id);
        if (live && live.row.status === "active") {
          const mineSeat = live.seats.find((s) => s.player_id === player.id);
          if (mineSeat && !mineSeat.folded && !mineSeat.all_in) {
            await persist(sql, live.row.id, forceFold(toHand(live), mine.seat_index));
          }
        }
      }
      await progress(sql, room.id);
      return buildView(sql, await roomById(sql, room.id), await ensure(sql, data.token, null));
    });
  });

export const rebuy = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    code: cleanCode(data?.code),
    nickname: optionalName(data?.nickname),
  }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      const live = await loadLive(sql, room.id);
      if (live) fail("Wait for the next hand");
      const seats = await loadSeats(sql, room.id);
      const mine = seats.find((s) => s.player_id === player.id);
      if (!mine) fail("You are not seated");
      const need = room.buy_in - mine.stack;
      if (need <= 0) return buildView(sql, room, player);
      const add = Math.min(need, player.bankroll);
      if (add <= 0) fail("No chips in reserve");
      const paid = await sql`
        update poker_players set bankroll = bankroll - ${add}
        where id = ${player.id} and bankroll >= ${add}
        returning id
      `;
      if (paid.length === 0) fail("No chips in reserve");
      await sql`
        update poker_seats set stack = stack + ${add}
        where room_id = ${room.id} and player_id = ${player.id}
      `;
      await progress(sql, room.id);
      return buildView(sql, await roomById(sql, room.id), await ensure(sql, data.token, null));
    });
  });

export const act = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; kind?: string; to?: number; nickname?: string } | undefined) => {
    const kind = data?.kind;
    if (kind !== "fold" && kind !== "check" && kind !== "call" && kind !== "raiseTo") fail("Unknown action");
    if (kind === "raiseTo" && (!Number.isInteger(data?.to) || (data?.to ?? 0) < 0)) fail("Invalid amount");
    return {
      token: cleanToken(data?.token),
      code: cleanCode(data?.code),
      kind: kind as "fold" | "check" | "call" | "raiseTo",
      to: data?.to ?? 0,
      nickname: optionalName(data?.nickname),
    };
  })
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      await progress(sql, room.id);
      const live = await loadLive(sql, room.id);
      if (!live || live.row.status !== "active") fail("No hand in progress");
      const mine = live.seats.find((s) => s.player_id === player.id);
      if (!mine) fail("You are not in this hand");
      let hand = toHand(live);
      try {
        if (data.kind === "raiseTo") hand = applyAction(hand, mine.seat_index, { type: "raiseTo", to: data.to });
        else hand = applyAction(hand, mine.seat_index, { type: data.kind });
      } catch (err) {
        fail(err instanceof Error ? err.message : "Action failed");
      }
      const amount = data.kind === "raiseTo" ? data.to : data.kind === "call" ? mine.street_commit : 0;
      await sql`
        insert into poker_actions (hand_id, seat_index, street, kind, amount)
        values (${live.row.id}, ${mine.seat_index}, ${live.row.stage}, ${data.kind}, ${amount})
      `;
      await persist(sql, live.row.id, hand);
      await progress(sql, room.id);
      return buildView(sql, await roomById(sql, room.id), await ensure(sql, data.token, null));
    });
  });

export const addComputer = createServerFn({ method: "POST" })
  .validator((data: { token?: string; code?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    code: cleanCode(data?.code),
    nickname: data?.nickname ? cleanName(data.nickname) : null,
  }))
  .handler(async ({ data }) => {
    return locked(async (sql) => {
      await lockHouse(sql);
      const player = await ensure(sql, data.token, data.nickname);
      const room = await roomByCode(sql, data.code);
      await sql`select id from poker_rooms where id = ${room.id} for update`;
      if (data.nickname) await seatHuman(sql, player, room, null);
      else {
        const mine = await sql`
          select room_id from poker_seats where player_id = ${player.id} and room_id = ${room.id}
        `;
        if (mine.length === 0) fail("Sit down before adding a computer");
      }
      await seatOneBot(sql, room);
      await progress(sql, room.id);
      return buildView(sql, await roomById(sql, room.id), await ensure(sql, data.token, null));
    });
  });

export const createPrivate = createServerFn({ method: "POST" })
  .validator((data: { token?: string; nickname?: string } | undefined) => ({
    token: cleanToken(data?.token),
    nickname: cleanName(data?.nickname),
  }))
  .handler(async ({ data }): Promise<{ code: string }> => {
    return locked(async (sql) => {
      await lockHouse(sql);
      const player = await ensure(sql, data.token, data.nickname);
      if (player.bankroll < PRIVATE_BUY) fail(`You need ${PRIVATE_BUY.toLocaleString("en-US")} chips to open a table`);
      const elsewhere = await sql`select room_id from poker_seats where player_id = ${player.id}`;
      if (elsewhere.length > 0) fail("Leave your current table first");
      const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
      let code = "";
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const bytes = new Uint8Array(5);
        crypto.getRandomValues(bytes);
        code = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
        const clash = await sql`select id from poker_rooms where code = ${code}`;
        if (clash.length === 0) break;
      }
      const id = crypto.randomUUID();
      await sql`
        insert into poker_rooms (id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, listed)
        values (${id}, ${code}, 'Salon', 50, 100, ${PRIVATE_BUY}, 6, true, false)
      `;
      for (let seat = 0; seat < 6; seat += 1) {
        await sql`insert into poker_seats (room_id, seat_index, stack) values (${id}, ${seat}, 0)`;
      }
      const paid = await sql<{ id: string }>`
        update poker_players set bankroll = bankroll - ${PRIVATE_BUY}
        where id = ${player.id} and bankroll >= ${PRIVATE_BUY}
        returning id
      `;
      if (paid.length === 0) fail(`You need ${PRIVATE_BUY.toLocaleString("en-US")} chips to open a table`);
      await sql`
        update poker_seats
        set player_id = ${player.id}, stack = ${PRIVATE_BUY}, sitting_out = false, leaving = false
        where room_id = ${id} and seat_index = 0
      `;
      return { code };
    });
  });
