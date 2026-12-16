// Reads the focused knowledge graph (data/careers.ttl) and answers questions about it.
// This is the "retrieval" part of the service layer: given what a user typed, it finds the
// matching job(s) in the RDF graph and returns their facts. No AI here, just the graph.

import fs from "node:fs";
import path from "node:path";
import N3 from "n3";

const { Parser, Store, DataFactory } = N3;
const { namedNode } = DataFactory;

const CC = "https://career-coach.local/schema/";
const P = (name) => namedNode(CC + name);

let store = null;

// Load the graph once and keep it in memory (fast for every later question).
function graph() {
  if (store) return store;
  const file = path.join(process.cwd(), "data", "careers.ttl");
  const ttl = fs.readFileSync(file, "utf8");
  store = new Store(new Parser().parse(ttl));
  return store;
}

// All the facts we keep for one job.
export function factsFor(subject) {
  const s = graph();
  const subj = typeof subject === "string" ? namedNode(subject) : subject;
  const one = (name) => {
    const o = s.getObjects(subj, P(name), null);
    return o.length ? o[0].value : null;
  };
  const many = (name) => s.getObjects(subj, P(name), null).map((o) => o.value);
  return {
    uri: subj.value,
    code: one("onetSOCCode"),
    title: one("title"),
    description: one("description"),
    jobZone: one("jobZone"),
    education: one("typicalEducation"),
    tasks: many("task"),
    skills: many("skill"),
    knowledge: many("knowledge"),
    related: many("relatedOccupation"),
    interests: many("interest"),
    annualWage: one("medianAnnualWage"),
    hourlyWage: one("medianHourlyWage"),
  };
}

// An interest score is stored as "Social|5.57"; split it into name + number.
function parseInterest(s) {
  const i = s.indexOf("|");
  return i < 0 ? null : { name: s.slice(0, i), value: parseFloat(s.slice(i + 1)) };
}

// Map the three training choices to the O*NET job-zone labels they include.
const TRAINING_ZONES = {
  little: (z) => z.includes("1-2"),
  some: (z) => z.includes("Three"),
  lot: (z) => z.includes("Four") || z.includes("Five"),
};

// Find the jobs that best fit the picked RIASEC interests, optionally within a training band.
// Score = the sum of the job's scores on the picked interests (each 1-7). Returns top `limit`.
export function matchByInterests(picked, training, limit = 5) {
  const s = graph();
  const want = (picked || []).filter(Boolean);
  if (!want.length) return [];
  const zoneOk = TRAINING_ZONES[training] || null;

  const rank = (requireZone) => {
    const scored = [];
    for (const quad of s.getQuads(null, P("title"), null, null)) {
      const f = factsFor(quad.subject.value);
      if (!f.interests || !f.interests.length) continue;
      if (requireZone && zoneOk && !(f.jobZone && zoneOk(f.jobZone))) continue;
      const scores = {};
      for (const it of f.interests) {
        const p = parseInterest(it);
        if (p) scores[p.name] = p.value;
      }
      let total = 0, ok = true;
      for (const w of want) {
        if (scores[w] == null) { ok = false; break; }
        total += scores[w];
      }
      if (!ok) continue;
      scored.push({ title: f.title, code: f.code, score: total, scores, jobZone: f.jobZone });
    }
    scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
    return scored;
  };

  // Prefer matches inside the chosen training band; if none, broaden to all bands.
  let hits = rank(true);
  let broadened = false;
  if (!hits.length && zoneOk) {
    hits = rank(false);
    broadened = true;
  }
  return { results: hits.slice(0, limit), broadened };
}

// Find jobs matching what the user typed. Matches an exact O*NET code, or any job whose
// title contains the query words. Returns a short list of {uri, title, code}.
export function search(query) {
  const s = graph();
  const q = (query || "").trim().toLowerCase();
  if (!q) return [];

  // Treat simple plurals and singulars the same ("electrician" == "electricians").
  // Drops a trailing "s" from any word of 5+ letters, so "does"/"is" are left alone.
  const deplural = (str) => str.replace(/\b([a-z]{4,})s\b/g, "$1");
  const qd = deplural(q);

  // Collect every job's title once (plus a depluralized copy for matching).
  const titles = [];
  for (const quad of s.getQuads(null, P("title"), null, null)) {
    const lower = quad.object.value.toLowerCase();
    titles.push({ uri: quad.subject.value, title: quad.object.value, lower, de: deplural(lower) });
  }

  const brief = (list) => {
    const out = list.map((t) => ({ uri: t.uri, title: t.title, code: factsFor(t.uri).code }));
    out.sort((a, b) => a.title.length - b.title.length || a.title.localeCompare(b.title));
    return out;
  };

  // 1) O*NET code typed directly (e.g. "29-1141")
  const codeHits = [];
  for (const quad of s.getQuads(null, P("onetSOCCode"), null, null)) {
    const code = quad.object.value.toLowerCase();
    if (code === q || code.startsWith(q)) codeHits.push({ uri: quad.subject.value, title: null });
  }
  if (codeHits.length) return brief(codeHits);

  // 2) the query is part of a title (user typed a job name or fragment, e.g. "nurse")
  const p1 = titles.filter((t) => t.lower.includes(q) || t.de.includes(qd));
  if (p1.length) return brief(p1);

  // 3) a job title sits inside a longer question (e.g. "what does an electrician earn?")
  //    match whole words only, then keep the most specific (longest) title(s).
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let p2 = titles.filter((t) => t.de.length >= 4 && new RegExp(`\\b${esc(t.de)}\\b`).test(qd));
  if (p2.length) {
    const maxLen = Math.max(...p2.map((t) => t.de.length));
    p2 = p2.filter((t) => t.de.length >= maxLen - 3);
    return brief(p2);
  }

  return [];
}

// A couple of fallback suggestions when nothing matched: jobs sharing any word with the query.
export function closest(query, limit = 3) {
  const s = graph();
  const words = (query || "").toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  if (!words.length) return [];
  const scored = [];
  for (const quad of s.getQuads(null, P("title"), null, null)) {
    const title = quad.object.value.toLowerCase();
    const score = words.reduce((n, w) => n + (title.includes(w) ? 1 : 0), 0);
    if (score > 0) {
      const f = factsFor(quad.subject.value);
      scored.push({ score, title: f.title, code: f.code });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.title.length - b.title.length);
  return scored.slice(0, limit);
}
