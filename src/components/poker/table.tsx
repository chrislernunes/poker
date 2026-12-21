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
import { fmt, savedName, saveName, sessionToken } from "@/lib/poker/format";
import { ChipLogo, HandRankings, NameDialog, PlayingCard } from "./ui";

const POS: Record<number, { x: number; y: number }[]> = {
  6: [
    { x: 50, y: 80 },
    { x: 8, y: 54 },
    { x: 18, y: 14 },
    { x: 50, y: 6 },
    { x: 82, y: 14 },
    { x: 92, y: 54 },
  ],
  9: [
    { x: 50, y: 88 },
    { x: 20, y: 76 },
    { x: 6, y: 52 },
    { x: 14, y: 18 },
    { x: 34, y: 6 },
    { x: 66, y: 6 },
    { x: 86, y: 18 },
    { x: 94, y: 52 },
    { x: 80, y: 76 },
  ],
};

function spot(seat: number, max: number, hero: number | null) {
  const pts = POS[max] ?? POS[6]!;
  const shift = hero ?? 0;
  const index = (seat - shift + max) % max;
  return pts[index] ?? pts[0]!;
}

function toward(p: { x: number; y: number }) {
  const x = p.x + (50 - p.x) * 0.36;
  const y = p.y + (44 - p.y) * 0.36;
  return {
    x: Math.min(74, Math.max(26, x)),
    y: Math.min(60, Math.max(30, y)),
  };
}

function buttonSpot(p: { x: number; y: number }) {
  const side = p.x >= 50 ? -9 : 9;
  return {
    x: Math.min(88, Math.max(12, p.x + (50 - p.x) * 0.2 + side)),
    y: Math.min(78, Math.max(16, p.y + (44 - p.y) * 0.2)),
  };
}

export function TableScreen({ code }: { code: string }) {
  const navigate = useNavigate();
  const [view, setView] = useState<TableView | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [hands, setHands] = useState(false);
  const [askSeat, setAskSeat] = useState<number | null>(null);
  const [raiseTo, setRaiseTo] = useState(0);
  const [now, setNow] = useState(() => Date.now());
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
        const next = await fetchTable({ data: { token: sessionToken(), code } });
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
    const id = window.setInterval(() => void tick(), 1100);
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

  const sit = (seat: number, nickname: string) => {
    saveName(nickname);
    void run(() => joinTable({ data: { token: sessionToken(), code, nickname, seat } }));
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

  const max = view.maxSeats === 9 ? 9 : 6;
  const heroSeat = view.you.seat;
  const yourTurn = Boolean(view.hand?.yourTurn && legal);
  const status = statusLine(view, seconds);

  return (
    <main className="table-screen">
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
            <button
              onClick={() => {
                setMenu(false);
                void (async () => {
                  try {
                    if (heroSeat != null) await leaveTable({ data: { token: sessionToken(), code } });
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

      <div className="arena">
        <div className="felt" />
        <HouseDealer />
        {view.hand ? (
          <div className="pot-line">
            <span>POT</span>
            <strong>{fmt(view.hand.pot)}</strong>
          </div>
        ) : null}
        <div className="board">
          {Array.from({ length: 5 }, (_, i) => (
            <PlayingCard key={i} card={view.hand?.board[i] ?? null} />
          ))}
        </div>
        {status ? <p className={status.gold ? "center-status gold" : "center-status"}>{status.text}</p> : null}

        {view.seats.map((seat) => {
          if (seat.empty && view.code === "computer") return null;
          const p = spot(seat.seat, max, heroSeat);
          if (seat.empty) {
            return (
              <button
                key={seat.seat}
                className="seat open-seat"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onClick={() => {
                  const name = savedName();
                  if (name) sit(seat.seat, name);
                  else setAskSeat(seat.seat);
                }}
              >
                <span className="open-ring">+</span>
                <span className="seat-name">Open</span>
                <span className="seat-name">Seat {seat.seat + 1}</span>
              </button>
            );
          }
          if (seat.isHero) return null;
          return (
            <PlayerSeat key={seat.seat} seat={seat} x={p.x} y={p.y} max={max} hero={heroSeat} />
          );
        })}
        {view.seats
          .filter((s) => !s.empty && s.isDealer)
          .map((seat) => {
            const origin = spot(seat.seat, max, heroSeat);
            const puck = buttonSpot(origin);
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
            const origin = spot(seat.seat, max, heroSeat);
            const p = toward(origin);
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
          <button aria-label="Rebuy" onClick={() => void run(() => rebuy({ data: { token: sessionToken(), code } }))}>
            <ChipLogo size={46} />
          </button>
          <button
            className="sit"
            onClick={() =>
              void run(() =>
                setSittingOut({ data: { token: sessionToken(), code, out: !view.you.sittingOut } }),
              )
            }
          >
            {view.you.sittingOut ? "Sit in" : "Sit out"}
          </button>
        </div>
      ) : null}

      <div className="dock">
        {error ? <p className="flash">{error}</p> : null}
        {heroSeat == null ? <p className="watch-note">Tap an open seat</p> : null}
        <div className="dock-main">
          <div className="dock-left">
            {yourTurn && legal?.fold ? (
              <button className="pill" onClick={() => void run(() => act({ data: { token: sessionToken(), code, kind: "fold" } }))}>
                Fold
              </button>
            ) : null}
            {yourTurn && legal?.check ? (
              <button className="pill" onClick={() => void run(() => act({ data: { token: sessionToken(), code, kind: "check" } }))}>
                Check
              </button>
            ) : null}
            {yourTurn && legal && legal.call > 0 ? (
              <button className="pill" onClick={() => void run(() => act({ data: { token: sessionToken(), code, kind: "call" } }))}>
                {legal.call >= view.you.stack ? "All-in" : `Call ${fmt(legal.call)}`}
              </button>
            ) : null}
          </div>
          {heroSeat != null ? (
            <div className="hero-id">
              <span className="avatar hot">YOU</span>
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
          ) : (
            <div />
          )}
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
          ) : (
            <div />
          )}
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
                value={Math.min(legal.maxTo, Math.max(legal.minTo, raiseTo))}
                onChange={(event) => setRaiseTo(Number(event.target.value))}
                aria-label="Raise size"
              />
            </div>
            <button
              className="pill solid"
              onClick={() =>
                void run(() => act({ data: { token: sessionToken(), code, kind: "raiseTo", to: raiseTo } }))
              }
            >
              {view.hand && view.hand.board.length === 0 && legal.call > 0 ? "Raise" : legal.call > 0 ? "Raise" : "Bet"}
            </button>
          </div>
        ) : null}
      </div>

      {askSeat != null ? (
        <NameDialog
          initial=""
          title="Your name"
          action="Sit"
          onClose={() => setAskSeat(null)}
          onSubmit={(name) => {
            const seat = askSeat;
            setAskSeat(null);
            sit(seat, name);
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
  max: number;
  hero: number | null;
}) {
  const hot = seat.isHero || seat.isDealer || seat.isToAct;
  const role = seat.isDealer ? "DEALER" : seat.isSB ? "SB" : seat.isBB ? "BB" : "";
  return (
    <div className={seat.folded ? "seat dim" : "seat"} style={{ left: `${x}%`, top: `${y}%` }}>
      <span className={hot ? "avatar hot" : "avatar"}>{seat.isHero ? "YOU" : initials(seat.nickname)}</span>
      <span className="seat-stack">{fmt(seat.stack)}</span>
      <span className="seat-name">
        {seat.nickname}
        {seat.computer ? " · CPU" : ""}
        {role ? ` · ${role}` : ""}
        {seat.sittingOut ? " · OUT" : ""}
      </span>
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
