"use client";

import { useEffect, useRef, useState } from "react";
import { TAGLINE } from "@/lib/tagline";

const TOSS_MS = 2800;
const BOUNCE_MS = 2400;

function rest() {
  return "translate(-50%, -50%)";
}

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const stage = useRef<HTMLElement>(null);
  const pancakeRig = useRef<HTMLDivElement>(null);
  const pancakeBall = useRef<HTMLImageElement>(null);
  const playerRig = useRef<HTMLDivElement>(null);
  const playerBall = useRef<HTMLImageElement>(null);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el || reduce) return;
    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      el.style.setProperty("--px", ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
      el.style.setProperty("--py", ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
    };
    const onScroll = () => el.style.setProperty("--sy", String(Math.min(window.scrollY, 160) / 160));
    window.addEventListener("pointermove", onMove);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reduce]);

  useEffect(() => {
    const rig = pancakeRig.current;
    const ball = pancakeBall.current;
    const girl = playerRig.current;
    const girlBall = playerBall.current;
    const root = stage.current;
    if (!rig || !ball || !girl || !girlBall || !root || reduce) return;

    const running: Animation[] = [];
    const start = () => {
      running.forEach((item) => item.cancel());
      running.length = 0;
      const word = root.querySelector(".home-word")?.getBoundingClientRect();
      const box = ball.getBoundingClientRect();
      let dx = 28;
      let dy = -Math.min(150, Math.max(70, box.height * 1.7));
      if (word) {
        const room = word.left - box.right - 18;
        dx = Math.max(0, Math.min(dx, room));
        const peakTop = box.top + dy;
        const wouldCross = box.left + dx < word.right && box.right + dx > word.left - 8 && peakTop < word.bottom;
        if (wouldCross) dy = Math.min(dy, -(box.height * 0.35));
      }
      running.push(rig.animate([
        { transform: "translateY(0px)", offset: 0 },
        { transform: "translateY(12px)", offset: 0.1, easing: "ease-in" },
        { transform: "translateY(-2px)", offset: 0.2, easing: "ease-out" },
        { transform: "translateY(0px)", offset: 0.3 },
        { transform: "translateY(0px)", offset: 1 },
      ], { duration: TOSS_MS, iterations: Infinity }));
      running.push(ball.animate([
        { transform: `${rest()} rotate(0deg) scale(1, 1)`, offset: 0 },
        { transform: `${rest()} rotate(0deg) scale(1, 1)`, offset: 0.18 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(260deg) scale(1, 1)`, offset: 0.5, easing: "cubic-bezier(0.16, 0.84, 0.3, 1)" },
        { transform: `${rest()} rotate(520deg) scale(1.16, 0.74)`, offset: 0.86, easing: "cubic-bezier(0.55, 0.02, 0.9, 0.5)" },
        { transform: `${rest()} rotate(560deg) scale(1, 1)`, offset: 1 },
      ], { duration: TOSS_MS, iterations: Infinity }));
      running.push(girl.animate([
        { transform: "translateY(0px) scale(1, 1) rotate(0deg)", offset: 0 },
        { transform: "translateY(-7px) scale(1.018, 0.988) rotate(-1.8deg)", offset: 0.5, easing: "ease-in-out" },
        { transform: "translateY(0px) scale(1, 1) rotate(0deg)", offset: 1, easing: "ease-in-out" },
      ], { duration: 3200, iterations: Infinity }));
      const drop = Math.max(18, girlBall.getBoundingClientRect().height * 0.55);
      running.push(girlBall.animate([
        { transform: `${rest()} scale(1, 1)`, offset: 0 },
        { transform: `translate(-50%, calc(-50% + ${drop}px)) scale(1.05, 0.88)`, offset: 0.42, easing: "cubic-bezier(0.4, 0, 0.85, 0.45)" },
        { transform: `translate(-50%, calc(-50% + ${drop * 0.28}px)) scale(1, 1)`, offset: 0.62, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
        { transform: `${rest()} scale(1, 1)`, offset: 0.8 },
        { transform: `${rest()} scale(1, 1)`, offset: 1 },
      ], { duration: BOUNCE_MS, iterations: Infinity, delay: 900 }));
    };
    start();
    window.addEventListener("resize", start);
    return () => {
      window.removeEventListener("resize", start);
      running.forEach((item) => item.cancel());
    };
  }, [reduce]);

  function wave() {
    const girl = playerRig.current;
    if (!girl || reduce) return;
    girl.animate([
      { transform: "rotate(0deg) translateY(0px)" },
      { transform: "rotate(-8deg) translateY(-6px)", offset: 0.4 },
      { transform: "rotate(5deg) translateY(-2px)", offset: 0.7 },
      { transform: "rotate(0deg) translateY(0px)" },
    ], { duration: 700, easing: "ease-in-out" });
  }

  return (
    <div className="home">
      <header className="nav">
        <a className="wordmark" href="/">Pancake</a>
        {signedIn ? <a className="btn btn-ghost" href="/app">Open</a> : <a className="btn btn-ghost" href="/login">Log in</a>}
      </header>
      <section className="stage" ref={stage} aria-label="Pancake">
        <div className="cast cast-pancake">
          <div className="rig" ref={pancakeRig}>
            <img className="actor" src="/characters/pancake-body.webp" alt="Pancake, an orange buddy" />
            <img className="prop pancake-ball" ref={pancakeBall} src="/characters/pancake-ball.webp" alt="" />
          </div>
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
        <div className="cast cast-player" onPointerEnter={wave} onClick={wave}>
          <div className="rig" ref={playerRig}>
            <img className="actor" src="/characters/player-body.webp" alt="Player in a purple jersey with the number 9" />
            <img className="prop player-ball" ref={playerBall} src="/characters/player-ball.webp" alt="" />
          </div>
        </div>
      </section>
      <footer className="home-foot">Film stays in your family. Nothing posts until you tap.</footer>
    </div>
  );
}
