// ============================================================
//  ÉCRAN GALERIE — GalleryScreen
//
//  Affiche les vidéos sauvegardées dans Supabase.
//  Si l'utilisateur n'est pas connecté ou en cas d'erreur,
//  un message clair est affiché.
//
//  Fonctionnalités :
//  - Liste des vidéos avec date et filtre appliqué
//  - Lecture inline d'une vidéo
//  - Suppression (Storage + table BDD)
//  - Bouton FAB pour retourner à l'accueil
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Video from 'react-native-video';
import { supabase } from '../services/supabase';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme';

// ─── Un élément de la liste ───────────────────────────────────
const VideoCard = ({ item, isPlaying, onPlayToggle, onDelete }) => (
  <View style={styles.card}>
    {/* ── Zone de lecture ── */}
    {isPlaying ? (
      <Video
        source={{ uri: item.url }}
        style={styles.video}
        controls
        resizeMode="contain"
      />
    ) : (
      <TouchableOpacity
        style={styles.thumb}
        onPress={onPlayToggle}
        activeOpacity={0.85}>
        <View style={styles.playCircle}>
          <Text style={styles.playIcon}>▶</Text>
        </View>
        <Text style={styles.thumbHint}>Appuie pour lire</Text>
      </TouchableOpacity>
    )}

    {/* ── Infos ── */}
    <View style={styles.cardInfo}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.cardMeta}>
          {new Date(item.created_at).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          })}
          {item.filter && item.filter !== 'Normal'
            ? `  ·  ${item.filter}`
            : ''}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={onDelete}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.deleteBtnText}>🗑️</Text>
      </TouchableOpacity>
    </View>
  </View>
);

// ─── Écran principal ──────────────────────────────────────────
const GalleryScreen = ({ navigation }) => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [playingId, setPlayingId] = useState(null);
  const [error, setError] = useState(null);

  const fetchVideos = useCallback(async () => {
    setError(null);
    try {
      const { data: ud } = await supabase.auth.getUser();
      if (!ud?.user) {
        // Pas de session → on affiche quand même un message utile
        setError('non_auth');
        setVideos([]);
        return;
      }
      const { data, error: fetchErr } = await supabase
        .from('videos')
        .select('*')
        .eq('user_id', ud.user.id)
        .order('created_at', { ascending: false });

      if (fetchErr) throw fetchErr;
      setVideos(data ?? []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchVideos();
  };

  const handleDelete = (video) => {
    Alert.alert(
      'Supprimer la vidéo',
      `Supprimer "${video.name}" définitivement ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              // Extraire le chemin du fichier depuis l'URL Supabase
              const path = video.url.split('/storage/v1/object/public/videos/')[1];
              if (path) {
                await supabase.storage.from('videos').remove([path]);
              }
              await supabase.from('videos').delete().eq('id', video.id);
              setVideos(v => v.filter(x => x.id !== video.id));
            } catch (e) {
              Alert.alert('Erreur', 'Impossible de supprimer : ' + e.message);
            }
          },
        },
      ],
    );
  };

  useEffect(() => { fetchVideos(); }, [fetchVideos]);

  // ── États de chargement / erreur ──
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadText}>Chargement de la galerie…</Text>
      </View>
    );
  }

  if (error === 'non_auth') {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 48 }}>🔒</Text>
        <Text style={styles.emptyTitle}>Non connecté</Text>
        <Text style={styles.emptyDesc}>
          Configure tes clés Supabase dans{'\n'}
          src/services/supabase.js pour accéder à la galerie cloud.
        </Text>
        <TouchableOpacity style={styles.fabHome} onPress={() => navigation.navigate('Home')}>
          <Text style={styles.fabText}>🏠 Accueil</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 48 }}>⚠️</Text>
        <Text style={styles.emptyTitle}>Erreur de connexion</Text>
        <Text style={styles.emptyDesc}>{error}</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={fetchVideos}>
          <Text style={styles.refreshBtnText}>🔄 Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (videos.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: 56 }}>🎬</Text>
        <Text style={styles.emptyTitle}>Aucune vidéo pour l'instant</Text>
        <Text style={styles.emptyDesc}>
          Importe et édite une vidéo, puis sauvegarde-la dans le cloud.
        </Text>
        <TouchableOpacity
          style={styles.importBtn}
          onPress={() => navigation.navigate('Home')}>
          <Text style={styles.importBtnText}>+ Importer une vidéo</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlatList
        data={videos}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => (
          <VideoCard
            item={item}
            isPlaying={playingId === item.id}
            onPlayToggle={() =>
              setPlayingId(id => (id === item.id ? null : item.id))
            }
            onDelete={() => handleDelete(item)}
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      />

      {/* ── Bouton flottant ── */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Home')}
        activeOpacity={0.85}>
        <Text style={styles.fabText}>＋</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  loadText: { color: COLORS.textSecondary, marginTop: SPACING.sm },

  list: { padding: SPACING.md, paddingBottom: 80 },

  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  video: { width: '100%', height: 200 },
  thumb: {
    width: '100%',
    height: 200,
    backgroundColor: COLORS.bgInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary + 'CC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  playIcon: { color: '#fff', fontSize: 20 },
  thumbHint: { color: COLORS.textMuted, fontSize: FONTS.tiny },

  cardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm + 2,
    gap: SPACING.sm,
  },
  cardName: { color: COLORS.textPrimary, fontWeight: '600', fontSize: FONTS.body },
  cardMeta: { color: COLORS.textMuted, fontSize: FONTS.tiny, marginTop: 2 },
  deleteBtn: {
    padding: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bgInput,
  },
  deleteBtnText: { fontSize: 18 },

  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: FONTS.body,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDesc: {
    color: COLORS.textMuted,
    fontSize: FONTS.small,
    textAlign: 'center',
    lineHeight: 20,
  },
  importBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    marginTop: SPACING.md,
  },
  importBtnText: { color: '#fff', fontWeight: '700', fontSize: FONTS.body },

  refreshBtn: {
    backgroundColor: COLORS.bgInput,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: SPACING.xl,
    marginTop: SPACING.md,
  },
  refreshBtnText: { color: COLORS.textSecondary, fontWeight: '600' },

  fab: {
    position: 'absolute',
    bottom: 28,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  fabText: { color: '#fff', fontSize: 26, fontWeight: '700' },

  fabHome: {
    backgroundColor: COLORS.bgInput,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.md,
  },
});

export default GalleryScreen;
