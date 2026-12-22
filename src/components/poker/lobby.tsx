import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { fmt, cachedChips, savedName, saveChips, saveName, session, tidyName } from "@/lib/poker/format";
import { BottomNav, NameDialog } from "./ui";

const FALLBACK: LobbyView["tables"] = [
  { code: "high-rollers", name: "High Rollers", sb: 500, bb: 1000, buyIn: 100000, seated: 0, max: 6 },
  { code: "fifty", name: "The Fifty", sb: 250, bb: 500, buyIn: 50000, seated: 0, max: 6 },
  { code: "the-ten", name: "The Ten", sb: 50, bb: 100, buyIn: 10000, seated: 0, max: 6 },
  { code: "computer", name: "vs Computer", sb: 10, bb: 20, buyIn: 1000, seated: 0, max: 2 },
];

export function LobbyScreen() {
  const navigate = useNavigate();
  const [view, setView] = useState<LobbyView | null>(null);
  const [chips, setChips] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<null | { code: string }>(null);
  const [nameError, setNameError] = useState("");
  const [joining, setJoining] = useState(false);

  useEffect(() => {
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

  return (
    <main className="phone">
      <div className="screen-pad">
        <header className="lobby-head">
          <h1 className="screen-title">{(view?.nickname || savedName()) ? `Hi, ${view?.nickname || savedName()}!` : "Lobby"}</h1>
          <div>
            <p className="chips-label">CHIPS</p>
            <p className="chips-value">{chips == null ? "—" : fmt(chips)}</p>
          </div>
        </header>
        <div className="rule-gold" />
        {error ? <p className="flash">{error}</p> : null}
        {tables.map((table) => (
          <div key={table.code}>
            <article className="table-row">
              <div>
                <h2 className="table-name">{table.name}</h2>
                <p className="table-meta">
                  Blinds {fmt(table.sb)} / {fmt(table.bb)} · Buy-in {fmt(table.buyIn)}
                </p>
              </div>
              <span className="seat-count">
                {table.seated}/{table.max}
              </span>
              <button className="join" onClick={() => ask(table.code)}>
                Join
              </button>
            </article>
            <div className="hairline" />
          </div>
        ))}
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
          onSubmit={(name) => {
            void go(pending.code, name);
          }}
        />
      ) : null}
    </main>
  );
}
