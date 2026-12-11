# Career Coaching Chatbot, Requirements

Status: in progress (we lock one section at a time)
Owner: Tanya Sharma
Course: AI Development Residency, Week 7

---

## 1. Problem statement (LOCKED)

People exploring or changing careers struggle to find clear, trustworthy information about what different jobs actually involve, what skills they need, and whether a path fits them. The information is scattered across sites and often vague or sales-driven, so people guess, get overwhelmed, or give up. They need a simple way to ask plain questions and get grounded, honest answers from real labor-market data.

---

## 2. Release scope (LOCKED, wages pending spike)

### In scope for version 1 (MVP)
- Explore an occupation: what a job involves (tasks, work activities)
- Learn how to enter a career: skills, knowledge, and education needed
- Discover careers from interests and work context
- Find related / adjacent careers
- Personalized career plan: user gives background + goals, gets a plan built from O*NET
- Grounded refusal: if there is no match, say so and offer close options, never invent

### UX rules baked in (instructor requirements)
- App-led: the app offers a few clear choices, it does not ask "what do you want to do?"
- Bottom-line-up-front: answer first, details after
- Progressive disclosure: more detail only as the user asks for it

### Wage decision (RESOLVED, following Morgan)
- Wage and outlook ARE in v1, sourced from BLS OEWS wage data merged with O*NET. Morgan did exactly this in the Dec 5, 2026 session, so no separate spike is needed.
- Data approach: a knowledge graph in RDF / Turtle (not Postgres tables), following Morgan and setting up next week's MCP server.

### Out of scope for version 1
- Live job openings / applying to jobs
- Resume or cover-letter writing
- User accounts / saved history

---

## 3. User stories (LOCKED)

1. Explore an occupation: As a career explorer, I want to ask what a specific job actually involves, so that I understand the day-to-day before committing.
2. How to enter a career: As a career explorer, I want to know the skills and education a job needs, so that I can see the real path to get there.
3. Discover from interests: As a career explorer, I want the app to suggest careers based on what I enjoy and how I like to work, so that I find options I'd never have searched for.
4. Related careers: As a career explorer, I want to see careers adjacent to one I'm considering, so that I can compare nearby options.
5. Personalized plan: As a career explorer, I want a plan built from my background and goals, so that I know my concrete next steps, not just facts.
6. Grounded refusal: As a career explorer, I want honest answers that admit when there's no match, so that I can trust what the app tells me.
7. Look up a specific occupation: As a career explorer who already has a job in mind, I want a focused rundown of that occupation, so that I can decide if it's right without digging through multiple screens.

---

## 4. Use cases (LOCKED)

Written as BDD scenarios (Given / When / Then). The "Then" lines are the per-scenario acceptance checks; the cross-cutting rules every scenario must meet are in section 5.

### UC1. Explore an occupation
- Given the O*NET data is loaded,
- When the user asks what a specific job involves (e.g. "what does a data analyst do?"),
- Then the bot returns the tasks and work activities for the matching occupation,
- and it leads with a one-line summary before details,
- and it names the occupation and its O*NET code.

### UC2. Look up a specific occupation (directed lookup)
- Given the O*NET data is loaded,
- When the user names a specific occupation they already have in mind,
- Then the bot shows a focused profile, leading with a one-line summary,
- and it reveals tasks, skills, and typical education progressively (no wall of text),
- and it names the occupation and its O*NET code,
- and it ends by offering a next action (see related careers, or build a plan).

### UC3. Learn how to enter a career
- Given the O*NET data is loaded,
- When the user asks what it takes to enter a career,
- Then the bot lists the skills, knowledge, and typical education for the matching occupation,
- and it cites the occupation and its O*NET code.

### UC4. Discover careers from interests
- Given the O*NET data is loaded,
- When the user opens the app,
- Then the app offers a short guided choice (like "find careers that fit you") instead of an open prompt,
- and once chosen, it asks one focused question at a time (interests, how you like to work),
- and it returns a small set of matching occupations, not a long list,
- and it names each occupation and its O*NET code.

### UC5. Find related / adjacent careers
- Given the user has named or is viewing an occupation,
- When they choose "see related careers,"
- Then the bot returns a few adjacent occupations from O*NET's related-occupations data,
- and it says in one line how each one relates,
- and it names each with its O*NET code.

### UC6. Personalized career plan
- Given the O*NET data is loaded,
- When the app guides the user to share their background and a goal, one step at a time,
- Then the bot produces a concrete step plan (skills to build, education, sensible next moves) grounded in O*NET,
- and it leads with the bottom line, revealing detail progressively,
- and it names the O*NET occupations it used.

### UC7. Grounded refusal (applies across all use cases)
- Given the O*NET data is loaded,
- When the user asks about a job that has no match,
- Then the bot says it doesn't have that occupation,
- and it offers the closest available occupations instead,
- and it never invents a career, salary, or requirement.

### Edge cases
- Ambiguous title: Given a title matches more than one occupation (like "nurse"), When the user asks about it, Then the bot asks which specific occupation before answering.
- No interest match: Given the user's interests have no strong match, Then the app asks one more question or broadens gently, rather than returning nothing.
- Goal not in data: Given the user's goal occupation isn't in O*NET, Then the bot says so and offers the nearest real occupations instead.

---

## 5. Acceptance criteria (LOCKED, cross-cutting rules)

Every answer the app gives must meet all of these:

1. It names the specific O*NET occupation(s) and O*NET code(s) it used.
2. It states no fact that is not in the retrieved O*NET record (never invents careers, pay, or requirements).
3. When there is no match, it says so and offers the closest available occupations.
4. Ambiguous titles trigger a clarifying question before answering.
5. It leads with the bottom line, then reveals detail progressively (no wall of text).
6. The app leads with a few clear choices rather than open-ended prompts.
7. Technical: the OpenRouter API key is never exposed in the browser; data retrieval and the model call happen in the service/server layer.

Pending spike: whether wage and outlook become a use case + acceptance criterion for v1.
