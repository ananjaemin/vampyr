// node web/patients.mjs : tests the people on the front page again and writes patients.json.
// Needs GITHUB_TOKEN, or `gh auth login`. The token can be one without any permissions.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { Lab, inTurn, join, today } from "./blood.js";
const PEOPLE = {
  blood: ["kitlangton", "thdxr", "jlongster"],
  others: ["torvalds", "dhh", "karpathy", "gaearon", "sindresorhus", "shadcn", "antfu", "kentcdodds", "t3dotgg"],
};
const token = process.env.GITHUB_TOKEN ?? execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
const lab = new Lab(new WebAssembly.Instance(new WebAssembly.Module(readFileSync(new URL("build/vampyr.wasm", import.meta.url))), {}));

async function ask(body) {
  for (let left = 3; ; left--) {
    const answer = await fetch("https://api.github.com/graphql", {
      method: "POST", body, signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "vampyr" },
    }).catch(() => null);
    if (answer?.ok) return new Uint8Array(await answer.arrayBuffer());
    // GitHub answers 502 now and then for long histories. Asking again after a refusal makes it worse.
    if (left === 0 || (answer && answer.status < 500)) throw new Error(`GitHub said ${answer?.status ?? "nothing"}`);
    await new Promise(done => setTimeout(done, 1500));
  }
}

/** The contribution graph as everybody sees it. GitHub's API counts differently for every token. */
async function graphOf(login) {
  for (let left = 3; ; left--) {
    const answer = await fetch(`https://github-contributions-api.jogruber.de/v4/${login}?y=last`, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (answer?.ok) return new Uint8Array(await answer.arrayBuffer());
    if (left === 0) throw new Error(`${login}: the graph service said ${answer?.status ?? "nothing"}`);
    await new Promise(done => setTimeout(done, 10_000)); // it allows 10 requests in 10 seconds
  }
}

async function test(login) {
  const answers = [await ask(lab.call("person_request", login, today()).text())];
  for (const step of ["first_pages", "more_pages"]) {
    const asked = lab.call(step, join(answers));
    if (asked.status !== 200) throw new Error(`${login}: ${step} gave ${asked.status}`);
    answers.push(...await inTurn(JSON.parse(asked.text()), 6, request => ask(JSON.stringify(request))));
  }
  const { status, text } = lab.call("measure", join(answers));
  if (status !== 200) throw new Error(`${login}: measure gave ${status}`);
  const both = lab.call("add_graph", text(), login, today(), await graphOf(login));
  if (both.status !== 200) throw new Error(`${login}: add_graph gave ${both.status}`);
  const facts = JSON.parse(both.text());
  console.log(facts.login, facts.n, facts.all, facts.blood_type, facts.cut ? `of ${facts.total}` : "");
  return facts;
}

const names = Object.values(PEOPLE).flat(), tested = await inTurn(names, 3, test);
const list = group => group.map(name => tested[names.indexOf(name)]);
writeFileSync(new URL("patients.json", import.meta.url), JSON.stringify({ blood: list(PEOPLE.blood), others: list(PEOPLE.others) }, null, 1) + "\n");
