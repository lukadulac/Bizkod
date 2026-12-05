import { Link } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { AuthScreen } from '@/components/auth-screen';
import { FormMessage } from '@/components/form-message';
import { TextField } from '@/components/text-field';
import { SubmitButton } from '@/components/submit-button';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { isEmail } from '@/lib/validation';
import { useAuthStore } from '@/store/auth-store';

export default function LoginScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const login = useAuthStore((s) => s.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const errors = {
      email: isEmail(email) ? undefined : t('form.invalidEmail'),
      password: password ? undefined : t('form.required'),
    };
    setFieldErrors(errors);
    setFormError(null);
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      // On success the root layout switches to the signed-in screens.
      await login(email.trim(), password);
    } catch (err) {
      const apiError = toApiError(err);
      setFieldErrors(apiError.fields);
      setFormError(errorMessage(apiError));
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      variant="hero"
      tall
      title={t('auth.login.title')}
      subtitle={t('auth.login.subtitle')}
      footer={
        <Text className="text-center text-[14px] text-muted-foreground">
          {t('auth.login.newHere')}{' '}
          <Link href="/register" className="font-sans-semibold text-foreground underline">
            {t('auth.login.createAccount')}
          </Link>
        </Text>
      }
    >
      <TextField
        label={t('form.email')}
        icon={Mail}
        placeholder={t('form.emailPlaceholder')}
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <TextField
        label={t('form.password')}
        icon={Lock}
        password
        placeholder={t('auth.login.passwordPlaceholder')}
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <View className="-mt-2 items-end">
        <Link href="/forgot-password" asChild>
          <Button variant="link" size="link">
            <Text>{t('auth.login.forgot')}</Text>
          </Button>
        </Link>
      </View>
      <FormMessage message={formError} />
      <SubmitButton label={t('auth.login.submit')} onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}
