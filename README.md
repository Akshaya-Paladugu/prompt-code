# CareerOS — The Intelligent Career Companion

> **From Career Confusion to Career Clarity.**  
> An AI-Powered Career OS that analyzes a student's academic profile, existing skills, career purpose, and learning progress to detect skill gaps and continuously recommend their next best career move.

## Architecture & Connected Building Blocks

CareerOS implements the connected three-block career intelligence loop without requiring login or signup:

1. **AI Student Discovery (No Login)** — 4-step interactive assessment capturing education, branch, year, interests, existing skill tiers, career goal, experience, strengths, weaknesses, and daily learning hours.
2. **Block 3 · Learn & Upskill** —
   - **Intelligent Skill-Gap Analyser**: Interactive SVG Radar Chart and Existing-vs-Required Comparison Bars across Beginner, Intermediate, and Advanced tiers with detailed career importance explanations.
   - **Adaptive 30-Day Learning Roadmap**: 4 weekly milestones and 30 daily sprint tasks with practical exercises, curated resource directions, filtering, search, and completion tracking.
3. **Block 4 · Build & Showcase** —
   - **AI Project Generator**: 3 achievable portfolio projects (`Beginner`, `Intermediate`, `Stretch`) tailored to close detected skill gaps, complete with implementation steps, status tracking (`Not Started`, `In Progress`, `Shipped`), and a copyable GitHub README & showcase guide.
4. **Signature Feature · My Next Best Move** —
   - Dynamic recommendation engine powered by Gemini AI (`POST /api/career/next-move`) that re-evaluates readiness scores, adjusts skill levels, and updates the student's single highest-leverage action whenever tasks or project statuses change.
5. **Block 8 · Personal AI Career Agent** —
   - Context-aware Gemini AI companion (`POST /api/career/agent`) grounded in the student's live profile, skill-gap diagnostics, 30-day progress, portfolio projects, and current Next Best Move.

## Live Sample Demonstration

CareerOS launches with an editable **2nd-Year B.Tech Computer Science Student Journey (Aarav Sharma)** clearly labeled as `Sample 2nd-Year Journey`, allowing anyone to test:
`Student Discovery -> AI Career Analysis -> Skill-Gap Detection -> 30-Day Roadmap -> Project Recommendation -> Progress Update -> New AI Next Best Move`

All live Gemini AI results are explicitly labeled `Live Gemini AI Output`.

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, custom interactive SVG charts
- **Backend**: Express (`server.ts`) with server-side `@google/genai` (`gemini-4-hydrogen`) structured JSON schema integration
- **Persistence**: Browser `localStorage` (zero login or external database required)

## Security & Credentials

- `GEMINI_API_KEY` is read strictly server-side in `server.ts` and never exposed to client bundles.
- `.env*` files are excluded via `.gitignore` (`.env.example` provides safe placeholders).
- All API inputs are sanitized and validated on the Express server, with graceful error responses for missing keys, rate limits, or upstream errors.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` (or in AI Studio **Settings > Secrets**).
3. Run development server (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```
4. Build and run production server:
   ```bash
   npm run build
   npm start
   ```
