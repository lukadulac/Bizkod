import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { toApiError } from '@/api/errors';
import { adminApi, qk } from '@/api/marketplace';
import type { AdminReport, ReportStatus } from '@/api/marketplace-types';
import { AdminPage } from '@/components/admin/admin-page';
import { CellText, type Column, DataTable } from '@/components/admin/data-table';
import { FormMessage } from '@/components/form-message';
import { Segmented } from '@/components/segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useErrorMessage } from '@/hooks/use-error-message';
import { formatDate, formatMoney } from '@/lib/format';

const STATUSES: ReportStatus[] = ['open', 'resolved', 'dismissed'];

type Action = { report: AdminReport; action: 'resolve' | 'dismiss'; refund?: boolean };

/** Reports from users: resolve (optionally refunding a booking) or dismiss (spec 0002). */
export default function AdminReports() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const [status, setStatus] = useState<ReportStatus>('open');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);

  const reports = useQuery({
    queryKey: qk.adminReports(status),
    queryFn: () => adminApi.reports(status),
  });
  const handle = useMutation({
    mutationFn: ({ report, action, refund }: Action) =>
      action === 'resolve'
        ? adminApi.resolveReport(report.id, { adminNote: t('admin.defaultNote'), refund })
        : adminApi.dismissReport(report.id, { adminNote: t('admin.defaultNote') }),
    onSuccess: async (_r, { action, refund }) => {
      await client.invalidateQueries({ queryKey: ['admin', 'reports'] });
      setMessage({
        text: t(
          action === 'dismiss'
            ? 'admin.reportsPage.dismissed'
            : refund
              ? 'admin.reportsPage.refunded'
              : 'admin.reportsPage.resolved',
        ),
        tone: 'success',
      });
    },
    onError: (err) => setMessage({ text: errorMessage(toApiError(err)), tone: 'error' }),
  });

  const columns: Column<AdminReport>[] = [
    {
      key: 'reason',
      label: t('admin.reportsPage.reason'),
      render: (r) => (
        <Badge
          variant={r.reason === 'no_show' || r.reason === 'safety' ? 'destructive' : 'secondary'}
        >
          <Text>{t(`report.reasons.${r.reason}`)}</Text>
        </Badge>
      ),
    },
    {
      key: 'target',
      label: t('admin.reportsPage.target'),
      flex: 2.2,
      render: (r) => <CellText title={target(r)} caption={r.details ? `“${r.details}”` : null} />,
    },
    {
      key: 'reporter',
      label: t('admin.reportsPage.reporter'),
      flex: 1.4,
      render: (r) => (
        <CellText
          title={`${r.reporter.firstName} ${r.reporter.lastName}`}
          caption={`${t(`roles.${r.reporter.role}`)} · ${formatDate(r.createdAt)}`}
        />
      ),
    },
    status === 'open'
      ? {
          key: 'actions',
          label: t('admin.citiesPage.actions'),
          flex: 2.6,
          render: (r) => (
            <View className="flex-row flex-wrap gap-2">
              <Button
                size="sm"
                disabled={handle.isPending}
                onPress={() => handle.mutate({ report: r, action: 'resolve' })}
              >
                <Text>{t('admin.resolve')}</Text>
              </Button>
              {r.targetBookingId ? (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={handle.isPending}
                  onPress={() => handle.mutate({ report: r, action: 'resolve', refund: true })}
                >
                  <Text>{t('admin.resolveRefund')}</Text>
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="outline"
                disabled={handle.isPending}
                onPress={() => handle.mutate({ report: r, action: 'dismiss' })}
              >
                <Text>{t('admin.dismiss')}</Text>
              </Button>
            </View>
          ),
        }
      : {
          key: 'handled',
          label: t('admin.reportsPage.handledBy'),
          flex: 2.6,
          render: (r) => (
            <CellText
              title={r.resolvedBy ? `${r.resolvedBy.firstName} ${r.resolvedBy.lastName}` : '—'}
              caption={[r.resolvedAt ? formatDate(r.resolvedAt) : null, r.adminNote]
                .filter(Boolean)
                .join(' · ')}
            />
          ),
        },
  ];

  return (
    <AdminPage title={t('admin.reportsPage.title')} description={t('admin.reportsPage.subtitle')}>
      <Segmented
        options={STATUSES.map((s) => ({ value: s, label: t(`admin.reportStatus.${s}`) }))}
        value={status}
        onChange={(s) => {
          setStatus(s);
          setMessage(null);
        }}
      />
      <FormMessage message={message?.text} tone={message?.tone} />
      {reports.isLoading ? (
        <LoadingState />
      ) : reports.isError ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          rows={reports.data ?? []}
          rowKey={(r) => r.id}
          empty={<EmptyState icon={Flag} title={t('admin.reportsPage.empty')} />}
        />
      )}
    </AdminPage>
  );

  function target(r: AdminReport) {
    if (r.targetBooking)
      return `${t('admin.target.booking', { status: t(`bookingStatus.${r.targetBooking.status}`) })} · ${formatMoney(r.targetBooking.totalAmount)}`;
    if (r.targetService) return t('admin.target.service', { title: r.targetService.title });
    if (r.targetUser)
      return t('admin.target.user', { name: `${r.targetUser.firstName} ${r.targetUser.lastName}` });
    if (r.targetReview)
      return t('admin.target.review', {
        rating: r.targetReview.rating,
        comment: r.targetReview.comment ?? '',
      });
    return '—';
  }
}
