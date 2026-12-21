import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { addComputer, createPrivate, fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { fmt, savedName, saveName, sessionToken } from "@/lib/poker/format";
import { BottomNav, NameDialog } from "./ui";

const FALLBACK: LobbyView["tables"] = [
  { code: "high-rollers", name: "High Rollers", sb: 500, bb: 1000, buyIn: 100000, seated: 0, max: 6 },
  { code: "fifty", name: "The Fifty", sb: 250, bb: 500, buyIn: 50000, seated: 0, max: 6 },
  { code: "the-ten", name: "The Ten", sb: 50, bb: 100, buyIn: 10000, seated: 0, max: 6 },
];

export function LobbyScreen() {
  const navigate = useNavigate();
  const [view, setView] = useState<LobbyView | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<null | { code?: string; create?: boolean; computer?: boolean }>(null);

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

  const go = async (target: string, nickname: string, computer = false) => {
    setError("");
    try {
      if (computer) await addComputer({ data: { token: sessionToken(), code: target, nickname } });
      else await joinTable({ data: { token: sessionToken(), code: target, nickname } });
      saveName(nickname);
      await navigate({ to: "/table/$code", params: { code: target.toLowerCase() } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join");
    }
  };

  const openPrivate = async (nickname: string) => {
    setError("");
    try {
      const made = await createPrivate({ data: { token: sessionToken(), nickname } });
      saveName(nickname);
      await navigate({ to: "/table/$code", params: { code: made.code } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open a table");
    }
  };

  const ask = (next: { code?: string; create?: boolean; computer?: boolean }) => {
    const name = savedName();
    if (name) {
      if (next.create) void openPrivate(name);
      else if (next.code) void go(next.code, name, Boolean(next.computer));
      return;
    }
    setPending(next);
  };

  const tables = view?.tables.length ? view.tables : FALLBACK;

  return (
    <main className="phone">
      <div className="screen-pad">
        <header className="lobby-head">
          <h1 className="screen-title">Lobby</h1>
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
                <button className="join ghost" onClick={() => ask({ code: table.code, computer: true })}>
                  Computer
                </button>
                <button className="join" onClick={() => ask({ code: table.code })}>
                  Join
                </button>
              </div>
            </article>
            <div className="hairline" />
          </div>
        ))}
        <section className="private-block">
          <p className="eyebrow">PRIVATE</p>
          <form
            className="private-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (code.trim()) ask({ code: code.trim() });
            }}
          >
            <input
              className="ghost-input"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Invite code"
              aria-label="Invite code"
              autoCapitalize="none"
            />
            <button className="join" type="submit">
              Join
            </button>
          </form>
          <button className="text-link" type="button" onClick={() => ask({ create: true })}>
            Open a table
          </button>
        </section>
      </div>
      <BottomNav active="lobby" />
      {pending ? (
        <NameDialog
          initial=""
          title="Your name"
          action={pending.create ? "Open" : pending.computer ? "Deal" : "Join"}
          onClose={() => setPending(null)}
          onSubmit={(name) => {
            const next = pending;
            setPending(null);
            if (next.create) void openPrivate(name);
            else if (next.code) void go(next.code, name, Boolean(next.computer));
          }}
        />
      ) : null}
    </main>
  );
}