export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
}

/** Port for sending emails. The real implementation (transactional email service) is an adapter swap. */
export interface Mailer {
  sendPasswordReset(message: PasswordResetEmail): Promise<void>;
}

/** Mock for development/demo: the reset link is printed to the server console. */
export class ConsoleMailer implements Mailer {
  async sendPasswordReset({ to, resetUrl }: PasswordResetEmail): Promise<void> {
    console.info(`[mail:mock] Password reset for ${to}: ${resetUrl}`);
  }
}

/**
 * For production until there is a real email service: nothing is sent and neither the email nor the
 * token is logged (spec 0001: tokens never in logs; console mock only in dev mode).
 */
export class DisabledMailer implements Mailer {
  async sendPasswordReset(): Promise<void> {
    console.warn('[mail] password reset requested, but no mail transport is configured; nothing was sent');
  }
}

/** Picks the adapter by environment. ConsoleMailer never in production, because reset links would end up in the logs. */
export function createMailer(nodeEnv: 'development' | 'test' | 'production'): Mailer {
  return nodeEnv === 'production' ? new DisabledMailer() : new ConsoleMailer();
}

/** For tests: messages are kept in memory. */
export class InMemoryMailer implements Mailer {
  readonly sent: PasswordResetEmail[] = [];

  async sendPasswordReset(message: PasswordResetEmail): Promise<void> {
    this.sent.push(message);
  }
}
