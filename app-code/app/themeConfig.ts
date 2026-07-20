export type AppTheme = 'neon' | 'spiderman' | 'kitty';

export interface ThemeColors {
  background: string;
  cardBackground: string;
  headerBackground: string;
  primaryAccent: string;
  secondaryAccent: string;
  textPrimary: string;
  textSecondary: string;
  borderColor: string;
}

export const themeConfig: Record<AppTheme, ThemeColors> = {
  neon: {
    background: '#0a0a0a',
    cardBackground: '#1a1a1a',
    headerBackground: '#1a1a1a',
    primaryAccent: '#ff6b35',
    secondaryAccent: '#00ff41',
    textPrimary: '#fff',
    textSecondary: '#999',
    borderColor: '#ff6b35',
  },
  spiderman: {
    background: '#041E42',
    cardBackground: '#0D3B66',
    headerBackground: '#0D3B66',
    primaryAccent: '#E23636',
    secondaryAccent: '#E23636',
    textPrimary: '#fff',
    textSecondary: '#bbb',
    borderColor: '#E23636',
  },
  kitty: {
    background: '#FFD1DC',
    cardBackground: '#FFFFFF',
    headerBackground: '#FFFFFF',
    primaryAccent: '#FF69B4',
    secondaryAccent: '#FF69B4',
    textPrimary: '#1a1a1a',
    textSecondary: '#555',
    borderColor: '#FF69B4',
  },
};
