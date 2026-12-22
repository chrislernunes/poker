import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchHistory, type HistoryView } from "@/lib/poker/api";
import { cardLabel } from "@/lib/poker/engine";
import { fmt, fmtSigned, session } from "@/lib/poker/format";

const EMPTY: HistoryView = { net: 0, hands: 0, winRate: null, biggest: 0, series: [], rows: [] };

export function HistoryScreen() {
  const navigate = useNavigate();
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
    const id = window.setInterval(load, 5000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  const won = view.rows.filter((row) => row.delta > 0);
  const lost = view.rows.filter((row) => row.delta < 0);
  const wonSum = won.reduce((sum, row) => sum + row.delta, 0);
  const lostSum = lost.reduce((sum, row) => sum + Math.abs(row.delta), 0);
  const path = useMemo(() => spark(view.series), [view.series]);

  return (
    <main className="phone replica social">
      <header className="social-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => {
            if (window.history.length > 1) window.history.back();
            else void navigate({ to: "/lobby" });
          }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
            <path d="M15 4l-8 8 8 8" />
          </svg>
        </button>
        <h1>History</h1>
        <button type="button" className="round-btn" aria-label="More" onClick={() => void navigate({ to: "/lobby" })}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="6" cy="12" r="1.4" />
            <circle cx="12" cy="12" r="1.4" />
            <circle cx="18" cy="12" r="1.4" />
          </svg>
        </button>
      </header>
      <div className="social-body">
      <div className="panel stat-row">
        <div>
          <b className={view.net >= 0 ? "up" : "down"}>{fmtSigned(view.net)}</b>
          <span>Net</span>
        </div>
        <div>
          <b>{view.winRate == null ? "—" : `${view.winRate}%`}</b>
          <span>Win rate</span>
        </div>
        <div>
          <b>{view.hands}</b>
          <span>Hands</span>
        </div>
      </div>
      <div className="panel chart-card">
        <div>
          <span>Chips won or lost</span>
          <span>{fmtSigned(view.net)}</span>
        </div>
        <svg viewBox="0 0 320 72" aria-hidden="true">
          <path d={path} fill="none" stroke="#8fd6a8" strokeWidth="2" />
        </svg>
        <div>
          <span>
            Won {won.length} hands, {fmt(wonSum)}
          </span>
          <span>
            Lost {lost.length} hands, {fmt(lostSum)}
          </span>
        </div>
      </div>
      {error ? <p className="flash">{error}</p> : null}
      <span className="section-kicker">Today</span>
      <div className="panel">
        {view.rows.length === 0 ? <p className="empty-note">No hands yet. Play a table and they land here.</p> : null}
        {view.rows.map((row) => (
          <div key={row.id} className="hand-line">
            <span className="mini-pair" aria-label={`${row.hole[0]} ${row.hole[1]}`}>
              <Mini card={row.hole[0]} tilt={-4} />
              <Mini card={row.hole[1]} tilt={4} />
            </span>
            <span>
              <b>{row.room}</b>
              <i>{clock(row.at)}</i>
            </span>
            <em className={row.delta >= 0 ? "up" : "down"}>{fmtSigned(row.delta)}</em>
          </div>
        ))}
      </div>
      </div>
    </main>
  );
}

function Mini({ card, tilt }: { card: string; tilt: number }) {
  let face = { rank: "?", suit: "•", red: false };
  try {
    face = cardLabel(card);
  } catch {
    /* keep placeholder */
  }
  const color = card[1] === "h" ? "#c1202e" : card[1] === "d" ? "#1f55b8" : card[1] === "c" ? "#1b7a3d" : "#111114";
  return (
    <span className="mini-face" style={{ color, transform: `rotate(${tilt}deg)` }}>
      {face.rank}
      <i>{face.suit}</i>
    </span>
  );
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function spark(values: number[]): string {
  const points = values.length > 1 ? values : [0, 0];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  return points
    .map((value, index) => {
      const x = (index / (points.length - 1)) * 320;
      const y = 64 - ((value - min) / span) * 52;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}
