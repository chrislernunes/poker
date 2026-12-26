import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby, joinComputer, type LobbyView } from "@/lib/poker/api";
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
  const [pending, setPending] = useState<null | { code: string; opponents: number }>(null);
  const [pick, setPick] = useState<null | { code: string }>(null);
  const [count, setCount] = useState(1);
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

  const go = async (target: string, nickname: string, opponents: number) => {
    const clean = tidyName(nickname);
    if (!clean) {
      setNameError("Use 2–14 letters");
      setPending({ code: target, opponents });
      return;
    }
    setNameError("");
    setError("");
    setJoining(true);
    try {
      const { code } = await joinComputer({ data: { ...session(), city: target, nickname: clean, opponents } });
      saveName(clean);
      setPending(null);
      setPick(null);
      await navigate({ to: "/table/$code", params: { code } });
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Could not join");
      setPending({ code: target, opponents });
    } finally {
      setJoining(false);
    }
  };

  const ask = (code: string) => {
    setNameError("");
    setCount(1);
    setPick({ code });
  };

  const choose = (opponents: number) => {
    const city = pick?.code;
    if (!city) return;
    const name = savedName();
    if (!name) {
      setPending({ code: city, opponents });
      return;
    }
    setPick(null);
    void go(city, name, opponents);
  };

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
          const seats = "Vs computer";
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
      {pick && !pending ? (
        <div className="sheet" onClick={() => { if (!joining) setPick(null); }}>
          <div className="sheet-card opp-sheet" onClick={(event) => event.stopPropagation()}>
            <header>
              <div>
                <h2>Opponents</h2>
                <p>{CITIES.find((city) => city.code === pick.code)?.name} · {fmt(CITIES.find((city) => city.code === pick.code)?.sb ?? 0)} / {fmt(CITIES.find((city) => city.code === pick.code)?.bb ?? 0)}</p>
              </div>
              <button type="button" onClick={() => setPick(null)} aria-label="Close">
                ×
              </button>
            </header>
            <div className="opp-pips">
              {Array.from({ length: Math.max(1, (CITIES.find((city) => city.code === pick.code)?.max ?? 2) - 1) }, (_, index) => index + 1).map((n) => (
                <button key={n} type="button" className={n === count ? "on" : ""} aria-pressed={n === count} onClick={() => setCount(n)}>
                  {n}
                </button>
              ))}
            </div>
            <button type="button" className="join-gold" disabled={joining} onClick={() => choose(count)}>
              {joining ? "Joining" : "Join table"}
            </button>
          </div>
        </div>
      ) : null}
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
            void go(pending.code, value, pending.opponents);
          }}
        />
      ) : null}
    </main>
  );
}
