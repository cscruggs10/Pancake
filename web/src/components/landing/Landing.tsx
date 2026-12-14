"use client";

import { useEffect, useRef } from "react";
import { TAGLINE } from "@/lib/tagline";

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = stage.current;
    if (!el || reduce) return;
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      el.style.setProperty("--px", ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
      el.style.setProperty("--py", ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
    };
    const onScroll = () => {
      el.style.setProperty("--sy", String(Math.min(window.scrollY, 160) / 160));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div className="home">
      <header className="nav">
        <a className="wordmark" href="/">Pancake</a>
        {signedIn ? <a className="btn btn-ghost" href="/app">Open</a> : <a className="btn btn-ghost" href="/login">Log in</a>}
      </header>
      <section className="stage" ref={stage} aria-label="Pancake">
        <div className="cast cast-pancake">
          <picture>
            <source srcSet="/characters/pancake-640.webp 640w, /characters/pancake-960.webp 960w" type="image/webp" />
            <img src="/characters/pancake-960.png" alt="Pancake, an orange buddy holding a volleyball" />
          </picture>
        </div>
        <div className="lockup">
          <h1 className="home-word">Pancake</h1>
          <p className="home-deck">{TAGLINE}</p>
          <div className="cta-row">
            {signedIn ? <a className="btn btn-primary" href="/app">Open Pancake</a> : (
              <>
                <a className="btn btn-primary" href="/signup">Sign up</a>
                <a className="btn btn-ghost" href="/login">Log in</a>
              </>
            )}
          </div>
        </div>
        <div className="cast cast-player">
          <picture>
            <source srcSet="/characters/player-400.webp 400w, /characters/player-600.webp 600w" type="image/webp" />
            <img src="/characters/player-600.png" alt="Player in a purple jersey with the number 9" />
          </picture>
        </div>
      </section>
      <footer className="home-foot">Film stays in your family. Nothing posts until you tap.</footer>
    </div>
  );
}
