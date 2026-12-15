/* =========================================================
   Avatars: a child picks an animal and a colour (never a photo).
   Kept on the device in the child's settings.avatar = { a, c };
   none chosen = their initial on a colour from their id.
   ========================================================= */

import { esc } from "./utils.js";
import { peekStore } from "./store.js";

export const ANIMALS = ["🦊", "🐼", "🐯", "🦉", "🐸", "🐙", "🦁", "🐨", "🐧", "🦄", "🐢", "🐬", "🦖", "🐝", "🐺", "🦜"];
export const COLOURS = ["#2f6fdb", "#1f8a4c", "#c9480f", "#7b4fd6", "#c0397a", "#0f8a94", "#b8860b", "#475569"];

/* "Sam Brown" → "SB", "Finn" → "F". Never the class or school (the badge shows on the leaderboard). */
export const initials = name => String(name || "?").trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join("") || "?";

const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function avatarOf(p) {
  if (!p) return { a: "", c: COLOURS[7] };
  const own = peekStore(p.id)?.settings?.avatar;
  return {
    a: own && ANIMALS.includes(own.a) ? own.a : "",
    c: own && COLOURS.includes(own.c) ? own.c : COLOURS[hash(p.id) % COLOURS.length]
  };
}

export function avatarHtml(p, size = 32, override = null) {
  const { a, c } = override || avatarOf(p);
  const ini = esc(initials(p?.name));
  return `<span class="sd-avatar" style="--av:${c};width:${size}px;height:${size}px;font-size:${Math.round(size * (a ? 0.58 : ini.length > 1 ? 0.38 : 0.46))}px" aria-hidden="true">${a || ini}</span>`;
}
