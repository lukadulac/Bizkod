import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { qk, servicesApi } from '@/api/marketplace';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { Screen } from '@/components/screen';
import { ServiceForm } from '@/components/service-form';
import { ErrorState, LoadingState } from '@/components/states';
import { Text } from '@/components/ui/text';

export default function EditServiceScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useQueryClient();
  const service = useQuery({ queryKey: qk.service(id), queryFn: () => servicesApi.get(id) });
  const update = useMutation({
    mutationFn: (input: Parameters<typeof servicesApi.update>[1]) => servicesApi.update(id, input),
  });

  if (service.isLoading) return <LoadingState />;
  if (!service.data)
    return <ErrorState error={service.error} onRetry={() => void service.refetch()} />;
  const s = service.data;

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
            {t('serviceForm.editTitle')}
          </Text>
          <Text className="text-[14px] text-primary-foreground/85">
            {t('serviceForm.editSubtitle')}
          </Text>
        </>
      }
    >
      <ServiceForm
        initial={s}
        submitLabel={t('serviceForm.saveChanges')}
        submitting={update.isPending}
        onSubmit={async (input) => {
          // The city can only change while it's a draft (spec 0002).
          const { cityId, ...rest } = input;
          const updated = await update.mutateAsync(s.status === 'draft' ? input : rest);
          client.setQueryData(qk.service(id), updated);
          await client.invalidateQueries({ queryKey: ['services'] });
          router.back();
          void cityId;
        }}
      />
    </Screen>
  );
}
