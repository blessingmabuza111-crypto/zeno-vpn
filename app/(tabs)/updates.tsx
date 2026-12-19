import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import React, { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Eyebrow, SectionTitle, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { useZeno } from "@/lib/zeno/provider";
import { Zeno } from "@/lib/zeno/theme";

const REACTIONS = ["👍", "❤️", "🎉"];

export default function UpdatesScreen() {
  const { updates, reactions, reactToUpdate, refreshUpdates } = useZeno();
  useFocusEffect(useCallback(() => { void refreshUpdates(); }, [refreshUpdates]));
  return (
    <ZenoScreen>
      <SectionTitle kicker="UPDATES / 04" title="Update feed" detail="Announcements refresh automatically. Reactions are saved on this device." />
      {updates.length === 0 ? <ZenoCard style={styles.empty}><Ionicons name="radio-outline" color={Zeno.muted} size={30} /><Text style={styles.emptyTitle}>No announcements yet</Text><Text style={styles.emptyCopy}>Updates appear here when available. Your last loaded feed remains available offline.</Text></ZenoCard> : updates.map((update) => (
        <ZenoCard key={update.id}>
          <View style={styles.row}><View style={styles.icon}><Ionicons name="megaphone-outline" color={Zeno.cyan} size={18} /></View><View style={{ flex: 1 }}><Eyebrow>{new Date(update.timestamp).toLocaleDateString()}</Eyebrow><Text style={styles.title}>{update.title}</Text></View></View>
          <Text style={styles.body}>{update.body}</Text>
          <View style={styles.reactions}>{REACTIONS.map((emoji) => <Pressable accessibilityRole="button" accessibilityLabel={`React ${emoji}`} key={emoji} onPress={() => reactToUpdate(update.id, emoji)} style={[styles.reaction, reactions[update.id] === emoji && styles.selected]}><Text style={styles.emoji}>{emoji}</Text></Pressable>)}</View>
        </ZenoCard>
      ))}
      <Text style={styles.footer}>Z.S VPN 1.0.0</Text>
    </ZenoScreen>
  );
}

const styles = StyleSheet.create({ empty: { alignItems: "center", paddingVertical: 44, gap: 10 }, emptyTitle: { color: Zeno.text, fontSize: 19, fontWeight: "800" }, emptyCopy: { color: Zeno.muted, lineHeight: 19, maxWidth: 280, textAlign: "center" }, row: { flexDirection: "row", alignItems: "center", gap: 10 }, icon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: `${Zeno.cyan}12` }, title: { color: Zeno.text, fontSize: 17, fontWeight: "800", marginTop: 5 }, body: { color: Zeno.muted, lineHeight: 19, fontSize: 13, marginTop: 14 }, reactions: { flexDirection: "row", gap: 8, marginTop: 16 }, reaction: { minWidth: 43, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: Zeno.line, backgroundColor: Zeno.bg }, selected: { borderColor: Zeno.green, backgroundColor: `${Zeno.green}22` }, emoji: { fontSize: 17 }, footer: { color: Zeno.muted, fontSize: 10, letterSpacing: 1.1, textAlign: "center", marginTop: 8 } });
