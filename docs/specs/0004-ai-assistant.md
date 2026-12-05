# Spec 0004 — AI trip assistant

**Status:** implemented (branch `feature/ai-assistant`) · **Date:** 2026-12-05
**Related:** [CONTEXT.md](../../CONTEXT.md) · [spec 0002](0002-marketplace.md) · [ADR 0007](../adr/0007-mastra-ai-assistant.md)

## Problem

A Tourist who lands in a new City often doesn't know what to filter for. The map and the category chips assume they already know they want "food & drink under €40 on Saturday". Many would rather say it in their own words: "I'm alone in Barcelona tonight, what's fun and not too expensive?"

## Solution

An **Assistant** chat, opened from the AI choice of the Tourist tab bar's Search button. The Tourist writes freely; the Assistant knows who they are (their profile, favorite categories, saved and booked experiences, nearest City), searches the marketplace in any City or all of them, finds hosts by name or bio, and answers with a short reply plus up to six **Service cards** with photos that open the normal Service screen, where the Tourist books as usual.

## Rules

1. **Only real Services.** The Assistant gets its facts only from tools that read the marketplace (cities, categories, search, hosts, one Service) and from the user's own data. It must not invent experiences, prices, Guides, dates or ratings. Cards are limited to Services a search returned in the same request.
2. **Public marketplace plus the user's own data.** The tools read what a logged-out visitor sees: active Services of active Guides, Guides' public profiles (name, bio, languages, rating). About the signed-in user it also reads their name, languages, home country, bio, favorite categories, saved experiences, their own bookings (service, city, date, status, their rating) and the City nearest to the device location the app sends. Never email, phone, cards, payments or other users' private data. **One write: favorite categories.** The Assistant can save the user's favorite categories (`save-favorite-categories`), only after the user says what they like or agrees. With none saved it asks. It cannot book, pay, cancel or change anything else.
3. **Where to search.** The City the user names; else the City the app is showing (`cityId`); else the nearest City (from `location`); or every City when the user wants ideas anywhere. Time words become a date range in each City's local time.
4. **Stateless.** Nothing about the chat is stored. The app keeps the conversation in memory and sends it whole on each message (at most 30 messages of at most 2000 characters; the last one is the user's). Leaving the screen or tapping "new chat" forgets it.
5. **Logged-in users only**, with its own per-IP rate limit (`ASSISTANT_RATE_LIMIT_MAX` per `AUTH_RATE_LIMIT_WINDOW_MINUTES`), because every message costs model tokens.
6. **Fails safe.** Without `ANTHROPIC_API_KEY`, or when the model provider fails, the endpoint answers `503 ASSISTANT_UNAVAILABLE` and the rest of the app is unaffected. The app shows the error with a "Try again" button that resends the same conversation.
7. **Language.** The UI strings are English (i18n). The Assistant replies in the language the Tourist writes in.

## API

`POST /api/assistant/chat` (user)

```json
{ "messages": [{ "role": "user", "content": "Something fun tonight?" }], "cityId": "…", "location": { "latitude": 44.8, "longitude": 20.46 } }
```

→ `200 { "message": { "role": "assistant", "content": "…" }, "services": [ServiceSearchResult & { city }, …], "profileUpdated": false }`

`services` uses the shape of `GET /api/services` results plus the City, so the app renders them with the existing cards. `profileUpdated` is true when the Assistant saved favorite categories, so the app refreshes the profile.

## Tools

| Tool | Reads | Used for |
|---|---|---|
| `find-cities` | approved Cities by name (or all) | turn "Belgrade" into a `cityId` |
| `list-categories` | active Categories, marking the user's favorites | map "food", "family" to category ids |
| `search-services` | public Services in one City or all | categories, local date range, free text (title, description, host name and bio, City, categories), group size, price; the user's favorite categories rank first; at most 8 matches |
| `search-hosts` | public Guide profiles with active Services | find people by name, bio words, experience titles, language or City, with their experiences |
| `get-service` | one public Service | description, meeting point, host bio, recent reviews and next free Slots |
| `save-favorite-categories` | writes the user's favorite categories | after the user says what they like |
| `show-services` | nothing | picks which of the found Services are shown as cards |

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | — | Without it the Assistant is unavailable (503). |
| `ASSISTANT_MODEL` | `anthropic/claude-haiku-5-5` | Mastra model id, `provider/model`. |
| `ASSISTANT_RATE_LIMIT_MAX` | `30` | Messages per IP per rate-limit window. |

## Out of scope

Saved chat history, streaming replies, the Assistant for Guides (e.g. writing a Service description), and booking from inside the chat.
