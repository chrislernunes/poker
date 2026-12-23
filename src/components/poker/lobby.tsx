import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby, joinTable, type LobbyView } from "@/lib/poker/api";
import { CITIES } from "@/lib/poker/cities";
import { fmt, cachedChips, savedName, saveChips, saveName, session, tidyName } from "@/lib/poker/format";
import { Portrait } from "./avatars";
import { CityArt } from "./city-art";
import { BottomNav, NameDialog, useLook } from "./ui";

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

  const live = new Map((view?.tables ?? []).map((table) => [table.code, table]));
  const name = view?.nickname || (ready ? savedName() : "");

  return (
    <main className="phone replica" data-font="classic" data-appearance={look.appearance}>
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
      <div className="city-list">
        {error ? <p className="flash">{error}</p> : null}
        {CITIES.map((city) => {
          const row = live.get(city.code);
          const seated = row?.seated ?? 0;
          const max = row?.max ?? city.max;
          const seats = city.practice
            ? "Practice, heads-up"
            : seated > 0
              ? `${seated} of ${max} seated`
              : `${max} seats open`;
          return (
            <article key={city.code} className={city.tall ? "city-card tall" : "city-card"} style={{ background: city.gradient }}>
              <CityArt code={city.code} tall={city.tall} />
              <div className="city-top">
                <div>
                  <h2>{city.name}</h2>
                  <p className="city-tag">{city.tagline}</p>
                </div>
                <p className="city-seats">{seats}</p>
              </div>
              <div className="city-bot">
                <div>
                  <p className="city-blinds">
                    {fmt(city.sb)} / {fmt(city.bb)}
                  </p>
                  <p className="city-buy">Blinds · Buy-in {fmt(city.buyIn)}</p>
                </div>
                <button type="button" className="city-join" aria-label={`${city.cta} ${city.name}`} onClick={() => ask(city.code)}>
                  {city.cta}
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
