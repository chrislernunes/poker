import { Link } from "@tanstack/react-router";
import { cardLabel } from "@/lib/poker/engine";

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

export function PlayingCard({ card, mini = false }: { card?: string | null; mini?: boolean }) {
  if (!card) return <div className={`card empty${mini ? " mini" : ""}`} />;
  const face = cardLabel(card);
  return (
    <div className={`card flip${face.red ? " red" : ""}${mini ? " mini" : ""}`}>
      <span className="rank">{face.rank}</span>
      <span className="suit">{face.suit}</span>
    </div>
  );
}

export function BottomNav({ active }: { active: "lobby" | "history" }) {
  return (
    <nav className="nav" aria-label="Primary">
      <Link to="/lobby" className={active === "lobby" ? "on" : ""}>
        LOBBY
      </Link>
      <Link to="/history" className={active === "history" ? "on" : ""}>
        HISTORY
      </Link>
    </nav>
  );
}

export function NameDialog({
  initial,
  title,
  action,
  onClose,
  onSubmit,
}: {
  initial: string;
  title: string;
  action: string;
  onClose: () => void;
  onSubmit: (name: string) => void;
}) {
  return (
    <div className="name-gate" role="dialog" aria-modal="true" aria-labelledby="name-title">
      <form
        className="name-card"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          onSubmit(String(data.get("name") ?? ""));
        }}
      >
        <h2 id="name-title">{title}</h2>
        <div className="gold-rule" />
        <input name="name" defaultValue={initial} placeholder="Your name" autoFocus maxLength={14} />
        <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
          <button type="button" className="pill" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="pill solid">
            {action}
          </button>
        </div>
      </form>
    </div>
  );
}
