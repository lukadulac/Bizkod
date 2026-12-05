import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { adminApi, qk } from '@/api/marketplace';
import type { AdminCity, CityStatus } from '@/api/marketplace-types';
import { AdminPage } from '@/components/admin/admin-page';
import { CellText, type Column, DataTable } from '@/components/admin/data-table';
import { FormMessage } from '@/components/form-message';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatDate } from '@/lib/format';

const STATUSES: CityStatus[] = ['pending', 'approved', 'rejected', 'merged'];

/** City proposals from Hosts: approve (with a time zone when the country has none) or reject. */
export default function AdminCities() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [status, setStatus] = useState<CityStatus>('pending');
  const [timezones, setTimezones] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const onError = (err: unknown) =>
    setMessage({ text: errorMessage(toApiError(err)), tone: 'error' });

  const cities = useQuery({
    queryKey: qk.adminCities(status),
    queryFn: () => adminApi.cities(status),
  });
  const done = (text: string) => async () => {
    await client.invalidateQueries({ queryKey: ['admin', 'cities'] });
    setMessage({ text, tone: 'success' });
  };
  const approve = useMutation({
    mutationFn: (c: AdminCity) =>
      adminApi.approveCity(c.id, c.timezone ? {} : { timezone: timezones[c.id]?.trim() }),
    onSuccess: (_r, c) => done(t('admin.citiesPage.approved', { name: c.name }))(),
    onError,
  });
  const reject = useMutation({
    mutationFn: (c: AdminCity) => adminApi.rejectCity(c.id),
    onSuccess: (_r, c) => done(t('admin.citiesPage.rejected', { name: c.name }))(),
    onError,
  });

  const columns: Column<AdminCity>[] = [
    {
      key: 'city',
      label: t('admin.citiesPage.city'),
      flex: 2,
      render: (c) => <CellText title={c.name} caption={c.country.name} />,
    },
    {
      key: 'proposedBy',
      label: t('admin.citiesPage.proposedBy'),
      flex: 1.5,
      render: (c) => (
        <CellText
          title={c.proposedBy ? `${c.proposedBy.firstName} ${c.proposedBy.lastName}` : '—'}
          caption={formatDate(c.createdAt)}
        />
      ),
    },
    {
      key: 'services',
      label: t('admin.citiesPage.services'),
      render: (c) => <Text className="text-[14px]">{c.servicesCount}</Text>,
    },
    {
      key: 'timezone',
      label: t('admin.citiesPage.timezone'),
      flex: 1.6,
      render: (c) =>
        c.timezone ? (
          <Text className="text-[14px]">{c.timezone}</Text>
        ) : c.status === 'pending' ? (
          <Input
            value={timezones[c.id] ?? ''}
            onChangeText={(v) => setTimezones((s) => ({ ...s, [c.id]: v }))}
            placeholder={t('admin.citiesPage.timezonePlaceholder')}
            autoCapitalize="none"
            className="h-10"
          />
        ) : (
          <Text variant="muted">{t('admin.noTimezone')}</Text>
        ),
    },
    {
      key: 'actions',
      label: status === 'pending' ? t('admin.citiesPage.actions') : t('admin.citiesPage.status'),
      flex: 1.8,
      render: (c) =>
        c.status === 'pending' ? (
          <View className="flex-row gap-2">
            <Button size="sm" onPress={() => approve.mutate(c)} disabled={approve.isPending}>
              <Text>{t('admin.approve')}</Text>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onPress={() => reject.mutate(c)}
              disabled={reject.isPending}
            >
              <Text>{t('admin.reject')}</Text>
            </Button>
          </View>
        ) : (
          <Badge variant={c.status === 'approved' ? 'positive' : 'outline'}>
            <Text>{t(`admin.cityStatus.${c.status}`)}</Text>
          </Badge>
        ),
    },
  ];

  return (
    <AdminPage title={t('admin.citiesPage.title')} description={t('admin.citiesPage.subtitle')}>
      <Segmented
        options={STATUSES.map((s) => ({ value: s, label: t(`admin.cityStatus.${s}`) }))}
        value={status}
        onChange={(s) => {
          setStatus(s);
          setMessage(null);
        }}
      />
      <FormMessage message={message?.text} tone={message?.tone} />
      {cities.isLoading ? (
        <LoadingState />
      ) : cities.isError ? (
        <ErrorState error={cities.error} onRetry={() => void cities.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          rows={cities.data ?? []}
          rowKey={(c) => c.id}
          empty={<EmptyState icon={Building2} title={t('admin.citiesPage.empty')} />}
        />
      )}
    </AdminPage>
  );
}
