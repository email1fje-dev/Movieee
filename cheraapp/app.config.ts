import type { ExpoConfig } from "expo/config";

const projectId = process.env.EXPO_PROJECT_ID;

const config: ExpoConfig = {
  name: "CHERA",
  slug: "chera",
  scheme: "chera",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "dark",
  runtimeVersion: { policy: "appVersion" },
  updates: projectId ? {
    url: `https://u.expo.dev/${projectId}`,
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0
  } : undefined,
  ios: { supportsTablet: false, bundleIdentifier: "com.chera.app" },
  android: {
    package: "com.chera.app",
    versionCode: 1,
    adaptiveIcon: { backgroundColor: "#09090d" }
  },
  extra: {
    eas: projectId ? { projectId } : undefined,
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
  },
  plugins: [["expo-splash-screen", { image: "./assets/splash.svg", imageWidth: 180, resizeMode: "contain", backgroundColor: "#080809" }], "expo-updates"]
};

export default config;