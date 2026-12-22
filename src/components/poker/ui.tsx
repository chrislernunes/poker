import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { cardLabel } from "@/lib/poker/engine";
import {
  savedAppearance,
  savedAvatar,
  savedCloth,
  savedFont,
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
        font: savedFont(),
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

export function BottomNav({ active }: { active: "lobby" | "people" | "profile" }) {
  return (
    <nav className="nav" aria-label="Primary">
      <Link to="/lobby" className={active === "lobby" ? "on" : ""}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <rect x="3" y="6" width="18" height="12" rx="6" />
          <path d="M9 12h6" />
        </svg>
        Lobby
      </Link>
      <Link to="/people" className={active === "people" ? "on" : ""}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="9" cy="8" r="3" />
          <circle cx="16" cy="9" r="2.4" />
          <path d="M3 20c1-4 4-6 6-6s5 2 6 6" />
          <path d="M15 14c2 0 4 1.2 5 4" />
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

const RANKINGS: { name: string; cards: { card: string; muted?: boolean }[] }[] = [
  { name: "Royal Flush", cards: ["Ad", "Kd", "Qd", "Jd", "Td"].map((card) => ({ card })) },
  { name: "Straight\nFlush", cards: ["Js", "Ts", "9s", "8s", "7s"].map((card) => ({ card })) },
  {
    name: "Four of a Kind",
    cards: [
      { card: "9h" },
      { card: "9c" },
      { card: "9d" },
      { card: "9s" },
      { card: "Kh", muted: true },
    ],
  },
  { name: "Full House", cards: ["Ah", "Ac", "Ad", "3s", "3h"].map((card) => ({ card })) },
  { name: "Flush", cards: ["Kc", "Tc", "8c", "7c", "5c"].map((card) => ({ card })) },
  { name: "Straight", cards: ["Th", "9c", "8d", "7s", "6h"].map((card) => ({ card })) },
  {
    name: "Three of a\nKind",
    cards: [
      { card: "7h" },
      { card: "7d" },
      { card: "7c" },
      { card: "Qs", muted: true },
      { card: "3h", muted: true },
    ],
  },
  {
    name: "Two\nPair",
    cards: [
      { card: "Jh" },
      { card: "Jc" },
      { card: "5d" },
      { card: "5s" },
      { card: "7h", muted: true },
    ],
  },
  {
    name: "Pair",
    cards: [
      { card: "Ah" },
      { card: "Ac" },
      { card: "Kd", muted: true },
      { card: "Js", muted: true },
      { card: "7h", muted: true },
    ],
  },
  {
    name: "High\nCard",
    cards: [
      { card: "Kh" },
      { card: "Qd", muted: true },
      { card: "8c", muted: true },
      { card: "7h", muted: true },
      { card: "2s", muted: true },
    ],
  },
];

export function HandRankings({ onClose }: { onClose: () => void }) {
  return (
    <div className="rank-gate" role="dialog" aria-modal="true" aria-labelledby="rank-title" onClick={onClose}>
      <div className="rank-sheet" onClick={(event) => event.stopPropagation()}>
        <header className="rank-head">
          <div>
            <h2 id="rank-title">Hand Rankings</h2>
            <div className="rule-short" />
          </div>
          <button type="button" className="rank-x" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        <p className="rank-end">▲ BEST</p>
        {RANKINGS.map((row, index) => (
          <div key={row.name}>
            <div className="rank-row">
              <span className="rank-no">{index + 1}</span>
              <span className="rank-name">{row.name}</span>
              <span className="rank-cards">
                {row.cards.map((c) => (
                  <PlayingCard key={`${c.card}-${c.muted ? "m" : "f"}`} size="mini" card={c.card} muted={c.muted} />
                ))}
              </span>
            </div>
            <div className="hairline" />
          </div>
        ))}
        <p className="rank-end weak">▼ WEAKEST</p>
      </div>
    </div>
  );
}
