export interface PasswordResetEmail {
  to: string;
  resetUrl: string;
}

/** Port za slanje emailova. Prava implementacija (transakcioni email servis) je zamena adaptera. */
export interface Mailer {
  sendPasswordReset(message: PasswordResetEmail): Promise<void>;
}

/** Mock za razvoj/demo: link za reset se ispisuje u konzolu servera. */
export class ConsoleMailer implements Mailer {
  async sendPasswordReset({ to, resetUrl }: PasswordResetEmail): Promise<void> {
    console.info(`[mail:mock] Password reset for ${to}: ${resetUrl}`);
  }
}

/**
 * Za produkciju dok nema pravog email servisa: ništa se ne šalje i ne loguje se ni email ni
 * token (spec 0001: tokeni nikad u logovima; konzolni mock samo u dev modu).
 */
export class DisabledMailer implements Mailer {
  async sendPasswordReset(): Promise<void> {
    console.warn('[mail] password reset requested, but no mail transport is configured; nothing was sent');
  }
}

/** Bira adapter po okruženju. ConsoleMailer nikad u produkciji, jer bi reset linkovi završili u logovima. */
export function createMailer(nodeEnv: 'development' | 'test' | 'production'): Mailer {
  return nodeEnv === 'production' ? new DisabledMailer() : new ConsoleMailer();
}

/** Za testove: poruke se čuvaju u memoriji. */
export class InMemoryMailer implements Mailer {
  readonly sent: PasswordResetEmail[] = [];

  async sendPasswordReset(message: PasswordResetEmail): Promise<void> {
    this.sent.push(message);
  }
}
