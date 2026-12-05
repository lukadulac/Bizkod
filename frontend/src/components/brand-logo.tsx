import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';

const LOGOS = {
  /** White and sand wordmark, for the dark green header and sidebar. */
  onDark: require('../../assets/images/tripfolk-logo-white.png'),
  /** Dark green wordmark, for light backgrounds. */
  onLight: require('../../assets/images/tripfolk-logo.png'),
};
/** Width / height of the cropped wordmark files. */
const RATIO = 929 / 214;

/** The TripFolk wordmark ("tf" mark + name). */
export function BrandLogo({
  height = 28,
  tone = 'onDark',
}: {
  height?: number;
  tone?: keyof typeof LOGOS;
}) {
  const { t } = useTranslation();
  return (
    <Image
      source={LOGOS[tone]}
      style={{ height, width: height * RATIO }}
      contentFit="contain"
      accessibilityLabel={t('common.appName')}
      accessible
    />
  );
}
