import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { fmt, cachedChips, savedName, saveChips, saveName, session, tidyName } from "@/lib/poker/format";
import { Portrait } from "./avatars";
import { BottomNav, NameDialog, useLook } from "./ui";

const FALLBACK: LobbyView["tables"] = [
  { code: "high-rollers", name: "High Rollers", sb: 500, bb: 1000, buyIn: 100000, seated: 0, max: 6 },
  { code: "fifty", name: "The Fifty", sb: 250, bb: 500, buyIn: 50000, seated: 0, max: 6 },
  { code: "the-ten", name: "The Ten", sb: 50, bb: 100, buyIn: 10000, seated: 0, max: 6 },
  { code: "computer", name: "vs Computer", sb: 10, bb: 20, buyIn: 1000, seated: 0, max: 2 },
];

const CARD: Record<string, { suit: string; tall: boolean; gradient: string; cta: string }> = {
  "high-rollers": {
    suit: "♠",
    tall: true,
    gradient: "linear-gradient(135deg,#7c192cb3,#2a060d66)",
    cta: "Join",
  },
  fifty: {
    suit: "♦",
    tall: false,
    gradient: "linear-gradient(135deg,#1a3b80b3,#07112b66)",
    cta: "Join",
  },
  "the-ten": {
    suit: "♣",
    tall: false,
    gradient: "linear-gradient(135deg,#10603fb3,#031a1166)",
    cta: "Join",
  },
  computer: {
    suit: "♥",
    tall: false,
    gradient: "linear-gradient(135deg,#4a2479b3,#15082a66)",
    cta: "Play",
  },
};

export function LobbyScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const [view, setView] = useState<LobbyView | null>(null);
  const [chips, setChips] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<null | { code: string }>(null);
  const [nameError, setNameError] = useState("");
  const [joining, setJoining] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
    const cached = cachedChips();
    if (cached != null) setChips(cached);
    let stop = false;
    let inflight = false;
    const load = () => {
      if (inflight) return;
      inflight = true;
      fetchLobby({ data: session() })
        .then((next) => {
          if (stop) return;
          if (next.nickname) saveName(next.nickname);
          saveChips(next.bankroll);
          setChips(next.bankroll);
          setView(next);
          setError("");
        })
        .catch((err: unknown) => {
          if (!stop) setError(err instanceof Error && err.message ? err.message : "The room list is unavailable");
        })
        .finally(() => {
          inflight = false;
        });
    };
    load();
    const id = window.setInterval(load, 8000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  const go = async (target: string, nickname: string) => {
    const clean = tidyName(nickname);
    if (!clean) {
      setNameError("Use 2–14 letters");
      setPending({ code: target });
      return;
    }
    setNameError("");
    setError("");
    setJoining(true);
    try {
      await joinTable({ data: { ...session(), code: target, nickname: clean } });
      saveName(clean);
      setPending(null);
      await navigate({ to: "/table/$code", params: { code: target.toLowerCase() } });
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Could not join");
      setPending({ code: target });
    } finally {
      setJoining(false);
    }
  };

  const ask = (code: string) => {
    const name = savedName();
    if (name) {
      void go(code, name);
      return;
    }
    setNameError("");
    setPending({ code });
  };

  const tables = view?.tables.length ? view.tables : FALLBACK;
  const name = view?.nickname || (ready ? savedName() : "");

  return (
    <main className="phone replica" data-font={look.font} data-appearance={look.appearance}>
      <header className="hi-row">
        <div className="hi-id">
          <Portrait id={look.avatar} size={48} />
          <span className="hi-name">{name ? `Hi, ${name}` : "Hi"}</span>
        </div>
        <div className="hi-chips">
          <span>Chips</span>
          <strong>{chips == null ? "—" : fmt(chips)}</strong>
        </div>
      </header>
      <div className="room-stack">
        {error ? <p className="flash">{error}</p> : null}
        {tables.map((table) => {
          const skin = CARD[table.code] ?? {
            suit: "♠",
            tall: false,
            gradient: "linear-gradient(135deg,#2a2a2ab3,#11111166)",
            cta: "Join",
          };
          const seats =
            table.code === "computer"
              ? "Practice, heads-up"
              : table.seated > 0
                ? `${table.seated} of ${table.max} seated`
                : `${table.max} seats open`;
          return (
            <article
              key={table.code}
              className={skin.tall ? "room tall" : "room"}
              style={{ background: skin.gradient }}
            >
              <span className="room-suit" aria-hidden="true">
                {skin.suit}
              </span>
              <div className="room-top">
                <h2>{table.name}</h2>
                <span>{seats}</span>
              </div>
              <div className="room-bot">
                <div>
                  <p className="blinds">
                    {fmt(table.sb)} / {fmt(table.bb)}
                  </p>
                  <p className="buyin">Blinds · Buy-in {fmt(table.buyIn)}</p>
                </div>
                <button className={skin.tall ? "join-gold wide" : "join-gold"} onClick={() => ask(table.code)}>
                  {skin.cta}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <BottomNav active="lobby" />
      {pending ? (
        <NameDialog
          initial={savedName()}
          title="Your name"
          action="Join"
          error={nameError}
          busy={joining}
          onClose={() => {
            if (!joining) setPending(null);
          }}
          onSubmit={(value) => {
            void go(pending.code, value);
          }}
        />
      ) : null}
    </main>
  );
}
