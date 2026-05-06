import { Platform } from 'react-native';

// Brand colors
const primaryGreen = '#1FA774';
const primaryGreenDark = '#158F61';
const primaryGreenLight = '#D1FAE5';
const backgroundGreen = '#EAF6EE';

export const Colors = {
  light: {
    text: '#1C1C1C',
    background: backgroundGreen,
    card: '#FFFFFF',
    primary: primaryGreen,
    primaryDark: primaryGreenDark,
    primaryLight: primaryGreenLight,
    border: '#E5E7EB',
    gray: '#6B7280',

    tint: primaryGreen,
    icon: '#687076',
    tabIconDefault: '#9CA3AF',
    tabIconSelected: primaryGreen,
  },
};

export const Theme = Colors.light;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui' },
  default: { sans: 'normal' },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto",
  },
});
