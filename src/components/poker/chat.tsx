import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { friendById, sendMessage, thread, type ChatMessage, type Friend } from "@/lib/poker/social";
import { Portrait } from "./avatars";

export function DirectChat({ id }: { id: string }) {
  const navigate = useNavigate();
  const [friend, setFriend] = useState<Friend | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");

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
      <header className="social-head chat-head">
        <button type="button" className="round-btn" aria-label="Back" onClick={() => void navigate({ to: "/people" })}>
          <Back />
        </button>
        <button type="button" className="chat-who" onClick={() => void navigate({ to: "/player/$id", params: { id: friend.id } })}>
          <Portrait id={friend.avatar} size={40} />
          <span>
            <b>{friend.name}</b>
            <i>{friend.online ? "Online" : "Away"}</i>
          </span>
        </button>
        <div>
          <button type="button" className="round-btn" aria-label="Favourite">
            ★
          </button>
          <button type="button" className="round-btn" aria-label="More" onClick={() => void navigate({ to: "/player/$id", params: { id: friend.id } })}>
            <More />
          </button>
        </div>
      </header>
      <span className="day-label">Today</span>
      <div className="thread">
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
            <article key={message.id} className={message.from === "you" ? "bubble mine" : "bubble"}>
              {message.from === "you" ? <span className="initial">Y</span> : <Portrait id={friend.avatar} size={36} />}
              <div>
                <b>{message.from === "you" ? "You" : friend.name}</b>
                <p>{message.text}</p>
                <time>{new Date(message.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>
              </div>
            </article>
          ),
        )}
      </div>
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          sendMessage(`direct:${friend.id}`, "you", text);
          setText("");
        }}
      >
        <button
          type="button"
          aria-label="Start a game"
          onClick={() => sendMessage(`direct:${friend.id}`, "you", `${friend.name} invited you`, { kind: "invite", table: "the-ten" })}
        >
          ♠
        </button>
        <input aria-label="Message" placeholder={`Message ${friend.name}`} value={text} onChange={(event) => setText(event.target.value)} />
        <button type="button" aria-label="Stickers" onClick={() => setText((value) => `${value} 😛`)}>
          ☺
        </button>
        <button type="submit" aria-label="Send">
          ➤
        </button>
      </form>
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
function More() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </svg>
  );
}
