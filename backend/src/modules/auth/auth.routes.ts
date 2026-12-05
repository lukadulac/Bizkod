import { Router } from 'express';
import type { Config } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import type { AuthController } from './auth.controller.js';
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schemas.js';

// Route: path → middleware → controller. Mounted at /api/auth.
export function createAuthRouter(controller: AuthController, config: Config): Router {
  const router = Router();

  router.post('/register', createRateLimiter(config), validate(registerSchema), controller.register);
  router.post('/login', createRateLimiter(config), validate(loginSchema), controller.login);
  // Refresh/logout legitimately happen more often (multiple devices/tabs) → a looser limit.
  router.post('/refresh', createRateLimiter(config, { multiplier: 5 }), validate(refreshTokenSchema), controller.refresh);
  router.post('/logout', createRateLimiter(config, { multiplier: 5 }), validate(refreshTokenSchema), controller.logout);
  router.get('/me', requireAuth(config), controller.me);
  router.post('/forgot-password', createRateLimiter(config), validate(forgotPasswordSchema), controller.forgotPassword);
  router.post('/reset-password', createRateLimiter(config), validate(resetPasswordSchema), controller.resetPassword);

  return router;
}
