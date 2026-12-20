# Prompts used during development

The case asks for a record of how the AI coding assistant was directed: specifying, reviewing and correcting.
Tool: Claude Code (CLI). Entries are in chronological order. Each one has the prompt (summarized when long), what the AI produced, and what I reviewed or changed.

---

## 1. Reading the case and choosing infrastructure
**Prompt:** "read the pdf at this folder. i have a vps. should i use the free options they listed or put it on my vps?"
**Result:** Comparison of free tiers vs. VPS. Render Free cold starts and Supabase Free pausing after 7 idle days are real risks for graders.
**Decision:** Self-host on my VPS behind Caddy at `bwg.josephik.com`; get it running locally first.

## 2. Self-hosted auth and database
**Prompt:** "isnt there a self hosted auth and database solution?"
**Result:** Compared self-hosted Supabase, PocketBase, Appwrite, Keycloak, and Postgres + Better Auth.
**Decision:** Postgres + Better Auth. It's lightweight, and the auth and data model live in the repo, where they can be graded.

## 3. Spec and stack
**Prompt:** "lets write the spec at a xml. which stack should we use? [...] a modern frontend would be nice. he suggested pgvector imagining i would use rag, but for this case isnt folder structure a better fit?"
**Result:** `SPEC.xml`: Next.js + Tailwind + shadcn/ui, Drizzle, Better Auth, Redis. Tutor uses course-scoped full context instead of vector RAG.
**Review:** Agreed with dropping pgvector. Lessons live in the DB (the admin creates courses), so the "folder" idea maps to "the whole course in context".

## 4. LLM-generated lesson descriptions and routing
**Prompt:** "i was thinking about generating descriptions for each lesson via llm, and allowing a model to choose using the descriptions"
**Result:** Two tiers. Full context when the content fits. When it doesn't, or for a global tutor, a router model picks lessons from LLM-generated summaries. Summaries are stale-checked by content hash and committed as a fixture.
**Review:** Accepted, with routing kept out of the default path because of the extra latency and false refusals when a summary misses a detail.

## 5. Gemini instead of Claude; JS library choice
**Prompt:** "the model will be gemini free tier api key, not claude (has to be free =p). [...] we cant use crewai or langgraph, since we are in js world. which library fits the bill?"
**Result:** Vercel AI SDK (`ai` + `@ai-sdk/google`), with no agent framework because the tutor is a fixed pipeline. Without native citations, the model returns `{status, answer, citations:[{lesson_id, quote}]}`. The server checks each quote word for word against the lesson text and refuses when no valid citation remains. Redis protects the shared free-tier quota (global RPM, daily cap, answer cache).
**Correction by the AI:** LangGraph does exist for JS (`@langchain/langgraph`), but it's unnecessary here.

## 6. Phase 1 scaffold with parallel subagents
**Prompt:** "yes. use subagents to parallelize the work, please"
**Approach:** Shared base set up first, so parallel agents don't conflict: Next.js scaffold, all dependencies, `env.ts`, seed-content types, npm scripts, `compose.yaml`. Then six agents with disjoint file ownership:
1. Data layer and auth: Drizzle schema, migrations, Better Auth, guards, seed script
2. Platform: Redis cache and rate limiter, health check, security headers, Vitest/Playwright, CI
3. Design system and app shell: tokens, layouts, login/signup screens
4. Flow track content
5. Focus track content
6. Mastery track content

**Review and integration (by the main session):**
- **Platform agent found a bug in my code:** an empty `KEY=` line in `.env` made env validation fail. I fixed `env.ts` to treat empty values as unset.
- **Seed placeholder removed:** the auth agent's seed fell back to a placeholder track while content was still being written. Once all three tracks existed, I switched the seed to static imports and deleted the placeholder.
- **Design agent restarted:** it was stopped mid-task and a new agent replaced it. The new one reviewed the partial files and fixed several things: redirects that were sent as streamed `<meta refresh>` instead of a real 307, sign-up errors mapped to pt-BR, reduced-motion support in the progress animations, and number formatting.
- **Screenshots checked by hand:** login at 1280px, the student home at 375px, and the admin dashboard in dark mode.
- **Final checks:** typecheck, lint, 24 of 24 tests, and `next build` all pass.

## 7. Choosing the Gemini model
**Prompts:** "with gemini 4, flash name has changed" / "the flash equivalent is hydrogen" / "search web if helium is best"
**Approach:** Instead of guessing model names, the AI listed the models available to the key through the API, and checked which model each `-latest` alias actually runs.
**Comparison:** A web search compared Helium and Hydrogen. Helium scores higher and is faster, but one source reports Hydrogen hallucinates less (8% vs 18%). For a tutor graded on staying grounded, hallucination rate matters most, so Hydrogen was chosen.
**Problem found:** `gemini-4-hydrogen` never responded on the free-tier key (no response within 4 minutes, with or without streaming), while `gemini-flash-latest` (`gemini-3.8-flash`) answered in seconds. Model choice still open.
