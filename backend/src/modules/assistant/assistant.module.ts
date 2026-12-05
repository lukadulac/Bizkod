import { Router } from 'express';
import type { AppContext, FeatureModule } from '../../app-context.js';
import { caller } from '../../lib/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import type { ChatInput } from './assistant.schemas.js';
import { chatSchema } from './assistant.schemas.js';
import { createAssistantService } from './assistant.service.js';

// Scope: the AI trip assistant (Mastra agent over the marketplace). Rules: docs/specs/0004-ai-assistant.md.
export const assistantModule: FeatureModule = {
  name: 'assistant',
  router: (ctx: AppContext) => {
    const router = Router();
    const assistant = createAssistantService(ctx);
    // Every message costs model tokens: logged-in users only, with a per-IP limit.
    const limiter = createRateLimiter({
      authRateLimitMax: ctx.config.assistantRateLimitMax,
      authRateLimitWindowMs: ctx.config.authRateLimitWindowMs,
    });

    router.post('/assistant/chat', requireAuth(ctx.config), limiter, validate(chatSchema), async (req, res) => {
      res.json(await assistant.chat(caller(req).id, req.body as ChatInput));
    });
    return router;
  },
};
