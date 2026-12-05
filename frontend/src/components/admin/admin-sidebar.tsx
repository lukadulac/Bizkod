import { type Href, Link, usePathname } from 'expo-router';
import {
  Building2,
  Flag,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Users,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { InitialsAvatar } from '@/components/initials-avatar';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';

type NavItem = { href: Href; path: string; label: string; icon: LucideIcon };

/** Left navigation of the web admin console. */
export function AdminSidebar() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const items: NavItem[] = [
    { href: '/admin', path: '/admin', label: t('admin.nav.overview'), icon: LayoutDashboard },
    { href: '/admin/cities', path: '/admin/cities', label: t('admin.nav.cities'), icon: Building2 },
    { href: '/admin/reports', path: '/admin/reports', label: t('admin.nav.reports'), icon: Flag },
    { href: '/admin/users', path: '/admin/users', label: t('admin.nav.users'), icon: Users },
  ];
  const name = user ? `${user.firstName} ${user.lastName}` : '';

  return (
    <View role="navigation" className="w-[260px] justify-between bg-primary px-4 py-6">
      <View className="gap-8">
        <View className="gap-1 px-3">
          <Text variant="overline" className="text-primary-foreground/60">
            {t('admin.console')}
          </Text>
          <Text variant="h2" className="text-primary-foreground">
            {t('common.appName')}
          </Text>
        </View>
        <View className="gap-1">
          {items.map((item) => {
            const active = pathname === item.path;
            return (
              <Link key={item.path} href={item.href} asChild>
                <Pressable
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'h-11 flex-row items-center gap-3 rounded-tile px-3',
                    active ? 'bg-primary-foreground/15' : 'hover:bg-primary-foreground/10',
                  )}
                >
                  <Icon
                    as={item.icon}
                    size={18}
                    className={active ? 'text-primary-foreground' : 'text-primary-foreground/70'}
                  />
                  <Text
                    className={cn(
                      'font-sans-semibold text-[14px]',
                      active ? 'text-primary-foreground' : 'text-primary-foreground/70',
                    )}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              </Link>
            );
          })}
        </View>
      </View>

      <View className="gap-3 border-t border-primary-foreground/15 px-3 pt-4">
        <View className="flex-row items-center gap-3">
          <InitialsAvatar name={name} />
          <View className="min-w-0 flex-1">
            <Text
              className="font-sans-semibold text-[14px] text-primary-foreground"
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text className="text-[12px] text-primary-foreground/60" numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
        </View>
        <Pressable
          role="button"
          onPress={() => void logout()}
          className="h-10 flex-row items-center gap-3 rounded-tile px-2 hover:bg-primary-foreground/10"
        >
          <Icon as={LogOut} size={18} className="text-primary-foreground/70" />
          <Text className="text-[14px] text-primary-foreground/70">{t('home.logOut')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
