import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Booking from "./Booking.jsx";
import Flat from "./Flat.jsx";
import { CREDIT, HOURS_TEXT, LAYERS, MENU, WHATSAPP } from "./content.js";

// if the 3D code can't be downloaded, even on a second try, the page falls back to pictures instead of going blank
const Missing = ({ onFail }) => { useEffect(() => { onFail(); }, [onFail]); return null; };
const load = () => import("./Burger.jsx");
const Burger = lazy(() => load().catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(load)).catch(() => ({ default: Missing })));
const query = window.matchMedia("(prefers-reduced-motion: reduce)");
const watch = (cb) => { query.addEventListener("change", cb); return () => query.removeEventListener("change", cb); };

// some browsers have 3D switched off ("graphics acceleration" in Chrome's settings)
const has3D = () => { try { const gl = document.createElement("canvas").getContext("webgl2"); gl?.getExtension("WEBGL_lose_context")?.loseContext(); return !!gl; } catch { return false; } };

const Still = ({ id, alt, eager }) => <img className="still" src={`./stills/${id}.webp`} width="1000" height="1000" alt={alt} loading={eager ? "eager" : "lazy"} />;

// reaching the button with the keyboard scrolls to the moment it is on screen
const showBox = (e) => {
  if (!e.target.matches(":focus-visible")) return;
  window.scrollTo({ top: document.getElementById("whole").getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.85 });
};

export default function App() {
  const reduced = useSyncExternalStore(watch, () => query.matches);
  const [flat, setFlat] = useState(() => !has3D()), [failed, setFailed] = useState(false), [ready, setReady] = useState(false), [asked, setAsked] = useState(false), [run, setRun] = useState(0);
  const drops = useRef([]);
  // a link such as /#menu arrives before the page is built, so go to its section now
  useEffect(() => { if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }); }, []);
  const onReady = useCallback(() => setReady(true), []);
  // browsers sometimes drop the 3D, to save memory or after sleep: start it again, and after three drops in a minute switch to the version without 3D
  const onFail = useCallback(() => {
    setReady(false);
    const now = Date.now(); drops.current = [...drops.current.filter((t) => now - t < 60000), now];
    if (drops.current.length >= 3) { setFlat(true); return; }
    const again = () => { if (document.hidden) document.addEventListener("visibilitychange", again, { once: true }); else setRun((n) => n + 1); };
    setTimeout(again, 600);
  }, []);
  const onFlatFail = useCallback(() => { setReady(false); setFailed(true); }, []);
  const play = () => { setReady(false); setAsked(true); window.scrollTo({ top: 0, behavior: "instant" }); };
  const still = failed || (reduced && !asked);   // nothing moves: each section shows a rendered picture instead

  return (
    <div className={`site ${still ? "is-still" : "is-live"} ${ready && !still ? "is-ready" : ""}`}>
      <a className="skip" href="#menu">Skip to the menu</a>
      <header className="bar">
        <a className="logo" href="#top">Sixfold</a>
        <nav aria-label="Main"><a href="#menu">Menu</a><a href="#hours">Hours</a><a href="#book">Book</a></nav>
      </header>
      <div className="light" aria-hidden="true" />
      {!still && flat && <Flat onReady={onReady} onFail={onFlatFail} />}
      {!still && !flat && <Suspense fallback={null}><Burger key={run} onReady={onReady} onFail={onFail} /></Suspense>}

      <main>
        <section className="hero" id="top">
          <div className="hero-text">
            <h1>The six‑layer burger</h1>
            <p>Beef, cheddar, tomato and lettuce in a toasted milk bun.{!still && " Scroll to take it apart."}</p>
            <div className="actions">
              <a className="btn" href="#book">Book a table</a>
              {still && !failed && <button className="btn play" type="button" onClick={play}>Play animation</button>}
            </div>
          </div>
          <Still id="open" alt="A burger bursting open: sesame bun, lettuce, tomato, cheddar, beef and bottom bun floating one above the other" eager />
        </section>

        {LAYERS.map((l, i) => (
          <section key={l.id} id={l.id} className={`layer ${i % 2 ? "text-right" : "text-left"}`} style={{ "--own": l.bg }}>
            <div className="layer-in">
              <div className="layer-text"><h2>{l.name}</h2><p>{l.text}</p></div>
              {still && <Still id={l.id} alt="" />}
            </div>
          </section>
        ))}

        <section className="whole" id="whole">
          <div className="whole-in">
            <h2>Now eat it whole</h2>
            {still && <Still id="burger" alt="" />}
            <div className="box-text">
              <h2>Boxed with a coffee</h2>
              <p>One Sixfold and an iced coffee with whipped cream, packed to go.</p>
              <a className="btn" href="#menu" onFocus={still ? undefined : showBox}>See the menu</a>
            </div>
            {still && <Still id="box" alt="An open takeaway box holding a burger and an iced coffee" />}
          </div>
        </section>

        <div className="after">
          <section className="menu" id="menu" aria-labelledby="menu-title">
            <h2 id="menu-title">Menu</h2>
            <div className="menu-cols">
              {MENU.map((g) => (
                <div key={g.group}><h3>{g.group}</h3>
                  <ul>{g.items.map(([name, what, price]) => <li key={name}><span className="dish">{name}</span><span className="price">{price}</span><span className="what">{what}</span></li>)}</ul>
                </div>
              ))}
            </div>
          </section>
          <section className="hours" id="hours" aria-labelledby="hours-title">
            <h2 id="hours-title">Opening hours</h2>
            <dl>{HOURS_TEXT.map(([d, h]) => <div key={d}><dt>{d}</dt><dd>{h}</dd></div>)}</dl>
          </section>
          <Booking still={still} />
          <footer><p>Sixfold is a concept website, not a real restaurant. The dishes, prices and hours are made up.</p><p className="credit">Designed and built by {CREDIT} <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></p></footer>
        </div>
      </main>
    </div>
  );
}
