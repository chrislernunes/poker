import { useEffect, useState } from "react";
import { fetchHistory, type HistoryView } from "@/lib/poker/api";
import { fmt, fmtSigned, session, whenLabel } from "@/lib/poker/format";
import { BottomNav, PlayingCard } from "./ui";

const EMPTY: HistoryView = { net: 0, hands: 0, winRate: null, biggest: 0, series: [], rows: [] };

export function HistoryScreen() {
  const [view, setView] = useState<HistoryView>(EMPTY);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    const load = () => {
      fetchHistory({ data: session() })
        .then((next) => {
          if (stop) return;
          setView(next);
          setError("");
        })
        .catch((err: unknown) => {
          if (!stop) setError(err instanceof Error ? err.message : "History unavailable");
        });
    };
    load();
    const id = window.setInterval(load, 4000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  return (
    <main className="phone">
      <div className="screen-pad">
        <h1 className="screen-title">History</h1>
        <div className="rule-short" />
        <p className="net-label">NET · LAST 7 DAYS</p>
        <div className="net-row">
          <p className="net-value">{view.net > 0 ? `+${fmt(view.net)}` : view.net < 0 ? `−${fmt(view.net)}` : "0"}</p>
          <Spark values={view.series} />
        </div>
        <div className="stats">
          <div>
            <span>Hands</span>
            <strong>{view.hands}</strong>
          </div>
          <div>
            <span>Win rate</span>
            <strong>{view.winRate == null ? "—" : `${view.winRate}%`}</strong>
          </div>
          <div>
            <span>Biggest pot</span>
            <strong>{fmt(view.biggest)}</strong>
          </div>
        </div>
        <div className="hairline" />
        {error ? <p className="flash">{error}</p> : null}
        {view.rows.length === 0 ? <p className="empty-note">No hands yet</p> : null}
        {view.rows.map((row) => (
          <div key={row.id}>
            <article className="hand-row">
              <div className="mini-cards">
                <PlayingCard mini card={row.hole[0]} />
                <PlayingCard mini card={row.hole[1]} />
              </div>
              <div>
                <h2 className="hand-name">{row.room}</h2>
                <p className="hand-when">{whenLabel(row.at)}</p>
              </div>
              <p className={row.delta >= 0 ? "pnl up" : "pnl down"}>{fmtSigned(row.delta)}</p>
            </article>
            <div className="hairline" />
          </div>
        ))}
      </div>
      <BottomNav active="history" />
    </main>
  );
}

function Spark({ values }: { values: number[] }) {
  const points = values.length > 1 ? values : [0, 0];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((value, index) => {
      const x = (index / (points.length - 1)) * 120;
      const y = 36 - ((value - min) / span) * 28;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width="120" height="42" viewBox="0 0 120 42" aria-hidden="true">
      <path d={d} fill="none" stroke="#c6a56a" strokeWidth="1.4" />
    </svg>
  );
}
