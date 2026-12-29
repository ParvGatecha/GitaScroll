// capacitor.config.ts
// Packaging configuration for native Android (Gradle) & iOS (Xcode) builds via Capacitor.
export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    androidScheme?: string;
    iosScheme?: string;
  };
  plugins?: Record<string, Record<string, unknown>>;
}

const config: CapacitorConfig = {
  appId: 'com.gitascroll.app',
  appName: 'GitaScroll',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#101B30',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#101B30',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_gitascroll',
      iconColor: '#D6AD69',
    },
  },
};

export default config;
