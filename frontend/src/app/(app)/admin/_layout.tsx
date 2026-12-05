import { Slot } from 'expo-router';
import { View } from 'react-native';

import { AdminSidebar } from '@/components/admin/admin-sidebar';

/**
 * Web admin console: sidebar on the left, the current page on the right. Only reachable in the
 * browser (see the platform guard in ../_layout.tsx).
 */
export default function AdminLayout() {
  return (
    <View className="flex-1 flex-row bg-background">
      <AdminSidebar />
      <View className="flex-1">
        <Slot />
      </View>
    </View>
  );
}
