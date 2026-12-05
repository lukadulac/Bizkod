import { Link, router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, KeyRound, Lock, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { authApi } from '@/api/auth';
import { toApiError } from '@/api/errors';
import { AuthScreen } from '@/components/auth-screen';
import { FormMessage } from '@/components/form-message';
import { PasswordStrength } from '@/components/password-strength';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/validation';

type Field = 'token' | 'password' | 'confirm';

/**
 * Opened from the emailed link (/reset-password?token=…). Without a token in the URL (e.g. on a
 * phone, where the demo link points at the web app) the code from the link can be pasted.
 */
export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const params = useLocalSearchParams<{ token?: string }>();
  const linkToken = typeof params.token === 'string' ? params.token : '';

  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const token = (linkToken || code).trim();
  const mismatch = confirm.length > 0 && confirm !== password;

  async function save() {
    const next: Partial<Record<Field, string>> = {
      token: token ? undefined : t('form.required'),
      password: isValidPassword(password)
        ? undefined
        : t('form.passwordLength', { min: PASSWORD_MIN, max: PASSWORD_MAX }),
      confirm: confirm === password ? undefined : t('auth.reset.mismatch'),
    };
    setErrors(next);
    setFormError(null);
    setExpired(false);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      const apiError = toApiError(err);
      setExpired(apiError.code === 'INVALID_OR_EXPIRED_TOKEN');
      setErrors({ password: apiError.fields.newPassword, token: apiError.fields.token });
      setFormError(errorMessage(apiError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      variant="compact"
      icon={ShieldCheck}
      backHref="/forgot-password"
      title={t('auth.reset.title')}
      subtitle={t('auth.reset.subtitle')}
    >
      {done ? (
        <>
          <View className="items-center gap-3 rounded-[22px] bg-glass px-[18px] py-6 shadow-md shadow-ink/10">
            <View className="h-[60px] w-[60px] items-center justify-center rounded-[19px] bg-positive">
              <Icon as={CircleCheck} size={26} />
            </View>
            <Text variant="h2">{t('auth.reset.doneTitle')}</Text>
            <Text className="text-center text-[14px] leading-[21px] text-muted-foreground">
              {t('auth.reset.doneBody')}
            </Text>
          </View>
          <SubmitButton
            label={t('auth.reset.backToLogin')}
            onPress={() => router.replace('/login')}
          />
        </>
      ) : (
        <>
          {linkToken ? null : (
            <TextField
              label={t('auth.reset.code')}
              icon={KeyRound}
              hint={t('auth.reset.codeHint')}
              placeholder={t('auth.reset.codePlaceholder')}
              value={code}
              onChangeText={setCode}
              error={errors.token}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
          <TextField
            label={t('auth.reset.newPassword')}
            icon={Lock}
            password
            placeholder={t('form.passwordPlaceholder', { min: PASSWORD_MIN })}
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <PasswordStrength password={password} />
          <TextField
            label={t('auth.reset.confirm')}
            icon={Lock}
            password
            placeholder={t('auth.reset.confirmPlaceholder')}
            value={confirm}
            onChangeText={setConfirm}
            error={errors.confirm ?? (mismatch ? t('auth.reset.mismatch') : undefined)}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <FormMessage message={formError} />
          {expired ? (
            <Link href="/forgot-password" asChild>
              <Button variant="outline">
                <Text>{t('auth.reset.requestNew')}</Text>
              </Button>
            </Link>
          ) : null}
          <SubmitButton label={t('auth.reset.submit')} onPress={save} loading={submitting} />
        </>
      )}
    </AuthScreen>
  );
}
