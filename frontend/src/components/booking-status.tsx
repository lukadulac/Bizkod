import { useTranslation } from 'react-i18next';

import type { BookingStatus } from '@/api/marketplace-types';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';

const VARIANT: Record<
  BookingStatus,
  'secondary' | 'positive' | 'destructive' | 'outline' | 'accent' | 'default'
> = {
  pending: 'accent',
  payment_failed: 'destructive',
  paid: 'positive',
  completed: 'default',
  declined: 'outline',
  expired: 'outline',
  canceled: 'outline',
  no_show: 'destructive',
};

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatus;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status]} className={className}>
      <Text>{t(`bookingStatus.${status}`)}</Text>
    </Badge>
  );
}
