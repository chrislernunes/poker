import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { addFriend, friends, groups, loadSocial, type Friend, type Group } from "@/lib/poker/social";
import { Portrait } from "./avatars";
import { BottomNav, useLook } from "./ui";

export function PeopleScreen() {
  const navigate = useNavigate();
  const look = useLook();
  const [tab, setTab] = useState<"friends" | "groups">("friends");
  const [list, setList] = useState<Friend[]>([]);
  const [rooms, setRooms] = useState<Group[]>([]);
  const [add, setAdd] = useState(false);
  const [name, setName] = useState("");

  const refresh = () => {
    loadSocial();
    setList(friends());
    setRooms(groups());
  };

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("poker-social", onChange);
    return () => window.removeEventListener("poker-social", onChange);
  }, []);

  return (
    <main className="phone replica social">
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
            else setAdd(true);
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
            <button type="button" onClick={() => setAdd(true)}>
              <span className="icon-bubble">
                <Plus />
              </span>
              <span>Add friend by ID</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const link = `${window.location.origin}/people`;
                void navigator.clipboard?.writeText(link);
                setAdd(true);
                setName("");
              }}
            >
              <span className="icon-bubble">
                <LinkIcon />
              </span>
              <span>Share friend link</span>
            </button>
            <button type="button" onClick={() => setAdd(true)}>
              <span className="icon-bubble">
                <Plus />
              </span>
              <span>Friend requests</span>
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
      {add ? (
        <div className="sheet" onClick={() => setAdd(false)}>
          <form
            className="sheet-card"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              addFriend(name);
              setName("");
              setAdd(false);
              refresh();
            }}
          >
            <header>
              <h2>Add friend</h2>
              <button type="button" onClick={() => setAdd(false)} aria-label="Close">
                ×
              </button>
            </header>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name or ID" autoFocus />
            <button type="submit" className="cream-btn">
              Add
            </button>
          </form>
        </div>
      ) : null}
    </main>
  );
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
