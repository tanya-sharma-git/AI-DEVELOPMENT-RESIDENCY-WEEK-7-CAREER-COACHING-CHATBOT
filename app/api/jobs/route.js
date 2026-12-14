// Lightweight lookup for the "search as you type" job picker. Given what the person
// has typed so far, it returns a short list of matching real job titles to choose from.
// No AI here, just a fast title search over the knowledge graph.

import { NextResponse } from "next/server";
import { search } from "@/lib/graph";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (q.length < 2) return NextResponse.json({ jobs: [] });

  const jobs = search(q)
    .slice(0, 8)
    .map((h) => ({ title: h.title, code: h.code }));

  return NextResponse.json({ jobs });
}
