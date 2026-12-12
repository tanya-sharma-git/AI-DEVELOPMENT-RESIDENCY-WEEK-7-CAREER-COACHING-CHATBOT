// Sample (fake) answers so we can see the screen work before the real AI is wired in.
// Later, these come from the O*NET + BLS data via the service layer. For now they are typed in.

// A normal, grounded answer (bottom line first, with a citation and next steps).
export const NURSE_ANSWER = {
  kind: "answer",
  summary: "Nurses assess patients, plan their care, and keep medical records.",
  detail:
    "Typical pay is about $97,550 a year. Want the full task list or the education path?",
  source: { title: "Registered Nurses", code: "29-1141" },
  chips: ["See full tasks", "Education needed", "Related careers"],
};

// A no-match refusal: the job is not in the data, so offer the closest real careers.
export const REFUSAL = {
  kind: "refusal",
  summary: 'I don’t have a career called "dragon trainer" in my data.',
  detail: "Here are the closest real careers I can tell you about:",
  options: [
    { title: "Animal Trainers", code: "39-2011" },
    { title: "Zoologists", code: "19-1023" },
    { title: "Animal Caretakers", code: "39-2021" },
  ],
};

// An ambiguous title: the word matches several jobs, so ask which one first.
export const CLARIFIER = {
  kind: "clarifier",
  summary: 'A few jobs match "nurse." Which one did you mean?',
  detail: "Pick one and I’ll give you the rundown.",
  options: [
    { title: "Registered Nurses", code: "29-1141" },
    { title: "Nurse Practitioners", code: "29-1171" },
    { title: "Nurse Anesthetists", code: "29-1151" },
    { title: "Licensed Practical Nurses", code: "29-2061" },
  ],
};

// The four guided choices shown when the app opens.
export const JOURNEYS = [
  { id: "lookup", icon: "search", label: "Look up a specific job" },
  { id: "explore", icon: "eye", label: "Explore what a job involves" },
  { id: "fit", icon: "heart", label: "Find careers that fit me" },
  { id: "plan", icon: "map", label: "Build a career plan" },
];

// Decide which fake answer to show for a typed question. Simple keyword matching for the demo.
export function getReply(text) {
  const t = text.toLowerCase().trim();
  if (t.includes("dragon")) return REFUSAL;
  if (t.includes("registered nurse")) return NURSE_ANSWER;
  if (t.includes("nurse")) return CLARIFIER;
  // Default for the demo: treat anything else as a no-match style refusal.
  return {
    kind: "refusal",
    summary: `I don’t have a career matching "${text}" in my sample data yet.`,
    detail: "Try “registered nurse” or “nurse” to see the other screens.",
    options: [
      { title: "Registered Nurses", code: "29-1141" },
      { title: "Animal Trainers", code: "39-2011" },
    ],
  };
}
