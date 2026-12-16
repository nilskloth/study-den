/* =========================================================
   Study Den — boot + hash router.
   #/start asks who is practising (core/profiles.js); each child
   has a stage — Year 1, Primary (Year 6 SATs) or Secondary — with
   its own home and nav. A child only sees their own stages.
   ========================================================= */

import { initStore, getStore, setLevel, getProfile, currentYear, setYear } from "./store.js";
import { stagesOf, yearsOf, profileById } from "./profiles.js";
import { renderYear1 } from "../views/year1/home.js";
import { startActivity } from "./activity.js";
import { ensureContent, contentReady } from "./loader.js";
import { subjectList } from "./subjects.js";
import { renderHome } from "../views/home.js";
import { renderPractice } from "../views/practice.js";
import { renderPapers } from "../views/paper.js";
import { renderProgress } from "../views/progress.js";
import { renderStart } from "../views/start.js";
import { renderBoard } from "../views/board.js";
import { renderToday } from "../views/today.js";
import { renderSubjects } from "../views/subjects.js";
import { renderMyProgress } from "../views/my-progress.js";
import { renderMe } from "../views/me.js";
import { avatarHtml } from "./avatar.js";
import { boardToken } from "./kids.js";
import { esc } from "./utils.js";
import { renderFeedback } from "../views/feedback.js";
import { startTickets, unreadCount, refreshMine } from "./tickets.js";
import { startLearning } from "./learning/boot.js";
import { renderSecondary } from "../views/secondary/home.js";
import { renderTeach } from "../views/teach.js";

const ROUTES = [
  { path: "start", render: renderStart },
  { path: "year1", level: "year1", render: renderYear1 },
  { path: "home", level: "primary", render: renderHome },
  { path: "papers", level: "primary", render: renderPapers },
  { path: "practice", level: "primary", render: renderPractice },
  { path: "secondary", level: "secondary", render: renderSecondary },
  { path: "today", render: renderToday },
  { path: "subjects", render: renderSubjects },
  { path: "progress", render: renderMyProgress },
  { path: "me", render: renderMe },
  { path: "board", render: renderBoard },
  { path: "feedback", render: renderFeedback },
  { path: "grown-ups", render: renderProgress },
  { path: "teach", render: renderTeach }
];

/* Phase 3 structure: four tabs (Today · Subjects · Progress · League) and the child's avatar → #/me.
   Year 1 keeps its own big-button home and has no League by default. The subject pages, papers and
   trainers sit under Subjects (their routes are unchanged). */
const TABS = [
  { href: "#/today", label: "Today", match: ["today"], icon: "M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" },
  { href: "#/subjects", label: "Subjects", match: ["subjects", "secondary", "home", "papers", "practice"], icon: "M4 5h16M4 12h16M4 19h10" },
  { href: "#/progress", label: "Progress", match: ["progress"], icon: "M5 20V12M12 20V5M19 20v-7" },
  { href: "#/board", label: "League", match: ["board"], icon: "M8 4h8v5a4 4 0 0 1-8 0zM12 13v4M8 20h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" }
];
const NAV = {
  year1: [
    { href: "#/year1", label: "Home", match: ["year1"], icon: "M4 11 12 4l8 7M6 10v10h12V10" }
  ],
  primary: TABS,
  secondary: TABS
};

/* The nav no longer lists subjects (they're under Subjects); re-drawn after a word-list upload or a new avatar. */
function refreshLanguageNav() {
  const { path, params } = parseHash();
  const level = getStore().settings.level;
  if (level) buildChrome(level, path, params);
}

const HOME = { year1: "#/year1", primary: "#/today", secondary: "#/today" };

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return { path: parts[0] || "", params: parts.slice(1) };
}

function buildChrome(level, path, params) {
  const nav = document.querySelector(".app-nav");
  nav.innerHTML = "";
  const side = document.querySelector(".side-subjects") || document.querySelector(".app-header").appendChild(Object.assign(document.createElement("nav"), { className: "side-subjects" }));
  side.innerHTML = "";
  side.setAttribute("aria-label", "Your subjects");
  const profile = getProfile();
  if (!level || !profile || path === "start" || path === "teach") { document.body.classList.remove("has-tabs"); return; }
  /* wide screens: every subject one click away (a sidebar, css/app.css); phones use the Subjects tab */
  if (NAV[level] === TABS) {
    const here = location.hash;
    side.innerHTML = `<p class="side-head">Subjects</p>` + subjectList(profile).map(s =>
      `<a href="${s.href}" class="${here === s.href || here.startsWith(s.href + "/") ? "active" : ""}" style="--subj: var(--c-${s.theme})"><span class="side-dot" aria-hidden="true"></span>${esc(s.label)}</a>`).join("");
  }
  const items = NAV[level] || TABS;
  const active = items.find(i => i.match.includes(path));
  items.forEach(i => {
    const a = document.createElement("a");
    a.href = i.href;
    a.className = "tab";
    a.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${i.icon}"/></svg><span>${i.label}</span>`;
    if (i === active) { a.classList.add("active"); a.setAttribute("aria-current", "page"); }
    nav.appendChild(a);
  });
  document.body.classList.toggle("has-tabs", items.length > 1);

  const me = document.createElement("a");
  me.href = "#/me";
  me.className = `me-link${path === "me" ? " active" : ""}`;
  me.title = `${profile.name} · ${currentYear()} — your profile`;
  me.innerHTML = `${avatarHtml(profile, 34)}<span class="me-name">${esc(profile.name.split(" ")[0])}</span>`;
  if (unreadCount(profile.id)) me.insertAdjacentHTML("beforeend", `<span class="nav-dot" aria-label="new reply">●</span>`);
  nav.appendChild(me);
}

function route() {
  const store = getStore();
  const profile = getProfile();
  let { path, params } = parseHash();
  /* the teacher side (#/teach…) is not a child's: no profile, no tabs, no redirects */
  const adult = path === "grown-ups" || path === "teach";
  if (!profile && path !== "start" && !adult) { location.replace("#/start"); return; }
  if (profile && path !== "teach") refreshMine().catch(() => {});
  /* a kids' account sets up its school and form once (after joining, or the first visit after this came in) */
  if (profile?.account && !profileById(profile.id)?.setup && boardToken(profile.id) && path !== "start" && !adult && !(path === "me" && params[0] === "setup")) {
    location.replace("#/me/setup"); return;
  }   // at most every 5 min; approved "I was right"s count from now
  const allowed = stagesOf(profile);
  let level = allowed.includes(store.settings.level) ? store.settings.level : profile?.stage;

  if (!path) { location.replace(HOME[level]); return; }

  const match = ROUTES.find(r => r.path === path);
  if (!match) { location.replace(HOME[level]); return; }
  /* another child's stage (e.g. an old bookmark): go home instead */
  if (match.level && !allowed.includes(match.level)) { location.replace(HOME[profile.stage]); return; }

  /* A deep link into the child's other stage switches stage. */
  if (match.level && match.level !== level) {
    const y = yearsOf(profile).find(x => x.stage === match.level);
    y ? setYear(y.year) : setLevel(match.level);
    level = match.level;
  }

  buildChrome(level, path, params);

  /* Each page gets its own fresh box inside #view: a page that is still loading or marking when the child
     moves on writes into its own box, which is no longer on screen — never over the next page.
     (Saving results for the right child: childLock() in core/store.js.) */
  const view = document.getElementById("view");
  const page = document.createElement("div");
  page.className = "page";
  view.replaceChildren(page);
  if (match.level === "primary" && !contentReady()) {          // Year 6 banks: fetched on first use
    page.innerHTML = `<div class="card"><p class="muted">Getting your questions ready…</p></div>`;
    const was = location.hash;
    ensureContent().then(() => { if (location.hash === was) route(); }).catch(err => {
      page.innerHTML = `<div class="card"><h2 style="margin-top:0;">Something needs fixing</h2>
        <p>The question files couldn't load. Check your connection and refresh the page.</p><p class="muted">${esc(String(err.message || err))}</p></div>`;
    });
    return;
  }
  match.render(page, params);
}

(async function boot() {
  const view = document.getElementById("view");
  try {
    initStore();
    startActivity();
    startTickets();
    startLearning(() => getProfile()?.id);
    window.addEventListener("hashchange", route);
    route();
    refreshLanguageNav();
    window.addEventListener("langs-changed", refreshLanguageNav);   // after a word-list upload
    window.addEventListener("tickets-changed", refreshLanguageNav);  // a grown-up replied: dot on the avatar
    window.addEventListener("avatar-changed", refreshLanguageNav);
    console.log("Study Den ready");
  } catch (err) {
    console.error("Failed to start:", err);
    view.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;">Something needs fixing</h2>
        <p>The question files couldn't load. Check your connection and refresh the page.</p>
        <p class="muted">${String(err.message || err)}</p>
      </div>`;
  }
})();
