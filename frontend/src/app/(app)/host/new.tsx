import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { qk, servicesApi } from '@/api/marketplace';
import { Screen } from '@/components/screen';
import { ServiceForm } from '@/components/service-form';
import { Text } from '@/components/ui/text';

export default function NewServiceScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  // Remount the form after each create so the tab starts empty again.
  const [formKey, setFormKey] = useState(0);
  const create = useMutation({ mutationFn: servicesApi.create });

  return (
    <Screen
      withTabBar
      header={
        <>
          <Text className="text-[14px] text-primary-foreground/80">{t('serviceForm.eyebrow')}</Text>
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('serviceForm.newTitle')}
          </Text>
          <Text className="text-primary-foreground/85">{t('serviceForm.newSubtitle')}</Text>
        </>
      }
    >
      <ServiceForm
        key={formKey}
        submitLabel={t('serviceForm.saveDraft')}
        submitting={create.isPending}
        onSubmit={async (input) => {
          const service = await create.mutateAsync(input);
          await client.invalidateQueries({ queryKey: qk.myServices });
          setFormKey((k) => k + 1);
          router.push({ pathname: '/manage/[id]', params: { id: service.id, created: '1' } });
        }}
      />
    </Screen>
  );
}
