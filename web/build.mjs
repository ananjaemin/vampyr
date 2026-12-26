// node web/build.mjs : writes the whole site to dist/. SITE is its address, like https://name.github.io/vampyr
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Lab } from "./blood.js";
const here = new URL("./", import.meta.url), dist = new URL("../dist/", import.meta.url);
const { origin, host, pathname } = new URL(process.env.SITE ?? "http://localhost:8080/vampyr");
const base = pathname.replace(/\/$/, "");
const address = `${host}${base}`;
const lab = new Lab(new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL("build/vampyr.wasm", here))), {}));
const patients = readFileSync(new URL("patients.json", here), "utf8"), { blood, others } = JSON.parse(patients);

function write(path, { status, bytes }, expected = 200) {
  if (status !== expected) throw new Error(`${path}: ${status}`);
  const file = new URL(path, dist);
  mkdirSync(dirname(file.pathname), { recursive: true });
  writeFileSync(file, bytes);
}

rmSync(dist, { recursive: true, force: true });
const kinds = JSON.parse(lab.call("kinds").text());
for (const ko of [0, 1]) {
  const folder = ko ? "ko/" : "", site = [origin, base, ko];
  write(`${folder}index.html`, lab.call("home_page", patients, ...site));
  write(`${folder}report/index.html`, lab.call("waiting_page", patients, "", ...site));
  for (const kind of kinds) write(`${folder}is/${kind}/index.html`, lab.call("waiting_page", patients, kind, ...site));
  for (const facts of [...blood, ...others]) write(`${folder}${facts.login}/index.html`, lab.call("report_page", JSON.stringify(facts), 1, ...site));
}
write("404.html", lab.call("trouble_page", 2, "", origin, base, 0), 404);
write("card.png", lab.call("kind_card_png", "", address));
for (const kind of kinds) write(`is/${kind}.png`, lab.call("kind_card_png", kind, address));
const people = [...blood, ...others], photos = await Promise.all(people.map(({ login }) =>
  fetch(`https://avatars.githubusercontent.com/${login}?s=460`, { signal: AbortSignal.timeout(15_000) }).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).catch(why => { console.warn(`no photo of ${login}: ${why}`); return new ArrayBuffer(0); })));
for (const [i, facts] of people.entries()) {
  write(`${facts.login}/card.png`, lab.call("card_png", JSON.stringify(facts), new Uint8Array(photos[i]), address));
  writeFileSync(new URL(`${facts.login}/facts.json`, dist), JSON.stringify(facts));
}
for (const name of ["vampyr.js", "blood.js", "vampyr.css", "site.webmanifest"]) copyFileSync(new URL(name, here), new URL(name, dist));
copyFileSync(new URL("build/vampyr.wasm", here), new URL("vampyr.wasm", dist));
console.log(`dist/ is ready for ${origin}${base}/`);
