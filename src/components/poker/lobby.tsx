import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { fmt, savedName, saveName, sessionToken } from "@/lib/poker/format";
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
  const [error, setError] = useState("");
  const [pending, setPending] = useState<null | { code: string }>(null);

  useEffect(() => {
    let stop = false;
    const load = () => {
      fetchLobby({ data: { token: sessionToken() } })
        .then((next) => {
          if (!stop) setView(next);
        })
        .catch(() => {
          if (!stop) setError("The room list is unavailable");
        });
    };
    load();
    const id = window.setInterval(load, 2500);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  const go = async (target: string, nickname: string) => {
    setError("");
    try {
      await joinTable({ data: { token: sessionToken(), code: target, nickname } });
      saveName(nickname);
      await navigate({ to: "/table/$code", params: { code: target.toLowerCase() } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join");
    }
  };

  const ask = (code: string) => {
    const name = savedName();
    if (name) {
      void go(code, name);
      return;
    }
    setPending({ code });
  };

  const tables = view?.tables.length ? view.tables : FALLBACK;
  const greeting = savedName() ? `Hi, ${savedName()}!` : "Lobby";

  return (
    <main className="phone">
      <div className="screen-pad">
        <header className="lobby-head">
          <h1 className="screen-title">{greeting}</h1>
          <div>
            <p className="chips-label">CHIPS</p>
            <p className="chips-value">{view ? fmt(view.bankroll) : "100,000"}</p>
          </div>
        </header>
        <div className="rule-gold" />
        <p className="house-note">
          {view ? view.houseSeated : 0}/{view?.houseMax ?? 6} seated · six players in the whole room
        </p>
        <p className="flash">{error}</p>
        {tables.map((table) => (
          <div key={table.code}>
            <article className="table-row">
              <h2 className="table-name">{table.name}</h2>
              <span className="seat-count">
                {table.seated}/{table.max}
              </span>
              <p className="table-meta">
                Blinds {fmt(table.sb)} / {fmt(table.bb)} · Buy-in {fmt(table.buyIn)}
              </p>
              <div className="row-actions">
                <button className="join" onClick={() => ask(table.code)}>
                  Join
                </button>
              </div>
            </article>
            <div className="hairline" />
          </div>
        ))}
      </div>
      <BottomNav active="lobby" />
      {pending ? (
        <NameDialog
          initial=""
          title="Your name"
          action="Join"
          onClose={() => setPending(null)}
          onSubmit={(name) => {
            const next = pending;
            setPending(null);
            void go(next.code, name);
          }}
        />
      ) : null}
    </main>
  );
}
