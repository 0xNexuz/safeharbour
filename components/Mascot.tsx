"use client";

/**
 * "Coinlings": original coin-bodied mascots, one per currency.
 * Each is assembled from the currency code alone (a head feature and one accessory picked by a hash),
 * so they differ by shape, not by any national imagery. The mood is driven by real data.
 */
export type Mood = "up" | "down" | "flat";

function hash(code: string): number {
  let h = 7;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const INK = "#0c0c0c";
const PAPER = "#f6f4ee";

function Top({ kind }: { kind: number }) {
  switch (kind) {
    case 0: // sprout
      return (<g><path d="M60 34 V20" /><path d="M60 22 C50 10 42 16 46 24 C52 26 57 25 60 22Z" fill={PAPER} /><path d="M60 22 C70 8 80 14 75 23 C69 26 63 25 60 22Z" fill={PAPER} /></g>);
    case 1: // antenna
      return (<g><path d="M60 34 C58 26 64 22 62 14" fill="none" /><circle cx="62" cy="11" r="5" fill={INK} /></g>);
    case 2: // beanie
      return (<g><path d="M33 46 C36 22 84 22 87 46 Z" fill={INK} /><path d="M31 46 H89" strokeWidth="7" /><circle cx="60" cy="19" r="6" fill={PAPER} /></g>);
    case 3: // tuft
      return (<g fill="none"><path d="M52 35 C48 26 50 20 44 16" /><path d="M60 34 C60 24 62 18 60 11" /><path d="M68 35 C72 27 70 21 77 17" /></g>);
    case 4: // round ears
      return (<g><circle cx="33" cy="42" r="10" fill={PAPER} /><circle cx="87" cy="42" r="10" fill={PAPER} /><circle cx="33" cy="42" r="3.5" fill={INK} stroke="none" /><circle cx="87" cy="42" r="3.5" fill={INK} stroke="none" /></g>);
    case 5: // pennant
      return (<g><path d="M60 34 V8" /><path d="M60 9 L82 15 L60 22 Z" fill={INK} /></g>);
    case 6: // flat cap
      return (<g><path d="M36 43 C40 26 80 26 84 43 Z" fill={PAPER} /><path d="M32 44 H98" strokeWidth="6" /></g>);
    default: // propeller
      return (<g><path d="M60 34 V22" /><g className="spin"><ellipse cx="47" cy="20" rx="13" ry="4.5" fill={PAPER} /><ellipse cx="73" cy="20" rx="13" ry="4.5" fill={PAPER} /></g><circle cx="60" cy="20" r="3" fill={INK} /></g>);
  }
}

export default function Mascot({ code, symbol, mood = "flat", size = 120, idle = true, title }: { code: string; symbol: string; mood?: Mood; size?: number; idle?: boolean; title?: string }) {
  const h = hash(code);
  const top = h % 8;
  const acc = (h >> 3) % 4;
  const fs = symbol.length >= 3 ? 17 : symbol.length === 2 ? 22 : 28;
  const mouth = mood === "up" ? "M49 80 Q60 92 71 80" : mood === "down" ? "M50 86 Q60 77 70 86" : "M51 83 H69";
  const arms =
    mood === "up"
      ? ["M22 70 C10 60 10 48 14 40", "M98 70 C110 60 110 48 106 40"]
      : mood === "down"
        ? ["M22 82 C12 90 12 100 16 108", "M98 82 C108 90 108 100 104 108"]
        : ["M21 76 C10 80 8 88 10 96", "M99 76 C110 80 112 88 110 96"];
  return (
    <svg className={`mascot ${idle ? "idle" : ""} mood-${mood}`} width={size} height={(size * 150) / 120} viewBox="0 0 120 150" role="img" aria-label={title ?? `${code} mascot`} style={{ animationDelay: `${-(h % 20) / 10}s` }}>
      <ellipse className="shadow" cx="60" cy="141" rx="30" ry="5" fill={INK} opacity="0.16" />
      <g className="body" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M46 114 V131 H38" /><path d="M74 114 V131 H82" />
        <path d={arms[0]} /><path d={arms[1]} />
        <Top kind={top} />
        <circle cx="60" cy="76" r="41" fill={PAPER} />
        <circle cx="60" cy="76" r="34" strokeWidth="1.5" strokeDasharray="2 5" />
        <g className="eyes" stroke="none" fill={INK}><ellipse cx="47" cy="66" rx="4.2" ry="5" /><ellipse cx="73" cy="66" rx="4.2" ry="5" /></g>
        {acc === 1 && (<g strokeWidth="2.5"><circle cx="47" cy="66" r="9.5" /><circle cx="73" cy="66" r="9.5" /><path d="M56.5 66 H63.5" /></g>)}
        {acc === 2 && (<g stroke="none" fill={INK}><circle cx="37" cy="76" r="1.6" /><circle cx="41" cy="80" r="1.6" /><circle cx="83" cy="76" r="1.6" /><circle cx="79" cy="80" r="1.6" /></g>)}
        {acc === 3 && (<g strokeWidth="2.5"><path d="M40 55 L52 58" /><path d="M80 55 L68 58" /></g>)}
        <path d={mouth} strokeWidth="3.5" />
        {mood === "down" && <path className="sweat" d="M96 44 C92 51 93 56 97 56 C101 56 101 51 96 44Z" fill={PAPER} strokeWidth="2.5" />}
        {mood === "up" && (<g className="spark" strokeWidth="2.5"><path d="M101 26 V36" /><path d="M96 31 H106" /></g>)}
      </g>
      <text x="60" y={104} textAnchor="middle" fontFamily="'Space Mono', ui-monospace, monospace" fontWeight="700" fontSize={fs} fill={INK}>{symbol}</text>
    </svg>
  );
}
