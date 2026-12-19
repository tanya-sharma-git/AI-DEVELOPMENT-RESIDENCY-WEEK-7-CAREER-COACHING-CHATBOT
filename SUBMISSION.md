# Links

1. My GitHub repository: https://github.com/tanya-sharma-git/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT
2. My live app on Vercel: https://ai-development-residency-week-7-car-kohl.vercel.app

# Documents

1. Notion document links: (none for this week; all documentation is in the repository)
2. Other document links:
   - Requirements and acceptance criteria: https://github.com/tanya-sharma-git/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT/blob/main/requirements.md
   - Content style guide: https://github.com/tanya-sharma-git/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT/blob/main/docs/style-guide.md
   - Architecture: https://github.com/tanya-sharma-git/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT/blob/main/architecture.md
   - Glossary: https://github.com/tanya-sharma-git/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT/blob/main/glossary.md

# What I Did

This week, like the previous weeks, I started the homework by dog-fooding the lecture notes and the meeting transcripts, and by asking Claude to make a revision deck so that key concepts were clear for me before we could start building. Once I revised everything, I asked Claude to outline a plan, a step-by-step plan to break up every task. Here's what we did:

1. We started with requirements, breaking the homework down into tasks with acceptance criteria. Then, we made an architecture plan and built the knowledge base by merging O*NET job data with BLS wage data into one RDF graph saved as a Turtle file.
2. Built the presentation layer, aka the chat screen/interface, using Next.js and Material UI. The initial wireframes used placeholder data.
3. Next, we built a service layer, an API route for the questions, which matches the O*NET facts and sends them to the AI model through OpenRouter. I specified that it should ONLY answer from the O*NET facts and when it doesn't have data for an answer, state that instead of using the internet or hallucinating.
4. Because I'm from a UX background, I named the app "Prospect", asked Claude to build a design system and chose a color palette, and also wrote a content style guide. To me, this is important for potential scaling purposes should I ever return to this project later!
5. Then we deployed to Vercel and configured it so the data file was bundled with the serverless function, so the live site actually carries its data.
6. While testing the app, I noticed several usability gaps, so I asked Claude to build navigation with a home screen, a back button, a start-over button, and related careers.
7. I noticed the first prototype used single-turn conversations, which defeated the purpose of a "chat" bot. It's not a conversational experience if it's single-turn!! So we added a conversation state so it handles multi-turn follow-ups, with progressive disclosure and suggested follow-up questions.
8. Once I was satisfied with the initial prototype and fine-tuned it after testing, I built out the remaining use cases: related careers, interest-based matching ("find careers that fit me"), and a step-by-step career plan, rebuilding the flows that felt like an onboarding wizard into in-chat conversation.

# What I Learned

So much new information and learning this week! Some things I learned were:

1. Claude will take over completely, that is its default state! I had to actively ask it to slow down, stop, explain things, and include me in decisions. There were times when I had no idea what was going on. So I asked it to start over that specific turn, break everything down, explain things to me in a very simple and detailed way, and then let me make decisions. I had to do this multiple times throughout this project!!
2. Content style guides are SO important for conversational experiences. Which is great because it's my area of expertise 😎 But I realized early on how robotic the answers were: Claude was including O*NET codes into every conversation! I built a style guide and fine-tuned the conversational style until it sounded natural, helpful, and human.
3. Another thing I caught was that Claude doesn't listen to everything, even if you spell it out. When it built the initial prototype, the conversations were single-turn. The bot was not actually any more helpful than a Google search. All of this despite me specifying in the requirements to reveal info "progressively (no wall of text)" and "ends by offering a next action (see related careers, or build a plan)." In fact, I stated it in multiple user stories. And yet, Claude didn't follow it. If I had stayed passive while building the chatbot, I would've never realized that it wasn't following the requirement (which we wrote together!).
4. If I worked on a similar conversational experience project as part of a team, I'd always check work against user stories before starting and after completion. This becomes even more important if someone else wrote the user stories and it's a shared document. I'd also make available the artifacts that I personally create (like a content style guide) early on with the team, so that consistency doesn't suffer; maybe create a skill that enforces and checks against the style guide at every progressive step.
