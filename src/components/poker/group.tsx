import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { friendById, friendName, groupById, sendMessage, setOpenInvite, thread, type ChatMessage, type Group } from "@/lib/poker/social";
import { savedAvatar } from "@/lib/poker/format";
import { Portrait } from "./avatars";
import { blindsLabel, INVITE_TABLES } from "@/lib/poker/cities";
import { ChatLine, Composer, TablePicker } from "./chat";

export function GroupScreen({ id }: { id: string }) {
  const navigate = useNavigate();
  const [group, setGroup] = useState<Group | null>(null);
  const [view, setView] = useState<"chat" | "details" | "games" | "online">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [pinned, setPinned] = useState(true);
  const [pick, setPick] = useState(false);
  const you = savedAvatar();

  const refresh = () => {
    setGroup(groupById(id));
    setMessages(thread(`group:${id}`));
  };

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("poker-social", onChange);
    return () => window.removeEventListener("poker-social", onChange);
  }, [id]);

  if (!group) {
    return (
      <main className="phone replica social">
        <p className="empty-note">That group is gone</p>
        <button type="button" className="pill-btn" onClick={() => void navigate({ to: "/people" })}>
          Back
        </button>
      </main>
    );
  }

  if (view === "details") {
    return (
      <main className="phone replica social">
        <header className="social-head">
          <button type="button" className="round-btn" aria-label="Back" onClick={() => setView("chat")}>
            <Back />
          </button>
          <h1>Group details</h1>
          <button type="button" className="round-btn" aria-label="More" onClick={() => setView("chat")}>
            <More />
          </button>
        </header>
        <div className="social-body">
        <div className="panel group-hero" style={{ background: `linear-gradient(135deg, ${group.color}, #160b24)` }}>
          <span className="group-mark big" style={{ background: "#ffffff1f" }}>
            {group.name.slice(0, 1)}
          </span>
          <div className="group-copy">
            <strong>{group.name}</strong>
            <em>{group.about}</em>
          </div>
        </div>
        <span className="section-kicker">Group invite</span>
        <div className="panel">
          <div className="switch-row">
            <span>All members can invite</span>
            <button
              type="button"
              role="switch"
              aria-checked={group.openInvite}
              aria-label="All members can invite"
              onClick={() => setOpenInvite(group.id, !group.openInvite)}
            >
              <span className={group.openInvite ? "on" : ""}>
                <i />
              </span>
            </button>
          </div>
        </div>
        <div className="panel">
          <button type="button" onClick={() => void navigate({ to: "/create-group" })}>
            <span className="icon-bubble">+</span>
            <span>Invite new members</span>
          </button>
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}/group/${group.id}`)}
          >
            <span className="icon-bubble">↗</span>
            <span>Invite to group via link</span>
          </button>
        </div>
        <span className="section-kicker">Members ({group.members.length + 1})</span>
        <div className="panel">
          <div className="member">
            <span className="initial">Y</span>
            <span>
              You<i>now</i>
            </span>
            <b>Owner</b>
          </div>
          {group.members.map((member) => (
            <button key={member} type="button" className="member" onClick={() => void navigate({ to: "/player/$id", params: { id: member } })}>
              <span className="initial">{friendName(member).slice(0, 1)}</span>
              <span>
                {friendName(member)}
                <i>{friendById(member)?.online ? "Online" : "some time ago"}</i>
              </span>
            </button>
          ))}
        </div>
        </div>
      </main>
    );
  }

  return (
    <main className="phone replica social chat">
      <header className="chat-bar">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => void navigate({ to: "/people" })}>
          <Back />
        </button>
        <button type="button" className="who-pill" onClick={() => setView("details")}>
          <span className="group-mark flame" style={{ background: group.color }}>
            <Flame />
          </span>
          <span>
            <b>{group.name}</b>
            <i>{group.members.length + 1} members</i>
          </span>
        </button>
        <div className="action-pill">
          <button type="button" aria-label="Favourite">
            <Star />
          </button>
          <button type="button" aria-label="More" onClick={() => setView("details")}>
            <More />
          </button>
        </div>
      </header>
      <div className="tabs-line">
        <button type="button" aria-pressed={view === "chat"} onClick={() => setView("chat")}>
          CHAT
        </button>
        <button type="button" aria-pressed={view === "games"} onClick={() => setView("games")}>
          GAMES
        </button>
        <button type="button" aria-pressed={view === "online"} onClick={() => setView("online")}>
          ONLINE ({group.members.filter((member) => friendById(member)?.online).length || 1})
        </button>
      </div>
      {view === "games" ? (
        <div className="panel">
          {INVITE_TABLES.map((city) => (
            <button key={city.code} type="button" onClick={() => void navigate({ to: "/table/$code", params: { code: city.code } })}>
              <span className="icon-bubble">♠</span>
              <span>
                {city.name}
                <i>{blindsLabel(city.sb, city.bb)}</i>
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {view === "online" ? (
        <div className="panel">
          {group.members
            .filter((member) => friendById(member)?.online)
            .map((member) => (
              <button key={member} type="button" onClick={() => void navigate({ to: "/chat/$id", params: { id: member } })}>
                <Portrait id={friendById(member)?.avatar ?? "marcus"} size={40} />
                <span>
                  {friendName(member)}
                  <i>Online</i>
                </span>
              </button>
            ))}
        </div>
      ) : null}
      {view === "chat" ? (
        <>
          {pinned ? (
            <div className="pin">
              <Pin />
              <span>{group.about}</span>
              <button type="button" aria-label="Unpin" onClick={() => setPinned(false)}>
                <PinOff />
              </button>
            </div>
          ) : null}
          <div className="thread">
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              const showDay = !previous || dayKey(previous.at) !== dayKey(message.at);
              if (message.kind === "system") {
                return (
                  <div key={message.id} className="sys-block">
                    {showDay ? <span className="day-label">{dayLabel(message.at)}</span> : null}
                    <InviteNote text={message.text} />
                  </div>
                );
              }
              const known = friendById(message.from);
              return (
                <div key={message.id} className="sys-block">
                  {showDay ? <span className="day-label">{dayLabel(message.at)}</span> : null}
                  <ChatLine
                    mine={message.from === "you"}
                    name={message.from === "you" ? "You" : (known?.name ?? message.from)}
                    text={message.text}
                    at={message.at}
                    avatar={message.from === "you" ? you : known?.avatar}
                    tint={tintFor(message.from)}
                  />
                </div>
              );
            })}
          </div>
          <Composer
            placeholder="Say hello…"
            value={text}
            onChange={setText}
            onGame={() => setPick(true)}
            onSend={() => {
              sendMessage(`group:${group.id}`, "you", text);
              setText("");
            }}
          />
          {pick ? (
            <TablePicker
              onClose={() => setPick(false)}
              onPick={(code) => {
                sendMessage(`group:${group.id}`, "you", "Game started", { kind: "invite", table: code });
                setPick(false);
                void navigate({ to: "/table/$code", params: { code } });
              }}
            />
          ) : null}
        </>
      ) : null}
    </main>
  );
}

function dayKey(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toDateString();
}

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" });
}

function InviteNote({ text }: { text: string }) {
  const match = text.match(/^(.*) invited (.*)$/);
  if (!match) return <p className="invite-note">{text}</p>;
  return (
    <p className="invite-note">
      <b>{match[1]}</b> invited <b>{match[2]}</b>
    </p>
  );
}

function tintFor(id: string): string {
  const colors = ["#b84a0c", "#6e1424", "#14306b", "#0c4a35", "#43206b", "#0d4a50"];
  let n = 0;
  for (const char of id) n += char.charCodeAt(0);
  return colors[n % colors.length]!;
}

function Back() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M15 4l-8 8 8 8" />
    </svg>
  );
}
function More() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" fill="#f4efe2" />
      <circle cx="12" cy="12" r="1.8" fill="#f4efe2" />
      <circle cx="19" cy="12" r="1.8" fill="#f4efe2" />
    </svg>
  );
}
function Flame() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 3C9 7 4 9 4 13.5c0 4 5 4.5 7 2L9.5 21h5L13 15.5c2 2.5 7 2 7-2C20 9 15 7 12 3z" />
    </svg>
  );
}
function Star() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 3.2l2.4 5.4 5.9.6-4.4 3.9 1.3 5.8L12 16.2 6.8 18.9l1.3-5.8L3.7 9.2l5.9-.6z" />
    </svg>
  );
}
function Pin() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#cfcbc2" strokeWidth="1.6" aria-hidden="true">
      <path d="M9 4h6l-1 7 3 3H7l3-3zM12 14v6" />
    </svg>
  );
}
function PinOff() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#cfcbc2" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 4l16 16M9 4h6M10 10l-3 3h10" />
    </svg>
  );
}
