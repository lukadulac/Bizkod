import { Link } from 'expo-router';
import { Compass, Home, Lock, Mail, Phone, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import type { RegisterInput } from '@/api/types';
import { AuthScreen } from '@/components/auth-screen';
import { ChoiceCard } from '@/components/choice-card';
import { FormMessage } from '@/components/form-message';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { isE164, isEmail, isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/validation';
import { useAuthStore } from '@/store/auth-store';

type Field = 'firstName' | 'lastName' | 'email' | 'phone' | 'password' | 'terms';

export default function RegisterScreen() {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const register = useAuthStore((s) => s.register);

  const [role, setRole] = useState<RegisterInput['role']>('tourist');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const normalizedPhone = phone.replace(/[\s()-]/g, '');
    const next: Partial<Record<Field, string>> = {
      firstName: firstName.trim() ? undefined : t('form.required'),
      lastName: lastName.trim() ? undefined : t('form.required'),
      email: isEmail(email) ? undefined : t('form.invalidEmail'),
      // Tourists need a number: it's prefilled on every reservation and shared once a booking is paid.
      phone:
        role !== 'tourist'
          ? undefined
          : !normalizedPhone
            ? t('form.required')
            : isE164(normalizedPhone)
              ? undefined
              : t('form.invalidPhone'),
      password: isValidPassword(password)
        ? undefined
        : t('form.passwordLength', { min: PASSWORD_MIN, max: PASSWORD_MAX }),
      terms: agreed ? undefined : t('auth.register.termsRequired'),
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    try {
      // Registers and logs in; the root layout then switches to the signed-in screens.
      await register({
        role,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        ...(role === 'tourist' && { phone: normalizedPhone }),
      });
    } catch (err) {
      const apiError = toApiError(err);
      setErrors(
        apiError.code === 'EMAIL_TAKEN' ? { email: errorMessage(apiError) } : apiError.fields,
      );
      setFormError(apiError.code === 'EMAIL_TAKEN' ? null : errorMessage(apiError));
      setSubmitting(false);
    }
  }

  return (
    <AuthScreen
      variant="hero"
      title={t('auth.register.title')}
      subtitle={t('auth.register.subtitle')}
      footer={
        <Text className="text-center text-[14px] text-muted-foreground">
          {t('auth.register.haveAccount')}{' '}
          <Link href="/login" className="font-sans-semibold text-foreground underline">
            {t('auth.register.logIn')}
          </Link>
        </Text>
      }
    >
      <View className="gap-2">
        <Label nativeID="role-label">{t('auth.register.roleLabel')}</Label>
        <View role="radiogroup" aria-labelledby="role-label" className="flex-row gap-2.5">
          <ChoiceCard
            icon={Compass}
            title={t('auth.register.tourist')}
            description={t('auth.register.touristSub')}
            selected={role === 'tourist'}
            onPress={() => setRole('tourist')}
          />
          <ChoiceCard
            icon={Home}
            title={t('auth.register.host')}
            description={t('auth.register.hostSub')}
            selected={role === 'guide'}
            onPress={() => setRole('guide')}
          />
        </View>
      </View>

      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <TextField
            label={t('form.firstName')}
            icon={UserRound}
            value={firstName}
            onChangeText={setFirstName}
            error={errors.firstName}
            autoComplete="given-name"
            textContentType="givenName"
            autoCapitalize="words"
          />
        </View>
        <View className="flex-1">
          <TextField
            label={t('form.lastName')}
            value={lastName}
            onChangeText={setLastName}
            error={errors.lastName}
            autoComplete="family-name"
            textContentType="familyName"
            autoCapitalize="words"
          />
        </View>
      </View>
      <TextField
        label={t('form.email')}
        icon={Mail}
        placeholder={t('form.emailPlaceholder')}
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      {role === 'tourist' ? (
        <TextField
          label={t('reserve.phone')}
          icon={Phone}
          placeholder={t('auth.register.phonePlaceholder')}
          hint={t('auth.register.phoneHint')}
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
      ) : null}
      <TextField
        label={t('form.password')}
        icon={Lock}
        password
        placeholder={t('form.passwordPlaceholder', { min: PASSWORD_MIN })}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <View className="gap-1">
        <Pressable
          onPress={() => setAgreed((v) => !v)}
          className="flex-row items-center gap-3 py-1"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
        >
          <Checkbox
            checked={agreed}
            onCheckedChange={setAgreed}
            aria-label={t('auth.register.terms')}
          />
          <Text className="flex-1 text-[13px] leading-[19px] text-muted-foreground">
            {t('auth.register.terms')}
          </Text>
        </Pressable>
        {errors.terms ? (
          <Text role="alert" className="font-sans-medium text-[13px] text-destructive">
            {errors.terms}
          </Text>
        ) : null}
      </View>

      <FormMessage message={formError} />
      <SubmitButton label={t('auth.register.submit')} onPress={submit} loading={submitting} />
    </AuthScreen>
  );
}
