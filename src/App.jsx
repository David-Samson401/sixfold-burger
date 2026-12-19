import { lazy, Suspense, useCallback, useState, useSyncExternalStore } from "react";
import Booking from "./Booking.jsx";
import { CREDIT, HOURS_TEXT, LAYERS, MENU, WHATSAPP } from "./content.js";

const Burger = lazy(() => import("./Burger.jsx"));
const query = window.matchMedia("(prefers-reduced-motion: reduce)");
const watch = (cb) => { query.addEventListener("change", cb); return () => query.removeEventListener("change", cb); };

const Still = ({ id, alt, eager }) => <img className="still" src={`./stills/${id}.webp`} width="1000" height="1000" alt={alt} loading={eager ? "eager" : "lazy"} />;

// reaching the button with the keyboard scrolls to the moment it is on screen
const showBox = (e) => {
  if (!e.target.matches(":focus-visible")) return;
  window.scrollTo({ top: document.getElementById("whole").getBoundingClientRect().top + window.scrollY + window.innerHeight * 0.85 });
};

export default function App() {
  const reduced = useSyncExternalStore(watch, () => query.matches);
  const [failed, setFailed] = useState(false), [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []), onFail = useCallback(() => setFailed(true), []);
  const still = reduced || failed;   // no 3D: each section shows a rendered picture instead

  return (
    <div className={`site ${still ? "is-still" : "is-live"} ${ready && !still ? "is-ready" : ""}`}>
      <a className="skip" href="#menu">Skip to the menu</a>
      <header className="bar">
        <a className="logo" href="#top">Sixfold</a>
        <nav aria-label="Main"><a href="#menu">Menu</a><a href="#hours">Hours</a><a href="#book">Book</a></nav>
      </header>
      <div className="light" aria-hidden="true" />
      {!still && <Suspense fallback={null}><Burger onReady={onReady} onFail={onFail} /></Suspense>}

      <main>
        <section className="hero" id="top">
          <div className="hero-text">
            <h1>The six‑layer burger</h1>
            <p>Beef, cheddar, tomato and lettuce in a toasted milk bun.{!still && " Scroll to take it apart."}</p>
            <a className="btn" href="#book">Book a table</a>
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
