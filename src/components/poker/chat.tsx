import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { savedAvatar, type AvatarId } from "@/lib/poker/format";
import { friendById, sendMessage, thread, type ChatMessage, type Friend } from "@/lib/poker/social";
import { Portrait } from "./avatars";

export function DirectChat({ id }: { id: string }) {
  const navigate = useNavigate();
  const [friend, setFriend] = useState<Friend | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const you = savedAvatar();

  const refresh = () => {
    setFriend(friendById(id));
    setMessages(thread(`direct:${id}`));
  };

  useEffect(() => {
    refresh();
    const onChange = () => refresh();
    window.addEventListener("poker-social", onChange);
    return () => window.removeEventListener("poker-social", onChange);
  }, [id]);

  if (!friend) {
    return (
      <main className="phone replica social">
        <p className="empty-note">No such friend</p>
        <button type="button" className="pill-btn" onClick={() => void navigate({ to: "/people" })}>
          Back
        </button>
      </main>
    );
  }

  return (
    <main className="phone replica social chat">
      <header className="chat-bar">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => void navigate({ to: "/people" })}>
          <Back />
        </button>
        <button type="button" className="who-pill" onClick={() => void navigate({ to: "/player/$id", params: { id: friend.id } })}>
          <Portrait id={friend.avatar} size={36} />
          <span>
            <b>{friend.name}</b>
            <i>{friend.online ? "Online" : "Away"}</i>
          </span>
        </button>
        <div className="action-pill">
          <button type="button" aria-label="Favourite">
            <Star />
          </button>
          <button type="button" aria-label="More" onClick={() => void navigate({ to: "/player/$id", params: { id: friend.id } })}>
            <More />
          </button>
        </div>
      </header>
      <div className="thread">
        <span className="day-label">Today</span>
        {messages.map((message) =>
          message.kind === "invite" ? (
            <div key={message.id} className="invite-card">
              <span>
                <b>The Ten</b>
                <i>{message.text}</i>
              </span>
              <button type="button" onClick={() => void navigate({ to: "/table/$code", params: { code: message.table || "the-ten" } })}>
                Join
              </button>
            </div>
          ) : (
            <ChatLine
              key={message.id}
              mine={message.from === "you"}
              name={message.from === "you" ? "You" : friend.name}
              text={message.text}
              at={message.at}
              avatar={message.from === "you" ? you : friend.avatar}
            />
          ),
        )}
      </div>
      <Composer
        placeholder={`Message ${friend.name}`}
        value={text}
        onChange={setText}
        onGame={() => sendMessage(`direct:${friend.id}`, "you", `${friend.name} invited you`, { kind: "invite", table: "the-ten" })}
        onSticker={() => setText((value) => `${value} 😛`)}
        onSend={() => {
          sendMessage(`direct:${friend.id}`, "you", text);
          setText("");
        }}
      />
    </main>
  );
}

export function ChatLine({
  mine,
  name,
  text,
  at,
  avatar,
  initial,
  tint,
}: {
  mine?: boolean;
  name: string;
  text: string;
  at: string;
  avatar?: AvatarId;
  initial?: string;
  tint?: string;
}) {
  return (
    <div className={mine ? "chat-line mine" : "chat-line"}>
      {avatar ? (
        <Portrait id={avatar} size={36} />
      ) : (
        <span className="initial" style={tint ? { background: tint } : undefined}>
          {initial || name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div>
        <span className="who-name">{name}</span>
        <span className="chat-bubble">{text}</span>
        <time>{clock(at)}</time>
      </div>
    </div>
  );
}

export function Composer({
  placeholder,
  value,
  onChange,
  onGame,
  onSticker,
  onSend,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onGame: () => void;
  onSticker: () => void;
  onSend: () => void;
}) {
  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <button type="button" aria-label="Start a game" onClick={onGame}>
        <Flame />
      </button>
      <input aria-label="Message" placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
      <button type="button" aria-label="Stickers" onClick={onSticker}>
        <Sticker />
      </button>
      <button type="submit" aria-label="Send">
        <Send />
      </button>
    </form>
  );
}

function clock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function Back() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f4efe2" strokeWidth="1.6" aria-hidden="true">
      <path d="M15 4l-8 8 8 8" />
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
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#cfcbc2" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 3C9 7 4 9 4 13.5c0 4 5 4.5 7 2L9.5 21h5L13 15.5c2 2.5 7 2 7-2C20 9 15 7 12 3z" />
    </svg>
  );
}
function Sticker() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#cfcbc2" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 4h16v10l-6 6H4zM14 20v-6h6" />
    </svg>
  );
}
function Send() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d1d1d6" strokeWidth="1.6" aria-hidden="true">
      <path d="M3 4l18 8-18 8 3-8zM6 12h8" />
    </svg>
  );
}
