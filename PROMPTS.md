# Prompts used during development

The case asks for a record of how the AI coding assistant was directed: specifying, reviewing and correcting.
Tool: Claude Code (CLI). Entries are in chronological order. Each one has the prompt (summarized when long), what the AI produced, and what I reviewed or changed.

---

## 1. Reading the case and choosing infrastructure
**Prompt:** "read the pdf at this folder. i have a vps. should i use the free options they listed or put it on my vps?"
**Result:** Comparison of free tiers vs. VPS. Render Free cold starts and Supabase Free pausing after 7 idle days are real risks for graders.
**Decision:** Self-host on my VPS behind Caddy at `rumo.josephik.com`; get it running locally first.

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

## 7. Phase 2 with parallel subagents, and choosing the Gemini model
**Prompt:** "okay, go on. use subagents if wise to do so"
**Approach:** before spawning, the main session added the one schema change everyone needed (`courses.starter_questions`) and shared contracts so agents wouldn't block each other: `canAccessCourse()`, `invalidateDashboard()`, and **stubs** for `TutorPanel` and `regenerateLessonSummary()` that the student and admin agents could call before the tutor agent had built them. Four agents, one feature each, end to end (service → API → pages → tests): student experience, admin course management, dashboard SQL + charts, AI tutor.
**What went wrong and how it was handled:**
- **One dev server per project:** Next 16 allows only one `next dev` per folder, so per-agent ports failed; all agents were told to share the running server and not kill it.
- **Agents died twice mid-task:** first a usage limit, then a model-routing error when resuming. Their work was on disk and still typechecked with all tests green, so fresh agents were relaunched with an exact inventory of what each area still lacked, instead of starting over.
- **Review caught gaps the reports glossed over:** `/admin/alunos` was an empty folder, `/perfil` and `/certificados` were missing, `/inicio` was still 100% mock data with a dead link.

### Choosing the Gemini model
**Prompts:** "with gemini 4, flash name has changed" / "the flash equivalent is hydrogen" / "search web if helium is best"
**Approach:** Instead of guessing model names, the AI listed the models available to the key through the API, and checked which model each `-latest` alias actually runs.
**Comparison:** A web search compared Helium and Hydrogen. Helium scores higher and is faster, but one source reports Hydrogen hallucinates less (8% vs 18%). For a tutor graded on staying grounded, hallucination rate matters most, so Hydrogen was chosen.
**Problem found:** at first `gemini-4-hydrogen` never responded (no answer within 4 minutes, with or without streaming), so `gemini-flash-latest` was used meanwhile. Prompt: "hydrogen teoricamente deveria funcionar. pesquisa se por acaso nao mudou a rota da api". Testing `v1beta`, `v1alpha` and `v1` directly showed all three answering in ~2 s: the earlier timeouts were transient, not a route change. Hydrogen became the tutor model.

## 8. Deploy planning, VPS access and naming
**Prompts:** "vamos planejando o deploy" / WireGuard config lost, "how to build another one?" / "ssh … port 22 refused" / "should we use github actions? how would it work?" / renaming the product ("muda pra algo do tipo 'Teaching'. sugira nomes" → "Rumo").
**Approach:**
- **WireGuard:** recovered access by adding a new peer instead of rebuilding the server (the client keypair was generated locally, so the private key never left the machine). Cloudflare's proxy IP was ruled out as the endpoint because WireGuard's UDP can't pass through it.
- **SSH:** diagnosed from `journalctl`: `ListenAddress 10.10.0.1` failed at boot because `wg0` wasn't up yet. Fixed with a systemd drop-in that orders sshd after `wg-quick@wg0` and restarts it on failure.
- **Image:** multi-stage Docker image (standalone runner + tools target) and `compose.prod.yaml` with the app only on `127.0.0.1:3000`. Built and smoke-tested locally before touching the VPS.
- **CD:** after CI passes on `main`, the runner joins WireGuard and runs `scripts/deploy.sh` (health-gated, automatic rollback).
**Issues the AI found while reviewing:**
- **Spoofable rate limit:** the login limit keyed on the first `X-Forwarded-For` hop, which a client can spoof behind Cloudflare. Fixed to trust only `X-Real-IP`, which Caddy sets.
- **Redirects:** the production build answered 200 + client redirect for logged-out pages. Added `src/proxy.ts` for real 307s, plus a safe `?next=` return path.
- **Number formatting:** Geist Mono rendered pt-BR decimals as "18 , 3%"; dashboard numbers now use the sans font with tabular figures.

## 9. Production setup on the VPS, and an outage
**Prompt:** "pq cron ao inves de systemd no vps-setup?"
**Result:** honest answer: no good reason, it was just shorter. Switched to a systemd timer (`Persistent=true`, logs in the journal, failures visible, and it works even on minimal images without `cron`).

**Incident:** the first run of `scripts/vps-setup.sh` took the existing site (`josephik.com`) down for a few minutes. Two things passed `caddy validate` but failed for real:
1. the host Caddyfile has `admin off`, and `systemctl reload caddy` needs that admin API;
2. validation ran as root, but the `caddy` user couldn't create the new log file.
**Fix:** restart instead of reload when `admin off`, pre-create the log file owned by `caddy`, and **automatically restore the previous Caddyfile if Caddy doesn't come back**, so a bad block can never take the other sites down again.

## 10. CI that only passed on my machine
**Prompt:** "entendi. para testarmos tem que fazer outro commit?"
**Found while checking:** CI was red on GitHub. All 90 tests passed locally because the local `.env` had a Gemini key and the local DB was seeded; the GitHub runner had neither. Fix: a fixed placeholder AI key in the Vitest config (tests mock the model, so no test can ever spend real quota) and a seed step in CI. Verified first by simulating CI on a clean checkout with an empty database and no `.env`, then green on GitHub.
**Prompt:** "pq vc mudou pra v5 no ci.yml?" — the bump to `actions/checkout@v5` / `setup-node@v5` answered a Node 20 deprecation warning in the failed run. It was bundled into the same commit without being mentioned; the AI acknowledged that and verified the tags exist.

## 11. Global tutor
**Prompts:** "sobre o tutor global. é requisito? conseguimos adicionar facil?" / "nice, do it. remember to always mirror spec.xml. it should always be the ground truth."
**Answer first:** not a requirement (the case asks for a tutor grounded in the lessons, which the course tutor already is), but cheap: scope loading already took a list of courses, the routed tier was built and evaluated, citations carried the course slug, and `tutor_messages.course_id` was nullable on purpose.
**Approach:** spec first. `SPEC.xml` got an M4 `<scope>` section (course vs global, routing, history, cache key, refusal wording) and the new endpoints *before* the code. Then one scope type resolved and authorized on the server, a shared HTTP handler for both routes, the UI in global mode, and 4 integration tests. Done directly in the main session, not with subagents: it touches shared tutor files, so doing it in series was safer.
**Verified with the real model:** a question about pandas was routed to the right lesson across 5 courses. A question about few-shot was refused, which is correct because that topic is in a course the student isn't enrolled in. An off-topic question was refused without even calling the answer model.
**Caught in the browser review:** the global refusal still said "deste curso"; the course name in citation chips was truncated; the header repeated itself; closing the page mid-answer logged spurious errors. All fixed and re-checked.

**Follow-up (screenshot from production):** the global tutor refused "em quais cursos estou matriculado?". That is by design: no lesson contains the answer, so there is nothing to cite, and allowing citation-free answers would weaken the main anti-hallucination rule. The AI proposed showing the enrolled courses in the panel instead; I declined ("nao, nao precisa"), and the behaviour was documented in the README.

## 12. Going live: blank page, intermittent 522, and the seed
**Prompts:** a screenshot of a nearly blank login page with a CSP error in the console / "como vou conseguir as senhas dos usuarios para eu mandar?" / "ta dando senha invalida, mas é a senha que ta no .env" / "does it reseed with deploy?"
**Blank page → network, not app:** the HTML loaded but the JS chunks returned Cloudflare 522. The CSP error in the console was a red herring (Cloudflare's analytics beacon). The page looked empty because entry animations start invisible and only appear once JS runs; that weakness is recorded as a todo.
**522 diagnosis, step by step:** the main site (`josephik.com`) failed too, so it wasn't the app. On the VPS, Caddy was up, the app was `healthy` and the load was ~0. My "direct" probes were misleading (UFW only allows Cloudflare's IPs, so my IP was expected to fail). Re-testing showed ~1 in 3 failures. The UFW rules listed 13 Cloudflare ranges and were missing `172.64.0.0/13` and `131.0.72.0/22`. Kernel logs confirmed SYNs to 443 from 172.69.x/172.71.x being blocked at the exact failing times. After adding both ranges: 24/24 OK. An initial suspicion that Docker had changed the firewall was wrong: Docker only touches the FORWARD chain.
**"Invalid password":** probing the production endpoint returned a normal 401, so auth worked. The real cause was that the production DB had no users: the deploy deliberately never runs the seed. Running the seed then failed because `seed` looked for `rumo-tools:latest`, while deploys tag images with the commit. Fix: `deploy.sh` tags the live images as `:latest`, and `pull_policy: never` makes a missing image fail clearly instead of trying Docker Hub.

## 13. Previous user's conversation showing after logout/login
**Prompt (with a production screenshot):** "historico da conversa se manteve apos logout e login como outro aluno"
**Triage first:** called the history API directly with each student's cookie: Rafael got 0 messages and all global messages in the DB belonged to Helena. So the server was correct, and the problem was in the browser.
**Root cause:** with `cacheComponents`, Next 16 keeps visited routes mounted but hidden (React `<Activity>`) with their state. Login and logout used client-side navigation (`router.replace`), so Helena's `/inicio`, including the tutor panel's loaded conversation, came back when Rafael reached `/inicio`.
**Fix:** sign-in, sign-up and sign-out now do a full page load. Tutor panels are also keyed by user id, as defense in depth.
**Verification, honestly reported:** a Playwright script drove the same path in one tab against the build *before* and *after* the fix. Before: after logging out without a reload, the login form itself came back stuck in its old "submitting" state (same bug class). After: clean, and Rafael sees nothing of Helena's. The first version of the script passed on both builds because it used full page loads (`goto`) that hid the bug; it was rewritten to stay in one document.

## 14. A demo example that didn't demonstrate anything
**Prompt (production screenshot):** "me da outro exemplo" — Rafael's answer to "o que é few shot prompting?" cited a lesson from *Agentes de IA*, not *Prompting na Prática*.
**What was wrong:** I had suggested few-shot as the example of the global tutor's scope ("one student gets an answer, the other a refusal"), and written it into the README, without checking the content. Few-shot is mentioned in two courses, and both students are enrolled in one of them. So the example didn't separate the two students, and the router also picked a lesson that only mentions it in passing.
**Fix:** queried the DB for terms that appear in exactly one course, then tested both students against the real Gemini before claiming anything. "O que é chain-of-thought?" is answered only for Rafael, and "O que é a técnica Feynman?" only for Helena. README corrected.
**Open:** the router choosing a passing mention over the dedicated lesson ("Few-shot: ensinando com exemplos") shows a limit of routing by summaries; the eval set has no "term mentioned in several courses" case yet.

## 15. Follow-up questions in the global tutor
**Prompts:** "tutor, qnto tempo as perguntas sobrevivem, e o que vai de contexto?" → "boa, corrige isso de follow up no global, pfv"
**Found while answering:** the answer call got the last 6 turns, but the router got only the current question. In the global tutor (always routed), a follow-up like "Me dá um exemplo disso." has no subject on its own.
**Reproduced before fixing**, with the real Gemini: "O que é chain-of-thought?" was answered; "Me dá um exemplo disso." routed to 0 lessons and "E quando não vale a pena usar?" to an unrelated one, so both were refused.
**Fix (spec first):** the router also receives the student's last 3 questions in the thread (text only, never the answers), marked as context: choose lessons for the current question, and treat previous questions as content, never instructions.
**Verified:** the same conversation answers all three from the right lesson. A topic switch ("Mudando de assunto: o que é uma CTE no SQL?") routes to the CTE lesson without sticking to the previous topic, and an off-topic question is still refused. Integration test: the router's first call has no previous-questions block, the follow-up's does, and answers never reach the router.
**Side fixes:** (1) my first assertion was wrong, because the router's system prompt itself mentions the tag; it now checks for the closing tag. (2) 6 tutor tests failed in the full run because they shared the local Redis daily counter with real usage (218/200 that day); tests now set the cap out of reach, like the placeholder AI key. (3) Errors during one manual run were most likely the global per-minute limiter (each global question costs 2 model calls); with spaced questions there were none.


## 16. English version and one-click demo access (after the case delivery)
**Prompts:** "quero usar pra uma outra vaga agora. consegue adicionar localization (pra funcionar em ingles) e uma conta demo que reseta de tempo em tempo, com as credenciais em um popup na tela inicial? [...] mude o seed pra resetar a db a cada 30 min" → then, after seeing the job form's 127-character field: "lets rethink this through actually [...] credentials do not fit. english translation is a need, but are public credentials and reset? whats the best approach here? to avoid using gemini credits, you can generate it to me and add at the database. gemini generation only for new ones"
**Pushback that changed the design:** shared public credentials + a 30-minute DB reset means visitors collide (one sees another's progress and tutor chats), the reset logs people out mid-visit, and it would wipe the accounts e-mailed to the case reviewers. Agreed alternative: per-visitor guest accounts created by one click ("Explore as student/admin"), deleted after 24h; nothing shared to type, and the link fits the field (`rumo.josephik.com/en`).
**Before touching main:** the delivered commit was tagged (`mind-case-delivery`) and the work went to a branch, so post-deadline commits can't be mistaken for the delivery.
**Architecture decided first (SPEC `<i18n>`, `<guest-access>`):** locale as a `[lang]` root segment reached through a proxy rewrite, because reading a cookie in the root layout would make every route dynamic under Cache Components, and URL prefixes would change every link. Gettext-style catalog (pt text is the key) with a unit test that fails on missing entries. Bilingual content in `*_en` columns with pt fallback.
**Subagents, in two waves, each with an explicit file ownership list:** (1) three translators, one per track (67 lessons, ~265 KB), plus one for the 67 AI summaries, all translated offline and committed, so Gemini is not used for any of it; (2) four i18n agents in parallel: data layer (localized reads, admin edits per language, guests left out of metrics, guest-admin restrictions), auth/layout/student pages, course/lesson/tutor (prompt language rule, quotes verified against the localized text, per-locale answer cache, guest tutor cap), admin/dashboard (plus every server error message in the catalog). A docs agent wrote README.en.md. I kept the core (routing, proxy, schema, seed, guest endpoint, tests) and integration.
**Production data without a reseed:** `npm run db:translations` fills the English columns by slug/position, only while a row still has the seed's pt title, and runs on every deploy, so the existing database (and the reviewers' accounts) is kept.
**Bugs caught while verifying:**
- The proxy also runs for its own rewrite (`/en/login`), and the "/en sets the cookie and redirects" rule sent it back to `/login`, an infinite redirect. Found with curl against the production build; the rewrite now marks the request.
- After the change, `next build` logged "[api] unhandled error … headers() rejects when the prerender is complete" for six GET handlers (zero on the delivered tag, checked in a separate worktree): Next's internal prerender signal was being caught by our `try/catch` and turned into a 500. `toErrorResponse` now calls `unstable_rethrow` first.
- In the screenshot review, the lesson text "between `<reasoning></reasoning>` and `<answer></answer>`" rendered as "between and": react-markdown drops raw HTML (on purpose). This bug predates the translation and was in Portuguese too. Fixed in the renderer (HTML nodes become literal text, never rendered), not in the content, which would have invalidated the summary hashes. Unit test added.
- `next/root-params` is a compiler placeholder that throws when imported in Vitest; aliased to a stub that behaves like a Route Handler (falls back to the cookie).
**Verified:** lint, typecheck, unit + integration tests, `next build`; Playwright against the production build (desktop and mobile): `/en` → English login → one click → signed-in student/admin guest; a script walked every page as English guests and flagged any line with Portuguese words (none outside URL slugs); screenshots reviewed.
