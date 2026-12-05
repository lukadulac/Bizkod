import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  CircleAlert,
  CreditCard,
  Globe2,
  Heart,
  LogOut,
  Phone,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { profilesApi, qk } from '@/api/marketplace';
import { FavoriteCategoriesPicker } from '@/components/favorite-categories-picker';
import { InitialsAvatar } from '@/components/initials-avatar';
import { ListGroup, ListRow } from '@/components/list-group';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Screen } from '@/components/screen';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { confirm } from '@/lib/confirm';
import { useAuthStore } from '@/store/auth-store';

/** Profile tab for both roles: who you are, account settings, cards and log out. */
export function AccountScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const profile = useQuery({ queryKey: qk.profileMe, queryFn: profilesApi.me });
  if (!user) return null;
  const p = profile.data;
  const name = `${user.firstName} ${user.lastName}`;
  const isGuide = user.role === 'guide';

  return (
    <Screen
      withTabBar
      refreshing={profile.isRefetching}
      onRefresh={() => void profile.refetch()}
      header={
        <>
          <Text className="text-[14px] text-primary-foreground/80">{t(`roles.${user.role}`)}</Text>
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('account.title')}
          </Text>
        </>
      }
    >
      <Pressable
        role="link"
        onPress={() => router.push('/profile/edit')}
        className="flex-row items-center gap-[14px] rounded-card bg-glass p-[14px] shadow-md shadow-ink/10 active:opacity-90"
      >
        {p?.avatar ? (
          <Photo
            url={p.avatar.thumbnailUrl}
            fallbackId={user.id}
            className="h-[60px] w-[60px] rounded-button"
          />
        ) : (
          <InitialsAvatar name={name} size="md" />
        )}
        <View className="flex-1 gap-0.5">
          <Text className="font-display text-[18px]">{name}</Text>
          <Text variant="muted">{user.email}</Text>
          {p ? <Rating rating={p.rating} /> : null}
          <Text className="mt-0.5 font-sans-semibold text-[13px]">{t('account.editProfile')}</Text>
        </View>
      </Pressable>

      {isGuide && p && p.contactComplete === false ? (
        <Pressable
          role="link"
          onPress={() => router.push('/profile/edit')}
          className="flex-row items-start gap-3 rounded-button border border-destructive/25 bg-destructive/10 p-[14px]"
        >
          <Icon as={CircleAlert} size={18} className="text-destructive" />
          <View className="flex-1 gap-0.5">
            <Text className="font-sans-semibold text-[14px] text-destructive">
              {t('account.contactMissingTitle')}
            </Text>
            <Text className="text-[13px] leading-[19px] text-destructive">
              {t('account.contactMissingBody')}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <ListGroup title={t('account.profile')}>
        <ListRow
          icon={Globe2}
          label={t('account.languages')}
          value={p?.languages.join(', ').toUpperCase() || '—'}
          onPress={() => router.push('/profile/edit')}
        />
        <ListRow
          icon={Phone}
          label={isGuide ? t('account.contact') : t('account.phone')}
          value={p?.phone ?? t('account.notSet')}
          onPress={() => router.push('/profile/edit')}
        />
      </ListGroup>

      <ListGroup title={t('account.other')}>
        <FavoriteCategoriesPicker profile={p} />
        {isGuide ? null : (
          <ListRow icon={Heart} label={t('tabs.saved')} onPress={() => router.navigate('/saved')} />
        )}
        <ListRow
          icon={CreditCard}
          label={t('account.cards')}
          onPress={() => router.push('/cards')}
        />
        {isGuide ? (
          <ListRow
            icon={Wallet}
            label={t('account.earnings')}
            onPress={() => router.push('/earnings')}
          />
        ) : null}
        {/* How others see you (name, photo, bio, rating, a Host's live experiences), then log out. */}
        <ListRow
          icon={UserRound}
          label={t('account.publicProfile')}
          value={t('account.view')}
          onPress={() => router.push({ pathname: '/guides/[id]', params: { id: user.id } })}
        />
        <ListRow
          icon={LogOut}
          label={t('home.logOut')}
          destructive
          onPress={async () => {
            if (
              await confirm(
                t('account.logOutTitle'),
                t('account.logOutBody'),
                t('home.logOut'),
                t('common.cancel'),
              )
            )
              void logout();
          }}
        />
      </ListGroup>
    </Screen>
  );
}
