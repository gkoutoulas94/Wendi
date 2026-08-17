# Wendi

Mobile restaurant-management application built with Expo and React Native.

## Run on a phone with Expo Go

1. Install Node.js LTS and the **Expo Go** app on the phone.
2. In this folder run `npm install`.
3. Start the development server with `npm run start:lan`.
4. Make sure the computer and phone use the same Wi-Fi network.
5. Scan the QR code with Expo Go on Android, or with the Camera app on iPhone.

If LAN discovery is blocked by the network, use `npm run start:tunnel` instead.

## Create an installable Android APK

1. Sign in with `npx eas-cli login`.
2. Run `npm run build:android:preview`.
3. When the cloud build finishes, open the supplied link on the Android phone and install the APK.

The `preview` profile in `eas.json` deliberately produces an APK for direct installation. The `production` profile is reserved for store builds.

## Build an APK locally on Windows

Run `npm run android:apk`. The script installs missing JavaScript dependencies, generates the native Android project, and builds:

`android/app/build/outputs/apk/debug/app-debug.apk`

This APK installs directly on an Android phone and does not require Expo Go.

## Backend

The current application connects directly to the Firebase project `wendi-45a8c`. Authentication and Firestore access must be enabled and correctly configured in that Firebase project for sign-in and data screens to work.
