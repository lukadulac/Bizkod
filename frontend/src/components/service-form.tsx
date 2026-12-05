import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Clock, Euro, MapPin, Plus, Type } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { locationsApi, qk } from '@/api/marketplace';
import type { CreateServiceInput, ImageRef, ServiceDetail } from '@/api/marketplace-types';
import { Chip } from '@/components/chip';
import { FormMessage } from '@/components/form-message';
import { LocationPicker, type LatLng } from '@/components/location-picker';
import { PhotoStrip } from '@/components/photo-strip';
import { Stepper } from '@/components/stepper';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useImageUpload } from '@/hooks/use-image-upload';
import { parseMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const DURATIONS = [60, 90, 120, 180, 240, 360];
const MAX_PHOTOS = 10;

type FieldErrors = Partial<
  Record<
    'title' | 'description' | 'price' | 'meetingPoint' | 'cityId' | 'categoryIds' | 'duration',
    string
  >
>;

/**
 * Create or edit a Service (spec 0002 field table). Saves as a draft; publishing is a separate step.
 * `onSubmit` gets the full input; for edits the caller sends it as a PATCH.
 */
export function ServiceForm({
  initial,
  submitLabel,
  onSubmit,
  submitting,
}: {
  initial?: ServiceDetail;
  submitLabel: string;
  onSubmit: (input: CreateServiceInput) => Promise<unknown>;
  submitting: boolean;
}) {
  const { t } = useTranslation();
  const errorMessage = useErrorMessage();
  const cities = useQuery({ queryKey: qk.cities(), queryFn: () => locationsApi.cities() });
  const categories = useQuery({ queryKey: qk.categories, queryFn: locationsApi.categories });
  const upload = useImageUpload('service_photo', { multiple: true, max: MAX_PHOTOS });

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [price, setPrice] = useState(initial ? String(initial.priceAmount / 100) : '');
  const [duration, setDuration] = useState(initial?.durationMinutes ?? 120);
  const [maxGuests, setMaxGuests] = useState(initial?.maxGuests ?? 4);
  const [cityId, setCityId] = useState<string | null>(initial?.cityId ?? null);
  const [categoryIds, setCategoryIds] = useState<string[]>(
    initial?.categories.map((c) => c.id) ?? [],
  );
  const [meetingPoint, setMeetingPoint] = useState(initial?.meetingPoint ?? '');
  const [pointInput, setPoint] = useState<LatLng | null>(
    initial ? { latitude: initial.latitude, longitude: initial.longitude } : null,
  );
  const [photos, setPhotos] = useState<ImageRef[]>(initial?.photos ?? []);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const cityLocked = !!initial && initial.status !== 'draft';
  const city =
    cities.data?.find((c) => c.id === cityId) ??
    (initial?.city.id === cityId ? initial?.city : undefined);
  const themes = (categories.data ?? []).filter((c) => c.kind === 'theme');
  const audiences = (categories.data ?? []).filter((c) => c.kind === 'audience');

  // A new Service's pin starts at the city center.
  const point =
    pointInput ?? (city ? { latitude: city.latitude, longitude: city.longitude } : null);

  const toggleCategory = (id: string) =>
    setCategoryIds((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : list.length >= 5 ? list : [...list, id],
    );

  async function submit() {
    const cents = parseMoney(price);
    const hasTheme = categoryIds.some((id) => themes.some((c) => c.id === id));
    const next: FieldErrors = {
      title:
        title.trim().length >= 5 && title.trim().length <= 120
          ? undefined
          : t('serviceForm.errors.title'),
      description:
        description.trim().length >= 20 ? undefined : t('serviceForm.errors.description'),
      price:
        cents !== null && cents >= 100 && cents <= 100000
          ? undefined
          : t('serviceForm.errors.price'),
      meetingPoint:
        meetingPoint.trim().length >= 3 ? undefined : t('serviceForm.errors.meetingPoint'),
      cityId: cityId ? undefined : t('serviceForm.errors.city'),
      categoryIds: hasTheme ? undefined : t('serviceForm.errors.categories'),
    };
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean) || !cityId || cents === null || !point) {
      setFormError(t('serviceForm.errors.fix'));
      return;
    }
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        priceAmount: cents,
        durationMinutes: duration,
        maxGuests,
        meetingPoint: meetingPoint.trim(),
        latitude: point.latitude,
        longitude: point.longitude,
        cityId,
        categoryIds,
        photoFileIds: photos.map((p) => p.id),
      });
    } catch (err) {
      const e = toApiError(err);
      setErrors({
        ...e.fields,
        price: e.fields.priceAmount,
        duration: e.fields.durationMinutes,
      } as FieldErrors);
      setFormError(errorMessage(e));
    }
  }

  return (
    <View className="gap-5">
      <View className="gap-2">
        <Label>{t('serviceForm.photos')}</Label>
        <PhotoStrip
          photos={photos}
          max={MAX_PHOTOS}
          adding={upload.isPending}
          onRemove={(id) => setPhotos((list) => list.filter((p) => p.id !== id))}
          onAdd={() =>
            upload.mutate(undefined, {
              onSuccess: (files) => setPhotos((list) => [...list, ...files].slice(0, MAX_PHOTOS)),
              onError: (err) => setFormError(errorMessage(toApiError(err))),
            })
          }
        />
        <Text variant="caption">{t('serviceForm.photosNote')}</Text>
      </View>

      <TextField
        label={t('serviceForm.title')}
        icon={Type}
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={t('serviceForm.titlePlaceholder')}
        maxLength={120}
      />

      <View className="gap-2">
        <Label>{t('serviceForm.description')}</Label>
        <Input
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={5000}
          invalid={!!errors.description}
          className="h-36 py-3"
          textAlignVertical="top"
          placeholder={t('serviceForm.descriptionPlaceholder')}
        />
        {errors.description ? (
          <Text className="font-sans-medium text-[13px] text-destructive">
            {errors.description}
          </Text>
        ) : null}
      </View>

      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <TextField
            label={t('serviceForm.price')}
            icon={Euro}
            value={price}
            onChangeText={setPrice}
            error={errors.price}
            keyboardType="decimal-pad"
            placeholder="35"
          />
        </View>
        <View className="flex-1 gap-2">
          <Label>{t('serviceForm.maxGuests')}</Label>
          <Stepper
            value={maxGuests}
            min={1}
            max={50}
            onChange={setMaxGuests}
            label={t('serviceForm.maxGuests')}
          />
        </View>
      </View>

      <View className="gap-2">
        <Label>{t('serviceForm.duration')}</Label>
        <View className="flex-row flex-wrap gap-2">
          {DURATIONS.map((m) => (
            <Chip
              key={m}
              label={m < 60 ? `${m} min` : `${m / 60} h`}
              selected={duration === m}
              onPress={() => setDuration(m)}
              className="h-9 px-3"
            />
          ))}
        </View>
        {!DURATIONS.includes(duration) ? (
          <Text variant="caption">{t('serviceForm.currentDuration', { minutes: duration })}</Text>
        ) : null}
      </View>

      <View className="gap-2">
        <Label>{t('serviceForm.categories')}</Label>
        <Text variant="caption">{t('serviceForm.categoriesNote')}</Text>
        <View className="flex-row flex-wrap gap-2">
          {themes.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={categoryIds.includes(c.id)}
              onPress={() => toggleCategory(c.id)}
              className="h-9 px-3"
            />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {audiences.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={categoryIds.includes(c.id)}
              onPress={() => toggleCategory(c.id)}
              className="h-9 px-3"
            />
          ))}
        </View>
        {errors.categoryIds ? (
          <Text className="font-sans-medium text-[13px] text-destructive">
            {errors.categoryIds}
          </Text>
        ) : null}
      </View>

      <View className="gap-2">
        <Label>{t('serviceForm.city')}</Label>
        {cityLocked ? (
          <Text variant="muted">{t('serviceForm.cityLocked', { city: initial?.city.name })}</Text>
        ) : (
          <>
            <View className="flex-row flex-wrap gap-2">
              {(cities.data ?? []).map((c) => (
                <Pressable
                  key={c.id}
                  role="radio"
                  aria-checked={cityId === c.id}
                  onPress={() => {
                    setCityId(c.id);
                    setPoint({ latitude: c.latitude, longitude: c.longitude });
                  }}
                  className={cn(
                    'h-10 flex-row items-center gap-1.5 rounded-tile border px-3',
                    cityId === c.id ? 'border-primary bg-primary' : 'border-border bg-card',
                  )}
                >
                  <Text
                    className={cn(
                      'font-sans-semibold text-[14px]',
                      cityId === c.id ? 'text-primary-foreground' : 'text-foreground',
                    )}
                  >
                    {c.name}
                  </Text>
                  {c.status === 'pending' ? (
                    <Badge variant="accent" className="h-5 px-1.5">
                      <Text className="text-[10px]">{t('cityStatus.pending')}</Text>
                    </Badge>
                  ) : null}
                </Pressable>
              ))}
              <Pressable
                role="button"
                onPress={() => router.push('/propose-city')}
                className="h-10 flex-row items-center gap-1.5 rounded-tile border border-dashed border-control px-3"
              >
                <Icon as={Plus} size={16} />
                <Text className="font-sans-semibold text-[14px]">
                  {t('serviceForm.proposeCity')}
                </Text>
              </Pressable>
            </View>
            {errors.cityId ? (
              <Text className="font-sans-medium text-[13px] text-destructive">{errors.cityId}</Text>
            ) : null}
            {city?.status === 'pending' ? (
              <Text variant="caption">{t('serviceForm.pendingCityNote')}</Text>
            ) : null}
          </>
        )}
      </View>

      <TextField
        label={t('serviceForm.meetingPoint')}
        icon={MapPin}
        value={meetingPoint}
        onChangeText={setMeetingPoint}
        error={errors.meetingPoint}
        placeholder={t('serviceForm.meetingPointPlaceholder')}
        maxLength={300}
      />
      {point ? (
        <LocationPicker
          value={point}
          onChange={setPoint}
          center={city ? { latitude: city.latitude, longitude: city.longitude } : point}
        />
      ) : null}

      <FormMessage message={formError} />
      <SubmitButton label={submitLabel} onPress={submit} loading={submitting} />
      <View className="flex-row items-center justify-center gap-1.5">
        <Icon as={Clock} size={14} className="text-muted-foreground" />
        <Text variant="caption">{t('serviceForm.draftNote')}</Text>
      </View>
    </View>
  );
}
