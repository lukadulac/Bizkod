import { LogOut, Monitor, Smartphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BrandLogo } from '@/components/brand-logo';
import { HeroHeader } from '@/components/hero-header';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { IS_WEB } from '@/lib/platform-access';
import { useAuthStore } from '@/store/auth-store';

/**
 * Shown when a role signs in on the platform it does not use: an admin on the phone app, or a
 * tourist / host in the browser. The only way out is logging out.
 */
export default function WrongPlatformScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  // In the browser this is a tourist or host; on the phone it is an admin.
  const key = IS_WEB ? 'useApp' : 'useWeb';

  return (
    <View className="flex-1 bg-background">
      <HeroHeader className="pb-10">
        <View className="w-full max-w-[520px] gap-2 self-center">
          <View className="mb-6">
            <BrandLogo height={28} />
          </View>
          <Text variant="overline" className="text-primary-foreground/70">
            {user ? t(`roles.${user.role}`) : ''}
          </Text>
          <Text variant="h1" className="text-primary-foreground">
            {t(`platform.${key}.title`)}
          </Text>
        </View>
      </HeroHeader>
      <View className="w-full max-w-[560px] gap-5 self-center px-5 pt-8">
        <View className="h-16 w-16 items-center justify-center rounded-[20px] bg-secondary">
          <Icon as={IS_WEB ? Smartphone : Monitor} size={28} />
        </View>
        <Text variant="p">{t(`platform.${key}.body`)}</Text>
        {user ? (
          <Text variant="muted">{t('platform.signedInAs', { email: user.email })}</Text>
        ) : null}
        <Button variant="outline" onPress={() => void logout()} className="flex-row gap-2">
          <Icon as={LogOut} size={18} />
          <Text>{t('home.logOut')}</Text>
        </Button>
      </View>
    </View>
  );
}
