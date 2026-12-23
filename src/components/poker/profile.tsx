import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { fetchLobby } from "@/lib/poker/api";
import { CLOTH_THEMES, CLOTHS } from "@/lib/poker/cloth";
import {
  AVATAR_IDS,
  savedName,
  saveAppearance,
  saveAvatar,
  saveCloth,
  saveFont,
  saveName,
  session,
  tidyName,
  type AvatarId,
  type Cloth,
} from "@/lib/poker/format";
import { Portrait, avatarLabel } from "./avatars";
import { BottomNav, FeltBanner, HandRankings, useLook } from "./ui";

const SHOWN_CLOTHS = CLOTHS.slice(0, 5);

export function ProfileScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allAvatars, setAllAvatars] = useState(false);
  const [allCloths, setAllCloths] = useState(false);
  const [hands, setHands] = useState(false);

  useEffect(() => {
    setName(savedName());
  }, []);

  const save = async (raw = name) => {
    const clean = tidyName(raw);
    if (!clean) {
      setError("Use 2–14 letters");
      setName(savedName());
      return;
    }
    setBusy(true);
    setError("");
    saveName(clean);
    setName(clean);
    try {
      const next = await fetchLobby({ data: { ...session(), nickname: clean } });
      if (next.nickname) {
        saveName(next.nickname);
        setName(next.nickname);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const avatars = visible(AVATAR_IDS, look.avatar, 5);
  const cloths = visible(SHOWN_CLOTHS, look.cloth, 5);

  return (
    <main className="phone replica profile-screen" data-font={look.font} data-appearance={look.appearance}>
      <div className="id-card">
        <FeltBanner height={64} />
        <span className="id-face">
          <button type="button" className="cam-plus" aria-label="Change profile picture" onClick={() => setAllAvatars(true)}>
            <span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.5" aria-hidden="true">
                <path d="M12 4v16M4 12h16" />
              </svg>
            </span>
          </button>
          <Portrait id={look.avatar} size={72} />
        </span>
        <div className="id-name">
          <input
            ref={nameRef}
            aria-label="Username"
            value={name}
            maxLength={14}
            autoComplete="nickname"
            disabled={busy}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            onBlur={() => void save()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
          />
          <button type="button" className="pencil" aria-label="Edit username" onClick={() => nameRef.current?.focus()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.7" aria-hidden="true">
              <path d="M4 20h4l10-10-4-4L4 16z" />
              <path d="M13 7l4 4" />
            </svg>
          </button>
        </div>
      </div>
      {error ? <p className="flash">{error}</p> : null}
      <div className="replica-body">
        <section className="field">
          <span className="field-label">Avatar</span>
          <div className="glass avatar-row">
            {avatars.map((id) => (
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
            {cloths.map((id) => (
              <button
                key={id}
                type="button"
                className={look.cloth === id ? "cloth-dot on" : "cloth-dot"}
                style={{ background: CLOTH_THEMES[id].swatch }}
                aria-label={`${CLOTH_THEMES[id].label} table`}
                onClick={() => saveCloth(id)}
              />
            ))}
            <button type="button" className="more-avatars" aria-label="See all 8 table colours" onClick={() => setAllCloths(true)}>
              +3
            </button>
          </div>
        </section>
        <section className="field">
          <span className="field-label">Font style</span>
          <div className="glass seg" role="group" aria-label="Font style">
            <Seg pressed={look.font === "classic"} family="'Cormorant Garamond', serif" onClick={() => saveFont("classic")}>
              Classic
            </Seg>
            <Seg pressed={look.font === "modern"} family="Inter, sans-serif" onClick={() => saveFont("modern")}>
              Modern
            </Seg>
            <Seg pressed={look.font === "royal"} family="'Cinzel', serif" onClick={() => saveFont("royal")}>
              Royal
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
        <button type="button" className="glass link-row" onClick={() => setHands(true)}>
          <span>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6.5l8-2 3.5 14-8 2zM12 4l9 2.5-3.5 13.5-2.7-.7" />
            </svg>
            Poker Hands
          </span>
          <Caret />
        </button>
        <button type="button" className="glass link-row" onClick={() => void navigate({ to: "/history" })}>
          <span>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="12" r="8" />
              <path d="M12 8v5l3 2" />
            </svg>
            History
          </span>
          <Caret />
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
      {allCloths ? (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Table colour" onClick={() => setAllCloths(false)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Table colour</h2>
              <button type="button" onClick={() => setAllCloths(false)} aria-label="Close">
                ×
              </button>
            </header>
            <div className="cloth-grid">
              {CLOTHS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={look.cloth === id ? "cloth-cell on" : "cloth-cell"}
                  onClick={() => {
                    saveCloth(id);
                    setAllCloths(false);
                  }}
                >
                  <i style={{ background: CLOTH_THEMES[id].swatch }} />
                  <span>{CLOTH_THEMES[id].label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {hands ? <HandRankings onClose={() => setHands(false)} /> : null}
    </main>
  );
}

function visible<T extends string>(ids: readonly T[], current: T, count: number): T[] {
  const first = ids.slice(0, count);
  if (first.includes(current)) return [...first];
  return [...first.slice(0, count - 1), current];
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

function Caret() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#cfcbc2" strokeWidth="1.5" aria-hidden="true">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
