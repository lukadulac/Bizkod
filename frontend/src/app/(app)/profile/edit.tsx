import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Camera, ChevronLeft, Clock, Phone, Search } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { locationsApi, profilesApi, qk } from '@/api/marketplace';
import type { ImageRef, OwnProfile } from '@/api/marketplace-types';
import { Chip } from '@/components/chip';
import { FormMessage } from '@/components/form-message';
import { ViberIcon, WhatsAppIcon } from '@/components/brand-icons';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { ListGroup, ListRow } from '@/components/list-group';
import { Photo } from '@/components/photo';
import { Screen } from '@/components/screen';
import { LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useImageUpload } from '@/hooks/use-image-upload';
import { isE164 } from '@/lib/validation';
import { useAuthStore } from '@/store/auth-store';

const LANGUAGES = ['en', 'es', 'ca', 'sr', 'de', 'fr', 'it', 'pt', 'nl', 'ru'] as const;

export default function EditProfileScreen() {
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });
  if (!profile.data) return <LoadingState />;
  return <EditProfileForm profile={profile.data} />;
}

function EditProfileForm({ profile: p }: { profile: OwnProfile }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const user = useAuthStore((s) => s.user);
  const isGuide = user?.role === 'guide';
  const countries = useQuery({ queryKey: qk.countries, queryFn: locationsApi.countries });
  const upload = useImageUpload('avatar');

  const [bio, setBio] = useState(p.bio ?? '');
  const [languages, setLanguages] = useState<string[]>(p.languages);
  const [countryId, setCountryId] = useState<string | null>(p.homeCountry?.id ?? null);
  const [countryQuery, setCountryQuery] = useState('');
  const [avatar, setAvatar] = useState<ImageRef | null>(p.avatar);
  const [avatarFileId, setAvatarFileId] = useState<string | undefined>();
  const [phone, setPhone] = useState(p.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(p.hasWhatsapp);
  const [viber, setViber] = useState(p.hasViber);
  const [hours, setHours] = useState(p.contactHours ?? '');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const save = useMutation({
    mutationFn: profilesApi.update,
    onSuccess: async (updated) => {
      client.setQueryData(qk.profileMe, updated);
      await client.invalidateQueries({ queryKey: ['profile'] });
      setMessage({ text: t('profileEdit.saved'), tone: 'success' });
      setTimeout(() => router.back(), 600);
    },
    onError: (err) => {
      const e = toApiError(err);
      setErrors(e.fields);
      setMessage({ text: errorMessage(e), tone: 'error' });
    },
  });

  if (!user) return <LoadingState />;
  const name = `${user.firstName} ${user.lastName}`;
  const country = countries.data?.find((c) => c.id === countryId);
  const q = countryQuery.trim().toLowerCase();
  const countryMatches = q
    ? (countries.data ?? []).filter((c) => c.name.toLowerCase().includes(q)).slice(0, 6)
    : [];

  function submit() {
    const normalized = phone.replace(/[\s()-]/g, '');
    // Tourists must keep a number; Hosts need one only to publish.
    const phoneError =
      !normalized && !isGuide
        ? t('form.required')
        : normalized && !isE164(normalized)
          ? t('form.invalidPhone')
          : undefined;
    setErrors({ phone: phoneError });
    setMessage(null);
    if (phoneError) return;
    save.mutate({
      bio: bio.trim() || null,
      languages,
      homeCountryId: countryId,
      ...(avatarFileId ? { avatarFileId } : {}),
      phone: normalized || null,
      hasWhatsapp: whatsapp,
      hasViber: viber,
      contactHours: hours.trim() || null,
    });
  }

  return (
    <Screen
      header={
        <>
          <HeaderBar
            left={
              <GlassIconButton
                icon={ChevronLeft}
                accessibilityLabel={t('common.back')}
                onPress={() => router.back()}
              />
            }
          />
          <Text variant="h2" className="text-primary-foreground">
            {t('profileEdit.title')}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">
            {t('profileEdit.subtitle')}
          </Text>
        </>
      }
      footer={
        <SubmitButton label={t('profileEdit.save')} onPress={submit} loading={save.isPending} />
      }
    >
      <View className="items-center gap-2">
        <Pressable
          role="button"
          accessibilityLabel={t('profileEdit.changePhoto')}
          disabled={upload.isPending}
          onPress={() =>
            upload.mutate(undefined, {
              onSuccess: ([file]) => {
                if (!file) return;
                setAvatar(file);
                setAvatarFileId(file.id);
              },
              onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
            })
          }
          className="relative"
        >
          {avatar ? (
            <Photo
              url={avatar.url}
              fallbackId={user.id}
              className="h-[88px] w-[88px] rounded-[26px]"
            />
          ) : (
            <InitialsAvatar name={name} size="lg" />
          )}
          <View className="absolute -bottom-1 -right-1 h-9 w-9 items-center justify-center rounded-tile border-2 border-background bg-primary">
            <Icon as={Camera} size={16} className="text-primary-foreground" />
          </View>
        </Pressable>
        <Text variant="caption">
          {upload.isPending ? t('profileEdit.uploading') : t('profileEdit.photoNote')}
        </Text>
      </View>

      <View className="gap-2">
        <Label>{t('profileEdit.bio')}</Label>
        <Input
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={1000}
          className="h-28 py-3"
          textAlignVertical="top"
          placeholder={isGuide ? t('profileEdit.bioGuide') : t('profileEdit.bioTourist')}
        />
      </View>

      <View className="gap-2">
        <Label>{t('profileEdit.languages')}</Label>
        <View className="flex-row flex-wrap gap-2">
          {LANGUAGES.map((code) => (
            <Chip
              key={code}
              label={t(`languages.${code}`)}
              selected={languages.includes(code)}
              onPress={() =>
                setLanguages((list) =>
                  list.includes(code) ? list.filter((x) => x !== code) : [...list, code],
                )
              }
              className="h-9 px-3"
            />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Label>{t('profileEdit.homeCountry')}</Label>
        {country ? (
          <View className="flex-row items-center justify-between rounded-field border border-input bg-card px-[14px] py-3">
            <Text className="text-[15px]">{country.name}</Text>
            <Text className="font-sans-semibold text-[14px]" onPress={() => setCountryId(null)}>
              {t('common.change')}
            </Text>
          </View>
        ) : (
          <View className="gap-1.5">
            <View className="relative justify-center">
              <View pointerEvents="none" className="absolute left-[14px] z-10">
                <Icon as={Search} size={18} className="text-sage" />
              </View>
              <Input
                value={countryQuery}
                onChangeText={setCountryQuery}
                placeholder={t('profileEdit.searchCountry')}
                className="pl-11"
              />
            </View>
            {countryMatches.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCountryId(c.id);
                  setCountryQuery('');
                }}
                className="rounded-tile bg-card px-[14px] py-3 active:bg-muted"
              >
                <Text className="text-[15px]">{c.name}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View className="gap-3">
        <Text variant="overline">{t('profileEdit.contact')}</Text>
        <Text variant="caption">
          {isGuide ? t('profileEdit.contactGuideNote') : t('profileEdit.contactTouristNote')}
        </Text>
        <TextField
          label={t('reserve.phone')}
          icon={Phone}
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
          keyboardType="phone-pad"
          placeholder="+34 600 123 456"
          autoComplete="tel"
        />
        {isGuide ? (
          <>
            <ListGroup>
              <ListRow
                leading={<WhatsAppIcon />}
                label="WhatsApp"
                description={t('profileEdit.whatsapp')}
                trailing={
                  <Switch checked={whatsapp} onCheckedChange={setWhatsapp} aria-label="WhatsApp" />
                }
              />
              <ListRow
                leading={<ViberIcon />}
                label="Viber"
                description={t('profileEdit.viber')}
                trailing={<Switch checked={viber} onCheckedChange={setViber} aria-label="Viber" />}
              />
            </ListGroup>
            <TextField
              label={t('profileEdit.hours')}
              icon={Clock}
              value={hours}
              onChangeText={setHours}
              placeholder={t('profileEdit.hoursPlaceholder')}
              maxLength={200}
            />
          </>
        ) : null}
      </View>
      <FormMessage message={message?.text} tone={message?.tone} />
    </Screen>
  );
}
