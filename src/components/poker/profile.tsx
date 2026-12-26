import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { deleteAccount, fetchLobby } from "@/lib/poker/api";
import {
  AVATAR_IDS,
  clearLocalPlayer,
  savedName,
  saveAppearance,
  saveAvatar,
  saveName,
  session,
  tidyName,
} from "@/lib/poker/format";
import { Portrait, avatarLabel } from "./avatars";
import { BottomNav, FeltBanner, HandRankings, useLook } from "./ui";

export function ProfileScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [allAvatars, setAllAvatars] = useState(false);
  const [hands, setHands] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <main className="phone replica profile-screen" data-font="classic" data-appearance={look.appearance}>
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
          <span className="name-slot">
            <span className="id-sizer">{name || "Name"}</span>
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
          </span>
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
            <button type="button" className="more-avatars" aria-label="See all avatars" onClick={() => setAllAvatars(true)}>
              All
            </button>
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
        <button type="button" className="danger-btn" onClick={() => setConfirmDelete(true)}>
          Delete account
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
      {hands ? <HandRankings onClose={() => setHands(false)} /> : null}
      {confirmDelete ? (
        <div className="sheet" onClick={() => { if (!deleting) setConfirmDelete(false); }}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Delete account</h2>
              <button type="button" onClick={() => setConfirmDelete(false)} aria-label="Close">
                ×
              </button>
            </header>
            <p className="empty-note">This removes your name, chips, and friends. It cannot be undone.</p>
            <button
              type="button"
              className="danger-btn"
              disabled={deleting}
              onClick={() => {
                setDeleting(true);
                void deleteAccount({ data: session() })
                  .then(() => {
                    clearLocalPlayer();
                    window.location.assign("/");
                  })
                  .catch((err: unknown) => {
                    setDeleting(false);
                    setError(err instanceof Error ? err.message : "Could not delete the account");
                    setConfirmDelete(false);
                  });
              }}
            >
              {deleting ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </div>
      ) : null}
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
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}>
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
