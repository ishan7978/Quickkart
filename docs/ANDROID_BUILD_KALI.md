# Headless Android APK Build Guide (Kali Linux, No Android Studio)

QuickKart uses **Capacitor 7** with a native Android project (`frontend/android/`) and can be built cleanly with **Gradle** using only the JDK and Android Command-Line Tools.

> **Important**: Never claim a Gradle build succeeded until the JDK and Android SDK packages listed below are installed and `./gradlew` has actually run cleanly on your machine.

## 1. Install Compatible Java JDK (JDK 21 recommended for Capacitor 7 / AGP 8.x)

```bash
sudo apt update
sudo apt install -y openjdk-21-jdk unzip wget
java -version
```

Find the exact JDK path:

```bash
readlink -f $(which java)
# Typically: /usr/lib/jvm/java-21-openjdk-amd64
```

Set `JAVA_HOME`:

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
export PATH="$JAVA_HOME/bin:$PATH"
```

## 2. Install Android SDK Command-Line Tools

```bash
mkdir -p "$HOME/Android/Sdk/cmdline-tools"
cd /tmp
wget https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O cmdline-tools.zip
unzip -q cmdline-tools.zip -d "$HOME/Android/Sdk/cmdline-tools"
mv "$HOME/Android/Sdk/cmdline-tools/cmdline-tools" "$HOME/Android/Sdk/cmdline-tools/latest"
rm cmdline-tools.zip
```

Configure environment variables (add to `~/.bashrc` or `~/.zshrc`):

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
```

Reload your shell, then accept licenses and install required SDK packages:

```bash
source ~/.bashrc
yes | sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
```

## 3. Configure Frontend Environment for HTTPS Backend

Create `frontend/.env` (never commit it):

```env
VITE_API_BASE_URL=https://<your-quickkart-backend>.onrender.com/api/v1
```

Do **not** use `localhost` or a private LAN IP (`192.168.x.x`) for APKs meant to work across mobile data, same Wi-Fi, and different Wi-Fi networks.

## 4. Build Web Bundle & Sync Capacitor Android

```bash
cd frontend
npm install
npm run build
npx cap add android   # Run once if frontend/android does not exist yet
npx cap sync android
```

## 5. Verify Foreground-Only Android Permissions

Ensure `frontend/android/app/src/main/AndroidManifest.xml` includes only:

- `android.permission.INTERNET`
- `android.permission.ACCESS_NETWORK_STATE`
- `android.permission.ACCESS_COARSE_LOCATION`
- `android.permission.ACCESS_FINE_LOCATION`

Do **not** add `ACCESS_BACKGROUND_LOCATION`.

## 6. Build Debug APK

```bash
cd frontend/android
./gradlew assembleDebug
```

Output path:

`frontend/android/app/build/outputs/apk/debug/app-debug.apk`

Install on a USB-connected Android device:

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## 7. Generate Signing Key & Build Signed Release APK

Generate a keystore **outside Git** (never commit `.jks` or `.keystore` files):

```bash
keytool -genkeypair -v \
  -keystore "$HOME/quickkart-release.jks" \
  -alias quickkart \
  -keyalg RSA -keysize 2048 -validity 10000
```

Build the unsigned release APK:

```bash
cd frontend/android
./gradlew assembleRelease
```

Sign and align using `build-tools`:

```bash
APKSIGNER="$ANDROID_HOME/build-tools/35.0.0/apksigner"
ZIPALIGN="$ANDROID_HOME/build-tools/35.0.0/zipalign"

"$ZIPALIGN" -v -p 4 \
  app/build/outputs/apk/release/app-release-unsigned.apk \
  app/build/outputs/apk/release/app-release-aligned.apk

"$APKSIGNER" sign \
  --ks "$HOME/quickkart-release.jks" \
  --ks-key-alias quickkart \
  --out app/build/outputs/apk/release/quickkart-release.apk \
  app/build/outputs/apk/release/app-release-aligned.apk

"$APKSIGNER" verify --verbose app/build/outputs/apk/release/quickkart-release.apk
```

(Alternatively configure a local ignored `keystore.properties` referenced in `app/build.gradle`.)
