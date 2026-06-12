// ============================================================
//  ÉCRAN D'ACCUEIL — HomeScreen
//
//  Rôle : page principale de l'app.
//  - Affiche le logo/titre
//  - Permet d'importer une ou plusieurs vidéos depuis la galerie
//  - Prévisualise la première vidéo sélectionnée
//  - Propose d'accéder à la galerie de projets sauvegardés
// ============================================================

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  PermissionsAndroid,
  StatusBar,
  ScrollView,
} from 'react-native';
import ImagePicker from 'react-native-image-crop-picker';
import Video from 'react-native-video';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme';

// ─── Demande les permissions Android selon la version de l'OS ───
const requestVideoPermission = async () => {
  if (Platform.OS !== 'android') return true;

  // Android 13+ (API 33) utilise READ_MEDIA_VIDEO
  // Android 12 et moins utilise READ_EXTERNAL_STORAGE
  const permission =
    Platform.Version >= 33
      ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;

  const result = await PermissionsAndroid.request(permission, {
    title: 'Accès aux vidéos',
    message: "L'application a besoin d'accéder à vos vidéos.",
    buttonPositive: 'Autoriser',
    buttonNegative: 'Refuser',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

// ─── Composant bouton réutilisable ───
const AppButton = ({ label, onPress, style, textStyle, disabled }) => (
  <TouchableOpacity
    style={[styles.btn, style, disabled && styles.btnDisabled]}
    onPress={onPress}
    disabled={disabled}
    activeOpacity={0.8}>
    <Text style={[styles.btnText, textStyle]}>{label}</Text>
  </TouchableOpacity>
);

const HomeScreen = ({ navigation }) => {
  const [selectedVideos, setSelectedVideos] = useState([]);
  const [videoError, setVideoError] = useState(false);

  // ─── Ouvre le sélecteur de fichier ───
  const openPicker = useCallback(async (multiple = false) => {
    const granted = await requestVideoPermission();
    if (!granted) {
      Alert.alert(
        'Permission refusée',
        "Autorise l'accès aux médias dans les paramètres de ton téléphone.",
      );
      return;
    }

    try {
      setVideoError(false);
      const result = await ImagePicker.openPicker({
        mediaType: 'video',
        multiple,
        cropping: false,
      });

      // ImagePicker renvoie un tableau si multiple=true, sinon un objet
      const videos = multiple
        ? (Array.isArray(result) ? result : [result])
        : [result];

      // Extraire l'URI réel (path sur Android, sourceURL sur iOS)
      const uris = videos.map(v => v.path || v.sourceURL || v.uri);
      setSelectedVideos(uris);
    } catch (e) {
      // Code E_PICKER_CANCELLED = l'utilisateur a annulé → pas d'erreur
      if (e.code !== 'E_PICKER_CANCELLED') {
        Alert.alert('Erreur', "Impossible d'ouvrir la galerie : " + e.message);
      }
    }
  }, []);

  const goToEditor = () => {
    if (selectedVideos.length === 0) {
      Alert.alert('Attention', 'Sélectionne au moins une vidéo.');
      return;
    }
    navigation.navigate('Editor', { videoUris: selectedVideos });
  };

  const goToTrim = () => {
    if (selectedVideos.length === 0) {
      Alert.alert('Attention', 'Sélectionne une vidéo pour la découper.');
      return;
    }
    navigation.navigate('Trim', { videoUri: selectedVideos[0] });
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      {/* ── En-tête avec logo ── */}
      <View style={styles.header}>
        <View style={styles.logoBox}>
          <Text style={styles.logoIcon}>🎬</Text>
        </View>
        <Text style={styles.appName}>CapCut Light</Text>
        <Text style={styles.appSub}>Éditeur vidéo mobile</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}>

        {/* ── Boutons d'import ── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>IMPORTER</Text>
          <AppButton
            label="📹  Choisir une vidéo"
            onPress={() => openPicker(false)}
            style={styles.btnPrimary}
          />
          <AppButton
            label="🎞️  Choisir plusieurs vidéos"
            onPress={() => openPicker(true)}
            style={styles.btnSecondary}
            textStyle={styles.btnSecondaryText}
          />
        </View>

        {/* ── Prévisualisation ── */}
        {selectedVideos.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              APERÇU — {selectedVideos.length} CLIP
              {selectedVideos.length > 1 ? 'S' : ''}
            </Text>

            <View style={styles.previewContainer}>
              {videoError ? (
                <View style={styles.videoError}>
                  <Text style={styles.videoErrorText}>
                    ⚠️ Impossible de lire cette vidéo
                  </Text>
                </View>
              ) : (
                <Video
                  source={{ uri: selectedVideos[0] }}
                  style={styles.preview}
                  controls
                  resizeMode="contain"
                  paused
                  onError={() => setVideoError(true)}
                />
              )}
            </View>

            {/* ── Actions sur la vidéo ── */}
            <AppButton
              label="✂️  Découper la vidéo"
              onPress={goToTrim}
              style={styles.btnAction}
              textStyle={{ color: COLORS.textPrimary }}
            />
            <AppButton
              label="🎨  Éditer & appliquer des filtres"
              onPress={goToEditor}
              style={styles.btnPrimary}
            />
          </View>
        )}

        {/* ── Accès galerie ── */}
        <TouchableOpacity
          style={styles.galleryLink}
          onPress={() => navigation.navigate('Gallery')}
          activeOpacity={0.7}>
          <Text style={styles.galleryLinkText}>📂 Voir mes projets sauvegardés</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: SPACING.lg,
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  logoIcon: { fontSize: 36 },
  appName: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.5,
  },
  appSub: {
    fontSize: FONTS.small,
    color: COLORS.textMuted,
    marginTop: 4,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  body: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 40,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sectionLabel: {
    fontSize: FONTS.tiny,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    marginBottom: SPACING.sm,
    marginLeft: 2,
  },
  btn: {
    paddingVertical: 15,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: {
    color: '#fff',
    fontSize: FONTS.body,
    fontWeight: '700',
  },
  btnPrimary: {
    backgroundColor: COLORS.primary,
  },
  btnSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  btnSecondaryText: { color: COLORS.textSecondary },
  btnAction: {
    backgroundColor: COLORS.bgInput,
  },
  previewContainer: {
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.bgCard,
    marginBottom: SPACING.sm,
    height: 200,
  },
  preview: {
    width: '100%',
    height: '100%',
  },
  videoError: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoErrorText: {
    color: COLORS.textSecondary,
    fontSize: FONTS.small,
  },
  galleryLink: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  galleryLinkText: {
    color: COLORS.textSecondary,
    fontSize: FONTS.small,
    textDecorationLine: 'underline',
  },
});

export default HomeScreen;
