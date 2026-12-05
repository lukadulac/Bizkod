import { Clock, MessageCircle, Phone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import type { BookingContact } from '@/api/marketplace-types';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

const digits = (phone: string) => phone.replace(/[^\d]/g, '');

/** Revealed after payment: call, WhatsApp, Viber and the Guide's contact hours. */
export function ContactCard({ contact, name }: { contact: BookingContact; name: string }) {
  const { t } = useTranslation();
  const phone = contact.phone;
  const isGuide = 'hasWhatsapp' in contact;
  const whatsapp = isGuide ? contact.hasWhatsapp : true;
  const viber = isGuide ? contact.hasViber : false;
  return (
    <View className="gap-3 rounded-card bg-primary p-4">
      <Text variant="overline" className="text-primary-foreground/75">
        {t('booking.contactTitle', { name })}
      </Text>
      {phone ? (
        <Text className="font-display text-[22px] text-primary-foreground">{phone}</Text>
      ) : (
        <Text className="text-primary-foreground">{t('booking.noPhone')}</Text>
      )}
      {isGuide && contact.contactHours ? (
        <View className="flex-row items-center gap-2">
          <Icon as={Clock} size={15} className="text-primary-foreground/80" />
          <Text className="text-[13px] text-primary-foreground/80">{contact.contactHours}</Text>
        </View>
      ) : null}
      {phone ? (
        <View className="flex-row flex-wrap gap-2">
          <Button
            size="sm"
            className="bg-primary-foreground"
            onPress={() => void Linking.openURL(`tel:${phone}`)}
          >
            <Icon as={Phone} size={16} className="text-primary" />
            <Text className="text-primary">{t('booking.call')}</Text>
          </Button>
          {whatsapp ? (
            <Button
              size="sm"
              className="border border-white/30 bg-white/15"
              onPress={() => void Linking.openURL(`https://wa.me/${digits(phone)}`)}
            >
              <Icon as={MessageCircle} size={16} className="text-primary-foreground" />
              <Text className="text-primary-foreground">WhatsApp</Text>
            </Button>
          ) : null}
          {viber ? (
            <Button
              size="sm"
              className="border border-white/30 bg-white/15"
              onPress={() => void Linking.openURL(`viber://chat?number=%2B${digits(phone)}`)}
            >
              <Icon as={MessageCircle} size={16} className="text-primary-foreground" />
              <Text className="text-primary-foreground">Viber</Text>
            </Button>
          ) : null}
        </View>
      ) : null}
      <Text className="text-[12px] text-primary-foreground/70">{t('booking.contactNote')}</Text>
    </View>
  );
}
