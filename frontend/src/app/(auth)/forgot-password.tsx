import { Link } from 'expo-router';
import { Inbox, KeyRound, Mail } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { authApi } from '@/api/auth';
import { AuthScreen } from '@/components/auth-screen';
import { FormMessage } from '@/components/form-message';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { isEmail } from '@/lib/validation';

const RESEND_SECONDS = 30;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function send() {
    if (!isEmail(email)) {
      setEmailError(t('form.invalidEmail'));
      return;
    }
    setEmailError(undefined);
    setFormError(null);
    setSubmitting(true);
    try {
      // The answer is the same whether or not the account exists (no account enumeration).
      await authApi.forgotPassword(email.trim());
      setSent(true);
      setWait(RESEND_SECONDS);
    } catch (err) {
      setFormError(errorMessage(toApiError(err)));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      variant="compact"
      icon={KeyRound}
      backHref="/login"
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      footer={
        <Text className="text-center text-[14px] text-muted-foreground">
          {t('auth.forgot.remembered')}{' '}
          <Link href="/login" className="font-sans-semibold text-foreground underline">
            {t('auth.register.logIn')}
          </Link>
        </Text>
      }
    >
      {sent ? (
        <>
          <View className="items-center gap-3 rounded-[22px] bg-glass px-[18px] py-6 shadow-md shadow-ink/10">
            <View className="h-[60px] w-[60px] items-center justify-center rounded-[19px] bg-secondary">
              <Icon as={Inbox} size={26} />
            </View>
            <Text variant="h2">{t('auth.forgot.checkEmail')}</Text>
            <Text className="text-center text-[14px] leading-[21px] text-muted-foreground">
              {t('auth.forgot.sentTo')}{' '}
              <Text className="font-sans-semibold text-[14px]">{email.trim()}</Text>.{' '}
              {t('auth.forgot.validFor')}
            </Text>
          </View>
          <Link href="/reset-password" asChild>
            <Button size="cta">
              <Text>{t('auth.forgot.haveCode')}</Text>
            </Button>
          </Link>
          <FormMessage message={formError} />
          <View className="flex-row items-center justify-center gap-1">
            <Text className="text-[14px] text-muted-foreground">{t('auth.forgot.didntGet')}</Text>
            <Button variant="link" size="link" disabled={wait > 0 || submitting} onPress={send}>
              <Text className={wait > 0 ? 'text-placeholder' : 'underline'}>
                {wait > 0 ? t('auth.forgot.resendIn', { seconds: wait }) : t('auth.forgot.resend')}
              </Text>
            </Button>
          </View>
          <Button variant="ghost" onPress={() => setSent(false)}>
            <Text>{t('auth.forgot.differentEmail')}</Text>
          </Button>
        </>
      ) : (
        <>
          <TextField
            label={t('form.email')}
            icon={Mail}
            placeholder={t('form.emailPlaceholder')}
            value={email}
            onChangeText={setEmail}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={send}
          />
          <FormMessage message={formError} />
          <SubmitButton label={t('auth.forgot.submit')} onPress={send} loading={submitting} />
        </>
      )}
    </AuthScreen>
  );
}
