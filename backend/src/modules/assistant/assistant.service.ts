import { RequestContext } from '@mastra/core/request-context';
import type { AppContext } from '../../app-context.js';
import { Errors } from '../../lib/errors.js';
import { CITY_KEY, TODAY_KEY, createAssistantAgent } from './assistant.agent.js';
import type { ChatInput } from './assistant.schemas.js';
import { STATE_KEY, type AssistantRequestState } from './assistant.tools.js';

/** Tool calls plus the final answer in one reply. Enough for find city → categories → search → show. */
const MAX_STEPS = 8;

export function createAssistantService(ctx: AppContext) {
  const { prisma, clock, config } = ctx;
  // Built lazily: tests and installs without a key never construct the agent.
  let agent: ReturnType<typeof createAssistantAgent> | null = null;

  return {
    /** One assistant reply to the conversation so far (spec 0004). */
    async chat(input: ChatInput) {
      if (!config.anthropicApiKey) throw Errors.assistantUnavailable();
      agent ??= createAssistantAgent(ctx);

      const requestState: AssistantRequestState = { seen: new Map(), shown: [] };
      const requestContext = new RequestContext();
      requestContext.set(STATE_KEY, requestState);
      requestContext.set(TODAY_KEY, clock.now().toISOString().slice(0, 10));
      if (input.cityId) {
        const city = await prisma.city.findFirst({ where: { id: input.cityId, status: 'approved' }, include: { country: true } });
        if (city) requestContext.set(CITY_KEY, { id: city.id, name: city.name, country: city.country.name });
      }

      let text: string;
      try {
        // Split by role so each item matches Mastra's user or assistant message type.
        const messages = input.messages.map((m) =>
          m.role === 'user' ? { role: 'user' as const, content: m.content } : { role: 'assistant' as const, content: m.content },
        );
        const result = await agent.generate(messages, { requestContext, maxSteps: MAX_STEPS });
        text = result.text.trim();
      } catch (error) {
        // Provider down, bad key, rate limit… The client gets a clear 503; the log gets the cause.
        console.error('[assistant] generate failed:', error instanceof Error ? error.message : error);
        throw Errors.assistantUnavailable();
      }

      const services = requestState.shown.map((id) => requestState.seen.get(id)!);
      return {
        message: { role: 'assistant' as const, content: text || 'Sorry, I could not come up with an answer. Could you rephrase?' },
        services,
      };
    },
  };
}
