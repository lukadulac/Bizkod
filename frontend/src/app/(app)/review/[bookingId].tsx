import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ImagePlus, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { bookingsApi, qk } from '@/api/marketplace';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { Photo } from '@/components/photo';
import { StarInput } from '@/components/rating';
import { Screen } from '@/components/screen';
import { LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useImageUpload, type UploadedFile } from '@/hooks/use-image-upload';

const MAX_PHOTOS = 5;

/** Write the one review this side gets per booking (spec 0002 "Reviews"). Blind until both write. */
export default function ReviewScreen() {
  const { t } = useTranslation();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const booking = useQuery({
    queryKey: qk.booking(bookingId),
    queryFn: () => bookingsApi.get(bookingId),
  });
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<UploadedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const upload = useImageUpload('review_photo', { multiple: true, max: MAX_PHOTOS });

  const submit = useMutation({
    mutationFn: () =>
      bookingsApi.review(bookingId, {
        rating,
        comment: comment.trim() || undefined,
        photoFileIds: photos.length ? photos.map((p) => p.id) : undefined,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: qk.booking(bookingId) });
      await client.invalidateQueries({ queryKey: ['reviews'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(toApiError(err))),
  });

  if (booking.isLoading || !booking.data) return <LoadingState />;
  const b = booking.data;
  const isTourist = b.myRole === 'tourist';
  const other = isTourist ? b.guide : b.tourist;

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
          <Text variant="h2" className="text-[24px] text-primary-foreground">
            {isTourist
              ? t('review.titleTourist', { name: other.firstName })
              : t('review.titleGuide', { name: other.firstName })}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">{b.service.title}</Text>
        </>
      }
    >
      <View className="items-center gap-2 rounded-card bg-glass py-6 shadow-md shadow-ink/10">
        <Text variant="label">{t('review.howWasIt')}</Text>
        <StarInput value={rating} onChange={setRating} />
        <Text variant="caption">
          {rating ? t(`review.scale.${rating}` as 'review.scale.1') : t('review.tapStar')}
        </Text>
      </View>
      <View className="gap-2">
        <Label>{t('review.comment')}</Label>
        <Input
          value={comment}
          onChangeText={setComment}
          multiline
          maxLength={2000}
          placeholder={isTourist ? t('review.commentTourist') : t('review.commentGuide')}
          className="h-32 py-3"
          textAlignVertical="top"
        />
      </View>
      {isTourist ? (
        <View className="gap-2">
          <Label>{t('review.photos', { max: MAX_PHOTOS })}</Label>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            {photos.map((p) => (
              <View key={p.id} className="relative">
                <Photo url={p.thumbnailUrl} fallbackId={p.id} className="h-20 w-20 rounded-tile" />
                <Pressable
                  role="button"
                  accessibilityLabel={t('common.remove')}
                  onPress={() => setPhotos((list) => list.filter((x) => x.id !== p.id))}
                  className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-md bg-ink/60"
                >
                  <Icon as={X} size={14} className="text-white" />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable
                role="button"
                accessibilityLabel={t('review.addPhotos')}
                disabled={upload.isPending}
                onPress={() =>
                  upload.mutate(undefined, {
                    onSuccess: (files) =>
                      setPhotos((list) => [...list, ...files].slice(0, MAX_PHOTOS)),
                    onError: (err) => setError(errorMessage(toApiError(err))),
                  })
                }
                className="h-20 w-20 items-center justify-center rounded-tile border border-dashed border-control bg-glass-wash"
              >
                <Icon as={ImagePlus} size={22} className="text-sage" />
              </Pressable>
            ) : null}
          </ScrollView>
          <Text variant="caption">{t('review.photosNote')}</Text>
        </View>
      ) : null}
      <Text variant="caption">{t('review.blind')}</Text>
      <FormMessage message={error} />
      <SubmitButton
        label={t('review.submit')}
        loading={submit.isPending}
        onPress={() => {
          if (!rating) {
            setError(t('review.needRating'));
            return;
          }
          setError(null);
          submit.mutate();
        }}
      />
    </Screen>
  );
}
