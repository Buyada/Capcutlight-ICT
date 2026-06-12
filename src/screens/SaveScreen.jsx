// ============================================================
//  ÉCRAN DE SAUVEGARDE — SaveScreen
//  (remplace l'ancien UploadScreen)
//
//  Rôle : traitement final de la vidéo et choix du mode de
//         sauvegarde :
//    1. LOCAL  → sauvegarde dans le dossier Téléchargements
//               via react-native-fs
//    2. CLOUD  → upload vers Supabase Storage
//               (nécessite une configuration Supabase valide)
//
//  Pipeline :
//    a) FFmpegKit concatène les clips si nécessaire
//    b) FFmpegKit applique le filtre si nécessaire
//    c) FFmpegKit coupe selon trimStart/trimEnd si défini
//    d) Le fichier résultat est copié ou uploadé
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import RNFS from 'react-native-fs';
import { FFmpegKit, ReturnCode } from 'ffmpeg-kit-react-native';
import { supabase } from '../services/supabase';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme';

// ─── Helpers ──────────────────────────────────────────────────

// Demande la permission d'écrire sur le stockage (Android ≤ 12)
const requestWritePermission = async () => {
  if (Platform.OS !== 'android') return true;
  if (Platform.Version >= 33) return true; // Android 13+ n'a pas besoin
  const r = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
  );
  return r === PermissionsAndroid.RESULTS.GRANTED;
};

// Exécute une commande FFmpeg et retourne une promesse
const runFFmpeg = (command) =>
  new Promise((resolve, reject) => {
    FFmpegKit.executeAsync(command, async (session) => {
      const rc = await session.getReturnCode();
      if (ReturnCode.isSuccess(rc)) {
        resolve();
      } else {
        const log = await session.getLogsAsString();
        reject(new Error('FFmpeg a échoué : ' + log.slice(-400)));
      }
    });
  });

// Construit la commande FFmpeg selon les paramètres de la vidéo
const buildCommand = ({ videoUris, trimStart, trimEnd, ffmpegExpr, outputPath }) => {
  const isMulti = videoUris.length > 1;
  const hasTrim = trimStart !== undefined && trimEnd !== undefined;
  const hasFilter = !!ffmpegExpr;

  if (isMulti) {
    // ── Plusieurs clips : concaténation + filtre optionnel ──
    const inputs = videoUris.map(p => `-i "${p}"`).join(' ');
    const labels = videoUris.map((_, i) => `[${i}:v:0][${i}:a:0]`).join('');
    let filterComplex = `${labels}concat=n=${videoUris.length}:v=1:a=1[cv][ca]`;
    const mapV = hasFilter
      ? `;[cv]${ffmpegExpr}[ov]`
      : '';
    filterComplex += mapV;
    const mapVideo = hasFilter ? '-map "[ov]"' : '-map "[cv]"';
    return `-y ${inputs} -filter_complex "${filterComplex}" ${mapVideo} -map "[ca]" -c:v libx264 -preset ultrafast -crf 24 -c:a aac "${outputPath}"`;
  }

  // ── Un seul clip ──
  const input = videoUris[0];
  const trimOpt = hasTrim
    ? `-ss ${trimStart.toFixed(2)} -to ${trimEnd.toFixed(2)}`
    : '';
  if (!hasFilter && !hasTrim) {
    // Pas de traitement → simple copie des streams
    return `-y -i "${input}" -c copy "${outputPath}"`;
  }
  const vf = hasFilter ? `-vf "${ffmpegExpr}"` : '';
  return `-y ${trimOpt} -i "${input}" ${vf} -c:v libx264 -preset ultrafast -crf 24 -c:a aac "${outputPath}"`;
};

// ─── Écran principal ──────────────────────────────────────────
const SaveScreen = ({ route, navigation }) => {
  const {
    videoUris = [],
    trimStart,
    trimEnd,
    filterLabel = 'Normal',
    filterFfmpeg = '',
  } = route.params ?? {};

  const [phase, setPhase] = useState('idle'); // idle | processing | saving | done | error
  const [errorMsg, setErrorMsg] = useState('');
  const [savedPath, setSavedPath] = useState('');

  // ─── Pipeline de traitement ───────────────────────────────
  const processVideo = async () => {
    setPhase('processing');
    const outputPath = `${RNFS.CachesDirectoryPath}/cpl_export_${Date.now()}.mp4`;

    const needsProcessing =
      videoUris.length > 1 ||
      (filterLabel && filterLabel !== 'Normal') ||
      (trimStart !== undefined && trimEnd !== undefined);

    if (needsProcessing) {
      const cmd = buildCommand({
        videoUris,
        trimStart,
        trimEnd,
        ffmpegExpr: filterFfmpeg,
        outputPath,
      });

      try {
        await runFFmpeg(cmd);
        return outputPath;
      } catch (e) {
        throw new Error('Erreur FFmpeg : ' + e.message);
      }
    } else {
      // Aucun traitement nécessaire → on retourne directement l'URI source
      return videoUris[0];
    }
  };

  // ─── Sauvegarde locale ────────────────────────────────────
  const saveLocal = async () => {
    try {
      const granted = await requestWritePermission();
      if (!granted) {
        Alert.alert('Permission refusée', "Autorise l'accès au stockage.");
        return;
      }

      const processedPath = await processVideo();
      setPhase('saving');

      // Dossier de destination : Téléchargements/CapCutLight/
      const destDir =
        Platform.OS === 'android'
          ? `${RNFS.DownloadDirectoryPath}/CapCutLight`
          : `${RNFS.DocumentDirectoryPath}/CapCutLight`;

      await RNFS.mkdir(destDir);
      const destPath = `${destDir}/video_${Date.now()}.mp4`;
      await RNFS.copyFile(processedPath, destPath);

      setSavedPath(destPath);
      setPhase('done');
    } catch (e) {
      setErrorMsg(e.message);
      setPhase('error');
    }
  };

  // ─── Upload Supabase ──────────────────────────────────────
  const saveCloud = async () => {
    try {
      const { data: ud } = await supabase.auth.getUser();
      if (!ud?.user) {
        Alert.alert(
          'Non connecté',
          "Tu dois être connecté à Supabase pour uploader. Configure tes clés dans src/services/supabase.js.",
        );
        return;
      }

      const processedPath = await processVideo();
      setPhase('saving');

      const fileName = `${ud.user.id}/${Date.now()}.mp4`;
      const base64 = await RNFS.readFile(processedPath, 'base64');

      // Conversion base64 → Uint8Array
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const { error: upErr } = await supabase.storage
        .from('videos')
        .upload(fileName, bytes, { contentType: 'video/mp4' });
      if (upErr) throw upErr;

      const { data: urlData } = supabase.storage
        .from('videos')
        .getPublicUrl(fileName);

      await supabase.from('videos').insert({
        user_id: ud.user.id,
        name: `Vidéo ${new Date().toLocaleDateString('fr-FR')}`,
        url: urlData.publicUrl,
        filter: filterLabel,
      });

      setSavedPath(urlData.publicUrl);
      setPhase('done');
    } catch (e) {
      setErrorMsg(e.message);
      setPhase('error');
    }
  };

  // ─── Rendu selon la phase ─────────────────────────────────

  if (phase === 'processing') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.phaseText}>🎬 Traitement en cours…</Text>
        <Text style={styles.phaseHint}>FFmpeg encode ta vidéo. Patiente.</Text>
      </View>
    );
  }

  if (phase === 'saving') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.phaseText}>💾 Sauvegarde en cours…</Text>
        <Text style={styles.phaseHint}>Ne ferme pas l'application.</Text>
      </View>
    );
  }

  if (phase === 'done') {
    return (
      <View style={styles.center}>
        <View style={styles.successIcon}><Text style={{ fontSize: 48 }}>✅</Text></View>
        <Text style={styles.successText}>Vidéo sauvegardée !</Text>
        <Text style={styles.phaseHint} numberOfLines={2}>{savedPath}</Text>
        <TouchableOpacity
          style={styles.btnPrimary}
          onPress={() => navigation.navigate('Gallery')}>
          <Text style={styles.btnText}>📂 Voir ma galerie</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btnSecondary}
          onPress={() => navigation.navigate('Home')}>
          <Text style={styles.btnSecondaryText}>🏠 Nouvelle vidéo</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (phase === 'error') {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 48 }}>❌</Text>
        <Text style={styles.errorTitle}>Une erreur est survenue</Text>
        <Text style={styles.errorMsg}>{errorMsg}</Text>
        <TouchableOpacity
          style={styles.btnSecondary}
          onPress={() => {
            setPhase('idle');
            setErrorMsg('');
          }}>
          <Text style={styles.btnSecondaryText}>🔄 Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ─── Phase idle : choix du mode de sauvegarde ────────────
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Sauvegarder la vidéo</Text>
        <Text style={styles.subtitle}>
          Filtre : {filterLabel} — {videoUris.length} clip
          {videoUris.length > 1 ? 's' : ''}
        </Text>
      </View>

      <View style={styles.optionContainer}>
        {/* ── Option 1 : Sauvegarde locale ── */}
        <TouchableOpacity
          style={styles.optionCard}
          onPress={saveLocal}
          activeOpacity={0.8}>
          <Text style={styles.optionIcon}>📥</Text>
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>Enregistrer sur le téléphone</Text>
            <Text style={styles.optionDesc}>
              Sauvegarde dans le dossier Téléchargements/CapCutLight
            </Text>
          </View>
          <Text style={styles.optionArrow}>›</Text>
        </TouchableOpacity>

        {/* ── Option 2 : Upload Supabase ── */}
        <TouchableOpacity
          style={styles.optionCard}
          onPress={saveCloud}
          activeOpacity={0.8}>
          <Text style={styles.optionIcon}>☁️</Text>
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>Enregistrer dans le cloud</Text>
            <Text style={styles.optionDesc}>
              Upload vers Supabase Storage (nécessite une connexion)
            </Text>
          </View>
          <Text style={styles.optionArrow}>›</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, padding: SPACING.md },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },

  header: { marginBottom: SPACING.xl },
  title: {
    fontSize: FONTS.heading,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  subtitle: { color: COLORS.textSecondary, fontSize: FONTS.small },

  optionContainer: { gap: SPACING.sm },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  optionIcon: { fontSize: 32 },
  optionText: { flex: 1 },
  optionTitle: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: FONTS.body,
    marginBottom: 4,
  },
  optionDesc: { color: COLORS.textSecondary, fontSize: FONTS.small },
  optionArrow: { color: COLORS.textMuted, fontSize: 22, fontWeight: '300' },

  phaseText: {
    color: COLORS.textPrimary,
    fontSize: FONTS.body,
    fontWeight: '700',
    marginTop: SPACING.md,
  },
  phaseHint: {
    color: COLORS.textMuted,
    fontSize: FONTS.small,
    textAlign: 'center',
  },

  successIcon: { marginBottom: SPACING.sm },
  successText: {
    fontSize: FONTS.heading,
    fontWeight: '800',
    color: COLORS.success,
    marginBottom: 4,
  },

  errorTitle: {
    color: COLORS.error,
    fontWeight: '800',
    fontSize: FONTS.body,
    marginTop: SPACING.sm,
  },
  errorMsg: {
    color: COLORS.textSecondary,
    fontSize: FONTS.small,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },

  btnPrimary: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    marginTop: SPACING.md,
    width: '100%',
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: FONTS.body },
  btnSecondary: {
    backgroundColor: COLORS.bgInput,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    marginTop: SPACING.sm,
    width: '100%',
    alignItems: 'center',
  },
  btnSecondaryText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: FONTS.body },
});

export default SaveScreen;
