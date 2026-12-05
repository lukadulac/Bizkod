import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import type { Review, TouristReview } from '@/api/marketplace-types';
import { InitialsAvatar } from '@/components/initials-avatar';
import { Photo } from '@/components/photo';
import { Rating } from '@/components/rating';
import { Text } from '@/components/ui/text';
import { formatDate } from '@/lib/format';

type AnyReview = Pick<Review, 'id' | 'rating' | 'comment' | 'publishedAt' | 'author'> &
  Partial<Pick<Review, 'photos' | 'service'>>;

/** Review cards: author, stars, date, comment and photos. */
export function ReviewList({
  reviews,
  showService = false,
}: {
  reviews: (AnyReview | TouristReview)[];
  showService?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2.5">
      {reviews.map((r) => {
        const review = r as AnyReview;
        return (
          <View
            key={r.id}
            className="gap-2.5 rounded-button bg-glass p-[14px] shadow-md shadow-ink/10"
          >
            <View className="flex-row items-center gap-3">
              {r.author.avatar ? (
                <Photo
                  url={r.author.avatar.thumbnailUrl}
                  fallbackId={r.author.id}
                  className="h-10 w-10 rounded-[13px]"
                />
              ) : (
                <InitialsAvatar name={`${r.author.firstName} ${r.author.lastName}`} />
              )}
              <View className="flex-1">
                <Text className="font-sans-semibold text-[14px]">
                  {r.author.firstName} {r.author.lastName.charAt(0)}.
                </Text>
                <Text variant="caption">
                  {r.publishedAt ? formatDate(r.publishedAt) : t('reviews.notPublished')}
                  {showService && review.service ? ` · ${review.service.title}` : ''}
                </Text>
              </View>
              <Rating rating={{ average: r.rating, count: 0 }} />
            </View>
            {r.comment ? <Text className="text-[14px] leading-[21px]">{r.comment}</Text> : null}
            {review.photos?.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-2"
              >
                {review.photos.map((p) => (
                  <Photo
                    key={p.id}
                    url={p.thumbnailUrl}
                    fallbackId={p.id}
                    className="h-20 w-20 rounded-tile"
                  />
                ))}
              </ScrollView>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
