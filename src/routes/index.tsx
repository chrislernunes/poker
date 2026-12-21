import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChipLogo } from "@/components/poker/ui";

export const Route = createFileRoute("/")({ component: Splash });

function Splash() {
  const navigate = useNavigate();
  useEffect(() => {
    const id = window.setTimeout(() => {
      void navigate({ to: "/lobby" });
    }, 2200);
    return () => window.clearTimeout(id);
  }, [navigate]);

  return (
    <main className="splash">
      <div className="splash-mark">
        <ChipLogo />
        <h1 className="wordmark">POKER</h1>
        <div className="gold-rule" />
        <p className="tagline">PLAY WITH POISE</p>
      </div>
      <div className="loader">
        <div className="load-track">
          <div className="load-fill" />
        </div>
        <p className="load-label">LOADING</p>
      </div>
    </main>
  );
}
