import { TAGLINE } from "@/lib/tagline";

export default function Landing({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="home">
      <header className="nav">
        <a className="wordmark" href="/">Pancake</a>
        {signedIn ? <a className="btn btn-ghost" href="/app">Open</a> : <a className="btn btn-ghost" href="/login">Log in</a>}
      </header>
      <section className="stage" aria-label="Pancake">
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
            <img src="/characters/player-600.png" alt="Player in a white jersey with a red number 9" />
          </picture>
        </div>
      </section>
      <footer className="home-foot">Film stays in your family. Nothing posts until you tap.</footer>
    </div>
  );
}
