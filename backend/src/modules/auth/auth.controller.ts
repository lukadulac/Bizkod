import type { Request, Response } from 'express';
import { Errors } from '../../lib/errors.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

// Controller: HTTP ↔ service. The body is already validated in the route layer (validate middleware).
export function createAuthController(service: AuthService) {
  return {
    async register(req: Request, res: Response) {
      const user = await service.register(req.body as RegisterInput);
      res.status(201).json({ user });
    },

    async login(req: Request, res: Response) {
      res.json(await service.login(req.body as LoginInput));
    },

    async refresh(req: Request, res: Response) {
      const { refreshToken } = req.body as RefreshTokenInput;
      res.json(await service.refresh(refreshToken));
    },

    async logout(req: Request, res: Response) {
      const { refreshToken } = req.body as RefreshTokenInput;
      await service.logout(refreshToken);
      res.status(204).end();
    },

    async me(req: Request, res: Response) {
      if (!req.user) throw Errors.unauthorized();
      res.json({ user: await service.getCurrentUser(req.user.id) });
    },

    async forgotPassword(req: Request, res: Response) {
      const { email } = req.body as ForgotPasswordInput;
      await service.requestPasswordReset(email);
      res.status(202).json({ message: 'If an account with that email exists, a reset link has been sent.' });
    },

    async resetPassword(req: Request, res: Response) {
      await service.resetPassword(req.body as ResetPasswordInput);
      res.status(204).end();
    },
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
