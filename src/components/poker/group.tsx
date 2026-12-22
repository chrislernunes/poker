import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { friendById, friendName, groupById, sendMessage, setOpenInvite, thread, type ChatMessage, type Group } from "@/lib/poker/social";
import { Portrait } from "./avatars";

export function GroupScreen({ id }: { id: string }) {
  const navigate = useNavigate();
  const [group, setGroup] = useState<Group | null>(null);
  const [view, setView] = useState<"chat" | "details" | "games" | "online">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");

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
        <div className="panel group-hero" style={{ background: `linear-gradient(135deg, ${group.color}, #160b24)` }}>
          <span className="group-mark big" style={{ background: "#ffffff1f" }}>
            {group.name.slice(0, 1)}
          </span>
          <div>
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
      </main>
    );
  }

  return (
    <main className="phone replica social chat">
      <header className="social-head chat-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => void navigate({ to: "/people" })}>
          <Back />
        </button>
        <button type="button" className="chat-who" onClick={() => setView("details")}>
          <span className="group-mark" style={{ background: group.color }}>
            {group.name.slice(0, 1)}
          </span>
          <span>
            <b>{group.name}</b>
            <i>{group.members.length + 1} members</i>
          </span>
        </button>
        <div>
          <button type="button" className="round-btn" aria-label="Favourite">
            ★
          </button>
          <button type="button" className="round-btn" aria-label="More" onClick={() => setView("details")}>
            <More />
          </button>
        </div>
      </header>
      <div className="seg-line">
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
          {[
            ["high-rollers", "High Rollers", "500 / 1,000"],
            ["fifty", "The Fifty", "250 / 500"],
            ["the-ten", "The Ten", "50 / 100"],
            ["computer", "vs Computer", "10 / 20"],
          ].map(([code, label, blinds]) => (
            <button key={code} type="button" onClick={() => void navigate({ to: "/table/$code", params: { code: code! } })}>
              <span className="icon-bubble">♠</span>
              <span>
                {label}
                <i>{blinds}</i>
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
          <div className="pin">
            <span>📌</span>
            <span>{group.about}</span>
            <button type="button" aria-label="Unpin">
              ×
            </button>
          </div>
          <div className="thread">
            {messages.map((message) =>
              message.kind === "system" ? (
                <p key={message.id} className="system-line">
                  <time>{dayLabel(message.at)}</time>
                  <span>{message.text}</span>
                </p>
              ) : (
                <article key={message.id} className={message.from === "you" ? "bubble mine" : "bubble"}>
                  <span className="initial">{message.from === "you" ? "Y" : friendName(message.from).slice(0, 1)}</span>
                  <div>
                    <b>{message.from === "you" ? "You" : friendName(message.from)}</b>
                    <p>{message.text}</p>
                    <time>{timeLabel(message.at)}</time>
                  </div>
                </article>
              ),
            )}
          </div>
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage(`group:${group.id}`, "you", text);
              setText("");
            }}
          >
            <button type="button" aria-label="Start a game" onClick={() => setView("games")}>
              ♠
            </button>
            <input aria-label="Message" placeholder="Say hello…" value={text} onChange={(event) => setText(event.target.value)} />
            <button type="button" aria-label="Stickers" onClick={() => setText((value) => `${value} 😛`)}>
              ☺
            </button>
            <button type="submit" aria-label="Send">
              ➤
            </button>
          </form>
        </>
      ) : null}
    </main>
  );
}

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" });
}
function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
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
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </svg>
  );
}
