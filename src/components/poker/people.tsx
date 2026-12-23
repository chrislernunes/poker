import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { findPlayer } from "@/lib/poker/api";
import { AVATAR_IDS, savedName, session, type AvatarId } from "@/lib/poker/format";
import { friends, groups, loadSocial, requestPlayer, requests, type Friend, type Group } from "@/lib/poker/social";
import { Portrait } from "./avatars";
import { BottomNav, useLook } from "./ui";

export function PeopleScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const [tab, setTab] = useState<"friends" | "groups">("friends");
  const [list, setList] = useState<Friend[]>([]);
  const [rooms, setRooms] = useState<Group[]>([]);
  const [sent, setSent] = useState<Friend[]>([]);
  const [sheet, setSheet] = useState<null | "add" | "share" | "requests">(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    loadSocial();
    setList(friends());
    setRooms(groups());
    setSent(requests());
  };

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("poker-social", onChange);
    const params = new URLSearchParams(window.location.search);
    const add = params.get("add");
    if (add) {
      setSheet("add");
      setName(add);
    }
    return () => window.removeEventListener("poker-social", onChange);
  }, []);

  const shareLink = `${window.location.origin}/people?add=${encodeURIComponent(savedName() || "player")}`;

  return (
    <main className="phone replica social" data-font={look.font} data-appearance={look.appearance}>
      <header className="social-head">
        <span className="you-dot">
          <Portrait id={look.avatar} size={48} />
          <i />
        </span>
        <h1>People</h1>
        <button
          type="button"
          className="round-btn"
          aria-label="Add"
          onClick={() => {
            if (tab === "groups") void navigate({ to: "/create-group" });
            else setSheet("add");
          }}
        >
          <Plus />
        </button>
      </header>
      <div className="social-body">
      <div className="seg-line" role="tablist">
        <button type="button" aria-pressed={tab === "friends"} onClick={() => setTab("friends")}>
          FRIENDS
        </button>
        <button type="button" aria-pressed={tab === "groups"} onClick={() => setTab("groups")}>
          GROUPS
        </button>
      </div>
      {tab === "friends" ? (
        <>
          <div className="panel">
            <button type="button" onClick={() => setSheet("add")}>
              <span className="icon-bubble">
                <Plus />
              </span>
              <span>Add friend by username</span>
            </button>
            <button type="button" onClick={() => setSheet("share")}>
              <span className="icon-bubble">
                <LinkIcon />
              </span>
              <span>Share friend link</span>
            </button>
            <button type="button" onClick={() => setSheet("requests")}>
              <span className="icon-bubble">
                <Plus />
              </span>
              <span>Friend requests{sent.length ? ` (${sent.length})` : ""}</span>
            </button>
          </div>
          <span className="section-kicker">FRIENDS ({list.length})</span>
          <div className="panel">
            {list.map((friend) => (
              <button key={friend.id} type="button" onClick={() => void navigate({ to: "/chat/$id", params: { id: friend.id } })}>
                <Portrait id={friend.avatar} size={40} />
                <span>
                  {friend.name}
                  {friend.online ? <i>Online</i> : null}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="panel">
            <button type="button" onClick={() => void navigate({ to: "/create-group" })}>
              <span className="icon-bubble">
                <Plus />
              </span>
              <span>Create group</span>
            </button>
          </div>
          <span className="section-kicker">GROUPS ({rooms.length})</span>
          <div className="panel">
            {rooms.map((group) => (
              <button key={group.id} type="button" onClick={() => void navigate({ to: "/group/$id", params: { id: group.id } })}>
                <span className="group-mark" style={{ background: group.color }}>
                  {group.name.slice(0, 1)}
                </span>
                <span>
                  {group.name}
                  <i>{group.about}</i>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      </div>
      <BottomNav active="people" />
      {sheet === "add" ? (
        <div className="sheet" onClick={() => setSheet(null)}>
          <form
            className="sheet-card"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              const clean = name.trim();
              if (clean.length < 2) {
                setNote("Use 2–14 letters");
                return;
              }
              setBusy(true);
              void findPlayer({ data: { ...session(), name: clean } })
                .then((found) => {
                  if (!found.ok) {
                    setNote(found.reason === "self" ? "That's your username" : "No player with that username");
                    return;
                  }
                  const status = requestPlayer({ id: found.id, name: found.nickname, avatar: portraitFor(found.id) });
                  setName("");
                  setSheet(null);
                  setNote(
                    status === "sent"
                      ? `Request sent to ${found.nickname}`
                      : status === "friends"
                        ? `${found.nickname} is already a friend`
                        : `Request already sent to ${found.nickname}`,
                  );
                  refresh();
                })
                .catch((err: unknown) => {
                  setNote(err instanceof Error && err.message ? err.message : "Could not look up that player");
                })
                .finally(() => setBusy(false));
            }}
          >
            <header>
              <h2>Add friend</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Close">
                ×
              </button>
            </header>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Username" autoFocus disabled={busy} />
            <button type="submit" className="cream-btn" disabled={busy}>
              {busy ? "Looking up…" : "Send request"}
            </button>
          </form>
        </div>
      ) : null}
      {sheet === "share" ? (
        <div className="sheet" onClick={() => setSheet(null)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Share link</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Close">
                ×
              </button>
            </header>
            <p className="share-link">{shareLink}</p>
            <button
              type="button"
              className="cream-btn"
              onClick={() => {
                void navigator.clipboard?.writeText(shareLink);
                setNote("Link copied");
                setSheet(null);
              }}
            >
              Copy link
            </button>
          </div>
        </div>
      ) : null}
      {sheet === "requests" ? (
        <div className="sheet" onClick={() => setSheet(null)}>
          <div className="sheet-card" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Sent requests</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label="Close">
                ×
              </button>
            </header>
            {sent.length === 0 ? <p className="empty-note">No requests sent</p> : null}
            <div className="panel">
              {sent.map((friend) => (
                <div key={friend.id} className="member">
                  <Portrait id={friend.avatar} size={40} />
                  <span>
                    {friend.name}
                    <i>Pending</i>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {note ? <p className="toast">{note}</p> : null}
    </main>
  );
}

function portraitFor(id: string): AvatarId {
  let n = 0;
  for (let i = 0; i < id.length; i++) n = (n + id.charCodeAt(i) * (i + 1)) % AVATAR_IDS.length;
  return AVATAR_IDS[n] ?? "arjun";
}

function Plus() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M10 14a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 10a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
    </svg>
  );
}
