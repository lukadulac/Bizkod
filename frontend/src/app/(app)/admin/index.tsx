import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Flag, LogOut, Search, UserX } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { adminApi, qk } from '@/api/marketplace';
import type { AdminReport } from '@/api/marketplace-types';
import { FormMessage } from '@/components/form-message';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar } from '@/components/hero-header';
import { Screen, SectionTitle } from '@/components/screen';
import { EmptyState, LoadingState } from '@/components/states';
import { SubmitButton } from '@/components/submit-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { confirm } from '@/lib/confirm';
import { formatDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';

/** Operator console: demo job runner, city proposals, reports and user deactivation (spec 0002). */
export default function AdminScreen() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const logout = useAuthStore((s) => s.logout);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const onError = (err: unknown) =>
    setMessage({ text: errorMessage(toApiError(err)), tone: 'error' });

  const cities = useQuery({
    queryKey: qk.adminCities('pending'),
    queryFn: () => adminApi.cities('pending'),
  });
  const reports = useQuery({
    queryKey: qk.adminReports('open'),
    queryFn: () => adminApi.reports('open'),
  });
  const users = useQuery({
    queryKey: qk.adminUsers(userQuery),
    queryFn: () => adminApi.users(userQuery),
  });

  const runJobs = useMutation({
    mutationFn: adminApi.runJobs,
    onSuccess: async (jobs) => {
      await client.invalidateQueries();
      const summary = Object.entries(jobs)
        .map(([name, n]) => `${name}: ${n}`)
        .join(', ');
      setMessage({ text: t('admin.jobsDone', { summary }), tone: 'success' });
    },
    onError,
  });
  const approve = useMutation({
    mutationFn: (id: string) => adminApi.approveCity(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'cities'] }),
    onError,
  });
  const reject = useMutation({
    mutationFn: (id: string) => adminApi.rejectCity(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'cities'] }),
    onError,
  });
  const handleReport = useMutation({
    mutationFn: ({
      report,
      action,
      refund,
    }: {
      report: AdminReport;
      action: 'resolve' | 'dismiss';
      refund?: boolean;
    }) =>
      action === 'resolve'
        ? adminApi.resolveReport(report.id, { adminNote: t('admin.defaultNote'), refund })
        : adminApi.dismissReport(report.id, { adminNote: t('admin.defaultNote') }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin', 'reports'] }),
    onError,
  });
  const deactivate = useMutation({
    mutationFn: adminApi.deactivateUser,
    onSuccess: async (r) => {
      await client.invalidateQueries({ queryKey: ['admin', 'users'] });
      setMessage({ text: t('admin.deactivated', { count: r.canceledBookings }), tone: 'success' });
    },
    onError,
  });

  return (
    <Screen
      onRefresh={() => {
        void cities.refetch();
        void reports.refetch();
        void users.refetch();
      }}
      header={
        <>
          <HeaderBar
            title={
              <Text className="text-[14px] text-primary-foreground/80">{t('roles.admin')}</Text>
            }
            right={
              <GlassIconButton
                icon={LogOut}
                accessibilityLabel={t('home.logOut')}
                onPress={() => void logout()}
              />
            }
          />
          <Text variant="h1" className="text-[28px] text-primary-foreground">
            {t('admin.title')}
          </Text>
        </>
      }
    >
      <FormMessage message={message?.text} tone={message?.tone} />

      <View className="gap-2 rounded-card border border-border bg-card p-4">
        <Text variant="h3">{t('admin.jobsTitle')}</Text>
        <Text variant="muted">{t('admin.jobsBody')}</Text>
        <SubmitButton
          label={t('admin.runJobs')}
          onPress={() => runJobs.mutate()}
          loading={runJobs.isPending}
        />
      </View>

      <View className="gap-3">
        <SectionTitle title={t('admin.cities', { count: cities.data?.length ?? 0 })} />
        {cities.isLoading ? (
          <LoadingState />
        ) : !cities.data?.length ? (
          <EmptyState icon={Building2} title={t('admin.noCities')} />
        ) : (
          cities.data.map((c) => (
            <View key={c.id} className="gap-2 rounded-button border border-border bg-card p-[14px]">
              <Text className="font-sans-semibold text-[15px]">
                {c.name}, {c.country.name}
              </Text>
              <Text variant="caption">
                {t('admin.proposedBy', {
                  name: c.proposedBy ? `${c.proposedBy.firstName} ${c.proposedBy.lastName}` : '—',
                  count: c.servicesCount,
                })}{' '}
                · {c.timezone ?? t('admin.noTimezone')}
              </Text>
              <View className="flex-row gap-2">
                <Button size="sm" className="flex-1" onPress={() => approve.mutate(c.id)}>
                  <Text>{t('admin.approve')}</Text>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onPress={() => reject.mutate(c.id)}
                >
                  <Text>{t('admin.reject')}</Text>
                </Button>
              </View>
            </View>
          ))
        )}
      </View>

      <View className="gap-3">
        <SectionTitle title={t('admin.reports', { count: reports.data?.length ?? 0 })} />
        {reports.isLoading ? (
          <LoadingState />
        ) : !reports.data?.length ? (
          <EmptyState icon={Flag} title={t('admin.noReports')} />
        ) : (
          reports.data.map((r) => (
            <View key={r.id} className="gap-2 rounded-button border border-border bg-card p-[14px]">
              <View className="flex-row items-center gap-2">
                <Badge
                  variant={
                    r.reason === 'no_show' || r.reason === 'safety' ? 'destructive' : 'secondary'
                  }
                >
                  <Text>{t(`report.reasons.${r.reason}`)}</Text>
                </Badge>
                <Text variant="caption">{formatDate(r.createdAt)}</Text>
              </View>
              <Text className="text-[14px]">{reportTarget(r)}</Text>
              {r.details ? <Text variant="muted">“{r.details}”</Text> : null}
              <Text variant="caption">
                {t('admin.reportedBy', { name: `${r.reporter.firstName} ${r.reporter.lastName}` })}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <Button
                  size="sm"
                  onPress={() => handleReport.mutate({ report: r, action: 'resolve' })}
                >
                  <Text>{t('admin.resolve')}</Text>
                </Button>
                {r.targetBookingId ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() =>
                      handleReport.mutate({ report: r, action: 'resolve', refund: true })
                    }
                  >
                    <Text>{t('admin.resolveRefund')}</Text>
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => handleReport.mutate({ report: r, action: 'dismiss' })}
                >
                  <Text>{t('admin.dismiss')}</Text>
                </Button>
              </View>
            </View>
          ))
        )}
      </View>

      <View className="gap-3">
        <SectionTitle title={t('admin.users')} />
        <View className="relative justify-center">
          <View pointerEvents="none" className="absolute left-[14px] z-10">
            <Icon as={Search} size={18} className="text-sage" />
          </View>
          <Input
            value={userQuery}
            onChangeText={setUserQuery}
            placeholder={t('admin.searchUsers')}
            className="pl-11"
            autoCapitalize="none"
          />
        </View>
        {(users.data ?? []).slice(0, 20).map((u) => (
          <View
            key={u.id}
            className="flex-row items-center gap-3 rounded-button border border-border bg-card p-3"
          >
            <View className="flex-1 gap-0.5">
              <Text className="font-sans-semibold text-[14px]">
                {u.firstName} {u.lastName}
              </Text>
              <Text variant="caption">
                {u.email} · {t(`roles.${u.role}`)}
              </Text>
            </View>
            {u.deactivatedAt ? (
              <Badge variant="outline">
                <Text>{t('admin.inactive')}</Text>
              </Badge>
            ) : u.role !== 'admin' ? (
              <Button
                size="sm"
                variant="ghost"
                onPress={async () => {
                  if (
                    await confirm(
                      t('admin.deactivateTitle'),
                      t('admin.deactivateBody', { name: u.firstName }),
                      t('admin.deactivate'),
                      t('common.cancel'),
                      true,
                    )
                  )
                    deactivate.mutate(u.id);
                }}
              >
                <Icon as={UserX} size={16} className="text-destructive" />
              </Button>
            ) : null}
          </View>
        ))}
      </View>
    </Screen>
  );

  function reportTarget(r: AdminReport) {
    if (r.targetBooking)
      return t('admin.target.booking', { status: t(`bookingStatus.${r.targetBooking.status}`) });
    if (r.targetService) return t('admin.target.service', { title: r.targetService.title });
    if (r.targetUser)
      return t('admin.target.user', { name: `${r.targetUser.firstName} ${r.targetUser.lastName}` });
    if (r.targetReview)
      return t('admin.target.review', {
        rating: r.targetReview.rating,
        comment: r.targetReview.comment ?? '',
      });
    return '';
  }
}
