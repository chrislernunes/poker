import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchHistory, fetchLobby, type HistoryView } from "@/lib/poker/api";
import { CLOTH_THEMES } from "@/lib/poker/cloth";
import {
  AVATAR_IDS,
  fmt,
  fmtSigned,
  savedName,
  saveAppearance,
  saveAvatar,
  saveCloth,
  saveFont,
  saveName,
  session,
  tidyName,
  whenLabel,
  type Appearance,
  type AvatarId,
  type Cloth,
  type FontStyle,
} from "@/lib/poker/format";
import { Portrait, avatarLabel } from "./avatars";
import { BottomNav, PlayingCard, useLook } from "./ui";

const EMPTY: HistoryView = { net: 0, hands: 0, winRate: null, biggest: 0, series: [], rows: [] };

export function ProfileScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [allAvatars, setAllAvatars] = useState(false);
  const [history, setHistory] = useState(false);
  const [log, setLog] = useState<HistoryView>(EMPTY);
  const [logError, setLogError] = useState("");

  useEffect(() => {
    setName(savedName());
  }, []);

  useEffect(() => {
    if (!history) return;
    let stop = false;
    const load = () => {
      fetchHistory({ data: session() })
        .then((next) => {
          if (stop) return;
          setLog(next);
          setLogError("");
        })
        .catch((err: unknown) => {
          if (!stop) setLogError(err instanceof Error ? err.message : "History unavailable");
        });
    };
    load();
    const id = window.setInterval(load, 4000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [history]);

  const save = async () => {
    const clean = tidyName(name);
    if (!clean) {
      setError("Use 2–14 letters");
      setSaved(false);
      return;
    }
    setBusy(true);
    setError("");
    saveName(clean);
    try {
      const next = await fetchLobby({ data: { ...session(), nickname: clean } });
      if (next.nickname) {
        saveName(next.nickname);
        setName(next.nickname);
      }
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const row = visibleAvatars(look.avatar);

  return (
    <main className="phone replica" data-font={look.font} data-appearance={look.appearance}>
      <header className="profile-head">
        <h1>Profile</h1>
        <button type="button" className="save-link" onClick={() => void save()} disabled={busy}>
          {busy ? "…" : saved ? "Saved" : "Save"}
        </button>
      </header>
      <div className="replica-body">
        <div className="who">
          <Portrait id={look.avatar} size={64} />
          <label className="name-field">
            <span>Username</span>
            <input
              value={name}
              maxLength={14}
              autoComplete="nickname"
              onChange={(event) => {
                setName(event.target.value);
                setSaved(false);
              }}
            />
          </label>
        </div>
        {error ? <p className="flash">{error}</p> : null}
        <section className="field">
          <span className="field-label">Avatar</span>
          <div className="glass avatar-row">
            {row.map((id) => (
              <button
                key={id}
                type="button"
                className={id === look.avatar ? "avatar-pick on" : "avatar-pick"}
                aria-label={avatarLabel(id)}
                onClick={() => saveAvatar(id)}
              >
                <Portrait id={id} size={44} ring={id === look.avatar} />
              </button>
            ))}
            <button type="button" className="more-avatars" aria-label="See all 12 avatars" onClick={() => setAllAvatars(true)}>
              +7
            </button>
          </div>
        </section>
        <section className="field">
          <span className="field-label">Table colour</span>
          <div className="glass swatch-row" role="group" aria-label="Table colour">
            {(Object.keys(CLOTH_THEMES) as Cloth[]).map((id) => (
              <button
                key={id}
                type="button"
                className={look.cloth === id ? "cloth-dot on" : "cloth-dot"}
                style={{ background: CLOTH_THEMES[id].swatch }}
                aria-label={`${CLOTH_THEMES[id].label} table`}
                onClick={() => saveCloth(id)}
              />
            ))}
          </div>
        </section>
        <section className="field">
          <span className="field-label">Font style</span>
          <div className="glass seg" role="group" aria-label="Font style">
            <Seg
              pressed={look.font === "classic"}
              family="'Cormorant Garamond', serif"
              onClick={() => saveFont("classic")}
            >
              Classic
            </Seg>
            <Seg pressed={look.font === "modern"} family="Inter, sans-serif" onClick={() => saveFont("modern")}>
              Modern
            </Seg>
            <Seg
              pressed={look.font === "editorial"}
              family="'Playfair Display', serif"
              onClick={() => saveFont("editorial")}
            >
              Editorial
            </Seg>
          </div>
        </section>
        <section className="field">
          <span className="field-label">Appearance</span>
          <div className="glass seg" role="group" aria-label="Appearance">
            <Seg pressed={look.appearance === "dark"} onClick={() => saveAppearance("dark")}>
              Dark
            </Seg>
            <Seg pressed={look.appearance === "light"} onClick={() => saveAppearance("light")}>
              Light
            </Seg>
          </div>
        </section>
        <button type="button" className="glass history-row" onClick={() => void navigate({ to: "/history" })}>
          <span>History</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      <BottomNav active="profile" />
      {allAvatars ? (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Avatars" onClick={() => setAllAvatars(false)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Avatar</h2>
              <button type="button" onClick={() => setAllAvatars(false)} aria-label="Close">
                ×
              </button>
            </header>
            <div className="avatar-grid">
              {AVATAR_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={id === look.avatar ? "avatar-cell on" : "avatar-cell"}
                  onClick={() => {
                    saveAvatar(id);
                    setAllAvatars(false);
                  }}
                >
                  <Portrait id={id} size={72} />
                  <span>{avatarLabel(id)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      
    </main>
  );
}

function visibleAvatars(current: AvatarId): AvatarId[] {
  const first = AVATAR_IDS.slice(0, 5);
  if (first.includes(current)) return first;
  return [...first.slice(0, 4), current];
}

function Seg({
  pressed,
  family,
  onClick,
  children,
}: {
  pressed: boolean;
  family?: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" aria-pressed={pressed} style={family ? { fontFamily: family } : undefined} onClick={onClick}>
      {children}
    </button>
  );
}

function HistorySheet({ view, error, onClose }: { view: HistoryView; error: string; onClose: () => void }) {
  return (
    <div className="sheet history-sheet" role="dialog" aria-modal="true" aria-label="History">
      <header className="profile-head">
        <button type="button" className="save-link" onClick={onClose}>
          Back
        </button>
        <h1>History</h1>
        <span />
      </header>
      <div className="replica-body">
        <p className="hist-net">{view.net > 0 ? `+${fmt(view.net)}` : view.net < 0 ? `−${fmt(view.net)}` : "0"}</p>
        <div className="hist-stats">
          <div>
            <span>Hands</span>
            <strong>{view.hands}</strong>
          </div>
          <div>
            <span>Win rate</span>
            <strong>{view.winRate == null ? "—" : `${view.winRate}%`}</strong>
          </div>
          <div>
            <span>Biggest</span>
            <strong>{fmt(view.biggest)}</strong>
          </div>
        </div>
        {error ? <p className="flash">{error}</p> : null}
        {view.rows.length === 0 ? <p className="empty-note">No hands yet</p> : null}
        {view.rows.map((row) => (
          <article key={row.id} className="glass hist-row">
            <span className="hist-cards">
              <PlayingCard size="mini" card={row.hole[0]} />
              <PlayingCard size="mini" card={row.hole[1]} />
            </span>
            <span>
              <b>{row.room}</b>
              <i>{whenLabel(row.at)}</i>
            </span>
            <em className={row.delta >= 0 ? "up" : "down"}>{fmtSigned(row.delta)}</em>
          </article>
        ))}
      </div>
    </div>
  );
}
