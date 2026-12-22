import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  act,
  fetchTable,
  joinTable,
  leaveTable,
  rebuy,
  setSittingOut,
  type SeatView,
  type TableView,
} from "@/lib/poker/api";
import { fmt, savedCloth, savedName, saveCloth, saveName, session, tidyName, type Cloth } from "@/lib/poker/format";
import { ChipLogo, HandRankings, NameDialog, PlayingCard } from "./ui";

const POS: Record<string, { x: number; y: number }[]> = {
  "6": [
    { x: 50, y: 80 },
    { x: 12, y: 54 },
    { x: 20, y: 16 },
    { x: 50, y: 8 },
    { x: 80, y: 16 },
    { x: 88, y: 54 },
  ],
  "6p": [
    { x: 50, y: 76 },
    { x: 20, y: 58 },
    { x: 22, y: 28 },
    { x: 50, y: 16 },
    { x: 78, y: 28 },
    { x: 80, y: 58 },
  ],
  "2": [
    { x: 50, y: 78 },
    { x: 16, y: 46 },
  ],
  "2p": [
    { x: 72, y: 74 },
    { x: 22, y: 26 },
  ],
  "9": [
    { x: 50, y: 88 },
    { x: 20, y: 76 },
    { x: 8, y: 52 },
    { x: 14, y: 18 },
    { x: 34, y: 6 },
    { x: 66, y: 6 },
    { x: 86, y: 18 },
    { x: 92, y: 52 },
    { x: 80, y: 76 },
  ],
};

function usePortrait() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(orientation: portrait) and (max-width: 900px)");
    const apply = () => setPortrait(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return portrait;
}

function spot(seat: number, max: number, hero: number | null, portrait: boolean) {
  const key = max <= 2 ? (portrait ? "2p" : "2") : portrait ? "6p" : max >= 9 ? "9" : "6";
  const pts = POS[key] ?? POS["6"]!;
  const shift = hero ?? 0;
  const index = (seat - shift + max) % max;
  return pts[index] ?? pts[0]!;
}

function toward(p: { x: number; y: number }, portrait: boolean) {
  const targetY = portrait ? 40 : 44;
  const pull = portrait ? 0.42 : 0.36;
  const x = p.x + (50 - p.x) * pull;
  const y = p.y + (targetY - p.y) * pull;
  return {
    x: Math.min(72, Math.max(28, x)),
    y: Math.min(portrait ? 56 : 62, Math.max(portrait ? 22 : 28, y)),
  };
}

const CLOTH_HEX: Record<Cloth, string> = {
  green: "#146b3a",
  red: "#9b2433",
  grey: "#6b7078",
  blue: "#1d4f8f",
  white: "#f4f0e6",
};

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

function buttonSpot(p: { x: number; y: number }, portrait: boolean) {
  const side = p.x >= 50 ? (portrait ? -6 : -8) : portrait ? 6 : 8;
  const pull = portrait ? 0.1 : 0.18;
  const x = p.x + (50 - p.x) * pull + side;
  const y = p.y + ((portrait ? 40 : 46) - p.y) * pull;
  return {
    x: Math.min(portrait ? 76 : 88, Math.max(portrait ? 24 : 14, x)),
    y: Math.min(portrait ? 64 : 76, Math.max(portrait ? 16 : 16, y)),
  };
}

export function TableScreen({ code }: { code: string }) {
  const navigate = useNavigate();
  const portrait = usePortrait();
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [hands, setHands] = useState(false);
  const [askSeat, setAskSeat] = useState<number | null>(null);
  const [nameError, setNameError] = useState("");
  const [naming, setNaming] = useState(false);
  const [raiseTo, setRaiseTo] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [cloth, setCloth] = useState<Cloth>("green");
  const busy = useRef(false);
  const seen = useRef("");

  useEffect(() => {
    if (!view?.hand?.deadline) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [view?.hand?.deadline]);

  useEffect(() => {
    let stop = false;
    const lock = async () => {
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (orientation && typeof orientation.lock === "function") {
          await orientation.lock("landscape");
        }
      } catch {
        /* orientation lock is best-effort on mobile browsers */
      }
    };
    void lock();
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
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        if (orientation && typeof orientation.unlock === "function") {
          orientation.unlock();
        }
      } catch {
        /* ignore */
      }
    };
  }, [code]);

  const legal = view?.hand?.legal ?? null;
  useEffect(() => {
    if (!legal?.minTo) return;
    const pot = view?.hand?.pot ?? legal.minTo;
    setRaiseTo(Math.min(legal.maxTo, Math.max(legal.minTo, pot)));
  }, [legal?.minTo, legal?.maxTo, view?.hand?.pot, view?.hand?.stage, view?.hand?.yourTurn]);

  const seconds = useMemo(() => {
    const deadline = view?.hand?.deadline;
    if (!deadline) return 0;
    return Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000));
  }, [now, view?.hand?.deadline]);

  useEffect(() => {
    setCloth(savedCloth());
  }, []);

  const pickCloth = (next: Cloth) => {
    setCloth(next);
    saveCloth(next);
  };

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

  if (!view) {
    return (
      <main className="table-screen">
        <p className="center-status" style={{ position: "relative", top: "40vh" }}>
          {error || "Taking your seat"}
        </p>
      </main>
    );
  }

  const max = view.maxSeats <= 2 ? 2 : view.maxSeats >= 9 ? 9 : 6;
  const heroSeat = view.you.seat;
  const hero = view.seats.find((s) => s.isHero);
  const yourTurn = Boolean(view.hand?.yourTurn && legal);
  const status = statusLine(view, seconds);

  return (
    <main className="table-screen">
      <div className="cloth-bar" role="group" aria-label="Table cloth">
        {(["green", "red", "grey", "blue", "white"] as const).map((name) => (
          <button
            key={name}
            type="button"
            className={cloth === name ? "swatch on" : "swatch"}
            style={{ background: CLOTH_HEX[name] }}
            aria-label={`${name} cloth`}
            onClick={() => pickCloth(name)}
          />
        ))}
      </div>
      <button className="icon-btn more" aria-label="Table menu" onClick={() => setMenu((open) => !open)}>
        ···
      </button>
      {menu ? (
        <>
          <div className="menu-backdrop" onClick={() => setMenu(false)} />
          <div className="menu">
            <p>{view.name}</p>
            <button
              onClick={() => {
                setMenu(false);
                setHands(true);
              }}
            >
              Hands
            </button>
            <div className="cloths" role="group" aria-label="Table cloth">
              {(["green", "red", "grey", "blue", "white"] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  className={cloth === name ? "swatch on" : "swatch"}
                  style={{ background: CLOTH_HEX[name] }}
                  aria-label={`${name} cloth`}
                  onClick={() => pickCloth(name)}
                />
              ))}
            </div>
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

      <div className={`arena cloth-${cloth}`}>
        <div className="felt" />
        <HouseDealer />
        {view.hand ? (
          <div className="pot-line">
            <span>POT</span>
            <strong>{fmt(view.hand.pot)}</strong>
          </div>
        ) : null}
        <div className="board">
          {(view.hand?.board ?? []).map((card) => (
            <PlayingCard key={card} card={card} />
          ))}
        </div>
        {status ? <p className={status.gold ? "center-status gold" : "center-status"}>{status.text}</p> : null}

        {view.seats.map((seat) => {
          if (seat.empty || seat.isHero) return null;
          const p = spot(seat.seat, max, heroSeat, portrait);
          return <PlayerSeat key={seat.seat} seat={seat} x={p.x} y={p.y} />;
        })}
        {view.seats
          .filter((s) => !s.empty && s.isDealer && !s.isHero)
          .map((seat) => {
            const origin = spot(seat.seat, max, heroSeat, portrait);
            const puck = buttonSpot(origin, portrait);
            return (
              <span
                key={`d-${seat.seat}`}
                className="dealer"
                style={{ left: `${puck.x}%`, top: `${puck.y}%` }}
                aria-label="Dealer button"
              >
                D
              </span>
            );
          })}
        {view.seats
          .filter(
            (s) =>
              !s.empty &&
              view.hand &&
              view.hand.stage !== "showdown" &&
              view.hand.stage !== "complete" &&
              (s.streetCommit > 0 || s.lastAction === "check"),
          )
          .map((seat) => {
            const origin = spot(seat.seat, max, heroSeat, portrait);
            const p = toward(origin, portrait);
            return view.hand && seat.streetCommit > 0 ? (
              <span key={`b-${seat.seat}`} className="bet" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                {fmt(seat.streetCommit)}
                {seat.allIn ? <em>ALL-IN</em> : null}
              </span>
            ) : (
              <span key={`b-${seat.seat}`} className="bet" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                Check
              </span>
            );
          })}
      </div>

      {!yourTurn && heroSeat != null ? (
        <div className="corner-tools">
          <button className="rebuy" aria-label="Buy in" onClick={() => void run(() => rebuy({ data: { ...session(), code } }))}>
            <ChipLogo size={46} />
            <span className="rebuy-plus" aria-hidden="true">+</span>
          </button>
          <button
            className="sit"
            onClick={() =>
              void run(() =>
                setSittingOut({ data: { ...session(), code, out: !view.you.sittingOut } }),
              )
            }
          >
            {view.you.sittingOut ? "Sit in" : "Sit out"}
          </button>
        </div>
      ) : null}

      <div className="dock">
        {error ? <p className="flash">{error}</p> : null}
        {heroSeat == null ? (
          <button
            className="pill solid sit-cta"
            onClick={() => {
              const open = view.seats.find((seat) => seat.empty);
              if (!open) return;
              const name = savedName();
              if (name) void sit(open.seat, name);
              else {
                setNameError("");
                setAskSeat(open.seat);
              }
            }}
          >
            Sit down
          </button>
        ) : null}
        <div className="dock-main">
          <div className="dock-left">
            {yourTurn && legal?.fold ? (
              <button className="pill" onClick={() => actNow("fold")}>
                Fold
              </button>
            ) : null}
            {yourTurn && legal?.check ? (
              <button className="pill" onClick={() => actNow("check")}>
                Check
              </button>
            ) : null}
            {yourTurn && legal && legal.call > 0 ? (
              <button className="pill" onClick={() => actNow("call")}>
                {legal.call >= view.you.stack ? "All-in" : `Call ${fmt(legal.call)}`}
              </button>
            ) : null}
          </div>
          {heroSeat != null ? (
            <div className="hero-id">
              <span className="avatar hot">
                YOU
                {hero?.isDealer ? <i className="mini-d">D</i> : null}
              </span>
              <span className="seat-stack">{fmt(view.you.stack)}</span>
              <span className="seat-name">
                You
                {view.seats.find((s) => s.isHero)?.isDealer
                  ? " · DEALER"
                  : view.seats.find((s) => s.isHero)?.isSB
                    ? " · SB"
                    : view.seats.find((s) => s.isHero)?.isBB
                      ? " · BB"
                      : ""}
              </span>
            </div>
          ) : null}
          <div className="hero-cards">
            {heroHole(view)?.map((card) => (
              <PlayingCard key={card} card={card} />
            ))}
          </div>
          {yourTurn && legal?.minTo != null ? (
            <div className="presets">
              <Preset label="1/2" onClick={() => setSized(view, legal.minTo!, legal.maxTo, 0.5, setRaiseTo)} />
              <Preset label="3/4" onClick={() => setSized(view, legal.minTo!, legal.maxTo, 0.75, setRaiseTo)} />
              <Preset label="Pot" onClick={() => setSized(view, legal.minTo!, legal.maxTo, 1, setRaiseTo)} />
              <Preset label="All-in" onClick={() => setRaiseTo(legal.maxTo)} />
            </div>
          ) : null}
        </div>
        {yourTurn && legal?.minTo != null ? (
          <div className="dock-raise">
            <div
              className="slider-wrap"
              style={{ ["--p" as string]: `${((raiseTo - legal.minTo) / Math.max(1, legal.maxTo - legal.minTo)) * 100}%` }}
            >
              <strong>{fmt(raiseTo)}</strong>
              <input
                type="range"
                min={legal.minTo}
                max={legal.maxTo}
                value={Math.min(legal.maxTo, Math.max(legal.minTo ?? 0, raiseTo))}
                onChange={(event) => setRaiseTo(Number(event.target.value))}
                aria-label="Raise size"
              />
            </div>
            <button
              className="pill solid"
              onClick={() =>
                actNow("raiseTo", Math.min(legal.maxTo, Math.max(legal.minTo ?? 0, raiseTo)))
              }
            >
              {view.hand && view.hand.board.length === 0 && legal.call > 0 ? "Raise" : legal.call > 0 ? "Raise" : "Bet"}
            </button>
          </div>
        ) : null}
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
          onSubmit={(name) => {
            if (askSeat != null) void sit(askSeat, name);
          }}
        />
      ) : null}
      {hands ? <HandRankings onClose={() => setHands(false)} /> : null}
    </main>
  );
}

function Preset({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="preset" onClick={onClick}>
      {label}
    </button>
  );
}

function setSized(
  view: TableView,
  minTo: number,
  maxTo: number,
  fraction: number,
  setRaiseTo: (n: number) => void,
) {
  const pot = view.hand?.pot ?? minTo;
  setRaiseTo(Math.min(maxTo, Math.max(minTo, Math.round(pot * fraction))));
}

function heroHole(view: TableView): [string, string] | null {
  const seat = view.seats.find((s) => s.isHero && s.hole);
  return seat?.hole ?? null;
}

function statusLine(view: TableView, seconds: number): { text: string; gold: boolean } | null {
  const hand = view.hand;
  if (!hand) {
    const ready = view.seats.filter((s) => !s.empty && !s.sittingOut).length;
    return { text: ready < 2 ? "Waiting for players" : "Waiting for the next hand", gold: false };
  }
  if (hand.yourTurn) {
    const name = hand.handName ? ` · ${hand.handName}` : "";
    return { text: `Your turn · ${seconds} s${name}`, gold: true };
  }
  if (hand.message && !hand.actorName) return { text: hand.message, gold: true };
  if (hand.actorName) {
    const who = hand.actorName === "you" ? "you" : hand.actorName;
    return { text: `Waiting for ${who}`, gold: false };
  }
  if (hand.message) return { text: hand.message, gold: true };
  return null;
}

function PlayerSeat({
  seat,
  x,
  y,
}: {
  seat: SeatView;
  x: number;
  y: number;
}) {
  const hot = seat.isToAct || seat.isDealer;
  const role = [seat.computer ? "CPU" : "", seat.isDealer ? "DEALER" : seat.isSB ? "SB" : seat.isBB ? "BB" : "", seat.sittingOut ? "OUT" : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className={seat.folded ? "seat dim" : "seat"} style={{ left: `${x}%`, top: `${y}%` }}>
      <span className={hot ? "avatar hot" : "avatar"}>{initials(seat.nickname)}</span>
      <span className="seat-stack">{fmt(seat.stack)}</span>
      <span className="seat-name">{seat.nickname}</span>
      {role ? <span className="seat-role">{role}</span> : null}
      {seat.hole && !seat.isHero ? (
        <span className="mini-cards">
          <PlayingCard mini card={seat.hole[0]} />
          <PlayingCard mini card={seat.hole[1]} />
        </span>
      ) : null}
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return (parts[0] ?? "?").slice(0, 2).toUpperCase();
}

function HouseDealer() {
  return (
    <div className="house-dealer">
      <svg viewBox="0 0 160 188" role="img" aria-label="Dealer">
        <defs>
          <radialGradient id="feltGlow" cx="50%" cy="100%" r="70%">
            <stop offset="0%" stopColor="#1f6b45" />
            <stop offset="70%" stopColor="#06140d" />
          </radialGradient>
          <linearGradient id="jacket" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a2a2a" />
            <stop offset="100%" stopColor="#0a0a0a" />
          </linearGradient>
        </defs>
        <circle cx="80" cy="78" r="74" fill="url(#feltGlow)" stroke="#c6a15b" strokeWidth="2" />
        <path d="M18 150c12-28 28-40 62-40s50 12 62 40v28H18z" fill="url(#jacket)" />
        <path d="M62 118l18 22 18-22v46H62z" fill="#f4f1ea" />
        <path d="M68 146h24l-6 10h-12z" fill="#c6a15b" />
        <circle cx="80" cy="151" r="3" fill="#1a1a1a" />
        <path d="M46 96c2 18 8 28 34 28s32-10 34-28c-8 8-18 12-34 12s-26-4-34-12z" fill="#d7b49a" />
        <ellipse cx="80" cy="74" rx="28" ry="32" fill="#e4c2a4" />
        <path d="M50 70c2-28 16-42 30-42s28 12 32 40c-6-10-16-16-32-16s-26 6-30 18z" fill="#1a120e" />
        <path d="M58 48c8-16 36-16 46 2-10-8-18-8-24-4-4-6-12-8-22 2z" fill="#1a120e" />
        <ellipse cx="70" cy="74" rx="3.2" ry="3.6" fill="#1c140f" />
        <ellipse cx="92" cy="74" rx="3.2" ry="3.6" fill="#1c140f" />
        <path d="M66 70h8M88 70h8" stroke="#3a2a22" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M74 90c4 4 10 4 14 0" stroke="#a56b58" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M80 80v8" stroke="#c4967c" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="108" cy="118" r="5" fill="#c6a15b" />
        <circle cx="108" cy="118" r="2" fill="#f3e6c4" />
      </svg>
      <span>DEALER</span>
    </div>
  );
}
