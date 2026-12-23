import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { withTransaction, type Sql } from "@/lib/db";

const PATH = `poker-state-${process.env.VERCEL_ENV || "local"}.json`;

type Snap = {
  v: 1;
  players: Record<string, unknown>[];
  rooms: Record<string, unknown>[];
  seats: Record<string, unknown>[];
  hands: Record<string, unknown>[];
  handSeats: Record<string, unknown>[];
  results: Record<string, unknown>[];
  house: Record<string, unknown>[];
  friendships?: Record<string, unknown>[];
};

let chain: Promise<unknown> = Promise.resolve();
let appliedEtag: string | null = null;
let lastStable: string | null = null;

function auth() {
  return { token: process.env.BLOB_READ_WRITE_TOKEN, access: "private" as const };
}

/** get() returns a weak tag (W/"…"). ifMatch only accepts the strong tag ("…"). */
function strongEtag(value: string | null | undefined): string | null {
  if (!value) return null;
  const strong = value.trim().replace(/^W\//i, "");
  return strong.length > 0 ? strong : null;
}

function isPrecondition(err: unknown): boolean {
  if (err instanceof BlobPreconditionFailedError) return true;
  return err instanceof Error && /precondition/i.test(`${err.name} ${err.message}`);
}

function logLedger(label: string, err: unknown) {
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(`poker ledger ${label}: ${message}`);
}

function queue<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function iso(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const time = Date.parse(String(value));
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function flag(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

function stable(value: unknown): string {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    const source = item as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) sorted[key] = source[key];
    return sorted;
  });
}

async function rows(sql: Sql, text: string): Promise<Record<string, unknown>[]> {
  return sql.query<Record<string, unknown>>(text);
}

async function exportSnap(sql: Sql): Promise<Snap> {
  const players = (await rows(sql, "select id, token, nickname, bankroll, is_bot, created_at from poker_players order by id")).map((row) => ({
    ...row,
    bankroll: num(row.bankroll),
    is_bot: flag(row.is_bot),
    created_at: iso(row.created_at),
  }));
  const rooms = (await rows(sql, "select id, code, name, small_blind, big_blind, buy_in, max_seats, is_private, button_seat, listed, created_at from poker_rooms order by id")).map((row) => ({
    ...row,
    small_blind: num(row.small_blind),
    big_blind: num(row.big_blind),
    buy_in: num(row.buy_in),
    max_seats: num(row.max_seats),
    is_private: flag(row.is_private),
    listed: flag(row.listed),
    button_seat: row.button_seat == null ? null : num(row.button_seat),
    created_at: iso(row.created_at),
  }));
  const seats = (await rows(sql, "select room_id, seat_index, player_id, stack, sitting_out, leaving from poker_seats order by room_id, seat_index")).map((row) => ({
    ...row,
    seat_index: num(row.seat_index),
    stack: num(row.stack),
    sitting_out: flag(row.sitting_out),
    leaving: flag(row.leaving),
  }));
  const hands = (await rows(sql, "select id, room_id, hand_no, status, stage, dealer_seat, sb_seat, bb_seat, to_act, board, deck, current_bet, last_raise, message, revealed, deadline, reveal_until, sb, bb, started_at from poker_hands where status in ('active', 'showdown') order by id")).map((row) => ({
    ...row,
    hand_no: num(row.hand_no),
    dealer_seat: num(row.dealer_seat),
    sb_seat: num(row.sb_seat),
    bb_seat: num(row.bb_seat),
    to_act: row.to_act == null ? null : num(row.to_act),
    current_bet: num(row.current_bet),
    last_raise: num(row.last_raise),
    revealed: flag(row.revealed),
    deadline: iso(row.deadline),
    reveal_until: iso(row.reveal_until),
    sb: num(row.sb),
    bb: num(row.bb),
    started_at: iso(row.started_at),
    id: row.id,
  }));
  const liveIds = hands.map((hand) => String(hand.id ?? "")).filter((id) => id.length > 0);
  const handSeats = liveIds.length
    ? (await sql.query<Record<string, unknown>>(
        `select hand_id, seat_index, player_id, nickname, hole, street_commit, total_commit, stack, start_stack, folded, all_in, acted, last_action
         from poker_hand_seats where hand_id in (${liveIds.map((_, index) => `$${index + 1}`).join(", ")}) order by hand_id, seat_index`,
        liveIds,
      )).map((row) => ({
        ...row,
        seat_index: num(row.seat_index),
        street_commit: num(row.street_commit),
        total_commit: num(row.total_commit),
        stack: num(row.stack),
        start_stack: num(row.start_stack),
        folded: flag(row.folded),
        all_in: flag(row.all_in),
        acted: flag(row.acted),
      }))
    : [];
  const results = (await rows(sql, "select id, hand_id, player_id, room_name, hole, delta, pot, created_at from poker_results order by created_at desc limit 1000")).map((row) => ({
    ...row,
    id: num(row.id),
    delta: num(row.delta),
    pot: num(row.pot),
    created_at: iso(row.created_at),
  }));
  const house = (await rows(sql, "select id, cap from poker_house order by id")).map((row) => ({
    id: num(row.id),
    cap: num(row.cap),
  }));
  const friendships = (await rows(sql, "select id, from_id, to_id, status, created_at from poker_friendships order by id")).map((row) => ({
    ...row,
    created_at: iso(row.created_at),
  }));
  return { v: 1, players, rooms, seats, hands, handSeats, results, house, friendships };
}

async function insertRows(sql: Sql, table: string, source: Record<string, unknown>[]) {
  for (const row of source) {
    const cols = Object.keys(row);
    const values = cols.map((col) => row[col]);
    const placeholders = cols.map((_, index) => `$${index + 1}`).join(", ");
    await sql.query(`insert into ${table} (${cols.join(", ")}) values (${placeholders})`, values);
  }
}

async function importSnap(sql: Sql, snap: Snap) {
  if (snap.v !== 1) throw new Error("Unknown ledger");
  await sql.query("delete from poker_friendships");
  await sql.query("delete from poker_hand_seats");
  await sql.query("delete from poker_actions");
  await sql.query("delete from poker_results");
  await sql.query("delete from poker_hands");
  await sql.query("delete from poker_seats");
  await sql.query("delete from poker_rooms");
  await sql.query("delete from poker_players");
  await sql.query("delete from poker_house");
  await insertRows(sql, "poker_house", snap.house);
  await insertRows(sql, "poker_players", snap.players);
  await insertRows(sql, "poker_rooms", snap.rooms);
  await insertRows(sql, "poker_seats", snap.seats);
  await insertRows(sql, "poker_hands", snap.hands);
  await insertRows(sql, "poker_hand_seats", snap.handSeats);
  await insertRows(sql, "poker_results", snap.results);
  await insertRows(sql, "poker_friendships", snap.friendships ?? []);
  await sql.query(
    "select setval(pg_get_serial_sequence('poker_results', 'id'), greatest((select coalesce(max(id), 1) from poker_results), 1), (select max(id) is not null from poker_results))",
  );
}

async function readLedger(): Promise<{ etag: string | null; snap: Snap | null; unchanged: boolean }> {
  const result = await get(PATH, {
    ...auth(),
    useCache: false,
    ifNoneMatch: appliedEtag ?? undefined,
  });
  if (!result) return { etag: null, snap: null, unchanged: false };
  if (result.statusCode === 304) return { etag: appliedEtag, snap: null, unchanged: true };
  const text = await new Response(result.stream).text();
  const snap = JSON.parse(text) as Snap;
  if (!snap || snap.v !== 1) throw new Error("Ledger is unreadable");
  return { etag: strongEtag(result.blob.etag), snap, unchanged: false };
}

async function writeLedger(snap: Snap, etag: string | null): Promise<string> {
  const saved = await put(PATH, JSON.stringify(snap), {
    ...auth(),
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
    ...(etag ? { ifMatch: etag } : {}),
  });
  return strongEtag(saved.etag) ?? saved.etag;
}

/** Conditional write, then one unconditional overwrite. Never throws. */
async function persistSnap(snap: Snap, etag: string | null): Promise<{ etag: string | null; retry: boolean }> {
  try {
    return { etag: await writeLedger(snap, etag), retry: false };
  } catch (err) {
    if (etag && isPrecondition(err)) return { etag: null, retry: true };
    try {
      return { etag: await writeLedger(snap, null), retry: false };
    } catch (again) {
      logLedger("write", again);
      return { etag: null, retry: false };
    }
  }
}

async function runLedger<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  let last: T | undefined;
  let ran = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let remote: { etag: string | null; snap: Snap | null; unchanged: boolean };
    try {
      remote = await readLedger();
    } catch (err) {
      logLedger("read", err);
      if (ran) return last as T;
      return withTransaction(fn);
    }
    if (remote.snap && remote.etag !== appliedEtag) {
      try {
        await withTransaction((sql) => importSnap(sql, remote.snap as Snap));
        appliedEtag = remote.etag;
        lastStable = null;
      } catch (err) {
        logLedger("import", err);
        if (ran) return last as T;
        return withTransaction(fn);
      }
    }
    let pending: Snap | null = null;
    let encoded = "";
    const result = await withTransaction(async (sql) => {
      const out = await fn(sql);
      const after = await exportSnap(sql);
      encoded = stable(after);
      if (encoded !== lastStable) pending = after;
      return out;
    });
    last = result;
    ran = true;
    if (!pending) return result;
    const saved = await persistSnap(pending, appliedEtag);
    if (saved.etag) {
      appliedEtag = saved.etag;
      lastStable = encoded;
      return result;
    }
    if (saved.retry && attempt < 2) {
      appliedEtag = null;
      lastStable = null;
      continue;
    }
    return result;
  }
  return last as T;
}

/** Neon when configured. Otherwise one shared blob so a cold start keeps players, chips and history. */
export function withLedger<T>(fn: (sql: Sql) => Promise<T>): Promise<T> {
  return queue(() => runLedger(fn));
}
