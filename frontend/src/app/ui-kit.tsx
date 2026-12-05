import {
  Bell,
  ChevronLeft,
  Compass,
  Home,
  Info,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ChoiceCard } from '@/components/choice-card';
import { Chip } from '@/components/chip';
import { GlassIconButton } from '@/components/glass-icon-button';
import { HeaderBar, HeroHeader } from '@/components/hero-header';
import { InitialsAvatar } from '@/components/initials-avatar';
import { ListGroup, ListRow } from '@/components/list-group';
import { TextDivider, TextField } from '@/components/text-field';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonArrow } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';

// Temporary screen: shows every design-system component so they can be checked against the
// Claude Design file. The auth flow replaces it.
export default function UiKit() {
  const { t } = useTranslation();
  const [role, setRole] = useState<'tourist' | 'guide'>('tourist');
  const [chip, setChip] = useState('chipAll');
  const [agreed, setAgreed] = useState(false);
  const [requests, setRequests] = useState(true);

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="pb-12">
      <HeroHeader className="pb-6">
        <HeaderBar
          left={<GlassIconButton icon={ChevronLeft} accessibilityLabel={t('uiKit.back')} />}
          right={<GlassIconButton icon={Bell} accessibilityLabel={t('uiKit.notifications')} />}
        />
        <Text className="text-[14px] text-primary-foreground/80">{t('uiKit.eyebrow')}</Text>
        <Text variant="h1" className="text-primary-foreground">
          {t('uiKit.title')}
        </Text>
        <Text className="text-primary-foreground/85">{t('uiKit.subtitle')}</Text>
      </HeroHeader>

      <View className="gap-7 px-5 pt-6">
        <Section title={t('uiKit.typography')}>
          <Text variant="h1">{t('uiKit.headingSample')}</Text>
          <Text variant="h3">{t('uiKit.headingSample')}</Text>
          <Text>{t('uiKit.bodySample')}</Text>
          <Text variant="muted">{t('uiKit.bodySample')}</Text>
          <Text variant="price">€35 / booking</Text>
        </Section>

        <Section title={t('uiKit.buttons')}>
          <Button size="cta">
            <Text>{t('uiKit.logIn')}</Text>
            <ButtonArrow />
          </Button>
          <View className="flex-row gap-2.5">
            <Button variant="outline" className="flex-1">
              <Text>{t('uiKit.outline')}</Text>
            </Button>
            <Button variant="secondary" className="flex-1">
              <Text>{t('uiKit.secondary')}</Text>
            </Button>
          </View>
          <Button variant="link" size="link" className="self-end">
            <Text>{t('uiKit.link')}</Text>
          </Button>
        </Section>

        <Section title={t('uiKit.fields')}>
          <TextField
            label={t('uiKit.email')}
            icon={Mail}
            placeholder={t('uiKit.emailPlaceholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <TextField
            label={t('uiKit.password')}
            icon={Lock}
            password
            placeholder={t('uiKit.passwordPlaceholder')}
            autoComplete="new-password"
          />
          <TextField
            label={t('uiKit.phone')}
            icon={Phone}
            hint={t('uiKit.phoneHint')}
            hintIcon={ShieldCheck}
            keyboardType="phone-pad"
            placeholder="+381 …"
          />
          <TextField
            label={t('uiKit.email')}
            icon={Mail}
            defaultValue="marko@"
            error={t('uiKit.invalidEmail')}
          />
          <TextDivider label={t('uiKit.orContinue')} />
        </Section>

        <Section title={t('uiKit.choice')}>
          <View role="radiogroup" className="flex-row gap-2.5">
            <ChoiceCard
              icon={Compass}
              title={t('uiKit.findTours')}
              description={t('uiKit.findToursSub')}
              selected={role === 'tourist'}
              onPress={() => setRole('tourist')}
            />
            <ChoiceCard
              icon={Home}
              title={t('uiKit.offerTours')}
              description={t('uiKit.offerToursSub')}
              selected={role === 'guide'}
              onPress={() => setRole('guide')}
            />
          </View>
        </Section>

        <Section title={t('uiKit.chips')}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            {(['chipAll', 'chipNightlife', 'chipFood', 'chipWalk'] as const).map((key) => (
              <Chip
                key={key}
                label={t(`uiKit.${key}`)}
                selected={chip === key}
                onPress={() => setChip(key)}
              />
            ))}
          </ScrollView>
        </Section>

        <Section title={t('uiKit.badges')}>
          <View className="flex-row flex-wrap gap-2">
            <Badge variant="secondary">
              <Text>{t('uiKit.pending')}</Text>
            </Badge>
            <Badge variant="positive">
              <Text>{t('uiKit.approved')}</Text>
            </Badge>
            <Badge variant="destructive">
              <Text>{t('uiKit.declined')}</Text>
            </Badge>
            <Badge variant="outline">
              <Text>{t('uiKit.category')}</Text>
            </Badge>
          </View>
          <View className="flex-row gap-2 rounded-card bg-primary p-3">
            <Badge variant="glass">
              <Text>{t('uiKit.category')}</Text>
            </Badge>
            <Badge variant="scrim">
              <Text>€35</Text>
            </Badge>
          </View>
        </Section>

        <Section title={t('uiKit.controls')}>
          <View className="flex-row items-center gap-3">
            <Checkbox checked={agreed} onCheckedChange={setAgreed} aria-label={t('uiKit.agree')} />
            <Text variant="small" className="flex-1 text-muted-foreground">
              {t('uiKit.agree')}
            </Text>
          </View>
          <ListGroup title={t('uiKit.account')}>
            <ListRow
              icon={Mail}
              label={t('uiKit.email')}
              value="marko@example.com"
              onPress={() => {}}
            />
            <ListRow
              icon={UserRound}
              label={t('uiKit.accountType')}
              value={t('uiKit.host')}
              onPress={() => {}}
            />
            <ListRow
              icon={Info}
              label={t('uiKit.bookingRequests')}
              description={t('uiKit.bookingRequestsSub')}
              trailing={
                <Switch
                  checked={requests}
                  onCheckedChange={setRequests}
                  aria-label={t('uiKit.bookingRequests')}
                />
              }
            />
            <ListRow icon={LogOut} label={t('uiKit.logOut')} destructive onPress={() => {}} />
          </ListGroup>
        </Section>

        <Section title={t('uiKit.card')}>
          <Card className="flex-row items-center">
            <InitialsAvatar name={t('uiKit.sampleName')} size="md" />
            <CardHeader className="flex-1">
              <CardTitle>{t('uiKit.cardTitle')}</CardTitle>
              <CardDescription>{t('uiKit.cardMeta')}</CardDescription>
            </CardHeader>
          </Card>
        </Section>
      </View>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="overline" role="heading">
        {title}
      </Text>
      {children}
    </View>
  );
}
