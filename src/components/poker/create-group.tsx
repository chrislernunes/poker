import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { createGroup, friends } from "@/lib/poker/social";
import { Portrait } from "./avatars";

const COLORS = ["#43206b", "#6e1424", "#14306b", "#0c4a35", "#b84a0c", "#0d4a50"];

export function CreateGroupScreen() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [openInvite, setOpenInvite] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [color, setColor] = useState(COLORS[0]!);
  const [error, setError] = useState("");
  const list = friends();

  const toggle = (id: string) => {
    setPicked((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const create = () => {
    if (name.trim().length < 2 || about.trim().length < 2) {
      setError("Name and description are required");
      return;
    }
    const group = createGroup({ name, about, openInvite, members: picked, color });
    void navigate({ to: "/group/$id", params: { id: group.id } });
  };

  return (
    <main className="phone replica social">
      <header className="social-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => void navigate({ to: "/people" })}>
          <Back />
        </button>
        <h1>Create group</h1>
        <button type="button" className="pill-btn" onClick={create}>
          Create
        </button>
      </header>
      <div className="panel create-card">
        <div className="group-photo">
          <span style={{ background: color }}>
            <Flame />
          </span>
          <button type="button" aria-label="Change group photo" onClick={() => setColor(COLORS[(COLORS.indexOf(color) + 1) % COLORS.length]!)}>
            <span>
              <Cam />
            </span>
          </button>
        </div>
        <div className="create-fields">
          <label className={name ? "filled" : ""}>
            <input aria-label="Group name" value={name} onChange={(event) => setName(event.target.value)} placeholder=" " />
            <span>
              Group name <i>*</i>
            </span>
          </label>
          <label className={about ? "filled" : ""}>
            <textarea aria-label="Group description" value={about} onChange={(event) => setAbout(event.target.value)} placeholder=" " />
            <span>
              Description or message <i>*</i>
            </span>
          </label>
        </div>
      </div>
      {error ? <p className="flash">{error}</p> : null}
      <span className="section-kicker">Group invite</span>
      <div className="panel">
        <div className="toggle-row">
          <span>All members can invite</span>
          <button type="button" className={openInvite ? "toggle on" : "toggle"} role="switch" aria-checked={openInvite} aria-label="All members can invite" onClick={() => setOpenInvite((value) => !value)} />
        </div>
      </div>
      <span className="section-kicker">Invite your friends ({picked.length})</span>
      <div className="panel invite-list">
        {list.map((friend) => (
          <label key={friend.id} className="invite-row">
            <Portrait id={friend.avatar} size={40} />
            <span>{friend.name}</span>
            <input type="checkbox" aria-label={`Invite ${friend.name}`} checked={picked.includes(friend.id)} onChange={() => toggle(friend.id)} />
          </label>
        ))}
      </div>
    </main>
  );
}

function Back() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M15 4l-8 8 8 8" />
    </svg>
  );
}
function Flame() {
  return (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 3C9 7 4 9 4 13.5c0 4 5 4.5 7 2L9.5 21h5L13 15.5c2 2.5 7 2 7-2C20 9 15 7 12 3z" />
    </svg>
  );
}
function Cam() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#151517" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 8h3l2-2h6l2 2h3v11H4z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}
