# Prospect, style guide

A short rulebook for how Prospect looks and sounds. A "style guide" is just the recipe card for the product: write the choices down once so every screen stays consistent and anyone (including future you) can match it.

## The name

**Prospect.** Chosen for its double meaning: a "prospect" is both a future possibility and a job prospect. The name carries the product's promise, real guidance about where your career could go.

Mark: a compass icon (`Explore` icon from Material UI), nodding to direction and finding your way.

## Colors

The palette is "Arctic": cool, clean, and modern. Each color has a job. ("Hex" below is the code a computer uses for an exact color, like a paint number.)

| Role | Color | Hex | Where it's used |
|------|-------|-----|-----------------|
| Primary (slate) | dark blue-gray | `#1e293b` | Header bar, buttons, headings |
| Accent (cyan) | bright blue-green | `#0891b2` | Source line, links, key highlights |
| Page background | cool light blue | `#eef3f8` | The page behind everything |
| Card surface | white | `#ffffff` | Answer, clarifier, and refusal cards |
| User bubble | pale slate | `#e2e8f0` | The person's own messages |
| Ink (text) | near-black slate | `#1e293b` | Body and heading text |

Rule: one strong color (slate) plus one accent (cyan). Do not add more accent colors without a reason, extra colors make the screen noisier, not better.

## Typography (fonts)

"Typography" means the fonts and how text is sized.

- **Headings:** Space Grotesk, weight 500. Used for the app name and section headings. It gives Prospect a modern, slightly distinctive feel.
- **Body text:** Inter, weight 400 (regular) and 500 (for emphasis). Highly readable at small sizes.

Two weights only (regular and medium). Avoid heavy bold, it feels clunky against clean type.

## Voice and tone

How Prospect sounds. The goal: clear, honest, and genuinely useful, never salesy.

- **Plain language.** Short sentences. Define anything technical.
- **Honesty through substance, not mood words.** Do not write "calm," "friendly," or "easy." Show it by being clear and accurate instead.
- **Always cite the source.** Every answer names its O*NET (and BLS) origin, so the person can trust it.
- **Refuse rather than invent.** If a job is not in the data, say so and offer the closest real careers. Never make up pay or tasks.
- **Use contractions** ("you'll," "it's") so it reads human.
- **No em dashes.** Use commas, colons, or parentheses instead.
- **No shaming or pressure.** The person is exploring, not being sold to.

## Components

- **Cards:** white background, 12px rounded corners, thin hairline border. One message per card.
- **Answer card:** job title (heading), a 2 to 4 sentence grounded reply, a typical-education line, and a cyan source line at the bottom.
- **Clarifier card:** "A few careers match that. Which one did you mean?" plus clickable job chips.
- **Refusal card:** says the job is not in the data, then offers the closest real careers as chips.
- **Thinking state:** a small spinner with "Thinking…" while the AI works.

## Where this lives in the code

- Colors and fonts: `app/page.js` (the Material UI `theme`) and `app/layout.js` (the Google Fonts link).
- Change a color once in the `theme` and it updates everywhere.
