"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { scrollProgress, viewWide } from "./scroll";

const HeroCanvas = dynamic(() => import("./HeroCanvas"), { ssr: false });

const STEPS = [
  { tone: "coral", n: "01", title: "Log it live", body: "Tap +1 and the skill from the stands. The set stays put, even on bad gym wifi." },
  { tone: "mint", n: "02", title: "Paste the link", body: "After the match, drop the full game. Pancake reads the scoreboard and finds each score." },
  { tone: "sun", n: "03", title: "Get your clips", body: "Nudge, approve, then post the raw clip or dress it up. Nothing posts until you tap." },
];

export default function Landing({ signedIn }: { signedIn: boolean }) {
  const [fancy, setFancy] = useState(false);
  const [detail, setDetail] = useState<"high" | "low">("low");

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
      const stage = document.querySelector(".home-scroll");
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const total = stage.scrollHeight - window.innerHeight;
      const passed = Math.min(Math.max(-rect.top, 0), total);
      scrollProgress.current = total > 0 ? passed / total : 0;
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    let timer = 0;
    if (!reduce && !lowPower) {
      setDetail(window.innerWidth >= 900 ? "high" : "low");
      timer = window.setTimeout(() => setFancy(true), 180);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="home">
      <div className="home-scroll">
        <div className="home-sticky">
          {fancy ? <HeroCanvas onReady={() => undefined} detail={detail} /> : null}
          <header className="nav">
            <a className="wordmark" href="/">Pancake</a>
            {signedIn ? <a className="btn btn-ghost" href="/app">Open</a> : <a className="btn btn-ghost" href="/login">Log in</a>}
          </header>
          <div className="home-copy">
            <h1 className="home-word">Pancake</h1>
            <p className="home-deck">Log the point. Keep the clip.</p>
            <div className="cta-row">
              {signedIn ? <a className="btn btn-primary" href="/app">Open Pancake</a> : (
                <>
                  <a className="btn btn-primary" href="/signup">Sign up</a>
                  <a className="btn btn-ghost" href="/login">Log in</a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <section className="home-steps" aria-label="How Pancake works">
        {STEPS.map((step) => (
          <article className={`home-step ${step.tone}`} key={step.n}>
            <p>{step.n}</p>
            <h2>{step.title}</h2>
            <span>{step.body}</span>
          </article>
        ))}
      </section>
      <section className="home-end">
        <h2>Private, on purpose.</h2>
        <p className="sub">Film stays in your family. Short-lived links. No facial recognition. Nothing posts unless you tap the button.</p>
        <div className="cta-row">
          <a className="btn btn-primary" href={signedIn ? "/app" : "/signup"}>{signedIn ? "Open Pancake" : "Create your family"}</a>
          <a className="btn btn-ghost" href="/login">Log in</a>
        </div>
      </section>
    </div>
  );
}
