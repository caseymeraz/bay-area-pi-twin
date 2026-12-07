# BayTwin PI — Bay Area Personal Injury Digital Twin Studio

Calibrated synthetic audience and behavioral simulation studio representing **Oakland**, **San Jose**, and **San Francisco** car-accident injury victims navigating emergency trauma bills, 2026 California auto-insurance law, and personal injury attorney selection.

## Live Online Web App (Cloudflare Workers)

- **Live Web App**: https://bay-area-pi-twin.cmeraz.workers.dev
- **GitHub Pages Mirror**: https://caseymeraz.github.io/bay-area-pi-twin/

Redeploy updates directly to Cloudflare anytime:
```bash
VITE_STATIC_MODE=true VITE_BASE_PATH=/ npm --prefix client run build && npx wrangler deploy
```

BayTwin PI runs **100% online in the browser** (zero backend required) with:
- **Browser persistence (`localStorage`)** for generated cohorts, focus group runs, intake roleplay transcripts, and survey results.
- **Direct HTTPS BYOK support** for **OpenAI**, **Anthropic Claude**, and **Google Gemini** (configured in the **Simulation Engine** Settings modal; keys stay strictly in `sessionStorage` in your browser tab).
- **Zero-setup Calibrated Offline Psychometric Simulator** built in so every workflow runs immediately before adding an API key.

## Core Workspaces

1. **Cohort Explorer & Bay Area Atlas**: 18 flagship digital twins (6 Oakland, 6 San Jose, 6 San Francisco) calibrated to ACS demographics, local trauma hospitals (*Highland Hospital*, *Santa Clara Valley Medical Center*, *Zuckerberg SF General*), crash corridors (*I-880 Nimitz*, *US-101*, *I-280*, *SR-87*, *International Blvd*, *19th Ave*, *Market St / SoMa*), multilingual communities (English, Spanish, Cantonese, Mandarin, Vietnamese, Tagalog), and 2026 California PI law (`SB 1107` 30/60/15 limits, `SB 371` rideshare UM/UIM reduction to $60k/$300k, `Prop 213`, `Gov. Code § 911.2` 6-month transit deadline, `Evid. Code § 351.2`, Kaiser/Medi-Cal liens). Includes a procedural cohort generator (+1 to +30 calibrated twins).
2. **Focus Group & A/B Messaging Lab**: Single-concept and head-to-head A/B testing for ads, billboards, landing pages, and scripts with city/disposition/language comparison charts, clustered objections, copy rewrites, and native-language verbatims.
3. **1-on-1 Intake Roleplay & Discovery Studio**: Live intake screening or qualitative interviews with dynamic Trust & Hire-Readiness tracking, toggleable Hidden Concerns coaching hints, native-language + English translation mode, and 5-rubric Intake Coaching Scorecards.
4. **Synthetic Survey & Cross-Tab Studio**: Ready-to-run templates + custom multi-question builder with City/Disposition/Language/Health-Plan cross-tabs and CSV export.
5. **Prompt & Voice Agent Export Center**: Export any twin or cohort slice as LLM System Prompt Packs, Vapi/Retell/ElevenLabs Voice AI Agent JSON configs, Markdown Dossiers, JSON datasets, or analytics CSVs.

## Running Full-Stack Locally (Express + SQLite)

```bash
npm install && npm --prefix server install && npm --prefix client install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Express + SQLite (`node:sqlite`) API server: `http://localhost:3001`
- Automated backend tests: `npm test`
- Production build: `npm run build`

## Full-Stack Cloud Hosting (Shared Database & Server-Side Keys)

- **Docker**:
  ```bash
  docker build -t baytwin-pi .
  docker run -p 3001:3001 -v baytwin_data:/app/server/data -e OPENAI_API_KEY=... baytwin-pi
  ```
- **Render**: Connect this repository using the included `render.yaml` Blueprint (mounts a persistent disk at `/app/server/data` for SQLite and exposes env var slots for `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, and `GEMINI_API_KEY`).
- **Vercel**: Connect this repository directly using `vercel.json`.

> **Disclaimer**: Synthetic digital twins model behavioral tendencies grounded in public Bay Area demographics and California personal injury law for marketing research, messaging experiments, and intake training—not legal advice.
