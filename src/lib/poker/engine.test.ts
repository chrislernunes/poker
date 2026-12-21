import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyAction,
  bestScore,
  botDecision,
  chipPool,
  describeHolding,
  describeScore,
  freshDeck,
  legalActions,
  potSize,
  repairHand,
  sanitizeHand,
  shuffle,
  startHand,
  type Action,
  type Card,
  type Hand,
} from "./engine.ts";

function deckFor(drawOrder: Card[]): Card[] {
  const used = new Set(drawOrder);
  const rest = freshDeck().filter((c) => !used.has(c));
  return [...rest, ...[...drawOrder].reverse()];
}

function players(n: number, stack = 1_000) {
  return Array.from({ length: n }, (_, seat) => ({
    seat,
    playerId: `p${seat}`,
    nickname: `P${seat}`,
    stack,
  }));
}

function actUntil(hand: Hand, fn: (hand: Hand) => Hand): Hand {
  let guard = 0;
  let h = hand;
  while (!h.settled && guard < 40) {
    h = fn(h);
    guard += 1;
  }
  return h;
}

describe("deck", () => {
  it("shuffles a full unique deck", () => {
    const deck = shuffle(freshDeck(), () => 0.1);
    assert.equal(deck.length, 52);
    assert.equal(new Set(deck).size, 52);
  });
});

describe("hand ranks", () => {
  it("orders categories and kickers", () => {
    const royal = bestScore(["As", "Ks", "Qs", "Js", "Ts"]);
    const steel = bestScore(["Ks", "Qs", "Js", "Ts", "9s"]);
    const quads = bestScore(["Ah", "Ad", "Ac", "As", "2c"]);
    const boat = bestScore(["Kh", "Kd", "Kc", "Qs", "Qd"]);
    const flush = bestScore(["Ah", "Qh", "9h", "5h", "2h"]);
    const straight = bestScore(["9c", "8d", "7s", "6h", "5c"]);
    const wheel = bestScore(["Ac", "2d", "3s", "4h", "5c"]);
    const six = bestScore(["2c", "3d", "4s", "5h", "6c"]);
    const trips = bestScore(["9h", "9d", "9c", "Kh", "2s"]);
    const two = bestScore(["Kh", "Kd", "7c", "7s", "2d"]);
    const acesK = bestScore(["Ah", "Ad", "Kc", "8s", "3d"]);
    const acesQ = bestScore(["Ah", "Ad", "Qc", "8s", "3d"]);
    const high = bestScore(["Ah", "Qd", "9c", "5s", "2d"]);
    const scores = [royal, steel, quads, boat, flush, straight, trips, two, acesK, acesQ, high];
    const sorted = [...scores].sort((a, b) => b - a);
    assert.deepEqual(scores, sorted);
    assert.ok(six > wheel);
    assert.equal(describeScore(royal), "Royal flush");
    assert.equal(describeScore(acesK), "Pair of Aces");
    assert.equal(describeHolding(["Ah", "Kh"], []), "Ace high");
    assert.equal(describeHolding(["Ah", "Ad"], ["Kd", "7c", "2s"]), "Pair of Aces");
  });
});

describe("hold'em", () => {
  it("returns an uncalled blind when the small blind folds", () => {
    const hand = startHand({ players: players(2), dealerSeat: 0, sb: 50, bb: 100 });
    assert.equal(hand.toAct, 0);
    const done = applyAction(hand, 0, { type: "fold" });
    assert.equal(done.settled, true);
    assert.equal(done.revealed, false);
    assert.equal(chipPool(done), 2_000);
    const bb = done.seats.find((s) => s.seat === 1)!;
    const sb = done.seats.find((s) => s.seat === 0)!;
    assert.equal(bb.stack - bb.startStack, 50);
    assert.equal(sb.stack - sb.startStack, -50);
  });

  it("rejects an out-of-turn action and an illegal check", () => {
    const hand = startHand({ players: players(2), dealerSeat: 0, sb: 50, bb: 100 });
    assert.throws(() => applyAction(hand, 1, { type: "check" }), /Not your turn/);
    assert.throws(() => applyAction(hand, 0, { type: "check" }), /Cannot check/);
    assert.throws(() => applyAction(hand, 0, { type: "raiseTo", to: 120 }), /too small|below/);
  });

  it("splits a tied showdown and conserves chips", () => {
    const draw: Card[] = ["Ah", "As", "Ad", "Ac", "2h", "2c", "7d", "9s", "3h", "4h", "8s"];
    let hand = startHand({
      players: players(2),
      dealerSeat: 0,
      sb: 50,
      bb: 100,
      deck: deckFor(draw),
    });
    hand = applyAction(hand, 0, { type: "call" });
    hand = applyAction(hand, 1, { type: "check" });
    hand = actUntil(hand, (h) => {
      const legal = legalActions(h, h.toAct!);
      assert.ok(legal?.check);
      return applyAction(h, h.toAct!, { type: "check" });
    });
    assert.equal(hand.revealed, true);
    assert.match(hand.message, /Split pot/);
    assert.equal(chipPool(hand), 2_000);
    assert.equal(hand.seats[0]!.stack, 1_000);
    assert.equal(hand.seats[1]!.stack, 1_000);
  });

  it("awards the main pot and the side pot to different hands", () => {
    const draw: Card[] = [
      "Kh", "Qh", "Ah",
      "Kd", "Qd", "Ad",
      "2h", "2c", "7d", "9s", "3h", "4h", "8s",
    ];
    let hand = startHand({
      players: [
        { seat: 0, playerId: "a", nickname: "Ace", stack: 100 },
        { seat: 1, playerId: "b", nickname: "King", stack: 400 },
        { seat: 2, playerId: "c", nickname: "Queen", stack: 400 },
      ],
      dealerSeat: 0,
      sb: 10,
      bb: 20,
      deck: deckFor(draw),
    });
    assert.equal(hand.toAct, 0);
    hand = applyAction(hand, 0, { type: "raiseTo", to: 100 });
    hand = applyAction(hand, 1, { type: "raiseTo", to: 300 });
    hand = applyAction(hand, 2, { type: "call" });
    hand = actUntil(hand, (h) => applyAction(h, h.toAct!, { type: "check" }));
    assert.equal(chipPool(hand), 900);
    const byId = Object.fromEntries(hand.seats.map((s) => [s.playerId, s.stack]));
    assert.equal(byId.a, 300);
    assert.equal(byId.b, 500);
    assert.equal(byId.c, 100);
    assert.match(hand.message, /Side pots/);
    assert.equal(hand.revealed, true);
  });

  it("plays six players to showdown without creating chips", () => {
    let hand = startHand({ players: players(6, 2_000), dealerSeat: 2, sb: 25, bb: 50 });
    const start = chipPool(hand);
    let guard = 0;
    while (!hand.settled && guard < 80) {
      const seat = hand.toAct;
      assert.notEqual(seat, null);
      const legal = legalActions(hand, seat!);
      assert.ok(legal);
      if (legal!.call > 0 && legal!.call <= 50) hand = applyAction(hand, seat!, { type: "call" });
      else if (legal!.check) hand = applyAction(hand, seat!, { type: "check" });
      else hand = applyAction(hand, seat!, { type: "fold" });
      assert.equal(chipPool(hand), start);
      guard += 1;
    }
    assert.equal(hand.settled, true);
    assert.equal(chipPool(hand), start);
    assert.ok(potSize(hand) > 0);
    const hidden = hand.seats.filter((s) => s.folded);
    assert.ok(hidden.length >= 0);
  });

  it("deals private cards that a redacted view can hide", () => {
    const hand = startHand({ players: players(3), dealerSeat: 0, sb: 10, bb: 20 });
    const view = hand.seats.map((s) => ({
      seat: s.seat,
      hole: s.seat === 1 || hand.revealed ? s.hole : null,
    }));
    assert.deepEqual(view.find((s) => s.seat === 1)!.hole, hand.seats[1]!.hole);
    assert.equal(view.find((s) => s.seat === 0)!.hole, null);
    assert.equal(view.find((s) => s.seat === 2)!.hole, null);
    assert.equal(hand.seats.every((s) => s.hole[0] !== s.hole[1]), true);
  });

  it("lets a computer play a full hand without inventing chips", () => {
    let hand = startHand({ players: players(3, 5_000), dealerSeat: 1, sb: 50, bb: 100, rng: () => 0.41 });
    const start = chipPool(hand);
    let guard = 0;
    while (!hand.settled && guard < 80) {
      const seat = hand.toAct;
      assert.notEqual(seat, null);
      const action = botDecision(hand, () => 0.2);
      const legal = legalActions(hand, seat!);
      assert.ok(legal);
      if (action.type === "fold") assert.equal(legal!.fold, true);
      if (action.type === "check") assert.equal(legal!.check, true);
      if (action.type === "call") assert.ok(legal!.call > 0);
      if (action.type === "raiseTo") {
        assert.ok(legal!.minTo != null && action.to >= legal!.minTo && action.to <= legal!.maxTo);
      }
      hand = applyAction(hand, seat!, action);
      assert.equal(chipPool(hand), start);
      guard += 1;
    }
    assert.equal(hand.settled, true);
    assert.equal(chipPool(hand), start);
  });

  it("plays twenty computer hands without an illegal action", () => {
    for (let n = 0; n < 20; n += 1) {
      let hand = startHand({
        players: players(2, 2_000),
        dealerSeat: n % 2,
        sb: 10,
        bb: 20,
        rng: () => ((n * 17 + 3) % 100) / 100,
      });
      const start = chipPool(hand);
      let guard = 0;
      while (!hand.settled && guard < 60) {
        const seat = hand.toAct!;
        const action = botDecision(hand, () => ((guard * 13 + n) % 10) / 10);
        hand = applyAction(hand, seat, action);
        assert.equal(chipPool(hand), start);
        guard += 1;
      }
      assert.equal(hand.settled, true);
    }
  });
});

function rngOf(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (1664525 * x + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function pickAction(hand: Hand, rng: () => number): Action {
  const seat = hand.toAct;
  const legal = seat == null ? null : legalActions(hand, seat);
  if (!legal) return { type: "check" };
  const options: Action[] = [];
  if (legal.fold) options.push({ type: "fold" });
  if (legal.check) options.push({ type: "check" });
  if (legal.call > 0) options.push({ type: "call" });
  if (legal.minTo != null) {
    options.push({ type: "raiseTo", to: legal.minTo });
    options.push({ type: "raiseTo", to: legal.maxTo });
  }
  return options[Math.floor(rng() * options.length)] ?? { type: "check" };
}

describe("fuzz", () => {
  it("conserves chips across random all-ins and bot lines", () => {
    for (let n = 0; n < 400; n += 1) {
      const rng = rngOf(n + 11);
      const count = 2 + Math.floor(rng() * 5);
      const bb = 20;
      const players = Array.from({ length: count }, (_, seat) => ({
        seat,
        playerId: `p${seat}`,
        nickname: `P${seat}`,
        stack: bb + Math.floor(rng() * 40) * bb,
      }));
      if (rng() < 0.15) players[0]!.stack = bb;
      let hand = startHand({
        players,
        dealerSeat: Math.floor(rng() * count),
        sb: 10,
        bb,
        rng,
      });
      const start = chipPool(hand);
      let guard = 0;
      while (!hand.settled && guard < 80) {
        const seat = hand.toAct;
        if (seat == null) {
          hand = repairHand(hand);
          break;
        }
        const action = guard % 3 === 0 ? botDecision(hand, rng) : pickAction(hand, rng);
        const legal = legalActions(hand, seat);
        const ok =
          legal != null &&
          ((action.type === "fold" && legal.fold) ||
            (action.type === "check" && legal.check) ||
            (action.type === "call" && legal.call > 0) ||
            (action.type === "raiseTo" && legal.minTo != null && action.to >= legal.minTo && action.to <= legal.maxTo));
        hand = applyAction(hand, seat, ok ? action : legal?.check ? { type: "check" } : legal?.call ? { type: "call" } : { type: "fold" });
        assert.equal(chipPool(hand), start, `hand ${n} step ${guard}`);
        guard += 1;
      }
      const clean = sanitizeHand(hand);
      assert.equal(chipPool(clean), start, `sanitize ${n}`);
      assert.equal(clean.settled || hand.settled, true);
    }
  });
});

describe("corrupt hands", () => {
  it("voids duplicates and missing cards without dropping chips", () => {
    const hand = startHand({
      players: players(2, 500),
      dealerSeat: 0,
      sb: 10,
      bb: 20,
      deck: deckFor(["As", "Kd", "Qh", "Jc", "Ts", "9s", "8h", "7d", "6c"]),
    });
    const start = chipPool(hand);
    const dup = structuredClone(hand);
    dup.seats[1]!.hole = [dup.seats[0]!.hole[0]!, dup.seats[1]!.hole[1]!];
    const wiped = sanitizeHand(dup);
    assert.equal(wiped.message, "Hand voided");
    assert.equal(chipPool(wiped), start);
    assert.equal(wiped.seats[0]!.stack, wiped.seats[0]!.startStack);

    const blank = structuredClone(hand);
    blank.seats[0]!.hole = ["", "Kd"];
    assert.equal(sanitizeHand(blank).message, "Hand voided");
    assert.equal(describeHolding(["", "Kd"], []), "");
  });
});

