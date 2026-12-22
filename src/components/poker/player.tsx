import { useNavigate } from "@tanstack/react-router";
import { friendById } from "@/lib/poker/social";
import { Portrait } from "./avatars";

const STATS: Record<string, [string, string][]> = {
  marcus: [
    ["1,248", "Hands played"],
    ["54%", "Win rate"],
    ["+18,500", "Net chips"],
    ["12,000", "Biggest pot"],
    ["Full house", "Best hand"],
    ["212", "Showdowns won"],
  ],
};

export function PlayerScreen({ id }: { id: string }) {
  const navigate = useNavigate();
  const friend = friendById(id);
  const stats =
    STATS[id] ??
    [
      ["320", "Hands played"],
      ["51%", "Win rate"],
      ["+2,400", "Net chips"],
      ["4,800", "Biggest pot"],
      ["Two pair", "Best hand"],
      ["40", "Showdowns won"],
    ];

  if (!friend) {
    return (
      <main className="phone replica social">
        <p className="empty-note">Player not found</p>
      </main>
    );
  }

  return (
    <main className="phone replica social">
      <header className="social-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => window.history.back()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
            <path d="M15 4l-8 8 8 8" />
          </svg>
        </button>
        <h1>Profile</h1>
        <span className="round-btn ghost" />
      </header>
      <div className="player-hero">
        <Portrait id={friend.avatar} size={96} />
        <strong>{friend.name}</strong>
        <em>{friend.online ? "Online" : "Away"}</em>
        <button type="button" className="pill-btn" onClick={() => void navigate({ to: "/chat/$id", params: { id: friend.id } })}>
          Message
        </button>
      </div>
      <span className="section-kicker">Player stats</span>
      <div className="stat-grid">
        {stats.map(([value, label]) => (
          <div key={label}>
            <b>{value}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
