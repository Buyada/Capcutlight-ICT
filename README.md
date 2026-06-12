# CapCut Light — Éditeur Vidéo Mobile

Application React Native CLI permettant d'importer, découper, filtrer et sauvegarder des vidéos sur Android.

---

## Structure du projet

```
CapCutLight/
├── android/                 → Code natif Android (Gradle, Kotlin)
├── ios/                     → Code natif iOS (Xcode, Swift)
├── src/
│   ├── theme.js             → Couleurs, polices, espacements globaux
│   ├── navigation/
│   │   └── AppNavigator.jsx → Navigation entre les écrans
│   ├── screens/
│   │   ├── HomeScreen.jsx   → Accueil + import vidéo
│   │   ├── TrimScreen.jsx   → Découpage (sliders début/fin)
│   │   ├── EditorScreen.jsx → Filtres + ordre des clips
│   │   ├── SaveScreen.jsx   → Sauvegarde locale ou cloud
│   │   └── GalleryScreen.jsx→ Liste des vidéos cloud
│   └── services/
│       └── supabase.js      → Client Supabase (cloud)
├── App.tsx                  → Point d'entrée
└── package.json             → Dépendances
```

---

## Flux de navigation

```
HomeScreen
   ├── [Découper]  → TrimScreen → EditorScreen → SaveScreen
   ├── [Éditer]    → EditorScreen → SaveScreen
   └── [Galerie]   → GalleryScreen
```

---

## Prérequis pour compiler

| Outil | Version recommandée |
|-------|-------------------|
| Node.js | ≥ 18 |
| JDK | 17 |
| Android Studio | Hedgehog ou + |
| Android SDK | API 34 |
| NDK | 26.x |

---

## Installation et lancement (Windows + VS Code)

### 1. Installer Node.js
Télécharge depuis https://nodejs.org (LTS)

### 2. Installer Java JDK 17
Télécharge depuis https://adoptium.net

### 3. Installer Android Studio
Télécharge depuis https://developer.android.com/studio
- Lors de l'installation, coche : Android SDK, Android SDK Platform, Android Virtual Device

### 4. Configurer les variables d'environnement (Windows)
Dans "Variables d'environnement système" :
- `ANDROID_HOME` = `C:\Users\<TON_NOM>\AppData\Local\Android\Sdk`
- `JAVA_HOME` = `C:\Program Files\Eclipse Adoptium\jdk-17...`
- Dans `Path`, ajouter :
  - `%ANDROID_HOME%\platform-tools`
  - `%ANDROID_HOME%\tools`

### 5. Installer les dépendances du projet
```bash
cd CapCutLight
npm install
```

### 6. Lancer sur un appareil connecté en USB
```bash
npx react-native run-android
```
> Active le mode développeur sur ton téléphone + débogage USB

---

## Générer le fichier APK (pour installer sans PC)

### Option A — APK debug (le plus simple)
```bash
cd android
./gradlew assembleDebug
```
Le fichier APK se trouve dans :
`android/app/build/outputs/apk/debug/app-debug.apk`

### Option B — APK release (pour distribuer)
```bash
cd android
./gradlew assembleRelease
```
Le fichier APK se trouve dans :
`android/app/build/outputs/apk/release/app-release.apk`

> Pour signer l'APK de release avec une vraie clé, consulte :
> https://reactnative.dev/docs/signed-apk-android

---

## Configurer Supabase (optionnel — pour la galerie cloud)

1. Crée un compte sur https://supabase.com
2. Crée un nouveau projet
3. Dans **Storage**, crée un bucket nommé `videos` (public)
4. Dans **Table Editor**, crée une table `videos` avec les colonnes :
   - `id` (uuid, primary key)
   - `user_id` (text)
   - `name` (text)
   - `url` (text)
   - `filter` (text, nullable)
   - `created_at` (timestamptz, default now())
5. Copie l'**URL** et la **clé anon** depuis Settings → API
6. Colle-les dans `src/services/supabase.js`

---

## Dépendances clés

| Package | Rôle |
|---------|------|
| `react-native-video` | Lecture des vidéos |
| `react-native-image-crop-picker` | Accès à la galerie |
| `ffmpeg-kit-react-native` | Encodage / découpage vidéo |
| `react-native-fs` | Lecture/écriture fichiers |
| `@supabase/supabase-js` | Upload cloud |
| `@react-navigation/native-stack` | Navigation entre écrans |
