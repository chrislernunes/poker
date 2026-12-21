export type Card = string;

export class PokerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PokerError";
  }
}

const RANKS = "23456789TJQKA";
const SUITS = "shdc";
const RANK_VAL: Record<string, number> = {
  A: 14, K: 13, Q: 12, J: 11, T: 10,
  "9": 9, "8": 8, "7": 7, "6": 6, "5": 5, "4": 4, "3": 3, "2": 2,
};
const RANK_WORD: Record<number, string> = {
  14: "Ace", 13: "King", 12: "Queen", 11: "Jack", 10: "Ten",
  9: "Nine", 8: "Eight", 7: "Seven", 6: "Six", 5: "Five",
  4: "Four", 3: "Three", 2: "Two",
};
const RANK_PLURAL: Record<number, string> = {
  14: "Aces", 13: "Kings", 12: "Queens", 11: "Jacks", 10: "Tens",
  9: "Nines", 8: "Eights", 7: "Sevens", 6: "Sixes", 5: "Fives",
  4: "Fours", 3: "Threes", 2: "Twos",
};
const BASE = 15 ** 5;

export type Seat = {
  seat: number;
  playerId: string;
  nickname: string;
  stack: number;
  startStack: number;
  hole: [Card, Card];
  streetCommit: number;
  totalCommit: number;
  folded: boolean;
  allIn: boolean;
  acted: boolean;
  lastAction: string;
};

export type Stage = "preflop" | "flop" | "turn" | "river" | "showdown" | "complete";

export type Hand = {
  stage: Stage;
  board: Card[];
  deck: Card[];
  dealer: number;
  sbSeat: number;
  bbSeat: number;
  toAct: number | null;
  currentBet: number;
  lastRaise: number;
  seats: Seat[];
  sb: number;
  bb: number;
  message: string;
  winners: number[];
  settled: boolean;
  revealed: boolean;
};

export type Action =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  | { type: "raiseTo"; to: number };

export type Legal = {
  fold: boolean;
  check: boolean;
  call: number;
  minTo: number | null;
  maxTo: number;
};

export function freshDeck(): Card[] {
  const cards: Card[] = [];
  for (const r of RANKS) for (const s of SUITS) cards.push(`${r}${s}`);
  return cards;
}

export function shuffle(cards: Card[], rng: () => number = cryptoUnit): Card[] {
  const a = cards.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i];
    a[i] = a[j]!;
    a[j] = tmp!;
  }
  return a;
}

function cryptoUnit(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] ?? 0) / 2 ** 32;
}

function rv(card: Card): number {
  const v = RANK_VAL[card[0] ?? ""];
  if (!v) throw new PokerError(`Bad card ${card}`);
  return v;
}

function pack(cat: number, kickers: number[]): number {
  let s = cat;
  for (let i = 0; i < 5; i += 1) s = s * 15 + (kickers[i] ?? 0);
  return s;
}

export function unpack(score: number): { cat: number; kickers: number[] } {
  const rev: number[] = [];
  let x = score;
  for (let i = 0; i < 5; i += 1) {
    rev.push(x % 15);
    x = Math.floor(x / 15);
  }
  return { cat: x, kickers: rev.reverse() };
}

function score5(cards: Card[]): number {
  const ranks = cards.map(rv).sort((a, b) => b - a);
  const flush = cards.every((c) => c[1] === cards[0]?.[1]);
  const count = new Map<number, number>();
  for (const r of ranks) count.set(r, (count.get(r) ?? 0) + 1);
  const groups = [...count.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const uniq = [...count.keys()].sort((a, b) => b - a);
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0]! - uniq[4]! === 4) straightHigh = uniq[0]!;
    else if (uniq[0] === 14 && uniq[1] === 5 && uniq[4] === 2) straightHigh = 5;
  }
  if (straightHigh && flush) return pack(8, [straightHigh]);
  if (groups[0]![1] === 4) return pack(7, [groups[0]![0], groups[1]![0]]);
  if (groups[0]![1] === 3 && groups[1]?.[1] === 2) return pack(6, [groups[0]![0], groups[1]![0]]);
  if (flush) return pack(5, ranks);
  if (straightHigh) return pack(4, [straightHigh]);
  if (groups[0]![1] === 3) return pack(3, [groups[0]![0], ...groups.slice(1).map((g) => g[0])]);
  if (groups[0]![1] === 2 && groups[1]?.[1] === 2) {
    return pack(2, [groups[0]![0], groups[1]![0], groups[2]![0]]);
  }
  if (groups[0]![1] === 2) return pack(1, [groups[0]![0], ...groups.slice(1).map((g) => g[0])]);
  return pack(0, ranks);
}

function combinations(cards: Card[]): Card[][] {
  const out: Card[][] = [];
  const n = cards.length;
  const idx = [0, 1, 2, 3, 4];
  const push = () => out.push(idx.map((i) => cards[i]!));
  push();
  while (true) {
    let i = 4;
    while (i >= 0 && idx[i] === n - 5 + i) i -= 1;
    if (i < 0) break;
    idx[i]! += 1;
    for (let j = i + 1; j < 5; j += 1) idx[j] = idx[j - 1]! + 1;
    push();
  }
  return out;
}

export function bestScore(cards: Card[]): number {
  if (cards.length < 5) throw new PokerError("Need five cards");
  let best = -1;
  for (const combo of combinations(cards)) best = Math.max(best, score5(combo));
  return best;
}

export function describeScore(score: number): string {
  const { cat, kickers } = unpack(score);
  const k0 = kickers[0] ?? 0;
  if (cat === 8) return k0 === 14 ? "Royal flush" : "Straight flush";
  if (cat === 7) return "Four of a kind";
  if (cat === 6) return "Full house";
  if (cat === 5) return "Flush";
  if (cat === 4) return "Straight";
  if (cat === 3) return "Three of a kind";
  if (cat === 2) return "Two pair";
  if (cat === 1) return `Pair of ${RANK_PLURAL[k0] ?? "cards"}`;
  return `${RANK_WORD[k0] ?? "High"} high`;
}

export function describeHolding(hole: Card[], board: Card[]): string {
  try {
    if (hole.length < 2 || !hole[0] || !hole[1]) return "";
    if (board.length === 0) {
      if (hole[0][0] === hole[1][0]) return `Pair of ${RANK_PLURAL[rv(hole[0])]}`;
      return `${RANK_WORD[Math.max(rv(hole[0]), rv(hole[1]))]} high`;
    }
    const cards = [...hole, ...board];
    if (cards.length < 5) return describeHolding(hole, []);
    return describeScore(bestScore(cards));
  } catch {
    return "";
  }
}

function ordered(hand: Hand): Seat[] {
  return [...hand.seats].sort((a, b) => a.seat - b.seat);
}

function seatBy(hand: Hand, seat: number): Seat {
  const s = hand.seats.find((x) => x.seat === seat);
  if (!s) throw new PokerError("Seat is empty");
  return s;
}

function nextSeat(hand: Hand, from: number, pred: (s: Seat) => boolean): Seat | null {
  const ring = ordered(hand);
  const start = ring.findIndex((s) => s.seat === from);
  if (start < 0) return ring.find(pred) ?? null;
  for (let k = 1; k <= ring.length; k += 1) {
    const s = ring[(start + k) % ring.length]!;
    if (pred(s)) return s;
  }
  return null;
}

function draw(hand: Hand): Card {
  const card = hand.deck.pop();
  if (!card) throw new PokerError("Deck is empty");
  return card;
}

function drawSafe(hand: Hand): Card | null {
  return hand.deck.pop() ?? null;
}

function burnAndDeal(hand: Hand, n: number) {
  drawSafe(hand);
  for (let i = 0; i < n; i += 1) {
    const card = drawSafe(hand);
    if (!card) return;
    hand.board.push(card);
  }
}

function commit(seat: Seat, amount: number) {
  if (amount < 0 || amount > seat.stack) throw new PokerError("Invalid amount");
  seat.stack -= amount;
  seat.streetCommit += amount;
  seat.totalCommit += amount;
  if (seat.stack === 0) seat.allIn = true;
}

function resetActed(hand: Hand, except: number) {
  for (const s of hand.seats) {
    if (s.seat !== except && !s.folded && !s.allIn) s.acted = false;
  }
}

function roundComplete(hand: Hand): boolean {
  const alive = hand.seats.filter((s) => !s.folded);
  if (alive.length <= 1) return true;
  return alive.every((s) => s.allIn || (s.acted && s.streetCommit === hand.currentBet));
}

function chipOrder(hand: Hand, seats: Seat[]): Seat[] {
  const ring = ordered(hand);
  const dist = (seat: number) => {
    const i = ring.findIndex((s) => s.seat === hand.dealer);
    const j = ring.findIndex((s) => s.seat === seat);
    const d = (j - i + ring.length) % ring.length;
    return d === 0 ? ring.length : d;
  };
  return [...seats].sort((a, b) => dist(a.seat) - dist(b.seat));
}

function awardFold(hand: Hand, winner: Seat) {
  const pot = hand.seats.reduce((sum, s) => sum + s.totalCommit, 0);
  winner.stack += pot;
  hand.settled = true;
  hand.revealed = false;
  hand.stage = "complete";
  hand.toAct = null;
  hand.winners = [winner.seat];
  hand.message = `${winner.nickname} wins the pot`;
}

function awardShowdown(hand: Hand) {
  const work = hand.seats.map((s) => ({ seat: s, left: s.totalCommit }));
  const gains = new Map<number, number>();
  const winnerSeats = new Set<number>();
  while (work.some((w) => w.left > 0)) {
    const active = work.filter((w) => w.left > 0);
    const level = Math.min(...active.map((w) => w.left));
    let pot = 0;
    const contributed: { seat: Seat; take: number }[] = [];
    for (const w of work) {
      if (w.left <= 0) continue;
      const take = Math.min(level, w.left);
      w.left -= take;
      pot += take;
      contributed.push({ seat: w.seat, take });
    }
    if (pot === 0) break;
    const eligible = contributed.filter((c) => !c.seat.folded).map((c) => c.seat);
    if (eligible.length === 0) {
      for (const c of contributed) gains.set(c.seat.seat, (gains.get(c.seat.seat) ?? 0) + c.take);
      continue;
    }
    let best = -1;
    const scored = eligible.map((s) => {
      const cards = [...s.hole, ...hand.board].filter((c) => c && c.length >= 2);
      const score = cards.length >= 5 ? bestScore(cards) : 0;
      if (score > best) best = score;
      return { s, score };
    });
    const top = chipOrder(hand, scored.filter((x) => x.score === best).map((x) => x.s));
    const share = Math.floor(pot / top.length);
    let rem = pot - share * top.length;
    for (const s of top) {
      const extra = rem > 0 ? 1 : 0;
      if (rem > 0) rem -= 1;
      gains.set(s.seat, (gains.get(s.seat) ?? 0) + share + extra);
      winnerSeats.add(s.seat);
    }
  }
  for (const s of hand.seats) s.stack += gains.get(s.seat) ?? 0;
  const nets = hand.seats.map((s) => ({
    s,
    net: (gains.get(s.seat) ?? 0) - s.totalCommit,
  }));
  const profitable = nets.filter((n) => n.net > 0);
  const involved = nets.filter((n) => winnerSeats.has(n.s.seat));
  hand.winners = (profitable.length > 0 ? profitable : involved).map((n) => n.s.seat);
  hand.settled = true;
  hand.revealed = true;
  hand.stage = "showdown";
  hand.toAct = null;
  if (profitable.length === 1) {
    const s = profitable[0]!.s;
    const cards = [...s.hole, ...hand.board].filter((c) => c && c.length >= 2);
    const name = cards.length >= 5 ? describeScore(bestScore(cards)) : "the pot";
    hand.message = `${s.nickname} wins · ${name}`;
  } else if (profitable.length === 0) {
    hand.message = `Split pot · ${involved.map((n) => n.s.nickname).join(", ")}`;
  } else {
    hand.message = `Side pots · ${profitable.map((n) => n.s.nickname).join(", ")}`;
  }
}

function runout(hand: Hand) {
  while (hand.board.length < 5) {
    const need = hand.board.length === 0 ? 3 : 1;
    burnAndDeal(hand, need);
  }
  hand.stage = "showdown";
}

function closeBetting(hand: Hand) {
  if (hand.settled) return;
  const alive = hand.seats.filter((s) => !s.folded);
  if (alive.length <= 1) {
    if (alive[0]) awardFold(hand, alive[0]);
    return;
  }
  const canBet = alive.filter((s) => !s.allIn);
  if (hand.stage === "river" || canBet.length <= 1) {
    runout(hand);
    awardShowdown(hand);
    return;
  }
  if (hand.stage === "preflop") {
    burnAndDeal(hand, 3);
    hand.stage = "flop";
  } else if (hand.stage === "flop") {
    burnAndDeal(hand, 1);
    hand.stage = "turn";
  } else if (hand.stage === "turn") {
    burnAndDeal(hand, 1);
    hand.stage = "river";
  }
  for (const s of hand.seats) {
    s.streetCommit = 0;
    s.acted = false;
    if (!s.folded && !s.allIn) s.lastAction = "";
  }
  hand.currentBet = 0;
  hand.lastRaise = hand.bb;
  hand.toAct = nextSeat(hand, hand.dealer, (s) => !s.folded && !s.allIn)?.seat ?? null;
  if (hand.toAct == null) {
    runout(hand);
    awardShowdown(hand);
  }
}

function actorAfter(hand: Hand): number | null {
  if (hand.seats.filter((s) => !s.folded).length <= 1) return null;
  if (roundComplete(hand)) return null;
  if (hand.toAct == null) return null;
  return nextSeat(hand, hand.toAct, (s) => !s.folded && !s.allIn)?.seat ?? null;
}

export function startHand(opts: {
  players: { seat: number; playerId: string; nickname: string; stack: number }[];
  dealerSeat: number;
  sb: number;
  bb: number;
  deck?: Card[];
  rng?: () => number;
}): Hand {
  if (opts.players.length < 2) throw new PokerError("Need two players");
  const deck = opts.deck ? opts.deck.slice() : shuffle(freshDeck(), opts.rng ?? cryptoUnit);
  const seats: Seat[] = [...opts.players]
    .sort((a, b) => a.seat - b.seat)
    .map((p) => ({
      seat: p.seat,
      playerId: p.playerId,
      nickname: p.nickname,
      stack: p.stack,
      startStack: p.stack,
      hole: ["2c", "3c"],
      streetCommit: 0,
      totalCommit: 0,
      folded: false,
      allIn: false,
      acted: false,
      lastAction: "",
    }));
  const hand: Hand = {
    stage: "preflop",
    board: [],
    deck,
    dealer: opts.dealerSeat,
    sbSeat: opts.dealerSeat,
    bbSeat: opts.dealerSeat,
    toAct: null,
    currentBet: 0,
    lastRaise: opts.bb,
    seats,
    sb: opts.sb,
    bb: opts.bb,
    message: "",
    winners: [],
    settled: false,
    revealed: false,
  };
  if (!seats.some((s) => s.seat === opts.dealerSeat)) throw new PokerError("Dealer is not in the hand");
  const hu = seats.length === 2;
  const sb = hu ? seatBy(hand, opts.dealerSeat) : nextSeat(hand, opts.dealerSeat, () => true)!;
  const bb = nextSeat(hand, sb.seat, () => true)!;
  hand.sbSeat = sb.seat;
  hand.bbSeat = bb.seat;
  let cursor = nextSeat(hand, hand.dealer, () => true)!;
  for (let round = 0; round < 2; round += 1) {
    for (let i = 0; i < seats.length; i += 1) {
      const card = draw(hand);
      cursor.hole = round === 0 ? [card, card] : [cursor.hole[0], card];
      cursor = nextSeat(hand, cursor.seat, () => true)!;
    }
  }
  const post = (seat: Seat, amount: number) => {
    commit(seat, Math.min(amount, seat.stack));
    seat.lastAction = "blind";
  };
  post(sb, opts.sb);
  post(bb, opts.bb);
  hand.currentBet = Math.max(...hand.seats.map((s) => s.streetCommit));
  const first = hu
    ? nextSeat(hand, hand.bbSeat, (s) => !s.allIn && !s.folded)
    : nextSeat(hand, hand.bbSeat, (s) => !s.allIn && !s.folded);
  hand.toAct = first?.seat ?? null;
  if (hand.toAct == null || roundComplete(hand)) closeBetting(hand);
  return hand;
}

export function applyAction(hand: Hand, seat: number, action: Action): Hand {
  if (hand.settled || hand.stage === "complete" || hand.stage === "showdown") {
    throw new PokerError("Hand is over");
  }
  if (hand.toAct !== seat) throw new PokerError("Not your turn");
  const next = structuredClone(hand);
  const s = seatBy(next, seat);
  if (s.folded || s.allIn) throw new PokerError("You cannot act");
  const toCall = next.currentBet - s.streetCommit;
  if (action.type === "fold") {
    s.folded = true;
    s.acted = true;
    s.lastAction = "fold";
  } else if (action.type === "check") {
    if (toCall !== 0) throw new PokerError("Cannot check");
    s.acted = true;
    s.lastAction = "check";
  } else if (action.type === "call") {
    if (toCall <= 0) throw new PokerError("Nothing to call");
    commit(s, Math.min(toCall, s.stack));
    s.acted = true;
    s.lastAction = s.allIn ? "all-in" : "call";
  } else {
    const to = action.to;
    if (!Number.isInteger(to)) throw new PokerError("Invalid amount");
    const maxTo = s.streetCommit + s.stack;
    if (to > maxTo || to <= s.streetCommit) throw new PokerError("Invalid amount");
    const adding = to - s.streetCommit;
    if (next.currentBet === 0) {
      if (to !== maxTo && adding < next.bb) throw new PokerError("Bet is below the minimum");
      commit(s, adding);
      next.currentBet = s.streetCommit;
      next.lastRaise = s.streetCommit;
      resetActed(next, s.seat);
      s.acted = true;
      s.lastAction = s.allIn ? "all-in" : "bet";
    } else {
      if (to <= next.currentBet) throw new PokerError("Raise must increase the bet");
      const increment = to - next.currentBet;
      const isAllIn = to === maxTo;
      if (!isAllIn && increment < next.lastRaise) throw new PokerError("Raise is too small");
      commit(s, adding);
      if (increment >= next.lastRaise) next.lastRaise = increment;
      next.currentBet = Math.max(next.currentBet, s.streetCommit);
      resetActed(next, s.seat);
      s.acted = true;
      s.lastAction = s.allIn ? "all-in" : "raise";
    }
  }
  next.toAct = actorAfter(next);
  if (next.toAct == null) closeBetting(next);
  return next;
}

export function legalActions(hand: Hand, seat: number): Legal | null {
  if (hand.settled || hand.toAct !== seat || hand.stage === "showdown" || hand.stage === "complete") {
    return null;
  }
  const s = hand.seats.find((x) => x.seat === seat);
  if (!s || s.folded || s.allIn) return null;
  const toCall = hand.currentBet - s.streetCommit;
  const maxTo = s.streetCommit + s.stack;
  let minTo: number | null = null;
  if (s.stack > toCall) {
    if (hand.currentBet === 0) minTo = s.streetCommit + Math.min(hand.bb, s.stack);
    else {
      const full = hand.currentBet + hand.lastRaise;
      minTo = maxTo >= full ? full : maxTo;
    }
  }
  return {
    fold: toCall > 0,
    check: toCall === 0,
    call: toCall > 0 ? Math.min(toCall, s.stack) : 0,
    minTo,
    maxTo,
  };
}

export function forceFold(hand: Hand, seat: number): Hand {
  if (hand.settled || hand.stage === "complete" || hand.stage === "showdown") return hand;
  const next = structuredClone(hand);
  const s = next.seats.find((x) => x.seat === seat);
  if (!s || s.folded || s.allIn) return hand;
  s.folded = true;
  s.acted = true;
  s.lastAction = "fold";
  if (next.toAct === seat) next.toAct = actorAfter(next);
  else if (roundComplete(next)) next.toAct = null;
  if (next.toAct == null) closeBetting(next);
  return next;
}

export function autoAct(hand: Hand): Hand {
  if (hand.toAct == null || hand.settled) return hand;
  const legal = legalActions(hand, hand.toAct);
  if (!legal) return repairHand(hand);
  if (legal.check) return applyAction(hand, hand.toAct, { type: "check" });
  if (legal.fold) return applyAction(hand, hand.toAct, { type: "fold" });
  if (legal.call > 0) return applyAction(hand, hand.toAct, { type: "call" });
  return hand;
}

/** Unstick a hand whose actor cannot act, without inventing chips. */
export function repairHand(hand: Hand): Hand {
  if (hand.settled || hand.stage === "complete") return hand;
  const next = structuredClone(hand);
  const actor = next.toAct == null ? null : next.seats.find((s) => s.seat === next.toAct);
  if (next.toAct != null && (!actor || actor.folded || actor.allIn)) {
    next.toAct = actorAfter(next);
  }
  if (roundComplete(next)) next.toAct = null;
  if (next.toAct == null) closeBetting(next);
  return next;
}

const CARD_RE = /^[2-9TJQKA][cdhs]$/;

function cardsOk(hand: Hand): boolean {
  const seen = new Set<string>();
  const take = (card: string) => {
    if (!CARD_RE.test(card) || seen.has(card)) return false;
    seen.add(card);
    return true;
  };
  if (!hand.board.every(take)) return false;
  for (const seat of hand.seats) {
    if (seat.stack < 0 || seat.totalCommit < 0 || seat.streetCommit < 0) return false;
    if (!take(seat.hole[0] ?? "") || !take(seat.hole[1] ?? "")) return false;
  }
  return hand.deck.every(take);
}

/** Return every chip to the stack it started the hand on. Used when a hand is corrupt. */
export function voidHand(hand: Hand): Hand {
  const next = structuredClone(hand);
  for (const seat of next.seats) {
    seat.stack = seat.startStack;
    seat.streetCommit = 0;
    seat.totalCommit = 0;
    seat.folded = true;
    seat.allIn = false;
    seat.acted = true;
    seat.lastAction = "";
  }
  next.settled = true;
  next.revealed = false;
  next.stage = "complete";
  next.toAct = null;
  next.winners = [];
  next.message = "Hand voided";
  return next;
}

/** Repair a live hand, or void it if the cards or chip totals no longer add up. */
export function sanitizeHand(hand: Hand): Hand {
  try {
    if (hand.seats.length < 2 || !cardsOk(hand)) return voidHand(hand);
    const next = hand.settled || hand.stage === "complete" || hand.stage === "showdown" ? hand : repairHand(hand);
    const started = next.seats.reduce((sum, seat) => sum + seat.startStack, 0);
    if (chipPool(next) !== started) return voidHand(hand);
    return next;
  } catch {
    return voidHand(hand);
  }
}

function preflopTier(hole: [Card, Card]): number {
  const a = rv(hole[0]);
  const b = rv(hole[1]);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  const suited = hole[0][1] === hole[1][1];
  const gap = hi - lo;
  if (a === b) return hi >= 11 ? 4 : hi >= 8 ? 3 : 2;
  if (hi === 14 && lo >= 11) return 4;
  if (hi === 14 && lo >= 10) return suited ? 3 : 2;
  if (hi >= 12 && lo >= 11) return suited ? 3 : 2;
  if (suited && gap <= 2 && lo >= 6) return 2;
  if (hi === 14 || (suited && hi >= 11)) return 1;
  return 0;
}

function madeTier(hole: [Card, Card], board: Card[]): number {
  if (board.length < 3) return preflopTier(hole);
  const cat = unpack(bestScore([...hole, ...board])).cat;
  if (cat >= 4) return 4;
  if (cat >= 2) return 3;
  if (cat === 1) return 2;
  const high = Math.max(...board.map(rv));
  return rv(hole[0]) > high || rv(hole[1]) > high ? 1 : 0;
}

/** A legal action for a house computer. Never checks out of turn. */
export function botDecision(hand: Hand, rng: () => number = Math.random): Action {
  const seat = hand.toAct;
  if (seat == null || hand.settled) return { type: "check" };
  const legal = legalActions(hand, seat);
  if (!legal) return { type: "check" };
  const me = seatBy(hand, seat);
  const facing = legal.call;
  const pot = Math.max(hand.bb, potSize(hand));
  const tier = madeTier(me.hole, hand.board);
  const price = facing / (pot + Math.max(facing, 1));

  const sizedRaise = (raw: number): Action | null => {
    if (legal.minTo == null) return null;
    const to = Math.round(Math.min(legal.maxTo, Math.max(legal.minTo, raw)));
    if (!Number.isInteger(to) || to < legal.minTo || to > legal.maxTo || to <= me.streetCommit) return null;
    return { type: "raiseTo", to };
  };

  const wantRaise =
    legal.minTo != null &&
    (tier >= 4 ||
      (tier >= 3 && rng() < 0.7) ||
      (tier === 2 && (facing === 0 || price < 0.3) && rng() < 0.5) ||
      (tier <= 1 && facing === 0 && rng() < 0.2));

  if (wantRaise) {
    const frac = tier >= 4 ? 0.9 : tier === 3 ? 0.66 : 0.45;
    const bump = Math.max(hand.lastRaise || hand.bb, Math.round((pot + facing) * frac));
    const raw = hand.currentBet === 0 ? me.streetCommit + Math.max(hand.bb, bump) : Math.max(legal.minTo ?? 0, hand.currentBet + bump);
    const raised = sizedRaise(raw);
    if (raised) return raised;
  }

  if (facing === 0 && legal.check) return { type: "check" };
  const call =
    tier >= 2 ||
    (tier === 1 && price <= 0.4) ||
    (tier === 0 && price <= 0.22) ||
    (facing > 0 && facing <= hand.bb * 2 && tier >= 1);
  if (call && facing > 0) return { type: "call" };
  if (legal.fold && facing > 0) return { type: "fold" };
  if (legal.check) return { type: "check" };
  if (facing > 0) return { type: "call" };
  return { type: "check" };
}

export function potSize(hand: Hand): number {
  return hand.seats.reduce((sum, s) => sum + s.totalCommit, 0);
}

export function chipPool(hand: Hand): number {
  const stacks = hand.seats.reduce((sum, s) => sum + s.stack, 0);
  if (hand.settled) return stacks;
  return stacks + potSize(hand);
}

export function cardLabel(card: Card): { rank: string; suit: string; red: boolean } {
  const rank = card[0] === "T" ? "10" : (card[0] ?? "?");
  const suitChar = card[1] ?? "s";
  const suit = suitChar === "h" ? "♥" : suitChar === "d" ? "♦" : suitChar === "c" ? "♣" : "♠";
  return { rank, suit, red: suitChar === "h" || suitChar === "d" };
}
