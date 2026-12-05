import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Clock, Euro, MapPin, Plus, Timer, Type } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { locationsApi, qk } from '@/api/marketplace';
import type { CreateServiceInput, ImageRef, ServiceDetail } from '@/api/marketplace-types';
import { CategoryCombo } from '@/components/category-combo';
import { Chip } from '@/components/chip';
import { FormMessage } from '@/components/form-message';
import { LocationPicker, type LatLng } from '@/components/location-picker';
import { PhotoStrip } from '@/components/photo-strip';
import { groupByCountry, OptionRow, PlaceCombo } from '@/components/place-combo';
import { Stepper } from '@/components/stepper';
import { SubmitButton } from '@/components/submit-button';
import { TextField } from '@/components/text-field';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useImageUpload } from '@/hooks/use-image-upload';
import { formatDuration, parseMoney } from '@/lib/format';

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
  // Custom duration: typed minutes, shown when the length isn't one of the chips.
  const [customDuration, setCustomDuration] = useState(
    initial && !DURATIONS.includes(initial.durationMinutes)
      ? String(initial.durationMinutes)
      : null,
  );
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

  // A new Service's pin starts at the city center.
  const point =
    pointInput ?? (city ? { latitude: city.latitude, longitude: city.longitude } : null);

  const toggleCategory = (id: string) =>
    setCategoryIds((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : list.length >= 5 ? list : [...list, id],
    );

  async function submit() {
    const cents = parseMoney(price);
    const minutes = customDuration === null ? duration : Number(customDuration);
    const durationOk = Number.isInteger(minutes) && minutes >= 15 && minutes <= 1440;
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
      duration: durationOk ? undefined : t('serviceForm.errors.duration'),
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
        durationMinutes: minutes,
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
      <Text variant="caption" className="-mt-3">
        {t('serviceForm.priceNote')}
      </Text>

      <View className="gap-2">
        <Label>{t('serviceForm.duration')}</Label>
        <View className="flex-row flex-wrap gap-2">
          {DURATIONS.map((m) => (
            <Chip
              key={m}
              label={formatDuration(m)}
              selected={customDuration === null && duration === m}
              onPress={() => {
                setDuration(m);
                setCustomDuration(null);
              }}
              className="h-9 px-3"
            />
          ))}
          <Chip
            label={t('serviceForm.customDuration')}
            selected={customDuration !== null}
            onPress={() => setCustomDuration((v) => v ?? String(duration))}
            className="h-9 px-3"
          />
        </View>
        {customDuration !== null ? (
          <TextField
            label={t('serviceForm.customMinutes')}
            icon={Timer}
            value={customDuration}
            onChangeText={(v) => setCustomDuration(v.replace(/\D/g, ''))}
            error={errors.duration}
            keyboardType="number-pad"
            placeholder="150"
            maxLength={4}
          />
        ) : errors.duration ? (
          <Text className="font-sans-medium text-[13px] text-destructive">{errors.duration}</Text>
        ) : null}
      </View>

      <View className="gap-2">
        <CategoryCombo
          categories={categories.data ?? []}
          selectedIds={categoryIds}
          onToggle={(c) => toggleCategory(c.id)}
          label={t('serviceForm.categories')}
          placeholder={t('serviceForm.categoriesPlaceholder')}
          max={5}
          grouped
          invalid={!!errors.categoryIds}
        />
        <Text variant="caption">{t('serviceForm.categoriesNote')}</Text>
        {errors.categoryIds ? (
          <Text className="font-sans-medium text-[13px] text-destructive">
            {errors.categoryIds}
          </Text>
        ) : null}
      </View>

      <View className="gap-2">
        {cityLocked ? (
          <>
            <Label>{t('serviceForm.city')}</Label>
            <Text variant="muted">{t('serviceForm.cityLocked', { city: initial?.city.name })}</Text>
          </>
        ) : (
          <>
            <PlaceCombo
              countries={groupByCountry(cities.data ?? [])}
              place={city ? { type: 'city', city } : null}
              label={t('serviceForm.city')}
              placeholder={t('serviceForm.cityPlaceholder')}
              citiesOnly
              invalid={!!errors.cityId}
              onPick={(picked) => {
                if (picked.type !== 'city') return;
                setCityId(picked.city.id);
                setPoint({ latitude: picked.city.latitude, longitude: picked.city.longitude });
              }}
              footer={
                <OptionRow
                  leading={<Icon as={Plus} size={16} className="text-primary" />}
                  title={t('serviceForm.proposeCity')}
                  onPress={() => router.push('/propose-city')}
                />
              }
            />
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
