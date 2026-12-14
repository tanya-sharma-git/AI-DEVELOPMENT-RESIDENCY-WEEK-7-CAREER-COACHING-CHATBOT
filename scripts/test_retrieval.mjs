// Quick check that querying the knowledge graph works. Run: node scripts/test_retrieval.mjs
import { search, factsFor, closest } from "../lib/graph.js";

function show(label, q) {
  const hits = search(q);
  console.log(`\n=== "${q}" -> ${hits.length} match(es) ===`);
  if (hits.length === 0) {
    console.log("  (no match) closest:", closest(q).map((c) => `${c.title} ${c.code}`));
  } else if (hits.length > 1) {
    hits.slice(0, 6).forEach((h) => console.log("  -", h.title, h.code));
  } else {
    const f = factsFor(hits[0].uri);
    console.log("  title:", f.title, "(" + f.code + ")");
    console.log("  education:", f.education);
    console.log("  wage:", f.annualWage ? "$" + f.annualWage + "/yr" : "n/a");
    console.log("  tasks:", f.tasks.length, "| related:", f.related.length);
    console.log("  first task:", f.tasks[0]);
  }
}

show("one specific job", "registered nurses");
show("ambiguous", "nurse");
show("no match", "dragon trainer");
show("by code", "29-1141");
