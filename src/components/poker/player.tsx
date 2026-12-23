import { useNavigate } from "@tanstack/react-router";
import { friendById } from "@/lib/poker/social";
import { Portrait } from "./avatars";
import { FeltBanner } from "./ui";

const STATS: Record<string, [string, string, boolean?][]> = {
  marcus: [
    ["1,248", "Hands played"],
    ["54%", "Win rate"],
    ["+18,500", "Net chips", true],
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
      ["+2,400", "Net chips", true],
      ["4,800", "Biggest pot"],
      ["Two pair", "Best hand"],
      ["40", "Showdowns won"],
    ];

  if (!friend) {
    return (
      <main className="phone replica social">
        <p className="empty-note">Player not found</p>
        <button type="button" className="pill-btn" onClick={() => void navigate({ to: "/people" })}>
          Back
        </button>
      </main>
    );
  }

  return (
    <main className="phone replica social player-screen">
      <header className="social-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => window.history.back()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
            <path d="M15 4l-8 8 8 8" />
          </svg>
        </button>
        <h1>Profile</h1>
        <span className="head-spacer" />
      </header>
      <div className="id-card player-card">
        <div className="banner-tall">
          <FeltBanner height={144} />
        </div>
        <span className="id-face big">
          <Portrait id={friend.avatar} size={104} />
        </span>
        <strong>{friend.name}</strong>
        <em>{friend.online ? "Online" : "Away"}</em>
      </div>
      <span className="section-kicker stats-kicker">Player stats</span>
      <div className="stat-grid">
        {stats.map(([value, label, up]) => (
          <div key={label}>
            <b className={up ? "up" : ""}>{value}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </main>
  );
}
