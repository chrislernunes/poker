import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Splash });

function Splash() {
  const navigate = useNavigate();
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 390, window.innerHeight / 844));
    fit();
    window.addEventListener("resize", fit);
    const id = window.setTimeout(() => {
      void navigate({ to: "/lobby" });
    }, 2600);
    return () => {
      window.removeEventListener("resize", fit);
      window.clearTimeout(id);
    };
  }, [navigate]);

  return (
    <main className="load-fit">
      <div className="load-stage" style={{ transform: `scale(${scale})` }}>
        <div className="load-card left" />
        <div className="load-card right" />
        <div className="load-chip">
          <svg viewBox="0 0 200 200" width="176" height="176" aria-hidden="true">
            <circle cx="100" cy="100" r="97" fill="#e7e7ea" />
            <circle cx="100" cy="100" r="97" fill="none" stroke="#c8c8cc" strokeWidth="1.5" />
            <g>
              {Array.from({ length: 8 }, (_, i) => (
                <rect
                  key={i}
                  x="86"
                  y="8"
                  width="28"
                  height="34"
                  rx="3"
                  fill="#1a1a1c"
                  transform={`rotate(${i * 45} 100 100)`}
                />
              ))}
            </g>
            <circle cx="100" cy="100" r="74" fill="#e7e7ea" />
            <circle cx="100" cy="100" r="68" fill="#111113" />
            <circle cx="100" cy="100" r="62" fill="none" stroke="#c4b48a" strokeWidth="1.4" />
            <circle cx="100" cy="100" r="55" fill="none" stroke="#c4b48a" strokeWidth="1.2" strokeDasharray="1.2 5.4" />
            <path
              fill="#f4efe4"
              d="M100 46c-6 16-24 26-24 44 0 14 10 22 22 23-1 6-6 12-12 16h9l5-9 5 9h9c-6-4-11-10-12-16 12-1 22-9 22-23 0-18-18-28-24-44z"
            />
          </svg>
        </div>
        <div className="load-word">POKER</div>
        <div className="load-suits">
          <span />
          <b>♠</b>
          <b className="red">♥</b>
          <b>♣</b>
          <b className="red">♦</b>
          <span />
        </div>
        <div className="load-poise">Play with poise</div>
        <div className="deck-track">
          <div className="deck-bar" />
        </div>
        <div className="load-status">Shuffling the deck...</div>
      </div>
    </main>
  );
}
