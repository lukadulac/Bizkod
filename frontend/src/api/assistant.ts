import { api } from './client';
import type { ServiceSearchResult } from './marketplace-types';

// POST /api/assistant/chat (spec 0004). Stateless: the app sends the whole conversation each time.

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantChatInput {
  messages: AssistantMessage[];
  /** The city the app is showing, so the assistant can search it without asking. */
  cityId?: string;
}

export interface AssistantChatResponse {
  message: AssistantMessage & { role: 'assistant' };
  /** Experiences the assistant recommends, best first; shown as cards under the reply. */
  services: ServiceSearchResult[];
}

/** The server accepts at most this many messages; older turns are dropped first. */
const MAX_MESSAGES = 30;

export const assistantApi = {
  chat: async (input: AssistantChatInput) => {
    const messages = input.messages.slice(-MAX_MESSAGES);
    // A reply can take several tool calls, so allow more than the default 15 s.
    const res = await api.post<AssistantChatResponse>(
      '/assistant/chat',
      { ...input, messages },
      { timeout: 60_000 },
    );
    return res.data;
  },
};
