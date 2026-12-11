# Career Coaching Chatbot, Technical Architecture

Status: in progress (core pieces done)
Owner: Tanya Sharma
Course: AI Development Residency, Week 7
See also: requirements.md, glossary.md

---

## 1. Overview (plain language)

The app is a career-advice chatbot that answers only from official U.S. government career data (O*NET, plus BLS for wages). It has three layers: a chat screen the user sees, a behind-the-scenes server that does the work, and the data. The server is the only part that touches the data and the AI, which keeps the secret key safe.

---

## 2. System map (the pieces and how they connect)

```
            User (asks a question)
                   |
            Chat UI  (presentation layer, Next.js, runs in the browser)
                   |
          Service layer  (your server code, runs on Vercel)
          - finds the facts, builds the prompt, hides the API key
             /                               \
   Supabase (the data)                OpenRouter (gateway to the AI model)
   O*NET + BLS facts                  reaches Claude / GPT / Gemini
```

The user's browser only ever talks to your own server. It never reaches Supabase or OpenRouter directly, so the API key and data access stay in the middle (the service layer). This satisfies the rubric's rule that the key must never be in the browser.

---

## 3. Sequence (what happens, in order)

1. You ask a question in the chat.
2. The chat screen passes it to your server.
3. The server asks Supabase for the matching O*NET facts.
4. Supabase sends the facts back.
5. The server sends the facts + the question to OpenRouter (naming which AI model to use).
6. The AI model writes a clear answer from those facts and sends it back.
7. The server passes the answer to the chat screen.
8. You see the answer, with its source cited.

Note the order: the facts come from Supabase FIRST (steps 3-4), then the AI is called (step 5). It is sequential, not simultaneous.

---

## 4. Data approach

The data is organized as a knowledge graph (facts stored as dots connected by labeled lines, like a mind map), written in RDF / Turtle format. This matches how O*NET data already relates (jobs link to skills, tasks, education) and sets up next week's MCP server, so the work is not redone.

Wages and outlook are included, sourced from BLS OEWS data merged with O*NET (following Morgan's Dec 5 approach).

The detailed build of the knowledge graph + MCP server is next week's work. This week the data lives in Supabase so the app can look facts up.

---

## 5. Technology choices (and why)

| Tool | What it does | Why we chose it |
|---|---|---|
| Next.js | Builds the chat screen | What the class demoed; well-supported |
| Material UI | Ready-made screen parts (buttons, menus) | Clean look without designing each part from scratch |
| Vercel | Runs the server online (always-on) | Pairs with Next.js, free to start, required by the rubric |
| Supabase | Stores the career data | Easy to set up, free tier, used by the class |
| OpenRouter | Gateway to the AI model | One connection reaches any model, easy to swap, keeps the key server-side |
| O*NET + BLS | The actual facts (jobs, skills, wages) | Official, free government data; required |
| GitHub | Stores the code and is where you submit | Required; keeps history; shareable link |

---

## 6. Key decisions to justify (for the graded "justify design")

- Closed RAG, grounded only in O*NET/BLS, so answers are trustworthy and cited.
- Three-layer split with the API key server-side, to meet the security rule.
- Knowledge graph (RDF) over plain tables, to match the data's shape and prepare for the MCP server.
- Included wages (BLS OEWS), to fully meet the rubric.
- App-led, bottom-line-up-front, progressive-disclosure UX, to avoid overwhelming users.
