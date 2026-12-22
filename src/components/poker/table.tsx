import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  act,
  addComputer,
  fetchTable,
  joinTable,
  leaveTable,
  rebuy,
  setSittingOut,
  type SeatView,
  type TableView,
} from "@/lib/poker/api";
import { CLOTH_THEMES } from "@/lib/poker/cloth";
import { fmt, savedName, saveName, session, tidyName } from "@/lib/poker/format";
import { HandRankings, NameDialog, PlayingCard, useLook } from "./ui";

function useBoardScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const next = Math.min(1.15, window.innerWidth / 390, window.innerHeight / 844);
      setScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return scale;
}

function applyOptimistic(
  view: TableView,
  kind: "fold" | "check" | "call" | "raiseTo",
  to?: number,
): TableView {
  const hand = view.hand;
  const hero = view.seats.find((seat) => seat.isHero);
  if (!hand || !hero) return view;
  const call = hand.legal?.call ?? 0;
  let next = { ...hero, isToAct: false };
  let pot = hand.pot;
  let message = hand.message;
  if (kind === "fold") {
    next = { ...next, folded: true, lastAction: "fold" };
    message = "Folded";
  } else if (kind === "check") {
    next = { ...next, lastAction: "check" };
    message = "Checked";
  } else if (kind === "call") {
    const pay = Math.min(call, hero.stack);
    next = {
      ...next,
      stack: hero.stack - pay,
      streetCommit: hero.streetCommit + pay,
      lastAction: "call",
      allIn: hero.stack - pay <= 0,
    };
    pot += pay;
    message = pay >= hero.stack ? "All-in" : `Called ${fmt(pay)}`;
  } else if (kind === "raiseTo" && to != null) {
    const pay = Math.min(Math.max(0, to - hero.streetCommit), hero.stack);
    next = {
      ...next,
      stack: hero.stack - pay,
      streetCommit: hero.streetCommit + pay,
      lastAction: "raise",
      allIn: hero.stack - pay <= 0,
    };
    pot += pay;
    message = next.allIn ? "All-in" : "Raised";
  }
  return {
    ...view,
    you: { ...view.you, stack: next.stack },
    seats: view.seats.map((seat) => (seat.isHero ? next : seat)),
    hand: { ...hand, pot, yourTurn: false, actorName: null, legal: null, message },
  };
}

const BOXES: Record<number, { l: number; t: number }[]> = {
  1: [{ l: 115, t: 54 }],
  2: [
    { l: 16, t: 148 },
    { l: 214, t: 148 },
  ],
  3: [
    { l: 16, t: 168 },
    { l: 115, t: 54 },
    { l: 214, t: 168 },
  ],
  4: [
    { l: 16, t: 112 },
    { l: 214, t: 112 },
    { l: 16, t: 196 },
    { l: 214, t: 196 },
  ],
  6: [
    { l: 115, t: 48 },
    { l: 8, t: 104 },
    { l: 222, t: 104 },
    { l: 8, t: 168 },
    { l: 222, t: 168 },
    { l: 115, t: 214 },
  ],
};

export function TableScreen({ code }: { code: string }) {
  const navigate = useNavigate();
  const look = useLook();
  const cloth = CLOTH_THEMES[look.cloth];
  const scale = useBoardScale();
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [hands, setHands] = useState(false);
  const [askSeat, setAskSeat] = useState<number | null>(null);
  const [nameError, setNameError] = useState("");
  const [naming, setNaming] = useState(false);
  const [raiseTo, setRaiseTo] = useState(0);
  const [sized, setSized] = useState(false);
  const busy = useRef(false);
  const seen = useRef("");

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (stop || busy.current) return;
      try {
        const next = await fetchTable({ data: { ...session(), code } });
        if (!stop) {
          const sig = JSON.stringify(next);
          if (sig !== seen.current) {
            seen.current = sig;
            setView(next);
          }
          setError((prev) => (prev ? "" : prev));
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Table unavailable");
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 450);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [code]);

  const legal = view?.hand?.legal ?? null;
  useEffect(() => {
    if (legal?.minTo == null) return;
    setRaiseTo(legal.minTo);
    setSized(false);
  }, [legal?.minTo, legal?.maxTo, view?.hand?.stage, view?.hand?.yourTurn]);

  const actNow = (kind: "fold" | "check" | "call" | "raiseTo", to?: number) => {
    if (busy.current || !view?.hand?.yourTurn) return;
    const snapshot = view;
    setView(applyOptimistic(view, kind, to));
    busy.current = true;
    setError("");
    void act({
      data: {
        ...session(),
        code,
        kind,
        ...(kind === "raiseTo" ? { to } : {}),
      },
    })
      .then((next) => setView(next))
      .catch((err: unknown) => {
        setView(snapshot);
        setError(err instanceof Error ? err.message : "Action failed");
      })
      .finally(() => {
        busy.current = false;
      });
  };

  const run = async (work: () => Promise<TableView>) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    try {
      setView(await work());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      busy.current = false;
    }
  };

  const sit = async (seat: number, nickname: string) => {
    const clean = tidyName(nickname);
    if (!clean) {
      setNameError("Use 2–14 letters");
      setAskSeat(seat);
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setNaming(true);
    setNameError("");
    setError("");
    try {
      setView(await joinTable({ data: { ...session(), code, nickname: clean, seat } }));
      saveName(clean);
      setAskSeat(null);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Could not sit");
      setAskSeat(seat);
    } finally {
      busy.current = false;
      setNaming(false);
    }
  };

  const boardStyle = useMemo(
    () =>
      ({
        transform: `scale(${scale})`,
        "--accent": cloth.accent,
        "--stripe-a": cloth.stripeA,
        "--stripe-b": cloth.stripeB,
        "--stripe-angle": `${cloth.angle}deg`,
        "--face": cloth.face,
        "--face-shadow": cloth.faceShadow,
      }) as CSSProperties,
    [scale, cloth],
  );

  if (!view) {
    return (
      <main className="table-screen" data-font={look.font}>
        <p className="table-wait">{error || "Taking your seat"}</p>
      </main>
    );
  }

  const max = view.maxSeats <= 2 ? 2 : view.maxSeats >= 9 ? 9 : 6;
  const heroSeat = view.you.seat;
  const hero = view.seats.find((seat) => seat.isHero) ?? null;
  const opponents = view.seats
    .filter((seat) => !seat.empty && !seat.isHero)
    .sort((a, b) => ((a.seat - (heroSeat ?? 0) + max) % max) - ((b.seat - (heroSeat ?? 0) + max) % max));
  const boxes = BOXES[Math.min(6, Math.max(1, opponents.length))] ?? BOXES[1]!;
  const yourTurn = Boolean(view.hand?.yourTurn && legal);
  const hole = hero?.hole ?? null;
  const showFaces = view.hand?.stage === "showdown" || view.hand?.stage === "complete";
  const raising = Boolean(yourTurn && legal?.minTo != null && (legal.call === 0 || sized));
  const primaryLabel = !legal
    ? ""
    : raising
      ? `${legal.call > 0 ? "Raise" : "Bet"} ${fmt(Math.min(legal.maxTo, Math.max(legal.minTo ?? 0, raiseTo)))}`
      : legal.call >= view.you.stack
        ? "All-in"
        : `Call ${fmt(legal.call)}`;

  const chooseSize = (fraction: number | null) => {
    if (!legal?.minTo) return;
    setSized(true);
    if (fraction == null) {
      setRaiseTo(legal.maxTo);
      return;
    }
    const pot = view.hand?.pot ?? legal.minTo;
    setRaiseTo(Math.min(legal.maxTo, Math.max(legal.minTo, Math.round(pot * fraction))));
  };

  return (
    <main className="table-screen" data-font={look.font}>
      <div className="table-fit" style={{ width: 390 * scale, height: 844 * scale }}>
        <div className="table-board" style={boardStyle}>
          <div className="dealer-pill" style={{ color: cloth.dealer }}>
            Dealer
          </div>
          <button className="menu-hit" aria-label="Menu" onClick={() => setMenu((open) => !open)}>
            ⋯
          </button>
          {error ? <p className="table-error">{error}</p> : null}
          {menu ? (
            <>
              <button className="menu-shade" aria-label="Close menu" onClick={() => setMenu(false)} />
              <div className="table-menu">
                <p>{view.name}</p>
                {yourTurn && legal?.fold && legal.check ? (
                  <button
                    onClick={() => {
                      setMenu(false);
                      actNow("fold");
                    }}
                  >
                    Fold
                  </button>
                ) : null}
                <button
                  onClick={() => {
                    setMenu(false);
                    setHands(true);
                  }}
                >
                  Hand rankings
                </button>
                {heroSeat != null ? (
                  <button
                    onClick={() => {
                      setMenu(false);
                      void run(() => setSittingOut({ data: { ...session(), code, out: !view.you.sittingOut } }));
                    }}
                  >
                    {view.you.sittingOut ? "Sit in" : "Sit out"}
                  </button>
                ) : null}
                {heroSeat != null ? (
                  <button
                    onClick={() => {
                      setMenu(false);
                      void run(() => rebuy({ data: { ...session(), code } }));
                    }}
                  >
                    Buy in
                  </button>
                ) : null}
                {view.canAddComputer ? (
                  <button
                    onClick={() => {
                      setMenu(false);
                      void run(() => addComputer({ data: { ...session(), code } }));
                    }}
                  >
                    Add computer
                  </button>
                ) : null}
                <button
                  onClick={() => {
                    setMenu(false);
                    void (async () => {
                      try {
                        if (heroSeat != null) await leaveTable({ data: { ...session(), code } });
                      } catch {
                        /* still leave the room */
                      }
                      await navigate({ to: "/lobby" });
                    })();
                  }}
                >
                  Leave game
                </button>
              </div>
            </>
          ) : null}

          <div
            className="felt-outer"
            style={{ background: cloth.outer, borderColor: cloth.outerBorder, boxShadow: cloth.shadow }}
          />
          <div className="felt-inner" style={{ background: cloth.inner, borderColor: cloth.accent }} />

          {view.hand ? (
            <div className="pot-read" style={{ color: cloth.feltInk }}>
              Pot <b style={{ color: cloth.potNum }}>{fmt(view.hand.pot)}</b>
            </div>
          ) : null}
          <div className="board-row">
            {(view.hand?.board ?? []).map((card, index, all) => {
              const width = all.length * 52 + Math.max(0, all.length - 1) * 5;
              const left = 195 - width / 2 + index * 57;
              return (
                <span key={card} className="board-slot" style={{ left }}>
                  <PlayingCard card={card} size="board" />
                </span>
              );
            })}
          </div>
          {view.hand?.handName ? (
            <div className="hand-read" style={{ color: cloth.hand }}>
              Your hand: {view.hand.handName}
            </div>
          ) : null}

          {opponents.map((seat, index) => {
            const box = boxes[index] ?? boxes[0]!;
            const cardTop = box.t + 102 > 300 ? box.t - 46 : box.t + 60;
            const reveal = Boolean(seat.hole && showFaces);
            return (
              <div key={seat.seat}>
                <div
                  className={seat.folded ? "opp dim" : "opp"}
                  style={{
                    left: box.l,
                    top: box.t,
                    background: cloth.pill,
                    borderColor: cloth.accent,
                    color: cloth.pillInk,
                  }}
                >
                  <span className="opp-mark" style={{ background: cloth.accent }}>
                    {initials(seat.nickname)}
                  </span>
                  <span className="opp-copy">
                    {seatLine(seat)}
                    <b>{fmt(seat.stack)}</b>
                  </span>
                </div>
                {view.hand && !seat.folded && !seat.sittingOut ? (
                  <>
                    <span className="hole-slot" style={{ left: box.l + 47, top: cardTop }}>
                      <PlayingCard
                        size="hole"
                        back={!reveal}
                        card={reveal ? seat.hole?.[0] : undefined}
                        rotate={-6}
                      />
                    </span>
                    <span className="hole-slot" style={{ left: box.l + 82, top: cardTop }}>
                      <PlayingCard
                        size="hole"
                        back={!reveal}
                        card={reveal ? seat.hole?.[1] : undefined}
                        rotate={6}
                      />
                    </span>
                  </>
                ) : null}
                {seat.isDealer ? (
                  <span
                    className="puck"
                    style={{
                      left: Math.min(348, box.l + 151),
                      top: box.t + 62,
                      background: cloth.puck,
                      color: cloth.puckInk,
                    }}
                  >
                    D
                  </span>
                ) : null}
                {view.hand && seat.streetCommit > 0 ? (
                  <span
                    className="wager"
                    style={{
                      left: box.l + 40,
                      top: box.t < 130 ? box.t + 110 : box.t + 58,
                      color: cloth.feltInk,
                    }}
                  >
                    <i style={{ background: cloth.accent, borderColor: cloth.dash }} />
                    <b>{fmt(seat.streetCommit)}</b>
                  </span>
                ) : null}
              </div>
            );
          })}

          {hole ? (
            <>
              <span className="hero-slot" style={{ left: 52, top: 554 }}>
                <PlayingCard card={hole[0]} size="hero" rotate={-5} />
              </span>
              <span className="hero-slot" style={{ left: 110, top: 552 }}>
                <PlayingCard card={hole[1]} size="hero" rotate={4} />
              </span>
            </>
          ) : null}
          {hero && view.hand && hero.streetCommit > 0 ? (
            <span className="wager hero-wager" style={{ color: cloth.feltInk }}>
              <i style={{ background: cloth.accent, borderColor: cloth.dash }} />
              <b>{fmt(hero.streetCommit)}</b>
            </span>
          ) : null}
          {hero ? (
            <div
              className="you-pill"
              style={{
                background: cloth.pill,
                borderColor: cloth.accent,
                boxShadow: `0 0 0 3px ${cloth.glow}`,
                color: cloth.pillInk,
              }}
            >
              You{heroRole(hero) ? ` · ${heroRole(hero)}` : ""} <b>{fmt(view.you.stack)}</b>
            </div>
          ) : null}
          {hero?.isDealer ? (
            <span className="puck" style={{ left: 168, top: 584, background: cloth.puck, color: cloth.puckInk }}>
              D
            </span>
          ) : null}
          <div className={yourTurn ? "turn-read" : "turn-read wide"} style={{ color: cloth.turn }}>
            {yourTurn ? "Your turn" : waitLine(view)}
          </div>

          {yourTurn && legal?.minTo != null ? (
            <>
              <button className="size-btn" style={{ left: 16 }} onClick={() => chooseSize(0.5)}>
                ½ pot
              </button>
              <button className="size-btn" style={{ left: 107 }} onClick={() => chooseSize(0.75)}>
                ¾ pot
              </button>
              <button className="size-btn" style={{ left: 198 }} onClick={() => chooseSize(1)}>
                Pot
              </button>
              <button className="size-btn" style={{ left: 289 }} onClick={() => chooseSize(null)}>
                All-in
              </button>
              <input
                className="bet-range"
                type="range"
                min={legal.minTo}
                max={legal.maxTo}
                value={Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo))}
                aria-label="Bet size"
                style={{ accentColor: cloth.accent }}
                onChange={(event) => {
                  setSized(true);
                  setRaiseTo(Number(event.target.value));
                }}
              />
              <div className="bet-amt" style={{ color: cloth.turn }}>
                {fmt(Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo)))}
              </div>
            </>
          ) : null}

          {heroSeat == null ? (
            <button
              className="act cream sit-wide"
              onClick={() => {
                const open = view.seats.find((seat) => seat.empty);
                if (!open) return;
                const known = savedName();
                if (known) void sit(open.seat, known);
                else {
                  setNameError("");
                  setAskSeat(open.seat);
                }
              }}
            >
              Sit down
            </button>
          ) : yourTurn && legal ? (
            <>
              {legal.check ? (
                <button className="act ghost" onClick={() => actNow("check")}>
                  Check
                </button>
              ) : (
                <button className="act ghost" onClick={() => actNow("fold")}>
                  Fold
                </button>
              )}
              <button
                className="act cream"
                onClick={() => {
                  if (raising && legal.minTo != null) {
                    actNow("raiseTo", Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo)));
                    return;
                  }
                  if (legal.call > 0) actNow("call");
                  else if (legal.check) actNow("check");
                }}
              >
                {legal.call === 0 && !raising ? "Check" : primaryLabel}
              </button>
            </>
          ) : null}
        </div>
      </div>

      {askSeat != null ? (
        <NameDialog
          initial={savedName()}
          title="Your name"
          action="Sit"
          error={nameError}
          busy={naming}
          onClose={() => {
            if (!naming) setAskSeat(null);
          }}
          onSubmit={(value) => {
            if (askSeat != null) void sit(askSeat, value);
          }}
        />
      ) : null}
      {hands ? <HandRankings onClose={() => setHands(false)} /> : null}
    </main>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "?";
  return first.slice(0, 1).toUpperCase();
}

function seatLine(seat: SeatView): string {
  if (seat.computer) return `${seat.nickname} · CPU`;
  if (seat.sittingOut) return `${seat.nickname} · Out`;
  if (seat.isSB) return `${seat.nickname} · SB`;
  if (seat.isBB) return `${seat.nickname} · BB`;
  return seat.nickname;
}

function heroRole(seat: SeatView): string {
  if (seat.isSB) return "SB";
  if (seat.isBB) return "BB";
  if (seat.sittingOut) return "Out";
  return "";
}

function waitLine(view: TableView): string {
  const hand = view.hand;
  if (!hand) {
    const ready = view.seats.filter((seat) => !seat.empty && !seat.sittingOut).length;
    return ready < 2 ? "Waiting for players" : "Next hand";
  }
  if (hand.message && !hand.actorName) return hand.message;
  if (hand.actorName) return hand.actorName === "you" ? "Your turn" : `Waiting for ${hand.actorName}`;
  return hand.message || "";
}
