// The "server route": the back-room worker that runs on the server, never in the browser.
// It takes a typed question, looks up the real facts in your knowledge graph, and (for a
// single clear match) asks a free AI to word the answer using ONLY those facts.
// Your OpenRouter key is read here on the server and never sent to the visitor's screen.

import { NextResponse } from "next/server";
import { search, factsFor, closest } from "@/lib/graph";

// Turn one job's facts into a plain block of text we can hand to the AI.
function factsText(f) {
  const lines = [
    `Job title: ${f.title}`,
    `O*NET code: ${f.code}`,
    f.description ? `What they do: ${f.description}` : null,
    f.education ? `Typical education: ${f.education}` : null,
    f.jobZone ? `Preparation level: ${f.jobZone}` : null,
    f.annualWage ? `Median pay: $${Number(f.annualWage).toLocaleString()} per year` : "Median pay: not available in our data",
    f.tasks.length ? `Typical tasks:\n- ${f.tasks.slice(0, 6).join("\n- ")}` : null,
    f.related.length ? `Related jobs: ${f.related.join("; ")}` : null,
  ].filter(Boolean);
  return lines.join("\n");
}

// Ask the free AI to phrase an answer, strictly grounded in the facts we pass.
async function phrase(question, f) {
  // Take only the first token, so a stray newline or extra text pasted after the
  // key (a common copy mistake) can't corrupt the Authorization header.
  const key = (process.env.OPENROUTER_API_KEY || "").trim().split(/\s+/)[0];
  const model = (process.env.OPENROUTER_MODEL || "openrouter/free").trim().split(/\s+/)[0];
  if (!key) throw new Error("No OPENROUTER_API_KEY set on the server.");

  const system = [
    "You are a careful career coach for a U.S. job-exploration tool.",
    "Answer ONLY using the FACTS provided below. Never invent pay, tasks, education, or job details.",
    "If the facts do not cover what was asked, say you don't have that detail in your data.",
    "Write 2 to 4 short sentences, plain and clear, no hype words. Do not use em dashes.",
    "Do not mention that you were given facts or a prompt; just answer naturally.",
  ].join(" ");

  const user = `Question: ${question}\n\nFACTS (the only information you may use):\n${factsText(f)}`;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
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

export async function POST(request) {
  let question = "";
  try {
    const body = await request.json();
    question = (body?.question || "").toString().trim();
  } catch {
    return NextResponse.json({ error: "Please send a question." }, { status: 400 });
  }
  if (!question) {
    return NextResponse.json({ error: "Please type a question first." }, { status: 400 });
  }

  const hits = search(question);

  // No match in our data -> refuse (and suggest the closest real jobs we do have).
  if (hits.length === 0) {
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

  // Exactly one match -> ground the AI in that job's real facts and answer.
  const f = factsFor(hits[0].uri);
  // Parse related jobs ("Nurse Practitioners (29-1171.00)") into clickable options.
  const related = (f.related || [])
    .map((r) => {
      const m = r.match(/^(.*?)\s*\(([\d.\-]+)\)\s*$/);
      return m ? { title: m[1].trim(), code: m[2] } : null;
    })
    .filter(Boolean)
    .slice(0, 5);
  // If the question was just an O*NET code (from tapping a suggestion or related job),
  // give the AI a natural request so the answer doesn't open with "The O*NET code ... is for".
  const isCodeOnly = /^\s*\d{2}-\d{4}(\.\d{2})?\s*$/.test(question);
  const askText = isCodeOnly ? `Tell me about ${f.title}: what they do, typical pay, and education.` : question;
  try {
    const text = await phrase(askText, f);
    return NextResponse.json({
      kind: "answer",
      title: f.title,
      code: f.code,
      text,
      wage: f.annualWage ? Number(f.annualWage) : null,
      education: f.education,
      related,
      source: { title: f.title, code: f.code },
    });
  } catch (err) {
    // Log the real detail on the server only; never send it to the browser
    // (it can contain the API key or other internals).
    console.error("ask route error:", err);
    return NextResponse.json(
      { error: "The AI service could not be reached. Please try again in a moment." },
      { status: 502 }
    );
  }
}
