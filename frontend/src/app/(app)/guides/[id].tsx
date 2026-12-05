import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Flag, Globe2, MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { profilesApi, qk, reviewsApi } from '@/api/marketplace';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { ReviewList } from '@/components/review-list';
import { Screen, SectionTitle } from '@/components/screen';
import { ServiceRow } from '@/components/service-cards';
import { ErrorState, LoadingState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useAuthStore } from '@/store/auth-store';

/** A Guide's (or Tourist's) public profile: bio, languages, rating, active Services and reviews. */
export default function PublicProfileScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useAuthStore((s) => s.user);
  const profile = useQuery({
    queryKey: qk.publicProfile(id),
    queryFn: () => profilesApi.public(id),
  });
  const reviews = useQuery({ queryKey: qk.userReviews(id), queryFn: () => reviewsApi.ofUser(id) });

  if (profile.isLoading) return <LoadingState />;
  if (!profile.data)
    return <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />;
  const p = profile.data;
  const name = `${p.firstName} ${p.lastName}`;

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
          <View className="flex-row items-center gap-4">
            {p.avatar ? (
              <Photo
                url={p.avatar.thumbnailUrl}
                fallbackId={p.id}
                className="h-[88px] w-[88px] rounded-[26px] border-2 border-white/40"
              />
            ) : (
              <InitialsAvatar name={name} size="lg" />
            )}
            <View className="flex-1 gap-1.5">
              <Text variant="h2" className="text-primary-foreground">
                {name}
              </Text>
              <Text className="text-[13px] text-primary-foreground/80">
                {t(`roles.${p.role}`)} ·{' '}
                {t('profile.memberSince', { year: new Date(p.memberSince).getFullYear() })}
              </Text>
              <Rating rating={p.rating} light />
            </View>
          </View>
        </>
      }
    >
      {p.bio ? <Text className="text-[15px] leading-[23px]">{p.bio}</Text> : null}
      <View className="flex-row flex-wrap gap-x-4 gap-y-1.5">
        {p.homeCountry ? (
          <View className="flex-row items-center gap-1.5">
            <Icon as={MapPin} size={15} className="text-sage" />
            <Text variant="muted">{p.homeCountry.name}</Text>
          </View>
        ) : null}
        {p.languages.length ? (
          <View className="flex-row items-center gap-1.5">
            <Icon as={Globe2} size={15} className="text-sage" />
            <Text variant="muted">{p.languages.join(', ').toUpperCase()}</Text>
          </View>
        ) : null}
      </View>

      {p.services ? (
        <View className="gap-3">
          <SectionTitle title={t('profile.experiences', { count: p.services.length })} />
          {p.services.length ? (
            p.services.map((s) => <ServiceRow key={s.id} service={s} />)
          ) : (
            <Text variant="muted">{t('profile.noExperiences')}</Text>
          )}
        </View>
      ) : null}

      <View className="gap-3">
        <SectionTitle title={t('profile.reviews', { count: reviews.data?.total ?? 0 })} />
        {reviews.data?.reviews.length ? (
          <ReviewList reviews={reviews.data.reviews} showService />
        ) : (
          <Text variant="muted">{t('profile.noReviews')}</Text>
        )}
      </View>

      {me && me.id !== p.id ? (
        <Button
          variant="ghost"
          size="sm"
          className="self-center"
          onPress={() => router.push({ pathname: '/report', params: { userId: p.id } })}
        >
          <Icon as={Flag} size={14} className="text-muted-foreground" />
          <Text className="text-muted-foreground">{t('report.reportUser')}</Text>
        </Button>
      ) : null}
    </Screen>
  );
}
