import { useEffect, useId, useRef, useState } from "react";

// A dropdown whose list opens from the bottom line of its box. The browser's own list can't be placed: macOS draws it over the box.
// Works like a normal one for keyboards and screen readers: arrows, Home, End, Enter, Space, Escape, Tab, or typing the first characters.
export default function Pick({ label, options, value, onChange, empty }) {
  const id = useId(), root = useRef(null), list = useRef(null), typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false), [on, setOn] = useState(0);
  const chosen = options.findIndex((o) => o.value === value), off = !options.length;

  const show = () => { if (!off) { setOn(Math.max(0, chosen)); setOpen(true); } };
  const choose = (i) => { onChange(options[i].value); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    list.current.scrollIntoView({ block: "nearest" });   // low on the page, bring the whole list into view
    const away = (e) => { if (!root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", away); return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const l = list.current, o = l.children[on]; if (!o) return;
    if (o.offsetTop < l.scrollTop) l.scrollTop = o.offsetTop; else if (o.offsetTop + o.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = o.offsetTop + o.offsetHeight - l.clientHeight;
  }, [open, on]);

  const keys = (e) => {
    if (off || e.ctrlKey || e.metaKey) return;
    const k = e.key, last = options.length - 1;
    if (k === "Tab") { if (open) choose(on); return; }
    if (k === "Escape") { if (open) { e.preventDefault(); setOpen(false); } return; }
    if (k === "Enter" || (k === " " && !typed.current.text)) { e.preventDefault(); if (open) choose(on); else show(); return; }
    const to = { ArrowDown: Math.min(last, on + 1), ArrowUp: Math.max(0, on - 1), Home: 0, End: last }[k];
    if (to !== undefined) { e.preventDefault(); if (open) setOn(to); else show(); return; }
    if (k.length === 1) {
      const t = typed.current; t.text = e.timeStamp - t.at < 700 ? t.text + k.toLowerCase() : k.toLowerCase(); t.at = e.timeStamp;
      const hit = options.findIndex((o) => o.text.toLowerCase().startsWith(t.text)); setTimeout(() => { if (performance.now() - t.at >= 690) t.text = ""; }, 700);
      if (hit >= 0) { setOn(hit); setOpen(true); }
    }
  };

  return (
    <div className="field" ref={root} onKeyDown={keys} onBlur={(e) => { if (e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false); }}>
      <span id={`${id}l`}>{label}</span>
      <div className={`pick ${open ? "is-open" : ""}`}>
        <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}o`} aria-labelledby={`${id}l ${id}v`} aria-activedescendant={open ? `${id}-${on}` : undefined} disabled={off} onClick={() => (open ? setOpen(false) : show())}>
          <span id={`${id}v`}>{off ? empty : options[chosen]?.text}</span>
        </button>
        <ul id={`${id}o`} ref={list} role="listbox" aria-labelledby={`${id}l`} tabIndex={-1} hidden={!open}>
          {options.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} className={i === on ? "is-on" : ""} onPointerMove={() => setOn(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}>{o.text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
