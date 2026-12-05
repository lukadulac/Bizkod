# Spec 0004 — AI trip assistant

**Status:** implemented (branch `feature/ai-assistant`) · **Date:** 2026-12-05
**Related:** [CONTEXT.md](../../CONTEXT.md) · [spec 0002](0002-marketplace.md) · [ADR 0007](../adr/0007-mastra-ai-assistant.md)

## Problem

A Tourist who lands in a new City often doesn't know what to filter for. The map and the category chips assume they already know they want "food & drink under €40 on Saturday". Many would rather say it in their own words: "I'm alone in Barcelona tonight, what's fun and not too expensive?"

## Solution

An **Assistant** chat, opened from the "Ask AI" button on the Tourist map (design: "AI chat" artboard in the "Mobilna aplikacija" design file). The Tourist writes freely; the Assistant searches the marketplace and answers with a short reply plus up to six **Service cards** that open the normal Service screen, where the Tourist books as usual.

## Rules

1. **Only real Services.** The Assistant gets its facts only from tools that read the marketplace (cities, categories, search, one Service). It must not invent experiences, prices, Guides, dates or ratings. Cards are limited to Services a search returned in the same request.
2. **Public data only.** The tools read what a logged-out visitor sees: active Services of active Guides. No contact details, bookings, payments or other users' private data. The Assistant cannot book, pay, cancel or change anything.
3. **Current City by default.** The app sends the City it is showing (`cityId`); the Assistant searches there unless the Tourist names another City.
4. **Stateless.** Nothing about the chat is stored. The app keeps the conversation in memory and sends it whole on each message (at most 30 messages of at most 2000 characters; the last one is the user's). Leaving the screen or tapping "new chat" forgets it.
5. **Logged-in users only**, with its own per-IP rate limit (`ASSISTANT_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MINUTES`), because every message costs model tokens.
6. **Fails safe.** Without `ANTHROPIC_API_KEY`, or when the model provider fails, the endpoint answers `503 ASSISTANT_UNAVAILABLE` and the rest of the app is unaffected. The app shows the error with a "Try again" button that resends the same conversation.
7. **Language.** The UI strings are English (i18n). The Assistant replies in the language the Tourist writes in.

## API

`POST /api/assistant/chat` (user)

```json
{ "messages": [{ "role": "user", "content": "Something fun tonight?" }], "cityId": "…" }
```

→ `200 { "message": { "role": "assistant", "content": "…" }, "services": [ServiceSearchResult, …] }`

`services` uses the same shape as `GET /api/services` results, so the app renders them with the existing cards.

## Tools

| Tool | Reads | Used for |
|---|---|---|
| `find-cities` | approved Cities by name | turn "Belgrade" into a `cityId` |
| `list-categories` | active Categories | map "food", "family" to category ids |
| `search-services` | the public search (spec 0002) | at most 8 matches, with price per person, rating, Guide, next free Slot |
| `get-service` | one public Service | description and meeting point for detailed questions |
| `show-services` | nothing | picks which of the found Services are shown as cards |

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | Without it the Assistant is unavailable (503). |
| `ASSISTANT_MODEL` | `anthropic/claude-haiku-5-5` | Mastra model id, `provider/model`. |
| `ASSISTANT_RATE_LIMIT_MAX` | `30` | Messages per IP per rate-limit window. |

## Out of scope

Saved chat history, streaming replies, the Assistant for Guides (e.g. writing a Service description), and booking from inside the chat.
