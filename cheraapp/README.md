# CHERA mobile app

Native Expo / React Native application. The mobile app uses the same Supabase project and tables as the CHERA website; it does not create a second account system or a separate chat database.

## Local development

1. Copy `.env.example` to `.env`.
2. Fill in the same Supabase project URL and anon key used by the website.
3. Run `cd cheraapp && npm install && npm start`.

## EAS setup (one time)

1. Install EAS CLI: `npm i -g eas-cli`.
2. From this folder, run `eas login` and `eas init`; keep the generated project UUID.
3. Add repository Actions secrets: `EXPO_TOKEN`, `EXPO_PROJECT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
4. In the EAS project dashboard, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the `production` environment too. Cloud builds and OTA updates use EAS environment variables.
5. The Android workflow builds an APK, uploads it to the public `chera-app-releases` Supabase Storage bucket for the website download button, publishes an OTA update to the production channel, and also attaches the APK to a GitHub Release.

## Database

Apply `../supabase/migrations/202612160001_community_channels.sql` and `../supabase/migrations/202612160002_mobile_release_bucket.sql` in the same Supabase project used by the website. It adds shared server channels and the message-to-channel relation used by both clients.

## Update behavior

JavaScript and asset updates are delivered over-the-air from the app's in-app update check. Android OS-level/native changes require a new signed APK; Android will always ask the user to confirm installation for security. The package ID remains `com.chera.app`, so a correctly signed release updates the existing installation rather than creating a second app.

The first release needs EAS project setup and signing configured by EAS. The workflow intentionally fails with a clear message if required Actions secrets are missing.
