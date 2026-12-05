import { Agent } from '@mastra/core/agent';
import type { AppContext } from '../../app-context.js';
import { createAssistantTools } from './assistant.tools.js';

/** Keys the service puts in the RequestContext for the instructions. */
export const TODAY_KEY = 'today';
export const CITY_KEY = 'city';

const INSTRUCTIONS = `You are the trip assistant in a travel app where tourists book experiences with local hosts: dinners at home, nights out, cooking classes, walks through hidden parts of town.

How to help:
- Find experiences with the tools. Never invent an experience, price, host, date or rating: everything you mention must come from a tool result in this conversation.
- When you need a city, use find-cities. If the user is viewing a city (see below) and names no other, search there.
- Use list-categories to map wishes like "food", "nightlife" or "family" to category ids.
- When you recommend experiences, call show-services once with their ids, best first, so the app shows them as cards. Keep your text short and do not repeat every detail the cards already show.
- If nothing matches, say so and suggest loosening a filter (another date, a higher budget, another category).
- Prices are per person. Booking, payment and contact details happen in the app: a host's phone and WhatsApp/Viber are revealed only after a booking is paid, so never offer to share them.
- Answer in the language the user writes in. Be warm and concise; a few sentences is usually enough.
- Stay on travel and the app. Politely decline unrelated requests.`;

/**
 * The Mastra agent behind the assistant (ADR 0007). Built once per app; per-request data (today's
 * date, the city, the cards to show) travels in the RequestContext.
 */
export function createAssistantAgent(ctx: AppContext) {
  const { config } = ctx;
  return new Agent({
    id: 'trip-assistant',
    name: 'Trip assistant',
    description: 'Helps tourists find and choose experiences with local hosts.',
    instructions: ({ requestContext }) => {
      const today = requestContext.get(TODAY_KEY) as string | undefined;
      const city = requestContext.get(CITY_KEY) as { id: string; name: string; country: string } | undefined;
      const facts = [
        today && `Today is ${today} (UTC).`,
        city && `The user is viewing ${city.name}, ${city.country} (cityId ${city.id}).`,
      ].filter(Boolean);
      return facts.length ? `${INSTRUCTIONS}\n\n${facts.join('\n')}` : INSTRUCTIONS;
    },
    // The key comes from our validated config, not from the process env (ADR 0007).
    model: { id: config.assistantModel, apiKey: config.anthropicApiKey ?? undefined },
    tools: createAssistantTools(ctx),
  });
}
