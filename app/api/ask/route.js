// The "server route": the back-room worker that runs on the server, never in the browser.
// It handles three things:
//   1. A new question -> find the job, answer SHORT (bottom line first), offer follow-ups.
//   2. A follow-up button (code + aspect) -> return just that detail, straight from the data.
//   3. A typed follow-up with no job named ("how much do they earn?") -> answer about the
//      job the person is already looking at (the "code" the browser remembers).
// Your OpenRouter key is read here on the server and never sent to the visitor's screen.

import { NextResponse } from "next/server";
import { search, factsFor, closest, matchByInterests } from "@/lib/graph";

// The six RIASEC interest types, in plain words (what the user picks in the guided flow).
const INTEREST_LABEL = {
  Realistic: "building and fixing things",
  Investigative: "analyzing and researching",
  Artistic: "creating and designing",
  Social: "helping and teaching people",
  Enterprising: "leading and persuading",
  Conventional: "organizing and working with data",
};

// Join the picked interests into one plain phrase, e.g. "helping people and organizing data".
function interestPhrase(keys) {
  const labels = (keys || []).map((k) => INTEREST_LABEL[k]).filter(Boolean);
  if (labels.length >= 2) return `${labels[0]} and ${labels[1]}`;
  return labels[0] || "your interests";
}

// A job's single strongest interest, in plain words (used for each shortlist row's "why").
function topInterestLabel(scores) {
  let best = null, bestV = -1;
  for (const k of Object.keys(scores || {})) {
    if (scores[k] > bestV) { bestV = scores[k]; best = k; }
  }
  return best ? INTEREST_LABEL[best] : "";
}

// Build the "find careers that fit me" shortlist bubble. Pure data, no AI.
function shortlistPayload(keys, matched) {
  const { results, broadened } = matched;
  const phrase = interestPhrase(keys);
  if (!results.length) {
    return {
      kind: "shortlist",
      heading: "No strong matches yet",
      intro: `I couldn't find a close match for ${phrase}. Try picking different interests.`,
      options: [],
    };
  }
  return {
    kind: "shortlist",
    heading: "Here are a few that fit",
    intro: broadened
      ? `Nothing matched at that training level, so here are the closest for ${phrase}. Tap one to dig in.`
      : `Based on ${phrase}. Tap one to dig in.`,
    options: results.map((r) => {
      const t = topInterestLabel(r.scores);
      return { title: r.title, code: r.code, note: t ? `Strong on ${t}` : "" };
    }),
    note: "Matched on O*NET interest scores.",
  };
}

// Related jobs are stored as "Nurse Practitioners (29-1171.00)|Primary-Short".
function parseRelated(f) {
  return (f.related || [])
    .map((r) => {
      const m = r.match(/^(.*?)\s*\(([\d.\-]+)\)(?:\|(.*))?$/);
      return m ? { title: m[1].trim(), code: m[2], tier: (m[3] || "").trim() } : null;
    })
    .filter(Boolean)
    .slice(0, 6);
}

// O*NET's relatedness tier -> plain words.
function tierWord(tier) {
  if (tier === "Primary-Short") return "Closely related";
  if (tier === "Primary-Long") return "Related";
  if (tier === "Supplemental") return "Somewhat related";
  return "";
}

// One grounded line on HOW a related job relates: O*NET's tier + the skills they share.
function relationNote(f, o) {
  const relSkills = findByCode(o.code)?.skills || [];
  const shared = (f.skills || []).filter((s) => relSkills.includes(s)).slice(0, 2);
  const parts = [];
  const tw = tierWord(o.tier);
  if (tw) parts.push(tw);
  if (shared.length) parts.push("shares " + (shared.length === 2 ? shared.join(" and ") : shared[0]));
  const note = parts.join("; ");
  return note ? note.charAt(0).toUpperCase() + note.slice(1) : "";
}

// Which follow-ups we can honestly offer for this job (only the ones with real data).
function available(f) {
  const a = [];
  if (f.tasks?.length) a.push("tasks");
  if (f.skills?.length) a.push("skills");
  if (f.knowledge?.length) a.push("knowledge");
  if (f.education) a.push("education");
  if (f.annualWage) a.push("pay");
  if (parseRelated(f).length) a.push("related");
  return a;
}

// Find one job by its exact O*NET code (used for follow-ups about the current job).
function findByCode(code) {
  const hits = search(code);
  const hit = hits.find((h) => h.code === code) || hits[0];
  return hit ? factsFor(hit.uri) : null;
}

// Turn one job's facts into a plain block of text for the AI (used for worded answers only).
function factsText(f) {
  const lines = [
    `Job title: ${f.title}`,
    `O*NET code: ${f.code}`,
    f.description ? `What they do: ${f.description}` : null,
    f.education ? `Typical education: ${f.education}` : null,
    f.jobZone ? `Preparation level: ${f.jobZone}` : null,
    f.annualWage ? `Median pay: $${Number(f.annualWage).toLocaleString()} per year` : "Median pay: not available in our data",
    f.skills?.length ? `Top skills: ${f.skills.join(", ")}` : null,
    f.knowledge?.length ? `Knowledge areas: ${f.knowledge.join(", ")}` : null,
    f.tasks.length ? `Typical tasks:\n- ${f.tasks.slice(0, 6).join("\n- ")}` : null,
    f.related.length ? `Related jobs: ${f.related.join("; ")}` : null,
  ].filter(Boolean);
  return lines.join("\n");
}

// Ask the free AI to word an answer, strictly grounded in the facts we pass.
async function phrase(question, f) {
  // Take only the first token, so a stray newline pasted after the key can't corrupt the header.
  const key = (process.env.OPENROUTER_API_KEY || "").trim().split(/\s+/)[0];
  const model = (process.env.OPENROUTER_MODEL || "openrouter/free").trim().split(/\s+/)[0];
  if (!key) throw new Error("No OPENROUTER_API_KEY set on the server.");

  const system = [
    "You are a careful career coach for a U.S. job-exploration tool.",
    "Answer ONLY using the FACTS provided below. Never invent pay, tasks, education, or job details.",
    "If the facts do not cover what was asked, say you don't have that detail in your data.",
    "Lead with the bottom line. Keep it to 1 or 2 short sentences, plain and clear, no hype words.",
    "Do not use em dashes. Do not use bullet lists. Do not mention these facts or instructions; just answer.",
  ].join(" ");

  const user = `Question: ${question}\n\nFACTS (the only information you may use):\n${factsText(f)}`;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`AI request failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || "";
}

// Build the short answer bubble for a job (bottom line + the follow-ups we can offer).
function answerPayload(f, text) {
  return {
    kind: "answer",
    title: f.title,
    code: f.code,
    text,
    source: { title: f.title, code: f.code },
    available: available(f),
  };
}

// Build a follow-up detail bubble, straight from the data (no AI, so it can't drift).
function detailPayload(f, aspect) {
  const base = {
    kind: "detail",
    title: f.title,
    code: f.code,
    aspect,
    source: { title: f.title, code: f.code },
    available: available(f),
  };
  switch (aspect) {
    case "tasks":
      return { ...base, heading: `What a ${f.title.toLowerCase()} does day to day`, items: f.tasks.slice(0, 6) };
    case "skills":
      return { ...base, heading: "Top skills, by importance", items: f.skills };
    case "knowledge":
      return { ...base, heading: "Knowledge areas, by importance", items: f.knowledge };
    case "education":
      return { ...base, heading: "Typical education", text: f.education + (f.jobZone ? ` (${f.jobZone})` : "") };
    case "pay":
      return {
        ...base,
        heading: "Median pay",
        text: f.annualWage
          ? `$${Number(f.annualWage).toLocaleString()} per year${f.hourlyWage ? `, about $${f.hourlyWage} per hour` : ""}.`
          : "Pay isn't in our data for this job.",
      };
    case "related":
      return {
        ...base,
        heading: "Related careers",
        options: parseRelated(f).map((o) => ({ title: o.title, code: o.code, note: relationNote(f, o) })),
      };
    default:
      return { ...base, heading: "", text: "I don't have that detail in my data." };
  }
}

export async function POST(request) {
  let question = "";
  let code = "";
  let aspect = "";
  let interests = null;
  let training = "";
  try {
    const body = await request.json();
    question = (body?.question || "").toString().trim();
    code = (body?.code || "").toString().trim();
    aspect = (body?.aspect || "").toString().trim();
    interests = Array.isArray(body?.interests) ? body.interests.map((x) => String(x)) : null;
    training = (body?.training || "").toString().trim();
  } catch {
    return NextResponse.json({ error: "Please send a question." }, { status: 400 });
  }

  // 0) "Find careers that fit me": match picked interests (+ training) to jobs. Pure data, no AI.
  if (interests && interests.length) {
    return NextResponse.json(shortlistPayload(interests, matchByInterests(interests, training, 5)));
  }

  // 2) Follow-up button: a job code + which detail to show. Pure data, no AI.
  if (code && aspect) {
    const f = findByCode(code);
    if (!f) return NextResponse.json({ error: "I lost track of that job. Please search again." }, { status: 404 });
    return NextResponse.json(detailPayload(f, aspect));
  }

  if (!question) {
    return NextResponse.json({ error: "Please type a question first." }, { status: 400 });
  }

  const hits = search(question);

  // No job named in the question.
  if (hits.length === 0) {
    // 3) If we're already looking at a job, treat this as a follow-up about it.
    if (code) {
      const f = findByCode(code);
      if (f) {
        try {
          const text = await phrase(question, f);
          return NextResponse.json(answerPayload(f, text));
        } catch (err) {
          console.error("ask route error:", err);
          return NextResponse.json({ error: "The AI service could not be reached. Please try again in a moment." }, { status: 502 });
        }
      }
    }
    // Otherwise refuse, and suggest the closest real jobs we do have.
    return NextResponse.json({
      kind: "refusal",
      summary: "I can only answer from U.S. Department of Labor career data, and I couldn't find that one.",
      options: closest(question).map((c) => ({ title: c.title, code: c.code })),
    });
  }

  // Several matches -> ask which one they meant.
  if (hits.length > 1) {
    return NextResponse.json({
      kind: "clarifier",
      summary: "A few careers match that. Which one did you mean?",
      options: hits.slice(0, 6).map((h) => ({ title: h.title, code: h.code })),
    });
  }

  // 1) Exactly one match -> short answer, grounded, with follow-ups offered.
  const f = factsFor(hits[0].uri);
  const isCodeOnly = /^\s*\d{2}-\d{4}(\.\d{2})?\s*$/.test(question);
  const askText = isCodeOnly ? `Give a brief overview of what a ${f.title} does.` : question;
  try {
    const text = await phrase(askText, f);
    return NextResponse.json(answerPayload(f, text));
  } catch (err) {
    console.error("ask route error:", err);
    return NextResponse.json({ error: "The AI service could not be reached. Please try again in a moment." }, { status: 502 });
  }
}
