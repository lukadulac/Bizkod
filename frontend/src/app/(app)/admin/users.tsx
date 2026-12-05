import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, UserX, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { adminApi, qk } from '@/api/marketplace';
import type { AdminUser } from '@/api/marketplace-types';
import type { Role } from '@/api/types';
import { AdminPage } from '@/components/admin/admin-page';
import { CellText, type Column, DataTable } from '@/components/admin/data-table';
import { FormMessage } from '@/components/form-message';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/format';

type RoleFilter = 'all' | Role;
const ROLE_FILTERS: RoleFilter[] = ['all', 'tourist', 'guide', 'admin'];

/** Find users by name or email and deactivate them (spec 0002, ticket 19). */
export default function AdminUsers() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<RoleFilter>('all');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);

  const users = useQuery({
    queryKey: qk.adminUsers(query),
    queryFn: () => adminApi.users(query),
  });
  const deactivate = useMutation({
    mutationFn: (u: AdminUser) => adminApi.deactivateUser(u.id),
    onSuccess: async (r) => {
      await client.invalidateQueries({ queryKey: ['admin', 'users'] });
      setMessage({ text: t('admin.deactivated', { count: r.canceledBookings }), tone: 'success' });
    },
    onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
  });

  const rows = (users.data ?? []).filter((u) => role === 'all' || u.role === role);

  const columns: Column<AdminUser>[] = [
    {
      key: 'name',
      label: t('admin.usersPage.name'),
      flex: 2,
      render: (u) => <CellText title={`${u.firstName} ${u.lastName}`} caption={u.email} />,
    },
    {
      key: 'role',
      label: t('admin.usersPage.role'),
      render: (u) => (
        <Badge variant="secondary">
          <Text>{t(`roles.${u.role}`)}</Text>
        </Badge>
      ),
    },
    {
      key: 'joined',
      label: t('admin.usersPage.joined'),
      render: (u) => <Text className="text-[14px]">{formatDate(u.createdAt)}</Text>,
    },
    {
      key: 'status',
      label: t('admin.citiesPage.status'),
      render: (u) =>
        u.deactivatedAt ? (
          <Badge variant="outline">
            <Text>{t('admin.inactive')}</Text>
          </Badge>
        ) : (
          <Badge variant="positive">
            <Text>{t('admin.usersPage.active')}</Text>
          </Badge>
        ),
    },
    {
      key: 'actions',
      label: '',
      flex: 1.2,
      render: (u) =>
        !u.deactivatedAt && u.role !== 'admin' ? (
          <Button
            size="sm"
            variant="outline"
            className="flex-row gap-2 self-start"
            disabled={deactivate.isPending}
            onPress={async () => {
              const ok = await confirm(
                t('admin.deactivateTitle'),
                t('admin.deactivateBody', { name: u.firstName }),
                t('admin.deactivate'),
                t('common.cancel'),
                true,
              );
              if (ok) deactivate.mutate(u);
            }}
          >
            <Icon as={UserX} size={16} className="text-destructive" />
            <Text className="text-destructive">{t('admin.deactivate')}</Text>
          </Button>
        ) : null,
    },
  ];

  return (
    <AdminPage title={t('admin.usersPage.title')} description={t('admin.usersPage.subtitle')}>
      <View className="flex-row flex-wrap items-center gap-4">
        <View className="relative min-w-[280px] max-w-[420px] flex-1 justify-center">
          <View pointerEvents="none" className="absolute left-[14px] z-10">
            <Icon as={Search} size={18} className="text-sage" />
          </View>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t('admin.searchUsers')}
            className="pl-11"
            autoCapitalize="none"
          />
        </View>
        <Segmented
          options={ROLE_FILTERS.map((r) => ({
            value: r,
            label: r === 'all' ? t('admin.usersPage.all') : t(`roles.${r}`),
          }))}
          value={role}
          onChange={setRole}
        />
      </View>
      <FormMessage message={message?.text} tone={message?.tone} />
      {users.isLoading ? (
        <LoadingState />
      ) : users.isError ? (
        <ErrorState error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(u) => u.id}
          empty={<EmptyState icon={Users} title={t('admin.usersPage.empty')} />}
        />
      )}
    </AdminPage>
  );
}
