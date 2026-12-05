# 0007 — Mastra agent for the AI trip assistant

**Status:** accepted (2026-12-05)

## Context
The trip assistant (spec 0004) needs a language model that can call our own code: search Services, look up Cities and Categories, and pick which Services to show. Writing the tool-calling loop by hand (send, run the tools it asks for, send the results back, repeat) is work we don't need to own in a hackathon. The backend is Express + TypeScript (ADR 0001).

## Decision
- **Mastra** (`@mastra/core`) runs the agent inside the existing Express backend. We use only the library: one `Agent` with seven tools made with `createTool` and zod schemas (spec 0004 lists them). No Mastra server, CLI, memory or storage.
- **Model:** Anthropic Claude through Mastra's model router, default `anthropic/claude-haiku-5-5` (fast and cheap for chat), changeable with `ASSISTANT_MODEL`.
- **The key comes from our config.** `ANTHROPIC_API_KEY` is validated in `config/env.ts` and passed to the model explicitly, like every other setting. It lives only in `backend/.env`; the app never sees it.
- **Tools reuse the module services** (`locations`, `discovery`, `services`) with the same `AppContext`, so the Assistant sees exactly what the public API returns and no business rule is duplicated.
- **Per-request state travels in Mastra's `RequestContext`**: today's date, the current City, and which Services a tool returned. `show-services` accepts only ids from that set, so the cards can never point at an invented Service.
- **Stateless and non-streaming.** The app sends the whole conversation; the endpoint returns one JSON reply. That works with the existing axios client on iOS, Android and web.

## Why
- Mastra gives the tool loop, step limit and typed tools in a few lines, and its model router lets us switch model or provider with one env value.
- Read-only tools over existing services keep the Assistant safe: it can't change data or leak contacts even if a user tries to talk it into it.
- No stored chats means no new tables, no personal data to protect, and nothing to migrate.

## Consequences
- A new dependency (`@mastra/core`) and a paid external API; the per-IP rate limit and the login requirement cap the cost.
- Replies arrive whole after a few seconds. Streaming (`agent.stream`) is the next step if the wait feels long.
- Without a key the Assistant answers `503 ASSISTANT_UNAVAILABLE`; tests and local setups without a key keep working.
