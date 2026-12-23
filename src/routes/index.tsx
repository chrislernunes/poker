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
          <svg width="180" height="180" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="98" fill="#e3c98f" />
            <circle cx="100" cy="100" r="85" fill="none" stroke="#14100b" strokeWidth="22" strokeDasharray="24 42.8" strokeDashoffset="12" />
            <circle cx="100" cy="100" r="70" fill="#0b0b0a" />
            <circle cx="100" cy="100" r="63" fill="none" stroke="#e3c98f" strokeWidth="1.5" />
            <circle cx="100" cy="100" r="56" fill="none" stroke="#e3c98f" strokeWidth="3" strokeDasharray="1 8" />
            <path d="M100 58C92 76 68 88 68 108c0 18 20 24 29 12l-7 22h20l-7-22c9 12 29 6 29-12 0-20-24-32-32-50z" fill="#e3c98f" />
          </svg>
        </div>
        <div className="load-word">POKER</div>
        <div className="load-suits">
          <span />
          ♠ ♥ ♣ ♦
          <span />
        </div>
        <div className="load-poise">Play with poise</div>
        <div className="deck-track">
          <div className="deck-bar" />
        </div>
        <div className="load-status">Shuffling the deck…</div>
      </div>
    </main>
  );
}
