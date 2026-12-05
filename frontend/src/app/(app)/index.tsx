import { router } from 'expo-router';
import { LogOut, Mail, Palette, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar, HeroHeader } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { ListGroup, ListRow } from '@/components/list-group';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { useAuthStore } from '@/store/auth-store';

// Signed-in placeholder until the Tourist and Host home screens exist: proves the session works.
export default function HomeScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  if (!user) return null;

  const fullName = `${user.firstName} ${user.lastName}`;
  const roleLabel = t(`roles.${user.role}`);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="pb-12">
      <HeroHeader className="pb-6">
        <HeaderBar
          title={
            <Text className="text-[14px] text-primary-foreground/80">
              {t('home.greeting', { name: user.firstName })}
            </Text>
          }
          right={
            <GlassIconButton icon={LogOut} accessibilityLabel={t('home.logOut')} onPress={logout} />
          }
        />
        <Text variant="h1" className="text-primary-foreground">
          {t('home.title')}
        </Text>
        <View className="flex-row">
          <Badge variant="glass">
            <Text>{roleLabel}</Text>
          </Badge>
        </View>
      </HeroHeader>

      <View className="gap-6 px-5 pt-6">
        <View className="flex-row items-center gap-[14px] rounded-card border border-border bg-card p-[14px]">
          <InitialsAvatar name={fullName} size="md" />
          <View className="flex-1 gap-0.5">
            <Text className="font-display text-[18px]">{fullName}</Text>
            <Text variant="muted">{user.email}</Text>
          </View>
        </View>

        <ListGroup title={t('home.account')}>
          <ListRow icon={Mail} label={t('form.email')} value={user.email} />
          <ListRow icon={UserRound} label={t('home.accountType')} value={roleLabel} />
          <ListRow icon={Palette} label={t('home.uiKit')} onPress={() => router.push('/ui-kit')} />
          <ListRow icon={LogOut} label={t('home.logOut')} destructive onPress={logout} />
        </ListGroup>

        <Text variant="caption" className="text-center">
          {t('home.comingSoon')}
        </Text>
      </View>
    </ScrollView>
  );
}
