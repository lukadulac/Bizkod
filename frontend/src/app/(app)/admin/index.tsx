import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, Link } from 'expo-router';
import { Building2, Flag, type LucideIcon, Play, Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { toApiError } from '@/api/errors';
import { adminApi, qk } from '@/api/marketplace';
import { AdminPage } from '@/components/admin/admin-page';
import { FormMessage } from '@/components/form-message';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { useAuthStore } from '@/store/auth-store';

/** Console home: what needs attention, plus the demo job runner (spec 0002). */
export default function AdminOverview() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const firstName = useAuthStore((s) => s.user?.firstName ?? '');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);

  const cities = useQuery({
    queryKey: qk.adminCities('pending'),
    queryFn: () => adminApi.cities('pending'),
  });
  const reports = useQuery({
    queryKey: qk.adminReports('open'),
    queryFn: () => adminApi.reports('open'),
  });
  const users = useQuery({ queryKey: qk.adminUsers(''), queryFn: () => adminApi.users('') });

  const runJobs = useMutation({
    mutationFn: adminApi.runJobs,
    onSuccess: async (jobs) => {
      await client.invalidateQueries();
      const summary = Object.entries(jobs)
        .map(([name, n]) => `${name}: ${n}`)
        .join(', ');
      setMessage({ text: t('admin.jobsDone', { summary }), tone: 'success' });
    },
    onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
  });

  const activeUsers = users.data?.filter((u) => !u.deactivatedAt).length;

  return (
    <AdminPage
      title={t('admin.overview.title', { name: firstName })}
      description={t('admin.overview.subtitle')}
    >
      <View className="flex-row flex-wrap gap-4">
        <StatCard
          href="/admin/cities"
          icon={Building2}
          label={t('admin.overview.pendingCities')}
          value={cities.data?.length}
        />
        <StatCard
          href="/admin/reports"
          icon={Flag}
          label={t('admin.overview.openReports')}
          value={reports.data?.length}
          alert={!!reports.data?.length}
        />
        <StatCard
          href="/admin/users"
          icon={Users}
          label={t('admin.overview.activeUsers')}
          value={activeUsers}
        />
      </View>

      <FormMessage message={message?.text} tone={message?.tone} />

      <View className="flex-row flex-wrap items-center gap-4 rounded-card border border-border bg-card p-6">
        <View className="min-w-[240px] flex-1 gap-1">
          <Text variant="h3">{t('admin.jobsTitle')}</Text>
          <Text variant="muted">{t('admin.jobsBody')}</Text>
        </View>
        <Button
          onPress={() => runJobs.mutate()}
          disabled={runJobs.isPending}
          className="flex-row gap-2"
        >
          <Icon as={Play} size={16} className="text-primary-foreground" />
          <Text className="text-primary-foreground">{t('admin.runJobs')}</Text>
        </Button>
      </View>
    </AdminPage>
  );
}

function StatCard({
  href,
  icon,
  label,
  value,
  alert,
}: {
  href: Href;
  icon: LucideIcon;
  label: string;
  value: number | undefined;
  alert?: boolean;
}) {
  return (
    <Link href={href} asChild>
      <Pressable className="min-w-[220px] flex-1 gap-4 rounded-card border border-border bg-card p-6 hover:border-primary">
        <View className="h-11 w-11 items-center justify-center rounded-icon bg-secondary">
          <Icon as={icon} size={20} className={alert ? 'text-destructive' : 'text-foreground'} />
        </View>
        <View className="gap-1">
          <Text className="font-display-bold text-[36px] leading-[40px]">{value ?? '–'}</Text>
          <Text variant="muted">{label}</Text>
        </View>
      </Pressable>
    </Link>
  );
}
