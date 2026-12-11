# AI Development Residency, Week 7: Career Coaching Chatbot

A career-coaching chatbot that helps people explore careers using only trusted
U.S. government data. It answers from a fixed, built-in dataset (a "closed" setup),
not from the open internet, so every answer can be traced to a real source.

## What it does

- Lets a user explore careers through a guided chat.
- Answers questions like "What does a registered nurse do, and what does it pay?"
- Grounds every answer in O*NET (job details) and BLS (wages), and says plainly
  when it does not have a fact, instead of guessing.

## Data sources and credit (required)

This project uses two free public datasets. Their licenses require credit:

- **O\*NET 31.0 Database** by the U.S. Department of Labor, Employment and Training
  Administration (USDOL/ETA). Used under the
  [CC BY 4.0 license](https://creativecommons.org/licenses/by/4.0/).
  Source: https://www.onetcenter.org/database.html
- **Occupational Employment and Wage Statistics (OEWS), May 2025**, U.S. Bureau of
  Labor Statistics. Source: https://www.bls.gov/oes/tables.htm

O\*NET data has been modified for this project (merged with BLS wage data and
rewritten as linked facts). This project is not endorsed by USDOL or BLS.

## How to get the raw data (it is not stored in this repo)

The raw downloads are large (~508 MB), so they are left out of this repo on
purpose. To recreate them:

1. Download the O\*NET Turtle dataset:
   https://www.onetcenter.org/dl_files/database/db_31_0_turtle.zip
   Unzip it into `data/onet/`.
2. Download the BLS OEWS May 2025 national file:
   https://www.bls.gov/oes/special-requests/oesm25nat.zip
   Unzip it into `data/bls/`.
3. Rebuild the merged wage file:
   ```
   python3 -I scripts/merge_wages.py \
     data/onet/db_31_0_turtle/Occupation.ttl \
     data/bls/oesm25nat/national_M2025_dl.xlsx \
     data/wages.ttl
   ```

The merged output, `data/wages.ttl` (small), *is* kept in this repo.

## Project status

- [x] Requirements (`requirements.md`)
- [x] Technical architecture (`architecture.md`)
- [x] Data gathered and merged (`data/wages.ttl`, `scripts/merge_wages.py`)
- [ ] Chat screen (Next.js)
- [ ] Service layer (calls the AI via OpenRouter; API key stays server-side)
- [ ] Deploy to Vercel

## License

Code in this repo is released under the MIT License (see `LICENSE`). The data
remains under its own licenses, credited above.
