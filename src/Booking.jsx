import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { HOURS } from "./content.js";
import Pick from "./Pick.jsx";

// ThreeUI Community (MIT). Loaded only when the booking section is near.
const Dots = lazy(() => import("@designcodeio/threeui/components/DotMatrixBackground").then((m) => ({ default: m.DotMatrixBackground })));

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const day = (s) => new Date(`${s}T12:00`);
const clock = (h) => `${((Math.floor(h) + 11) % 12) + 1}:${h % 1 ? "30" : "00"} ${h >= 12 ? "pm" : "am"}`;

// half-hour slots, last one an hour before closing
function slots(date) {
  const open = HOURS[day(date).getDay()]; if (!open) return [];
  const out = []; for (let h = open[0]; h <= open[1] - 1; h += 0.5) out.push(h); return out;
}
function nextOpenDay() {
  const d = new Date(); do d.setDate(d.getDate() + 1); while (!HOURS[d.getDay()]); return iso(d);
}

const PEOPLE = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), text: String(n) }));

export default function Booking({ still }) {
  const [date, setDate] = useState(nextOpenDay), [time, setTime] = useState(19), [people, setPeople] = useState("2");
  const [done, setDone] = useState(""), [near, setNear] = useState(false);
  const box = useRef(null), result = useRef(null);
  const times = date ? slots(date) : [], closed = date && !times.length, chosen = times.includes(time) ? time : times.at(-1);

  useEffect(() => {
    if (still) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: "300px" });
    seen.observe(box.current); return () => seen.disconnect();
  }, [still]);
  useEffect(() => { if (done) result.current.focus(); }, [done]);

  const submit = (e) => {
    e.preventDefault(); if (closed) return;
    const when = day(date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    setDone(`Table for ${people} on ${when} at ${clock(chosen)}.`);
  };

  return (
    <section className="book" id="book" ref={box} aria-labelledby="book-title">
      {near && !still && <div className="dots" aria-hidden="true" style={{ "--dpr": Math.min(window.devicePixelRatio, 2) }}><Suspense fallback={null}><Dots gridScale={34} opacity={1} radius={0.16} /></Suspense></div>}
      <div className="book-in">
        <h2 id="book-title">Book a table</h2>
        {done ? (
          <div className="result" ref={result} tabIndex={-1} role="status">
            <p className="big">{done}</p>
            <p>This is a demo, so nothing was sent and no table is held.</p>
            <button className="btn" type="button" onClick={() => setDone("")}>Change the booking</button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>Day<input type="date" required min={iso(new Date())} value={date} onChange={(e) => setDate(e.target.value)} aria-describedby={closed ? "closed" : undefined} aria-invalid={closed ? true : undefined} /></label>
            <Pick label="Time" options={times.map((h) => ({ value: h, text: clock(h) }))} value={chosen} onChange={setTime} empty="Closed" />
            <Pick label="People" options={PEOPLE} value={people} onChange={setPeople} />
            <button className="btn" type="submit">Book this table</button>
            {closed && <p className="error" id="closed" role="alert">We're closed on Mondays. Please pick another day.</p>}
            <p className="note">Demo form. It doesn't send or save anything.</p>
          </form>
        )}
      </div>
    </section>
  );
}
