// The page's script. At /report/ and /is/ it asks GitHub about a person and lets the Blood code in
// vampyr.wasm turn the answers into the page. The username goes to api.github.com, and to a public
// service that reads the contribution graph, because GitHub lets no other site read that.
import { Lab, inTurn, join, today } from "./blood.js";

const base = new URL(".", import.meta.url).pathname.slice(0, -1);
const ko = document.documentElement.lang === "ko" ? 1 : 0;
const home = `${base}${ko ? "/ko" : ""}/`;
const pause = ms => new Promise(done => setTimeout(done, ms));

/** Long diagnoses shrink until they fit the sticker. */
function fit() {
  const title = document.getElementById("diagnosis"), range = document.createRange();
  if (!title) return;
  title.style.fontSize = "";
  range.selectNodeContents(title);
  const wide = range.getBoundingClientRect().width, room = title.clientWidth;
  if (wide > room) title.style.fontSize = `${parseFloat(getComputedStyle(title).fontSize) * room / wide * .99}px`;
}

/** Shows the picture of the report, `picture` or else the file that "Save picture" links to.
 * Phones pass it to an app along with the words. Elsewhere "Post to X" copies it, to be pasted. */
async function prepareShare(picture) {
  const save = document.querySelector("a.save"), post = document.querySelector(".act .post"), send = document.querySelector("dialog.send");
  if (!save) return;
  if (picture) {
    save.href = URL.createObjectURL(picture);
    for (const img of document.querySelectorAll(".share .card, .send img")) img.src = save.href;
  } else picture = await fetch(save.href).then(r => r.ok ? r.blob() : null).catch(() => null);
  if (!picture) return;
  const files = [new File([picture], save.download, { type: "image/png" })];
  const share = async (event, data) => { event.preventDefault(); await navigator.share(data).catch(() => {}); }; // closing the menu is not an error
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
    const words = new URL(post.href).searchParams;
    post.textContent = post.dataset.share;
    post.addEventListener("click", event => share(event, { files, text: `${words.get("text")} ${words.get("url")}` }));
    save.addEventListener("click", event => share(event, { files })); // phones hide downloads
  } else if (navigator.clipboard?.write && window.ClipboardItem) {
    const how = send.querySelector("p");
    if (matchMedia("(pointer: coarse)").matches) how.textContent = how.dataset.touch;
    else if (/Mac/.test(navigator.platform)) send.querySelector("kbd").textContent = "⌘V";
    send.querySelector("a").addEventListener("click", () => setTimeout(() => send.close()));
    send.addEventListener("click", event => { if (event.target === send) send.close(); }); // beside it
    post.addEventListener("click", async event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      const copied = await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]).then(() => true, () => false);
      if (copied) return send.showModal();
      const page = window.open(post.href, "_blank");
      if (page) page.opener = null; else location.href = post.href;
    });
  }
  save.dataset.ready = "";
}

class NoSuchPerson extends Error {}
class LabFull extends Error {}
/** GitHub counts some requests by the hour, for everybody behind the same address. */
class HourFull extends LabFull {}

/** How many requests of each kind GitHub still allows, and when it counts anew. */
const allowed = new Map();

/** Waits until a request of this kind is allowed. `rest` hears how many seconds are left. */
async function turn(kind, rest) {
  for (let told = false; ; told = true) {
    const now = Date.now() / 1000, limit = allowed.get(kind);
    if (!limit || limit.left > 0 || now > limit.until) {
      if (limit) { if (now > limit.until) allowed.delete(kind); else limit.left--; }
      if (told) rest(0);
      return;
    }
    // A search is allowed again within a minute; other limits can last an hour.
    if (limit.until - now > 120) throw new HourFull();
    rest(Math.ceil(limit.until - now));
    await pause(1000);
  }
}

async function ask(path, rest) {
  const kind = path.split("?")[0].replace(/^\/users\/.*/, "/users");
  for (let tries = 0; tries < 4; tries++) {
    // Going over the limit makes GitHub stricter, so this keeps count instead of trying.
    await turn(kind, rest);
    const answer = await fetch(`https://api.github.com${path}`, { headers: { accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (answer?.status === 404 || answer?.status === 422) throw new NoSuchPerson();
    if (answer) {
      const said = answer.headers, left = Number(said.get("x-ratelimit-remaining") ?? 1), refused = answer.status === 403 || answer.status === 429;
      const until = refused && left > 0 ? Date.now() / 1000 + (Number(said.get("retry-after")) || 60) : Number(said.get("x-ratelimit-reset")) + 1;
      const known = allowed.get(kind);
      // Answers arrive out of order: the lowest number is the newest.
      if (refused || !known || left < known.left || until > known.until + 5) allowed.set(kind, { left: refused ? 0 : left, until });
    }
    if (answer?.ok) return new Uint8Array(await answer.arrayBuffer());
    if (answer?.status !== 403 && answer?.status !== 429) await pause(1000);
  }
  throw new LabFull();
}

/** How much `login` did on each day, or null when the service is away. */
async function graphOf(login) {
  const answer = await fetch(`https://github-contributions-api.jogruber.de/v4/${login}?y=last`, { signal: AbortSignal.timeout(10_000), referrerPolicy: "no-referrer" }).catch(() => null);
  return answer?.ok ? new Uint8Array(await answer.arrayBuffer().catch(() => new ArrayBuffer(0))) : null;
}

/** The facts about `login`. `heard(n, total)` hears how many commits have come in. */
async function drawBlood(lab, login, heard, rest) {
  const day = today(), answers = [], graph = graphOf(login);
  let got = 0, total = 0;
  for (let step = 0; step < 4; step++) {
    const asked = lab.call("search_paths", login, day, step, join(answers));
    if (asked.status !== 200) throw new LabFull();
    answers.push(...await inTurn(JSON.parse(asked.text()), 3, async path => {
      const bytes = await ask(path, rest);
      if (step === 1) total = JSON.parse(new TextDecoder().decode(bytes)).total_count;
      if (step === 1 || step === 2) heard(got = Math.min(got + 100, total, 800), Math.min(total, 800));
      return bytes;
    }));
  }
  const { status, text } = lab.call("measure_search", login, day, join(answers));
  if (status !== 200 && status !== 404) throw new LabFull();
  const facts = status === 200 ? text() : "", days = await graph, both = days && lab.call("add_graph", facts, login, day, days);
  // Without the graph the test still works, from public commits alone, but isn't worth keeping.
  return both?.status === 200 ? { facts: both.text(), keep: true } : { facts: facts || null, keep: both?.status === 404 };
}

/** Facts stay in this browser for a day, so that changing the language doesn't start a new test. */
const kept = {
  /** Throws away everybody's facts that are older than that. */
  tidy() {
    try { for (const key of Object.keys(localStorage)) if (key.startsWith("vampyr2:") && !this.get(key.slice(8))) localStorage.removeItem(key); } catch { /* no storage */ }
  },
  get(login) {
    try {
      const { facts, at } = JSON.parse(localStorage.getItem(`vampyr2:${login}`));
      return Date.now() - at < 864e5 ? facts : null;
    } catch { return null; }
  },
  put(login, facts) { try { localStorage.setItem(`vampyr2:${login}`, JSON.stringify({ facts, at: Date.now() })); } catch { /* private window */ } },
};

/** The drop in the browser's tab fills up as commits come in. */
async function tabIcon() {
  const link = document.querySelector('link[rel=icon][type="image/svg+xml"]'), full = link.href;
  const art = await fetch(full).then(r => r.text()).catch(() => "");
  return part => {
    link.href = part >= 1 || !art ? full : `data:image/svg+xml,${encodeURIComponent(art.replace(/<path class="d" (d="[^"]+")\/>/, (_, d) =>
      `<path class="d" ${d} opacity=".3"/><clipPath id="c"><rect y="${31.4 - 30.8 * part}" width="32" height="32"/></clipPath><path class="d" ${d} clip-path="url(#c)"/>`))}`;
  };
}

function show(html) {
  const page = new DOMParser().parseFromString(html, "text/html"), main = page.querySelector("main");
  document.title = page.title;
  document.querySelector("main").replaceWith(main);
  start();
  const title = document.getElementById("diagnosis");
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/** Looks over `login`'s picture, pounces, and drinks as commits come in. */
function vampire(status, login, fill) {
  const den = document.querySelector(".den"), scene = den.querySelector(".vampire"), title = den.querySelector("h1"), prey = [...den.querySelectorAll(".prey img")];
  const say = (key, values = {}) => status.dataset[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  let part = 0, biting = false;
  const mood = name => { scene.dataset.mood = name; };
  const tell = (head, text) => { title.textContent = head; status.textContent = text; };
  const drawn = now => { fill(part = now); if (biting) den.style.setProperty("--drawn", part); };
  for (const img of prey) {
    img.onerror = () => { img.onerror = null; img.src = `${base}/icon.svg`; };
    img.src = `https://github.com/${login}.png?size=460`;
  }
  tell(say("tasting", { who: login }), say("ask"));
  const bitten = (async () => {
    await Promise.race([prey[0].decode().catch(() => {}), pause(1500)]);
    await pause(500);
    for (const [name, ms] of [["peek", 1000], ["duck", 200], ["loom", 550]]) { mood(name); await pause(ms); }
    mood("bite");
    biting = true;
    drawn(part);
  })();
  return {
    bitten,
    heard(n, total) {
      drawn(.95 * n / Math.max(total, 1));
      tell(say("tasting", { who: login }), say("count", { n: n.toLocaleString("en"), total: total.toLocaleString("en") }));
    },
    rest(s) {
      if (biting) mood(s ? "savor" : "bite");
      if (s) tell(say("resting"), say("rest", { s })); else tell(say("tasting", { who: login }), say("ask"));
    },
    /** Lasts long enough to read the note. A click or a key goes on right away. */
    async savor(tasting) {
      const [face, said, note] = tasting.split("\n");
      drawn(1);
      await pause(600);
      scene.dataset.face = face;
      mood("savor");
      tell(said, note);
      await Promise.race([pause(2300), new Promise(done => { for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, done, { once: true }); })]);
    },
  };
}

async function report(status) {
  const asked = new URLSearchParams(location.search);
  // People also paste the address of a profile.
  const login = asked.get("u")?.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\/+([^/?#]+).*$/i, "$3").replace(/^@/, "");
  if (!login) return location.replace(home);
  for (const link of document.querySelectorAll(".languages a")) link.search = new URLSearchParams({ u: login });
  const known = status.dataset.known.split(" ").find(name => name.toLowerCase() === login.toLowerCase());
  const site = [location.origin, base, ko];
  const [{ instance }, fill] = await Promise.all([
    WebAssembly.instantiateStreaming(fetch(new URL("vampyr.wasm", import.meta.url)), {}), tabIcon()]);
  const lab = new Lab(instance);
  const reveal = html => {
    fill(1);
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return show(html);
    return document.startViewTransition(() => show(html)).updateCallbackDone;
  };
  const stop = why => reveal(lab.call("trouble_page", why, login, ...site).text());
  if (!lab.isLogin(login)) return stop(0);

  // From a shared link, or right after one's own report, this is probably somebody else.
  const shown = asked.has("other") || location.pathname.startsWith(`${home}is/`) ? 2 : 0;
  const photo = fetch(`https://avatars.githubusercontent.com/${login}?s=460`, { signal: AbortSignal.timeout(15_000) }).then(r => r.ok ? r.arrayBuffer() : new ArrayBuffer(0)).catch(() => new ArrayBuffer(0));
  let facts = kept.get(login.toLowerCase()), keep = false, page = facts && !known && lab.call("report_page", facts, shown, ...site);
  if (page?.status === 200) await show(page.text());
  else {
    const guest = vampire(status, login, fill);
    try {
      if (known) facts = await (await fetch(`${base}/${known}/facts.json`)).text();
      else ({ facts, keep } = await drawBlood(lab, login, guest.heard, guest.rest));
    } catch (error) {
      if (error instanceof NoSuchPerson) return stop(0);
      if (error instanceof LabFull) return stop(error instanceof HourFull ? 4 : 3);
      throw error;
    }
    if (!facts) return stop(1);
    await guest.bitten;
    if (known) for (const part of [1, 2, 3]) { const { n } = JSON.parse(facts); await pause(300); guest.heard(Math.round(n * part / 3), n); }
    const said = lab.call("tasting", facts, ko);
    if (said.status !== 200) return stop(3);
    await guest.savor(said.text());
    if (keep) kept.put(login.toLowerCase(), facts);
    await reveal(lab.call("report_page", facts, known ? 1 : shown, ...site).text());
    if (known) {
      history.replaceState(null, "", `${home}${known}/`);
      return prepareShare();
    }
  }
  // Drawing the picture would hold up the report while it comes in.
  const [bytes] = await Promise.all([photo, pause(matchMedia("(prefers-reduced-motion: reduce)").matches ? 50 : 1800)]);
  const card = lab.call("card_png", facts, new Uint8Array(bytes), `${location.host}${base}`);
  if (card.status === 200) await prepareShare(new Blob([card.bytes], { type: "image/png" }));
  else for (const gone of document.querySelectorAll("a.save, .share .card")) gone.remove();
}

function start() {
  fit();
  for (const form of document.querySelectorAll("form.draw")) {
    const button = form.querySelector("button"), label = button.textContent;
    form.addEventListener("submit", () => {
      button.textContent = button.dataset.busy;
      setTimeout(() => { button.disabled = true; });
    });
    addEventListener("pageshow", () => { button.textContent = label; button.disabled = false; });
  }
}

start();
kept.tidy();
addEventListener("resize", fit);
const status = document.getElementById("status"), lost = document.querySelector("[data-lost]");
if (status) {
  report(status).catch(error => {
    console.error(error);
    const title = document.querySelector(".den h1"), again = document.createElement("a");
    if (!title) return; // the report is up, only its picture failed
    again.href = home;
    again.textContent = status.dataset.again;
    title.textContent = status.dataset.fang;
    status.replaceChildren(status.dataset.broken, " ", again);
  });
} else if (lost) {
  // GitHub Pages shows this page for every unknown address, so /name works too.
  const [, korean, name] = location.pathname.slice(base.length).match(/^(\/ko)?\/([a-z\d-]{1,39})\/?$/i) ?? [];
  if (name) location.replace(`${base}${korean ?? ""}/report/?u=${name}`);
} else prepareShare();
