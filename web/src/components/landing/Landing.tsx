"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { scrollProgress, viewWide } from "./scroll";

const HeroCanvas = dynamic(() => import("./HeroCanvas"), { ssr: false });

const STEPS = [
  {
    n: "01",
    title: "Log it live",
    body: "Tap +1 and the skill while you sit in the gym. The set stays put. Bad wifi is fine — plays stay on the phone and sync later.",
  },
  {
    n: "02",
    title: "Paste the link",
    body: "After the match, add the full game from YouTube or a file. Pancake reads the scoreboard and finds each score you wrote down.",
  },
  {
    n: "03",
    title: "Get your clips",
    body: "A short raw clip of the rally, ready to nudge, approve, and turn vertical for a Reel. Nothing posts unless you tap the button.",
  },
];

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const [fancy, setFancy] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const lowPower = saveData || (typeof memory === "number" && memory <= 2);
    viewWide.current = window.innerWidth >= 900;
    const onResize = () => {
      viewWide.current = window.innerWidth >= 900;
    };
    const onScroll = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      scrollProgress.current = height > 0 ? window.scrollY / height : 0;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    let timer = 0;
    if (!reduce && !lowPower) timer = window.setTimeout(() => setFancy(true), 280);
    const nodes = document.querySelectorAll(".step");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.classList.toggle("in", entry.isIntersecting);
      },
      { threshold: 0.45 },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="landing">
      {fancy ? <HeroCanvas onReady={() => setCanvasReady(true)} /> : null}
      <header className="nav">
        <a className="wordmark" href="/">Pancake</a>
        <nav className="nav-links">
          {signedIn ? <a className="btn btn-primary" href="/app">Open Pancake</a> : <a className="btn btn-ghost" href="/login">Log in</a>}
        </nav>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">For parents in the gym</p>
          <h1>Pancake</h1>
          <p className="lede">Log the point. Keep the clip. A one-hand dig for the rally you want to watch again.</p>
        </div>
        <div className="ball-slot" aria-hidden="true">
          {canvasReady ? null : <img className="ball-still" src="/ball-still.png" alt="" width={480} height={480} />}
        </div>
        <div className="cta-row">
          {signedIn ? (
            <a className="btn btn-primary" href="/app">Go to your players</a>
          ) : (
            <>
              <a className="btn btn-primary" href="/signup">Sign up</a>
              <a className="btn btn-ghost" href="/login">Log in</a>
            </>
          )}
        </div>
      </section>
      <section className="story" aria-label="How Pancake works">
        {STEPS.map((step) => (
          <article className="step" key={step.n}>
            <p className="step-no">{step.n}</p>
            <h2>{step.title}</h2>
            <p>{step.body}</p>
          </article>
        ))}
      </section>
      <section className="solid">
        <h2>Private, on purpose.</h2>
        <p>
          Game film stays in your family. Clips use short-lived links. Pancake does not use facial recognition,
          and it never sends footage to an outside AI service.
        </p>
        <p className="fine">Nothing is posted to Instagram, TikTok, or anywhere else unless you tap the button yourself.</p>
        <div className="cta-row">
          <a className="btn btn-primary" href={signedIn ? "/app" : "/signup"}>{signedIn ? "Open Pancake" : "Create your family"}</a>
          <a className="btn btn-ghost" href="/login">Log in</a>
        </div>
      </section>
    </div>
  );
}
