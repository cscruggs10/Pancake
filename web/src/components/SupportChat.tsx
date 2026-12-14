"use client";

import { useEffect, useState } from "react";

type Note = { id: string; sender: "user" | "pancake"; body: string; createdAt: string; clipId?: string | null; gameId?: string | null };

type Context = { gameId?: string; clipId?: string; playId?: string };

export function SupportChat() {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [unread, setUnread] = useState(0);
  const [text, setText] = useState("");
  const [context, setContext] = useState<Context | null>(null);
  const [sending, setSending] = useState(false);

  async function load() {
    const response = await fetch("/api/support/thread");
    if (!response.ok) return;
    const data = await response.json();
    setNotes(data.messages || []);
    setUnread(data.unread || 0);
  }

  useEffect(() => {
    load().catch(() => undefined);
    const timer = window.setInterval(() => load().catch(() => undefined), open ? 4000 : 15000);
    const onHelp = (event: Event) => {
      const detail = (event as CustomEvent<Context>).detail || {};
      setContext(detail);
      setOpen(true);
    };
    window.addEventListener("pancake-help", onHelp);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pancake-help", onHelp);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/support/thread/read", { method: "POST" }).then(() => setUnread(0)).catch(() => undefined);
  }, [open, notes.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    const response = await fetch("/api/support/thread", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body, ...context }),
    });
    setSending(false);
    if (!response.ok) return;
    setText("");
    await load();
  }

  const waiting = notes.at(-1)?.sender === "user";

  return (
    <>
      <button className="help-bubble" type="button" aria-label="Chat with Pancake" onClick={() => setOpen((value) => !value)}>
        <img src="/characters/pancake-400.webp" alt="" />
        {unread > 0 ? <span className="help-badge">{unread}</span> : null}
      </button>
      {open ? (
        <section className="chat-sheet" aria-label="Chat with Pancake">
          <header>
            <b>Pancake</b>
            <button className="text-btn" type="button" onClick={() => setOpen(false)}>Close</button>
          </header>
          {context?.clipId ? <p className="note">This clip is attached.</p> : null}
          <div className="chat-log">
            {notes.length === 0 ? <p className="note">Tell Pancake what looks off. A person answers here.</p> : null}
            {notes.map((note) => (
              <p key={note.id} className={note.sender === "user" ? "chat-mine" : "chat-theirs"}>
                {note.sender === "pancake" ? <img src="/characters/pancake-400.webp" alt="" /> : null}
                <span>{note.body}</span>
              </p>
            ))}
            {waiting ? <p className="note">Pancake is looking…</p> : null}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <input value={text} onChange={(event) => setText(event.target.value)} placeholder="What looks off?" aria-label="Message" />
            <button className="btn btn-primary" type="submit" disabled={sending}>Send</button>
          </form>
        </section>
      ) : null}
    </>
  );
}
