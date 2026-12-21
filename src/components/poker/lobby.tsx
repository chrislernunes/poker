import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { createPrivate, fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { fmt, savedName, saveName, sessionToken } from "@/lib/poker/format";
import { BottomNav, NameDialog } from "./ui";

const FALLBACK: LobbyView["tables"] = [
  { code: "high-rollers", name: "High Rollers", sb: 500, bb: 1000, buyIn: 100000, seated: 0, max: 9 },
  { code: "night-owls", name: "Night Owls", sb: 50, bb: 100, buyIn: 2000, seated: 0, max: 9 },
  { code: "quick-fold", name: "Quick Fold", sb: 25, bb: 50, buyIn: 1000, seated: 0, max: 6 },
  { code: "the-regulars", name: "The Regulars", sb: 10, bb: 20, buyIn: 400, seated: 0, max: 9 },
  { code: "beginners", name: "Beginners", sb: 5, bb: 10, buyIn: 200, seated: 0, max: 6 },
];

export function LobbyScreen() {
  const navigate = useNavigate();
  const [view, setView] = useState<LobbyView | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<null | { code?: string; create?: boolean }>(null);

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

  const ask = (next: { code?: string; create?: boolean }) => {
    const name = savedName();
    if (name) {
      if (next.create) void openPrivate(name);
      else if (next.code) void go(next.code, name);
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
            <p className="chips-value">{view ? fmt(view.bankroll) : "24,500"}</p>
          </div>
        </header>
        <div className="rule-gold" />
        <p className="flash">{error}</p>
        {tables.map((table) => (
          <div key={table.code}>
            <article className="table-row">
              <h2 className="table-name">{table.name}</h2>
              <span className="seat-count">
                {table.seated}/{table.max}
              </span>
              <button className="join" onClick={() => ask({ code: table.code })}>
                Join
              </button>
              <p className="table-meta">
                Blinds {fmt(table.sb)} / {fmt(table.bb)} · Buy-in {fmt(table.buyIn)}
              </p>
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
          action={pending.create ? "Open" : "Join"}
          onClose={() => setPending(null)}
          onSubmit={(name) => {
            const next = pending;
            setPending(null);
            if (next.create) void openPrivate(name);
            else if (next.code) void go(next.code, name);
          }}
        />
      ) : null}
    </main>
  );
}
