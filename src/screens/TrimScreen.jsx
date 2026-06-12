// ============================================================
//  ÉCRAN DE DÉCOUPAGE — TrimScreen
//
//  Rôle : sélectionner les points de début et de fin d'un clip.
//  - Affiche la vidéo en lecture
//  - Deux sliders : point de départ et point de fin
//  - Validation : début < fin, durée > 0
//  - Transmet les timestamps à l'écran Éditeur
// ============================================================

import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import Video from 'react-native-video';
import Slider from '@react-native-community/slider';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme';

// Formate 94.3 → "1:34"
const formatTime = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const TrimScreen = ({ route, navigation }) => {
  const { videoUri } = route.params;

  const videoRef = useRef(null);
  const [duration, setDuration] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  // ── Déclenché quand la vidéo est chargée ──
  const handleLoad = (data) => {
    const dur = data.duration ?? 0;
    setDuration(dur);
    setEndTime(dur); // par défaut : du début à la fin
  };

  // ── Ajuste le slider de début ──
  const handleStartChange = (val) => {
    const v = parseFloat(val.toFixed(1));
    // Le point de départ ne peut pas dépasser le point de fin - 1s
    if (v < endTime - 1) {
      setStartTime(v);
      // Repositionne la vidéo pour voir l'image de départ
      videoRef.current?.seek(v);
    }
  };

  // ── Ajuste le slider de fin ──
  const handleEndChange = (val) => {
    const v = parseFloat(val.toFixed(1));
    // Le point de fin ne peut pas être avant le point de départ + 1s
    if (v > startTime + 1) {
      setEndTime(v);
      videoRef.current?.seek(v);
    }
  };

  // ── Confirme le découpage ──
  const confirmTrim = () => {
    const clipDuration = endTime - startTime;
    if (clipDuration < 1) {
      // Sécurité : durée minimum 1 seconde
      return;
    }
    // On passe les timestamps à l'éditeur, pas besoin de vraiment couper le fichier
    // ffmpeg s'en chargera lors de l'export.
    navigation.navigate('Editor', {
      videoUris: [videoUri],
      trimStart: startTime,
      trimEnd: endTime,
    });
  };

  const clipDuration = endTime - startTime;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>

      {/* ── Prévisualisation ── */}
      <View style={styles.videoContainer}>
        <Video
          ref={videoRef}
          source={{ uri: videoUri }}
          style={styles.video}
          onLoad={handleLoad}
          onProgress={({ currentTime: ct }) => setCurrentTime(ct)}
          controls
          resizeMode="contain"
          paused
        />
      </View>

      {/* ── Indicateur de temps courant ── */}
      <View style={styles.timeRow}>
        <Text style={styles.timeLabel}>{formatTime(currentTime)}</Text>
        <Text style={styles.timeSep}>/</Text>
        <Text style={styles.timeTotal}>{formatTime(duration)}</Text>
      </View>

      {/* ── Slider de départ ── */}
      <View style={styles.sliderBlock}>
        <View style={styles.sliderHeader}>
          <Text style={styles.sliderLabel}>▶  Point de départ</Text>
          <View style={styles.timeBadge}>
            <Text style={styles.timeBadgeText}>{formatTime(startTime)}</Text>
          </View>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={Math.max(0, duration - 1)}
          value={startTime}
          onValueChange={handleStartChange}
          minimumTrackTintColor={COLORS.primary}
          maximumTrackTintColor={COLORS.border}
          thumbTintColor={COLORS.primary}
        />
      </View>

      {/* ── Slider de fin ── */}
      <View style={styles.sliderBlock}>
        <View style={styles.sliderHeader}>
          <Text style={styles.sliderLabel}>⏹  Point de fin</Text>
          <View style={[styles.timeBadge, styles.timeBadgeEnd]}>
            <Text style={styles.timeBadgeText}>{formatTime(endTime)}</Text>
          </View>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={Math.min(startTime + 1, duration)}
          maximumValue={duration}
          value={endTime}
          onValueChange={handleEndChange}
          minimumTrackTintColor={COLORS.success}
          maximumTrackTintColor={COLORS.border}
          thumbTintColor={COLORS.success}
        />
      </View>

      {/* ── Résumé de la sélection ── */}
      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>Durée sélectionnée</Text>
        <Text style={styles.summaryValue}>{formatTime(clipDuration)}</Text>
      </View>

      {/* ── Bouton de confirmation ── */}
      <TouchableOpacity
        style={[styles.confirmBtn, clipDuration < 1 && styles.confirmBtnDisabled]}
        onPress={confirmTrim}
        disabled={clipDuration < 1}
        activeOpacity={0.8}>
        <Text style={styles.confirmText}>✂️  Confirmer le découpage</Text>
      </TouchableOpacity>

      <Text style={styles.hint}>
        Le découpage sera appliqué lors de l'export final.
      </Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.md, paddingBottom: 40 },

  videoContainer: {
    width: '100%',
    height: 210,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.bgCard,
    marginBottom: SPACING.sm,
  },
  video: { width: '100%', height: '100%' },

  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
    gap: 6,
  },
  timeLabel: { color: COLORS.textPrimary, fontWeight: '700', fontSize: FONTS.body },
  timeSep: { color: COLORS.textMuted },
  timeTotal: { color: COLORS.textSecondary },

  sliderBlock: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sliderLabel: { color: COLORS.textSecondary, fontSize: FONTS.small },
  timeBadge: {
    backgroundColor: COLORS.primary + '22',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  timeBadgeEnd: { backgroundColor: COLORS.success + '22' },
  timeBadgeText: { color: COLORS.textPrimary, fontWeight: '700', fontSize: FONTS.small },
  slider: { width: '100%', height: 40 },

  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgInput,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    marginTop: SPACING.sm,
  },
  summaryLabel: { color: COLORS.textSecondary, fontSize: FONTS.small },
  summaryValue: { color: COLORS.textPrimary, fontWeight: '800', fontSize: FONTS.heading },

  confirmBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  confirmBtnDisabled: { opacity: 0.4 },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: FONTS.body },

  hint: {
    color: COLORS.textMuted,
    fontSize: FONTS.tiny,
    textAlign: 'center',
    marginTop: SPACING.md,
  },
});

export default TrimScreen;
