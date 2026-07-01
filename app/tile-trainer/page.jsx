"use client";

import React, { useState, useMemo, useCallback } from "react";

/**
 * Tile by Tile — American Mahjong tile-recognition trainer.
 *
 * A free, embeddable lead-magnet tool. Two modes:
 *   • Learn  — a reference wall of every tile with its American name
 *   • Quiz   — endless multiple-choice recognition drill with streak tracking
 *
 * NOTE ON MONETIZATION: This teaches the standard 42-tile-face set, which is
 * NOT copyrighted. It deliberately does NOT reproduce the NMJL card's hands
 * (that IS copyrighted). In production, gate "save my streak" behind an email
 * capture — that's the whole point of the free tool.
 *
 * Drops straight into a Next.js app: rename to a page/component, done.
 */

// ---- Palette (garden-party / chinoiserie, tuned to the 45+ buyer — NOT navy/gold) ----
const C = {
  cream: "#FBF7EF",
  paper: "#FFFEFB",
  sage: "#5C7A5E",
  sageDeep: "#3E5A40",
  rose: "#C97D6D",
  gold: "#C4A24C",
  ink: "#2E2A26",
  inkSoft: "#6B655C",
  line: "#E6DECB",
  greenTileFace: "#F6F1E4",
  correct: "#5C7A5E",
  wrong: "#C97D6D",
};

// ---------------------------------------------------------------------------
// Tile data — the standard set. American names are what the quiz tests.
// ---------------------------------------------------------------------------
const CJK_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

function buildTiles() {
  const t = [];
  for (let v = 1; v <= 9; v++) t.push({ key: `bam${v}`, suit: "bam", value: v, name: `${v} Bam` });
  for (let v = 1; v <= 9; v++) t.push({ key: `crak${v}`, suit: "crak", value: v, name: `${v} Crak` });
  for (let v = 1; v <= 9; v++) t.push({ key: `dot${v}`, suit: "dot", value: v, name: `${v} Dot` });
  [["N", "North"], ["E", "East"], ["S", "South"], ["W", "West"]].forEach(([w, name]) =>
    t.push({ key: `wind${w}`, suit: "wind", wind: w, name })
  );
  t.push({ key: "dragRed", suit: "dragon", drag: "red", name: "Red Dragon" });
  t.push({ key: "dragGreen", suit: "dragon", drag: "green", name: "Green Dragon" });
  t.push({ key: "dragSoap", suit: "dragon", drag: "soap", name: "Soap (White)" });
  t.push({ key: "flower", suit: "flower", name: "Flower" });
  t.push({ key: "joker", suit: "joker", name: "Joker" });
  return t;
}

const SUIT_GROUPS = [
  { id: "bam", label: "Bams", blurb: "Bamboo. Green sticks — the One is a bird." },
  { id: "crak", label: "Craks", blurb: "Characters. A number over the 萬 symbol." },
  { id: "dot", label: "Dots", blurb: "Circles. Just count the dots." },
  { id: "wind", label: "Winds", blurb: "North, East, South, West." },
  { id: "dragon", label: "Dragons", blurb: "Red, Green, and Soap (the White)." },
  { id: "bonus", label: "Flowers & Jokers", blurb: "Flowers are bonus; Jokers are wild." },
];

// ---------------------------------------------------------------------------
// Tile face artwork
// ---------------------------------------------------------------------------
function DotPattern({ value }) {
  // circle center positions on a 100x140 face, arranged to read the count
  const P = {
    1: [[50, 70]],
    2: [[50, 45], [50, 95]],
    3: [[30, 40], [50, 70], [70, 100]],
    4: [[33, 45], [67, 45], [33, 95], [67, 95]],
    5: [[33, 45], [67, 45], [50, 70], [33, 95], [67, 95]],
    6: [[33, 38], [67, 38], [33, 70], [67, 70], [33, 102], [67, 102]],
    7: [[33, 34], [67, 34], [33, 62], [67, 62], [50, 78], [33, 104], [67, 104]],
    8: [[33, 30], [67, 30], [33, 57], [67, 57], [33, 84], [67, 84], [33, 111], [67, 111]],
    9: [[30, 34], [50, 34], [70, 34], [30, 70], [50, 70], [70, 70], [30, 106], [50, 106], [70, 106]],
  }[value];
  const colors = ["#2C6E8F", "#B8452F", "#2F7A4E"];
  return (
    <svg viewBox="0 0 100 140" width="100%" height="100%">
      {P.map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r="9.5" fill={colors[(value + i) % 3]} />
          <circle cx={cx} cy={cy} r="4.2" fill={C.greenTileFace} />
        </g>
      ))}
    </svg>
  );
}

function BamStick({ x, y }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x="-3.5" y="-13" width="7" height="26" rx="3.5" fill="#2F7A4E" />
      <rect x="-3.5" y="-1.6" width="7" height="3.2" fill="#1E5233" />
      <circle cx="0" cy="-13" r="2.4" fill="#B8452F" />
    </g>
  );
}

function BamPattern({ value }) {
  if (value === 1) {
    // The One Bam is traditionally a bird.
    return (
      <svg viewBox="0 0 100 140" width="100%" height="100%">
        <ellipse cx="50" cy="80" rx="20" ry="24" fill="#2F7A4E" />
        <circle cx="50" cy="48" r="15" fill="#2F7A4E" />
        <path d="M50 60 Q70 66 74 90 Q60 84 50 78 Z" fill="#256B42" />
        <polygon points="63,46 78,50 63,54" fill="#C4A24C" />
        <circle cx="55" cy="45" r="3" fill="#FBF7EF" />
        <circle cx="55" cy="45" r="1.4" fill="#2E2A26" />
        <path d="M46 104 Q50 118 54 104" stroke="#B8452F" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  const rows = {
    2: [[50, 52], [50, 92]],
    3: [[50, 40], [50, 72], [50, 104]],
    4: [[35, 52], [65, 52], [35, 92], [65, 92]],
    5: [[35, 45], [65, 45], [50, 72], [35, 99], [65, 99]],
    6: [[35, 40], [65, 40], [35, 72], [65, 72], [35, 104], [65, 104]],
    7: [[50, 34], [35, 62], [65, 62], [35, 88], [65, 88], [35, 114], [65, 114]],
    8: [[35, 38], [65, 38], [35, 66], [65, 66], [35, 94], [65, 94], [35, 118], [65, 118]],
    9: [[32, 40], [50, 40], [68, 40], [32, 72], [50, 72], [68, 72], [32, 104], [50, 104], [68, 104]],
  }[value];
  return (
    <svg viewBox="0 0 100 140" width="100%" height="100%">
      {rows.map(([x, y], i) => <BamStick key={i} x={x} y={y} />)}
    </svg>
  );
}

function GlyphFace({ top, bottom, topColor, bottomColor }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", lineHeight: 1 }}>
      <span style={{ fontSize: bottom ? "2.5rem" : "3.6rem", color: topColor, fontWeight: 600, fontFamily: "Georgia, 'Songti SC', serif" }}>{top}</span>
      {bottom && <span style={{ fontSize: "2.6rem", color: bottomColor, fontWeight: 600, fontFamily: "Georgia, 'Songti SC', serif", marginTop: 4 }}>{bottom}</span>}
    </div>
  );
}

function TileFace({ tile }) {
  switch (tile.suit) {
    case "dot":
      return <DotPattern value={tile.value} />;
    case "bam":
      return <BamPattern value={tile.value} />;
    case "crak":
      return <GlyphFace top={CJK_NUM[tile.value]} bottom="萬" topColor="#2C6E8F" bottomColor="#B8452F" />;
    case "wind": {
      const g = { N: "北", E: "東", S: "南", W: "西" }[tile.wind];
      return <GlyphFace top={g} topColor="#2C6E8F" />;
    }
    case "dragon":
      if (tile.drag === "red") return <GlyphFace top="中" topColor="#B8452F" />;
      if (tile.drag === "green") return <GlyphFace top="發" topColor="#2F7A4E" />;
      return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>
          <div style={{ width: "58%", height: "68%", border: `4px solid #2C6E8F`, borderRadius: 8 }} />
        </div>
      );
    case "flower":
      return (
        <svg viewBox="0 0 100 140" width="100%" height="100%">
          <g transform="translate(50,70)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-22" rx="12" ry="20" fill={C.rose} transform={`rotate(${a})`} />
            ))}
            <circle r="12" fill={C.gold} />
          </g>
        </svg>
      );
    case "joker":
      return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", padding: 8 }}>
          <span style={{ fontSize: "1.5rem", fontWeight: 800, letterSpacing: 1, color: C.rose, transform: "rotate(-8deg)", fontFamily: "Georgia, serif" }}>JOKER</span>
        </div>
      );
    default:
      return null;
  }
}

function Tile({ tile, size = 88, onClick, dim, highlight }) {
  const h = Math.round(size * 1.36);
  return (
    <div
      onClick={onClick}
      style={{
        width: size,
        height: h,
        background: `linear-gradient(160deg, ${C.paper}, ${C.greenTileFace})`,
        borderRadius: size * 0.16,
        border: `1px solid ${C.line}`,
        boxShadow: highlight
          ? `0 0 0 3px ${highlight}, 0 6px 14px rgba(46,42,38,0.14)`
          : "0 4px 10px rgba(46,42,38,0.12), inset 0 1px 0 rgba(255,255,255,0.7)",
        padding: size * 0.08,
        boxSizing: "border-box",
        opacity: dim ? 0.35 : 1,
        cursor: onClick ? "pointer" : "default",
        transition: "transform .12s ease, box-shadow .12s ease, opacity .2s ease",
        flex: "0 0 auto",
      }}
      onMouseEnter={(e) => onClick && (e.currentTarget.style.transform = "translateY(-3px)")}
      onMouseLeave={(e) => onClick && (e.currentTarget.style.transform = "translateY(0)")}
    >
      <div style={{ width: "100%", height: "100%" }}>
        <TileFace tile={tile} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Learn mode
// ---------------------------------------------------------------------------
function Learn({ tiles }) {
  const groupOf = (t) =>
    t.suit === "flower" || t.suit === "joker" ? "bonus" : t.suit;
  return (
    <div>
      {SUIT_GROUPS.map((g) => {
        const items = tiles.filter((t) => groupOf(t) === g.id);
        return (
          <div key={g.id} style={{ marginBottom: 30 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 4 }}>
              <h3 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: "1.35rem", color: C.sageDeep }}>{g.label}</h3>
              <span style={{ fontSize: ".85rem", color: C.inkSoft }}>{g.blurb}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 12 }}>
              {items.map((t) => (
                <div key={t.key} style={{ textAlign: "center" }}>
                  <Tile tile={t} size={72} />
                  <div style={{ marginTop: 6, fontSize: ".8rem", color: C.ink, fontWeight: 600 }}>{t.name}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quiz mode
// ---------------------------------------------------------------------------
function sample(arr, n, exclude) {
  const pool = arr.filter((x) => x !== exclude);
  const out = [];
  while (out.length < n && pool.length) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return out;
}

function Quiz({ tiles }) {
  const names = useMemo(() => tiles.map((t) => t.name), [tiles]);
  const nextQ = useCallback(() => {
    const answer = tiles[Math.floor(Math.random() * tiles.length)];
    const distractors = sample(names, 3, answer.name);
    const options = [answer.name, ...distractors].sort(() => Math.random() - 0.5);
    return { tile: answer, options };
  }, [tiles, names]);

  const [q, setQ] = useState(nextQ);
  const [picked, setPicked] = useState(null);
  const [stats, setStats] = useState({ seen: 0, right: 0, streak: 0, best: 0 });

  const choose = (opt) => {
    if (picked) return;
    setPicked(opt);
    const correct = opt === q.tile.name;
    setStats((s) => {
      const streak = correct ? s.streak + 1 : 0;
      return {
        seen: s.seen + 1,
        right: s.right + (correct ? 1 : 0),
        streak,
        best: Math.max(s.best, streak),
      };
    });
  };

  const advance = () => {
    setPicked(null);
    setQ(nextQ());
  };

  const acc = stats.seen ? Math.round((stats.right / stats.seen) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      {/* scoreboard */}
      <div style={{ display: "flex", gap: 10, marginBottom: 22, flexWrap: "wrap", justifyContent: "center" }}>
        {[
          ["Streak", stats.streak],
          ["Best", stats.best],
          ["Accuracy", stats.seen ? `${acc}%` : "—"],
        ].map(([label, val]) => (
          <div key={label} style={{ background: C.paper, border: `1px solid ${C.line}`, borderRadius: 12, padding: "8px 18px", textAlign: "center", minWidth: 78 }}>
            <div style={{ fontFamily: "Georgia, serif", fontSize: "1.5rem", color: C.sageDeep, lineHeight: 1 }}>{val}</div>
            <div style={{ fontSize: ".68rem", letterSpacing: 1, textTransform: "uppercase", color: C.inkSoft, marginTop: 3 }}>{label}</div>
          </div>
        ))}
      </div>

      <p style={{ margin: "0 0 16px", color: C.inkSoft, fontSize: ".9rem" }}>What tile is this?</p>
      <Tile tile={q.tile} size={104} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 26, width: "100%", maxWidth: 420 }}>
        {q.options.map((opt) => {
          const isAnswer = opt === q.tile.name;
          const isPicked = opt === picked;
          let bg = C.paper, color = C.ink, border = C.line;
          if (picked) {
            if (isAnswer) { bg = C.correct; color = "#fff"; border = C.correct; }
            else if (isPicked) { bg = C.wrong; color = "#fff"; border = C.wrong; }
            else { color = C.inkSoft; }
          }
          return (
            <button
              key={opt}
              onClick={() => choose(opt)}
              disabled={!!picked}
              style={{
                background: bg, color, border: `1.5px solid ${border}`,
                borderRadius: 12, padding: "13px 10px", fontSize: "1rem", fontWeight: 600,
                cursor: picked ? "default" : "pointer", fontFamily: "Georgia, serif",
                transition: "all .12s ease",
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>

      <button
        onClick={advance}
        disabled={!picked}
        style={{
          marginTop: 24, background: picked ? C.sageDeep : "transparent",
          color: picked ? "#fff" : C.inkSoft, border: `1.5px solid ${picked ? C.sageDeep : C.line}`,
          borderRadius: 999, padding: "11px 34px", fontSize: ".95rem", fontWeight: 600,
          cursor: picked ? "pointer" : "not-allowed", letterSpacing: .3,
        }}
      >
        Next tile →
      </button>

      {/* Email-capture placeholder — the actual funnel lives here in production */}
      {stats.best >= 5 && (
        <div style={{ marginTop: 30, background: "#F4EFE2", border: `1px dashed ${C.gold}`, borderRadius: 14, padding: "16px 20px", maxWidth: 420, textAlign: "center" }}>
          <div style={{ fontFamily: "Georgia, serif", color: C.sageDeep, fontSize: "1.05rem", marginBottom: 4 }}>Nice streak of {stats.best}. 🀄</div>
          <div style={{ fontSize: ".85rem", color: C.inkSoft }}>
            In the live version, this is where you capture an email to save progress and send the free beginner guide.
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------
export default function App() {
  const tiles = useMemo(buildTiles, []);
  const [mode, setMode] = useState("learn");

  return (
    <div style={{ background: C.cream, minHeight: "100vh", color: C.ink, fontFamily: "-apple-system, Segoe UI, Roboto, sans-serif" }}>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "34px 20px 60px" }}>
        <header style={{ textAlign: "center", marginBottom: 26 }}>
          <div style={{ fontSize: ".72rem", letterSpacing: 3, textTransform: "uppercase", color: C.gold, fontWeight: 700 }}>American Mahjong</div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "2.5rem", margin: "6px 0 4px", color: C.sageDeep, fontWeight: 600 }}>Tile by Tile</h1>
          <p style={{ margin: 0, color: C.inkSoft, fontSize: ".98rem" }}>Learn to read every tile before you sit down at the table.</p>
        </header>

        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 30 }}>
          {[["learn", "Learn"], ["quiz", "Quiz me"]].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              style={{
                background: mode === id ? C.sageDeep : C.paper,
                color: mode === id ? "#fff" : C.ink,
                border: `1.5px solid ${mode === id ? C.sageDeep : C.line}`,
                borderRadius: 999, padding: "9px 26px", fontSize: ".95rem", fontWeight: 600,
                cursor: "pointer", letterSpacing: .3,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "learn" ? <Learn tiles={tiles} /> : <Quiz tiles={tiles} />}

        <footer style={{ marginTop: 50, textAlign: "center", fontSize: ".75rem", color: C.inkSoft }}>
          Teaches the standard 42-face tile set · Not affiliated with the National Mah Jongg League
        </footer>
      </div>
    </div>
  );
}
