"use client";

import { useEffect, useRef, useState } from "react";

const SEEN = "pancake-tutorial-v1";

const CARDS = [
  {
    title: "Start the game",
    body: "Add your team and the opponent before the video exists.",
    art: "/characters/pancake-400.webp",
  },
  {
    title: "Tap the skill, then who won",
    body: "Log the score when the serve happens. It's 12–12, she kills it, so log 12–12, not 13–12. Either order is fine.",
    art: "/characters/player-400.webp",
    example: true,
  },
  {
    title: "Paste the link",
    body: "After the match, add the video. Pancake finds each score and cuts the clips.",
    art: "/characters/pancake-400.webp",
  },
  {
    title: "Check the clip",
    body: "Nudge the edges by 5 seconds. Approve it. Then post it, or edit it first.",
    art: "/characters/player-400.webp",
  },
  {
    title: "Something off?",
    body: "Chat with Pancake. He can look at that play with you.",
    art: "/characters/pancake-400.webp",
  },
];

export function Tutorial({ mode }: { mode: "gate" | "page" }) {
  const [open, setOpen] = useState(mode === "page");
  const [index, setIndex] = useState(0);
  const startX = useRef(0);

  useEffect(() => {
    if (mode === "page") return;
    if (!window.localStorage.getItem(SEEN)) setOpen(true);
  }, [mode]);

  function close() {
    window.localStorage.setItem(SEEN, "1");
    if (mode === "page") {
      window.location.href = "/app";
      return;
    }
    setOpen(false);
    setIndex(0);
  }

  if (!open) return null;
  const card = CARDS[index];
  const last = index === CARDS.length - 1;

  return (
    <div className={mode === "page" ? "tutorial tutorial-page" : "tutorial"} role="dialog" aria-label="How Pancake works">
      <div
        className="tutorial-card"
        onPointerDown={(event) => { startX.current = event.clientX; }}
        onPointerUp={(event) => {
          const delta = event.clientX - startX.current;
          if (delta < -40) setIndex((value) => Math.min(CARDS.length - 1, value + 1));
          if (delta > 40) setIndex((value) => Math.max(0, value - 1));
        }}
      >
        <img src={card.art} alt="" width={120} height={120} />
        <h2>{card.title}</h2>
        <p>{card.body}</p>
        {card.example ? (
          <div className="score-example" aria-hidden="true">
            <span>12–12</span>
            <span className="dim">13–12</span>
          </div>
        ) : null}
        <div className="tutorial-dots">
          {CARDS.map((item, dot) => (
            <button key={item.title} type="button" className={dot === index ? "on" : ""} aria-label={`Card ${dot + 1}`} onClick={() => setIndex(dot)} />
          ))}
        </div>
        <div className="tutorial-nav">
          {index > 0 ? <button className="btn btn-ghost" type="button" onClick={() => setIndex(index - 1)}>Back</button> : <span />}
          {last ? <button className="btn btn-primary" type="button" onClick={close}>{mode === "page" ? "Done" : "Got it"}</button> : <button className="btn btn-primary" type="button" onClick={() => setIndex(index + 1)}>Next</button>}
        </div>
      </div>
    </div>
  );
}
