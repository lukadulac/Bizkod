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

/** Za testove: poruke se čuvaju u memoriji. */
export class InMemoryMailer implements Mailer {
  readonly sent: PasswordResetEmail[] = [];

  async sendPasswordReset(message: PasswordResetEmail): Promise<void> {
    this.sent.push(message);
  }
}
