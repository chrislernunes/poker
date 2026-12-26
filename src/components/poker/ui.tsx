import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { cardLabel } from "@/lib/poker/engine";
import {
  savedAppearance,
  savedAvatar,
  savedCloth,
  type Appearance,
  type AvatarId,
  type Cloth,
  type FontStyle,
} from "@/lib/poker/format";

export function useLook(): { cloth: Cloth; font: FontStyle; appearance: Appearance; avatar: AvatarId } {
  const [look, setLook] = useState<{ cloth: Cloth; font: FontStyle; appearance: Appearance; avatar: AvatarId }>({
    cloth: "oxblood",
    font: "classic",
    appearance: "dark",
    avatar: "arjun",
  });
  useEffect(() => {
    const read = () =>
      setLook({
        cloth: savedCloth(),
        font: "classic",
        appearance: savedAppearance(),
        avatar: savedAvatar(),
      });
    read();
    window.addEventListener("poker-look", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("poker-look", read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return look;
}

export function ChipLogo({ size = 112 }: { size?: number }) {
  const slots = Array.from({ length: 8 }, (_, i) => i);
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill="#d7c4a0" />
      {slots.map((i) => (
        <rect
          key={i}
          x="53"
          y="6"
          width="14"
          height="18"
          rx="2"
          fill="#14110e"
          transform={`rotate(${i * 45} 60 60)`}
        />
      ))}
      <circle cx="60" cy="60" r="40" fill="#e7d7b6" />
      <circle cx="60" cy="60" r="34" fill="#f1e6cf" />
      <path
        fill="#2a2118"
        d="M60 34c2 10 16 18 16 30 0 9-7 15-16 15s-16-6-16-15c0-12 14-20 16-30z"
      />
      <path fill="#2a2118" d="M54 78h12l2 8H52z" />
    </svg>
  );
}

export function PlayingCard({
  card,
  size = "hero",
  muted = false,
  back = false,
  rotate = 0,
}: {
  card?: string | null;
  size?: "hero" | "board" | "hole" | "mini";
  muted?: boolean;
  back?: boolean;
  rotate?: number;
}) {
  const turn = rotate ? `rotate(${rotate}deg)` : undefined;
  if (back || !card) {
    return <div className={`pcard back ${size}`} style={{ transform: turn }} />;
  }
  let face: { rank: string; suit: string };
  try {
    face = cardLabel(card);
  } catch {
    return <div className={`pcard back ${size}`} style={{ transform: turn }} />;
  }
  const tone = card[1] === "h" ? "hearts" : card[1] === "d" ? "diamonds" : card[1] === "c" ? "clubs" : "spades";
  return (
    <div className={`pcard face ${tone} ${size}${muted ? " muted" : ""}`} style={{ transform: turn }}>
      <b>{face.rank}</b>
      <span>{face.suit}</span>
    </div>
  );
}

export function FeltBanner({ height = 64 }: { height?: number }) {
  const shades = ["#2d2d2f", "#262628", "#353537", "#1f1f21", "#3d3d40"];
  const polys: { key: string; points: string; fill: string }[] = [];
  const w = 44;
  const h = 36;
  for (let row = 0; row < 5; row++) {
    for (let col = -1; col < 11; col++) {
      const x = col * w;
      const y = row * h;
      const a = shades[(col + row * 2 + 8) % shades.length]!;
      const b = shades[(col + row * 3 + 5) % shades.length]!;
      polys.push({
        key: `${row}-${col}-d`,
        points: `${x},${y} ${x + w},${y} ${x + w / 2},${y + h}`,
        fill: a,
      });
      polys.push({
        key: `${row}-${col}-u`,
        points: `${x + w / 2},${y + h} ${x + w},${y} ${x + w * 1.5},${y + h}`,
        fill: b,
      });
    }
  }
  return (
    <svg className="felt-banner" width="100%" height={height} viewBox="0 0 350 144" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {polys.map((poly) => (
        <polygon key={poly.key} points={poly.points} fill={poly.fill} />
      ))}
    </svg>
  );
}

export function BottomNav({ active }: { active: "lobby" | "people" | "profile" }) {
  return (
    <nav className="nav" aria-label="Primary">
      <Link to="/lobby" className={active === "lobby" ? "on" : ""}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M8.5 15.5A6.5 6.5 0 1 1 15.5 8.5M9 2.5v3M2.5 9h3" />
          <circle cx="15" cy="15" r="6.5" />
          <circle cx="15" cy="15" r="2.5" />
          <path d="M15 8.5V11M15 19v2.5M8.5 15H11M19 15h2.5" />
        </svg>
        Lobby
      </Link>
      <Link to="/people" className={active === "people" ? "on" : ""}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 5h16v11H10l-5 4v-4H4z" />
        </svg>
        People
      </Link>
      <Link to="/profile" className={active === "profile" ? "on" : ""}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1-9 15-9 16 0" />
        </svg>
        Profile
      </Link>
    </nav>
  );
}

export function NameDialog({
  initial,
  title,
  action,
  error = "",
  busy = false,
  onClose,
  onSubmit,
}: {
  initial: string;
  title: string;
  action: string;
  error?: string;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <div className="name-gate" onClick={onClose}>
      <form
        className="name-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="name-title"
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onSubmit(name);
        }}
      >
        <h2 id="name-title">{title}</h2>
        <input
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
          autoFocus
          maxLength={14}
          autoComplete="nickname"
          enterKeyHint="done"
          disabled={busy}
        />
        {error ? <p className="name-error">{error}</p> : null}
        <div className="name-actions">
          <button type="button" className="pill" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="pill solid" disabled={busy}>
            {busy ? "…" : action}
          </button>
        </div>
      </form>
    </div>
  );
}

const HANDS: { name: string; detail: string; cards: { card: string; muted?: boolean }[] }[] = [
  { name: "Royal Flush", detail: "A to 10, all one suit", cards: ["Ad", "Kd", "Qd", "Jd", "Td"].map((card) => ({ card })) },
  { name: "Straight Flush", detail: "Five in a row, one suit", cards: ["Js", "Ts", "9s", "8s", "7s"].map((card) => ({ card })) },
  {
    name: "Four of a Kind",
    detail: "Four of the same rank",
    cards: [{ card: "9h" }, { card: "9c" }, { card: "9d" }, { card: "9s" }, { card: "Kh", muted: true }],
  },
  { name: "Full House", detail: "Three of a kind and a pair", cards: ["Ah", "Ac", "Ad", "3s", "3h"].map((card) => ({ card })) },
  { name: "Flush", detail: "Five of one suit", cards: ["Kc", "Tc", "8c", "7c", "5c"].map((card) => ({ card })) },
  { name: "Straight", detail: "Five in a row, any suit", cards: ["Th", "9c", "8d", "7s", "6h"].map((card) => ({ card })) },
  {
    name: "Three of a Kind",
    detail: "Three of the same rank",
    cards: [{ card: "7h" }, { card: "7d" }, { card: "7c" }, { card: "Qs", muted: true }, { card: "3h", muted: true }],
  },
  {
    name: "Two Pair",
    detail: "Two different pairs",
    cards: [{ card: "Jh" }, { card: "Jc" }, { card: "5d" }, { card: "5s" }, { card: "7h", muted: true }],
  },
  {
    name: "Pair",
    detail: "Two of the same rank",
    cards: [{ card: "Ah" }, { card: "Ac" }, { card: "Kd", muted: true }, { card: "Js", muted: true }, { card: "7h", muted: true }],
  },
  {
    name: "High Card",
    detail: "Highest card wins",
    cards: [{ card: "Kh" }, { card: "Qd", muted: true }, { card: "8c", muted: true }, { card: "7h", muted: true }, { card: "2s", muted: true }],
  },
];

export function HandRankings({ onClose }: { onClose: () => void }) {
  return (
    <div className="rank-gate" role="dialog" aria-modal="true" aria-labelledby="rank-title">
      <div className="rank-sheet hands">
        <header className="hands-head">
          <button type="button" className="rank-back" onClick={onClose} aria-label="Back">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5L8 12l7 7" />
            </svg>
          </button>
          <h2 id="rank-title">Hand Rankings</h2>
        </header>
        <p className="hands-note">Strongest first. Faded cards don't count.</p>
        <div className="hands-list">
          {HANDS.map((row, index) => (
            <article key={row.name} className={index === 0 ? "hands-row lead" : "hands-row"}>
              <span className="hands-no">{index + 1}</span>
              <div className="hands-copy">
                <b>{row.name}</b>
                <span>{row.detail}</span>
              </div>
              <span className="rank-cards">
                {row.cards.map((c) => (
                  <PlayingCard key={`${row.name}-${c.card}-${c.muted ? "m" : "f"}`} size="mini" card={c.card} muted={c.muted} />
                ))}
              </span>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
