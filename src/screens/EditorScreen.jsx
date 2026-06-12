// ============================================================
//  ÉCRAN D'ÉDITION — EditorScreen
//
//  Rôle : appliquer des filtres visuels à la vidéo et
//         gérer l'ordre des clips en cas de montage multi-vidéo.
//
//  Filtres : simulés via une couche colorée semi-transparente
//  (overlay) + description du filtre FFmpeg pour l'export réel.
//
//  Flux : HomeScreen/TrimScreen → EditorScreen → SaveScreen
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  FlatList,
} from 'react-native';
import Video from 'react-native-video';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme';

// ─── Définition des filtres ───────────────────────────────────
// overlay : couleur CSS appliquée par-dessus la vidéo dans l'aperçu
// ffmpegExpr : expression FFmpeg utilisée lors de l'export réel
const FILTERS = [
  {
    key: 'normal',
    label: 'Normal',
    icon: '☀️',
    overlay: 'transparent',
    ffmpegExpr: '',
  },
  {
    key: 'sepia',
    label: 'Sépia',
    icon: '🟤',
    overlay: 'rgba(112,66,20,0.22)',
    ffmpegExpr: 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
  },
  {
    key: 'noir',
    label: 'Noir & Blanc',
    icon: '⚫',
    overlay: 'rgba(0,0,0,0)',
    ffmpegExpr: 'hue=s=0',
  },
  {
    key: 'cool',
    label: 'Cool',
    icon: '🔵',
    overlay: 'rgba(45,119,200,0.18)',
    ffmpegExpr: "curves=blue='0/0 0.5/0.8 1/1'",
  },
  {
    key: 'sunset',
    label: 'Sunset',
    icon: '🌅',
    overlay: 'rgba(255,94,77,0.20)',
    ffmpegExpr: 'colorchannelmixer=1:.3:0:0:.1:.9:0:0:0:.1:.9',
  },
  {
    key: 'vivid',
    label: 'Vivid',
    icon: '🌈',
    overlay: 'rgba(100,0,200,0.10)',
    ffmpegExpr: 'eq=saturation=1.8:contrast=1.1',
  },
  {
    key: 'fade',
    label: 'Fade',
    icon: '🌫️',
    overlay: 'rgba(200,200,200,0.18)',
    ffmpegExpr: 'eq=contrast=0.8:brightness=0.05',
  },
];

// ─── Composant : chip de filtre ───────────────────────────────
const FilterChip = ({ filter, isActive, onPress }) => (
  <TouchableOpacity
    style={[styles.chip, isActive && styles.chipActive]}
    onPress={() => onPress(filter.key)}
    activeOpacity={0.75}>
    <Text style={styles.chipIcon}>{filter.icon}</Text>
    <Text style={[styles.chipLabel, isActive && styles.chipLabelActive]}>
      {filter.label}
    </Text>
  </TouchableOpacity>
);

// ─── Composant : ligne d'un clip dans la liste de montage ─────
const ClipRow = ({ clip, index, total, onMove, onSelect, isActive }) => (
  <TouchableOpacity
    style={[styles.clipRow, isActive && styles.clipRowActive]}
    onPress={() => onSelect(index)}
    activeOpacity={0.8}>
    <View style={styles.clipIndex}>
      <Text style={styles.clipIndexText}>{index + 1}</Text>
    </View>
    <Text style={styles.clipPath} numberOfLines={1}>
      Clip {index + 1}
    </Text>
    <View style={styles.clipMoveGroup}>
      <TouchableOpacity
        style={[styles.moveBtn, index === 0 && styles.moveBtnDisabled]}
        onPress={() => onMove(index, -1)}
        disabled={index === 0}>
        <Text style={styles.moveBtnText}>↑</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.moveBtn, index === total - 1 && styles.moveBtnDisabled]}
        onPress={() => onMove(index, 1)}
        disabled={index === total - 1}>
        <Text style={styles.moveBtnText}>↓</Text>
      </TouchableOpacity>
    </View>
  </TouchableOpacity>
);

// ─── Écran principal ─────────────────────────────────────────
const EditorScreen = ({ route, navigation }) => {
  const { videoUris = [], trimStart, trimEnd } = route.params ?? {};

  const [clips, setClips] = useState(videoUris);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedFilter, setSelectedFilter] = useState('normal');

  const activeFilter = FILTERS.find(f => f.key === selectedFilter) ?? FILTERS[0];
  const currentUri = clips[currentIndex];

  if (!clips.length) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Aucune vidéo sélectionnée.</Text>
        <TouchableOpacity
          style={styles.errorBtn}
          onPress={() => navigation.navigate('Home')}>
          <Text style={styles.errorBtnText}>Retour à l'accueil</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Échange deux clips dans la liste ──
  const moveClip = (index, direction) => {
    const dest = index + direction;
    if (dest < 0 || dest >= clips.length) return;
    const updated = [...clips];
    [updated[index], updated[dest]] = [updated[dest], updated[index]];
    setClips(updated);
    if (currentIndex === index) setCurrentIndex(dest);
    else if (currentIndex === dest) setCurrentIndex(index);
  };

  // ── Navigue vers l'écran de sauvegarde ──
  const goToSave = () => {
    navigation.navigate('Save', {
      videoUris: clips,
      trimStart,
      trimEnd,
      filterKey: activeFilter.key,
      filterLabel: activeFilter.label,
      filterFfmpeg: activeFilter.ffmpegExpr,
    });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}>

        {/* ── Lecteur vidéo avec overlay filtre ── */}
        <View style={styles.videoWrapper}>
          <Video
            source={{ uri: currentUri }}
            style={styles.video}
            controls
            resizeMode="contain"
            paused
          />
          {/* Superposition de couleur pour simuler le filtre */}
          {activeFilter.overlay !== 'transparent' && (
            <View
              style={[
                StyleSheet.absoluteFillObject,
                { backgroundColor: activeFilter.overlay },
              ]}
              pointerEvents="none"
            />
          )}
        </View>

        <Text style={styles.filterActiveLabel}>
          Filtre actif : <Text style={styles.filterActiveName}>{activeFilter.label}</Text>
        </Text>

        {/* ── Carrousel de filtres ── */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionLabel}>FILTRES</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {FILTERS.map(f => (
              <FilterChip
                key={f.key}
                filter={f}
                isActive={selectedFilter === f.key}
                onPress={setSelectedFilter}
              />
            ))}
          </ScrollView>
        </View>

        {/* ── Liste des clips (montage multi-vidéo) ── */}
        {clips.length > 1 && (
          <View style={styles.clipsSection}>
            <Text style={styles.sectionLabel}>ORDRE DES CLIPS</Text>
            {clips.map((_, i) => (
              <ClipRow
                key={i}
                clip={clips[i]}
                index={i}
                total={clips.length}
                onMove={moveClip}
                onSelect={setCurrentIndex}
                isActive={currentIndex === i}
              />
            ))}
          </View>
        )}

        {/* ── Infos de découpage si appliqué ── */}
        {trimStart !== undefined && trimEnd !== undefined && (
          <View style={styles.trimInfo}>
            <Text style={styles.trimLabel}>✂️ Découpage</Text>
            <Text style={styles.trimValue}>
              {trimStart?.toFixed(1)}s → {trimEnd?.toFixed(1)}s
            </Text>
          </View>
        )}
      </ScrollView>

      {/* ── Barre d'action fixe en bas ── */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={goToSave}
          activeOpacity={0.85}>
          <Text style={styles.saveBtnText}>💾  Suivant — Sauvegarder</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACING.md, paddingBottom: 100 },

  videoWrapper: {
    width: '100%',
    height: 220,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.bgCard,
    marginBottom: SPACING.sm,
  },
  video: { width: '100%', height: '100%' },

  filterActiveLabel: {
    color: COLORS.textSecondary,
    fontSize: FONTS.small,
    marginBottom: SPACING.md,
  },
  filterActiveName: { color: COLORS.textPrimary, fontWeight: '700' },

  sectionLabel: {
    fontSize: FONTS.tiny,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 1.5,
    marginBottom: SPACING.sm,
  },

  filterSection: { marginBottom: SPACING.lg },
  chip: {
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  chipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '18',
  },
  chipIcon: { fontSize: 22, marginBottom: 4 },
  chipLabel: { color: COLORS.textSecondary, fontSize: FONTS.tiny },
  chipLabelActive: { color: COLORS.primary, fontWeight: '700' },

  clipsSection: { marginBottom: SPACING.lg },
  clipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  clipRowActive: { borderColor: COLORS.primary },
  clipIndex: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  clipIndexText: { color: COLORS.textPrimary, fontWeight: '700' },
  clipPath: { flex: 1, color: COLORS.textSecondary, fontSize: FONTS.small },
  clipMoveGroup: { flexDirection: 'row', gap: 6 },
  moveBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveBtnDisabled: { opacity: 0.3 },
  moveBtnText: { color: COLORS.textPrimary, fontWeight: '700' },

  trimInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  trimLabel: { color: COLORS.textSecondary, fontSize: FONTS.small },
  trimValue: { color: COLORS.textPrimary, fontWeight: '700', fontSize: FONTS.small },

  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: SPACING.md,
    backgroundColor: COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 16,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: FONTS.body },

  errorContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  errorText: { color: COLORS.error, fontSize: FONTS.body, marginBottom: SPACING.lg },
  errorBtn: {
    backgroundColor: COLORS.bgInput,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
  },
  errorBtnText: { color: COLORS.textPrimary },
});

export default EditorScreen;
