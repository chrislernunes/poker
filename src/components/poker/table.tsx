import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  act,
  addComputer,
  fetchTable,
  joinTable,
  leaveTable,
  rebuy,
  setSittingOut,
  type TableView,
} from "@/lib/poker/api";
import { fmt, savedName, saveName, session, tidyName, AVATAR_IDS, type AvatarId } from "@/lib/poker/format";
import { HandRankings, NameDialog, PlayingCard, useLook } from "./ui";
import { CityArt } from "./city-art";
import { Portrait } from "./avatars";
import type { CityCode } from "@/lib/poker/cities";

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
  1: [{ l: 120, t: 92 }],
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
  5: [
    { l: 121, t: 148 },
    { l: 6, t: 214 },
    { l: 228, t: 204 },
    { l: 6, t: 312 },
    { l: 214, t: 318 },
  ],
};

export function TableScreen({ code }: { code: string }) {
  const navigate = useNavigate();
  const look = useLook();
  const scale = useBoardScale();
  const [clock, setClock] = useState("");
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [hands, setHands] = useState(false);
  const [askSeat, setAskSeat] = useState<number | null>(null);
  const [nameError, setNameError] = useState("");
  const [naming, setNaming] = useState(false);
  const [raiseTo, setRaiseTo] = useState(0);
  const [sized, setSized] = useState(false);
  const [sizing, setSizing] = useState(false);
  const busy = useRef(false);
  const seen = useRef("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
    };
    tick();
    const id = window.setInterval(tick, 10000);
    return () => window.clearInterval(id);
  }, []);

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
    setSizing(false);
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

  const skin = tableSkin(view?.name ?? "");
  const boardStyle = {
    transform: `scale(${scale})`,
    "--stripe-a": skin.backA,
    "--stripe-b": skin.backB,
    "--stripe-angle": `${skin.angle}deg`,
    "--accent": "#e6d3a4",
  } as CSSProperties;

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
  const boxes = BOXES[opponents.length] ?? BOXES[Math.min(6, Math.max(1, opponents.length))] ?? BOXES[1]!;
  const yourTurn = Boolean(view.hand?.yourTurn && legal);
  const hole = hero?.hole ?? null;
  const showFaces = view.hand?.stage === "showdown" || view.hand?.stage === "complete";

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
          <header className="tbl-top">
            <button className="menu-hit" aria-label="Menu" onClick={() => setMenu((open) => !open)}>
              ⋯
            </button>
            <div className="tbl-blinds">
              <strong>
                {fmt(view.sb)} / {fmt(view.bb)}
              </strong>
              <span>{view.name}</span>
            </div>
            <time className="tbl-clock">{clock}</time>
          </header>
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

          <div className="felt-round" style={{ background: skin.felt }}>
            {skin.art ? <CityArt code={skin.art} /> : null}
          </div>

          {view.hand ? (
            <div className="pot-read">
              Pot {fmt(view.hand.pot)}
            </div>
          ) : null}
          <div className="board-row">
            {Array.from({ length: 5 }, (_, index) => {
              const card = view.hand?.board[index];
              return card ? (
                <span key={card} className="board-slot">
                  <PlayingCard card={card} size="board" />
                </span>
              ) : (
                <span key={`empty-${index}`} className="board-ghost" />
              );
            })}
          </div>

          {opponents.map((seat, index) => {
            const box = boxes[index] ?? boxes[0]!;
            const onRight = box.l > 180;
            const showCards = view.hand && !seat.folded && !seat.sittingOut && (index === 0 || index === opponents.length - 1);
            const reveal = Boolean(seat.hole && showFaces);
            const said = saidWord(seat.lastAction);
            return (
              <div key={seat.seat}>
                <div className={seat.folded ? `opp dim${onRight ? " right" : ""}` : `opp${onRight ? " right" : ""}`} style={{ left: box.l, top: box.t }}>
                  <span className="opp-mark">
                    <Portrait id={portraitForName(seat.nickname)} size={40} ring={false} />
                  </span>
                  <span className="opp-copy">
                    {seat.nickname}
                    <b>{fmt(seat.stack)}</b>
                  </span>
                </div>
                {showCards ? (
                  <>
                    <span className="hole-slot" style={{ left: box.l + (onRight ? 78 : 46), top: box.t - 34 }}>
                      <PlayingCard size="hole" back={!reveal} card={reveal ? seat.hole?.[0] : undefined} rotate={-8} />
                    </span>
                    <span className="hole-slot" style={{ left: box.l + (onRight ? 100 : 68), top: box.t - 34 }}>
                      <PlayingCard size="hole" back={!reveal} card={reveal ? seat.hole?.[1] : undefined} rotate={8} />
                    </span>
                  </>
                ) : null}
                {seat.isDealer ? (
                  <span className="puck" style={{ left: onRight ? box.l - 8 : box.l + 28, top: box.t + 36 }}>
                    D
                  </span>
                ) : null}
                {said ? (
                  <span className="seat-said" style={{ left: box.l + (onRight ? 20 : 48), top: box.t + 50 }}>
                    {said}
                  </span>
                ) : null}
              </div>
            );
          })}

          {hole ? (
            <>
              <span className="hero-slot" style={{ left: 92, top: 408 }}>
                <PlayingCard card={hole[0]} size="hero" rotate={-8} />
              </span>
              <span className="hero-slot" style={{ left: 176, top: 416 }}>
                <PlayingCard card={hole[1]} size="hero" rotate={8} />
              </span>
            </>
          ) : null}
          <div className="dock">
            <div className={yourTurn ? "turn-read" : "turn-read wide"}>
              {yourTurn ? `Your turn · ${view.hand?.handName || "Act"}` : waitLine(view)}
            </div>
            {hero ? (
              <div className="hero-line">
                <div className="hero-id">
                  <Portrait id={look.avatar} size={44} />
                  <span>
                    {view.you.nickname || "You"}
                    <b>{fmt(view.you.stack)}</b>
                  </span>
                </div>
                {yourTurn && legal?.minTo != null ? (
                  <div className="chip-row">
                    {[
                      { n: view.bb * 10, tone: "gold" },
                      { n: view.bb * 5, tone: "purple" },
                      { n: view.bb, tone: "black" },
                      { n: Math.max(view.sb, Math.round(view.bb / 2)), tone: "green" },
                    ].map((chip) => (
                      <button
                        key={chip.tone}
                        type="button"
                        className={`chip-btn ${chip.tone}`}
                        onClick={() => {
                          setSized(true);
                          setRaiseTo(Math.min(legal.maxTo, Math.max(legal.minTo ?? 0, Math.round(chip.n))));
                        }}
                      >
                        {fmt(Math.round(chip.n))}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
            {yourTurn && legal?.minTo != null ? (
              <>
                <div className="size-row">
                  <button type="button" className="size-btn" onClick={() => chooseSize(0.5)}>½ pot</button>
                  <button type="button" className="size-btn" onClick={() => chooseSize(0.75)}>¾ pot</button>
                  <button type="button" className="size-btn" onClick={() => chooseSize(1)}>Pot</button>
                  <button type="button" className="size-btn" onClick={() => chooseSize(null)}>All-in</button>
                </div>
                <div className="slider-row">
                  <input
                    className="bet-range"
                    type="range"
                    min={legal.minTo}
                    max={legal.maxTo}
                    value={Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo))}
                    aria-label="Bet size"
                    onChange={(event) => {
                      setSized(true);
                      setRaiseTo(Number(event.target.value));
                    }}
                  />
                  <div className="bet-amt">{fmt(Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo)))}</div>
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
              <div className="act-row">
                {legal.check ? (
                  <button type="button" className="act ghost" onClick={() => actNow("check")}>Check</button>
                ) : (
                  <button type="button" className="act ghost" onClick={() => actNow("fold")}>Fold</button>
                )}
                <button
                  type="button"
                  className="act cream"
                  onClick={() => {
                    const minTo = legal.minTo;
                    if (minTo != null && (legal.call === 0 || sized)) {
                      actNow("raiseTo", Math.min(legal.maxTo, Math.max(minTo, raiseTo)));
                      return;
                    }
                    if (legal.call > 0) actNow("call");
                    else if (legal.check) actNow("check");
                  }}
                >
                  {legal.minTo != null && (legal.call === 0 || sized)
                    ? `${legal.call > 0 ? "Raise" : "Bet"} ${fmt(Math.min(legal.maxTo, Math.max(legal.minTo ?? 0, raiseTo)))}`
                    : legal.call >= view.you.stack
                      ? "All-in"
                      : `Call ${fmt(legal.call)}`}
                </button>
              </div>
            ) : null}
          </div>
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

function portraitForName(name: string): AvatarId {
  const key = name.trim().toLowerCase();
  if ((AVATAR_IDS as readonly string[]).includes(key)) return key as AvatarId;
  let n = 0;
  for (let i = 0; i < name.length; i += 1) n = (n + name.charCodeAt(i) * (i + 1)) % AVATAR_IDS.length;
  return AVATAR_IDS[n] ?? "marcus";
}

function saidWord(action: string): string {
  if (action === "check") return "Check";
  if (action === "call") return "Call";
  if (action === "bet") return "Bet";
  if (action === "raise") return "Raise";
  if (action === "fold") return "Fold";
  if (action === "all-in") return "All-in";
  return "";
}

function tableSkin(name: string): { felt: string; backA: string; backB: string; angle: number; art: CityCode | null } {
  const skins: Record<string, { felt: string; backA: string; backB: string; angle: number; art: CityCode }> = {
    "Monte Carlo": { felt: "radial-gradient(circle at 50% 42%, #6e2448 0%, #3a1028 58%, #14060f 100%)", backA: "#7a2436", backB: "#4e1524", angle: 135, art: "monte-carlo" },
    "Las Vegas": { felt: "radial-gradient(circle at 50% 42%, #1a408c 0%, #0c1c4c 58%, #060e24 100%)", backA: "#1d4e9a", backB: "#12326e", angle: 135, art: "las-vegas" },
    Singapore: { felt: "radial-gradient(circle at 50% 42%, #146844 0%, #0a3222 58%, #04160e 100%)", backA: "#1c7a4a", backB: "#0e4a2c", angle: 135, art: "singapore" },
    Macau: { felt: "radial-gradient(circle at 50% 42%, #5a2890 0%, #2c1050 58%, #140828 100%)", backA: "#6a34a4", backB: "#3c1868", angle: 135, art: "macau" },
    Paris: { felt: "radial-gradient(circle at 50% 42%, #5c1844 0%, #321028 58%, #140810 100%)", backA: "#6e2048", backB: "#401428", angle: 135, art: "paris" },
    London: { felt: "radial-gradient(circle at 50% 42%, #2a3140 0%, #141820 58%, #080a0e 100%)", backA: "#3a4c6e", backB: "#243044", angle: 135, art: "london" },
    Dubai: { felt: "radial-gradient(circle at 50% 42%, #8a5414 0%, #3a240c 58%, #140e06 100%)", backA: "#c4a15a", backB: "#8a6230", angle: 45, art: "dubai" },
    Tokyo: { felt: "radial-gradient(circle at 50% 42%, #8a2030 0%, #4a1018 58%, #1a080c 100%)", backA: "#9a2434", backB: "#5c1420", angle: 135, art: "tokyo" },
    Mumbai: { felt: "radial-gradient(circle at 50% 40%, #1a6a66 0%, #0c3e42 56%, #061c22 100%)", backA: "#1c6e72", backB: "#0e4448", angle: 135, art: "mumbai" },
    "New York": { felt: "radial-gradient(circle at 50% 40%, #1a3878 0%, #0c2048 58%, #060e22 100%)", backA: "#2456a0", backB: "#16326e", angle: 135, art: "new-york" },
  };
  return skins[name] ?? { felt: "radial-gradient(circle at 50% 42%, #243044 0%, #10141c 100%)", backA: "#3a4c6e", backB: "#243044", angle: 135, art: null };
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
