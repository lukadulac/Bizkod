import { useTranslation } from 'react-i18next';

import type { ServiceStatus } from '@/api/marketplace-types';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';

const VARIANT: Record<ServiceStatus, 'positive' | 'accent' | 'outline' | 'secondary'> = {
  active: 'positive',
  draft: 'secondary',
  paused: 'accent',
  archived: 'outline',
};

export function ServiceStatusBadge({
  status,
  className,
}: {
  status: ServiceStatus;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Badge variant={VARIANT[status]} className={className}>
      <Text>{t(`serviceStatus.${status}`)}</Text>
    </Badge>
  );
}
