import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton, Eyebrow, MonoText, StatusPill, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { getTrialSummary, useZeno } from "@/lib/zeno/provider";
import { formatCountdown, Zeno } from "@/lib/zeno/theme";

export default function HomeScreen() {
  const { activeTrial, connected, connecting, connectionKey, deviceId, lastError, redeemCode, toggleConnection } = useZeno();
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function redeem() {
    setLoading(true);
    const result = await redeemCode(code);
    setMessage(result.message);
    setLoading(false);
    if (result.ok) {
      setCode("");
      setRedeemOpen(false);
    }
  }

  return (
    <ZenoScreen>
      <View style={styles.topbar}>
        <View>
          <Text style={styles.brand}>ZENO<Text style={{ color: Zeno.green }}>.</Text></Text>
          <Eyebrow>ZENO VPN / 01</Eyebrow>
        </View>
        <StatusPill label={connected ? "TUNNEL LIVE" : "STANDBY"} tone={connected ? "green" : "muted"} />
      </View>

      <View style={styles.heroIntro}>
        <Eyebrow>CONTROL YOUR ROUTE</Eyebrow>
        <Text style={styles.heroTitle}>Ready to connect.<Text style={{ color: Zeno.green }}> Route with control.</Text></Text>
        <Text style={styles.heroCopy}>Private local trial control with honest connection reporting.</Text>
      </View>

      <ZenoCard style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <View>
            <Eyebrow>CONNECTION STATUS</Eyebrow>
            <Text style={styles.statusText}>{connected ? "CONNECTED" : connecting ? "CONNECTING" : "DISCONNECTED"}</Text>
          </View>
          <Ionicons name={connected ? "radio" : "radio-outline"} size={22} color={connected ? Zeno.green : Zeno.muted} />
        </View>
        <View style={styles.signalTrack}><View style={[styles.signalFill, { width: connected ? "100%" : "22%" }]} /></View>
        <View style={styles.telemetryRow}>
          <View><Eyebrow>SERVER</Eyebrow><MonoText>{activeTrial?.primary.target ?? "NOT LOADED"}</MonoText></View>
          <View><Eyebrow>TRIAL</Eyebrow><MonoText>{activeTrial ? formatCountdown(activeTrial.expiry) : "NO TRIAL"}</MonoText></View>
        </View>
      </ZenoCard>

      {connectionKey ? <ZenoCard style={styles.keyBanner}><Eyebrow>CONNECTION KEY</Eyebrow><MonoText>{connectionKey}</MonoText></ZenoCard> : null}

      <View style={styles.connectWrap}>
        <View style={[styles.orbit, styles.orbitOuter]} />
        <View style={[styles.orbit, styles.orbitInner]} />
        <Pressable disabled={connecting} onPress={() => void toggleConnection()} style={({ pressed }) => [styles.connectButton, connected && styles.connectButtonLive, connecting && styles.connectButtonBusy, pressed && styles.connectPressed]}>
          <Ionicons name={connected ? "power" : connecting ? "sync" : "flash"} size={28} color={connected ? Zeno.bgDeep : Zeno.green} />
          <Text style={[styles.connectLabel, connected && { color: Zeno.bgDeep }]}>{connected ? "DISCONNECT" : connecting ? "CONNECTING" : "CONNECT"}</Text>
          <Text style={[styles.connectHint, connected && { color: `${Zeno.bgDeep}AA` }]}>{activeTrial ? (connecting ? "CHECKING REAL TUNNEL" : "TAP TO TOGGLE") : "TRIAL REQUIRED"}</Text>
        </Pressable>
      </View>

      {lastError ? <View style={styles.errorBox}><Ionicons name="alert-circle" color={Zeno.coral} size={18} /><Text style={styles.errorText}>{lastError}</Text></View> : null}
      {message ? <View style={styles.messageBox}><Ionicons name="checkmark-circle" color={Zeno.green} size={18} /><Text style={styles.messageText}>{message}</Text></View> : null}

      <ActionButton label="Redeem trial code" icon="key-outline" variant="secondary" onPress={() => { setMessage(""); setRedeemOpen(true); }} />

      <View style={styles.metricsGrid}>
        <ZenoCard style={styles.metric}><Eyebrow>LIVE SPEED</Eyebrow><Text style={styles.metricValue}>{connected ? "--" : "0.0"}</Text><MonoText>{connected ? "MB/s" : "MB/s"}</MonoText></ZenoCard>
        <ZenoCard style={styles.metric}><Eyebrow>TRIAL STATE</Eyebrow><Text style={styles.metricValueSmall}>{getTrialSummary(activeTrial)}</Text><MonoText>{deviceId.slice(0, 15) || "ZENO-LOADING"}</MonoText></ZenoCard>
      </View>

      <View style={styles.footer}><Text style={styles.footerText}>ZENO VPN 1.0.0</Text><Text style={styles.footerMeta}>LOCAL / OFFLINE</Text></View>

      <Modal visible={redeemOpen} animationType="slide" transparent onRequestClose={() => setRedeemOpen(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalCard}>
          <View style={styles.modalHeader}><View><Eyebrow>LOCAL IMPORT</Eyebrow><Text style={styles.modalTitle}>Redeem trial</Text></View><Pressable onPress={() => setRedeemOpen(false)}><Ionicons name="close" size={24} color={Zeno.muted} /></Pressable></View>
          <Text style={styles.modalCopy}>Paste a ZENO-TRIAL code in JSON or legacy encoded format. Paid trials are locked to the exact Device ID shown in Settings.</Text>
          <TextInput autoCapitalize="characters" multiline value={code} onChangeText={setCode} placeholder="ZENO-TRIAL-..." placeholderTextColor={Zeno.muted} style={styles.codeInput} />
          <ActionButton label="Validate and load" icon="shield-checkmark-outline" loading={loading} onPress={() => void redeem()} />
          {message ? <Text style={styles.modalError}>{message}</Text> : null}
        </View></View>
      </Modal>
    </ZenoScreen>
  );
}

const styles = StyleSheet.create({
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  brand: { color: Zeno.text, fontSize: 27, fontWeight: "900", letterSpacing: 2.5 },
  heroIntro: { marginBottom: 6 },
  heroTitle: { color: Zeno.text, fontSize: 34, lineHeight: 38, fontWeight: "900", letterSpacing: -1.2, marginTop: 4 },
  heroCopy: { color: Zeno.muted, fontSize: 13, lineHeight: 20, maxWidth: 300, marginTop: 8 },
  statusCard: { marginTop: 6 },
  statusHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusText: { color: Zeno.text, fontSize: 20, fontWeight: "900", letterSpacing: 0.5, marginTop: 4 },
  signalTrack: { height: 5, borderRadius: 5, backgroundColor: Zeno.line, overflow: "hidden", marginTop: 16 },
  signalFill: { height: "100%", borderRadius: 5, backgroundColor: Zeno.green },
  telemetryRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 16 },
  keyBanner: { marginTop: 10, borderColor: `${Zeno.green}88`, backgroundColor: `${Zeno.green}10` },
  connectWrap: { height: 210, alignItems: "center", justifyContent: "center", position: "relative" },
  orbit: { position: "absolute", borderRadius: 999, borderWidth: 1, borderColor: `${Zeno.green}36` },
  orbitOuter: { width: 188, height: 188 }, orbitInner: { width: 164, height: 164, borderColor: `${Zeno.cyan}22` },
  connectButton: { width: 138, height: 138, borderRadius: 999, backgroundColor: Zeno.panelRaised, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: Zeno.green, shadowColor: Zeno.green, shadowOpacity: 0.2, shadowRadius: 18, elevation: 8 },
  connectButtonLive: { backgroundColor: Zeno.green, borderColor: Zeno.green },
  connectButtonBusy: { opacity: 0.72 },
  connectPressed: { transform: [{ scale: 0.96 }], opacity: 0.86 },
  connectLabel: { color: Zeno.green, fontWeight: "900", fontSize: 13, letterSpacing: 1.2, marginTop: 7 },
  connectHint: { color: Zeno.muted, fontSize: 9, letterSpacing: 0.8, marginTop: 4 },
  errorBox: { flexDirection: "row", gap: 9, alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: `${Zeno.coral}55`, backgroundColor: `${Zeno.coral}12` },
  errorText: { flex: 1, color: Zeno.coral, fontSize: 12, lineHeight: 17 },
  messageBox: { flexDirection: "row", gap: 9, alignItems: "center", padding: 12, borderRadius: 12, borderWidth: 1, borderColor: `${Zeno.green}55`, backgroundColor: `${Zeno.green}10` },
  messageText: { flex: 1, color: Zeno.green, fontSize: 12, lineHeight: 17 },
  metricsGrid: { flexDirection: "row", gap: 12 },
  metric: { flex: 1, minHeight: 98, justifyContent: "space-between" },
  metricValue: { color: Zeno.text, fontSize: 28, fontWeight: "800", marginTop: 8 },
  metricValueSmall: { color: Zeno.text, fontSize: 13, lineHeight: 17, fontWeight: "800", marginTop: 8, minHeight: 34 },
  footer: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingVertical: 8 },
  footerText: { color: Zeno.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.1 },
  footerMeta: { color: `${Zeno.muted}99`, fontSize: 9, fontFamily: "monospace" },
  modalBackdrop: { flex: 1, backgroundColor: "#000000AA", justifyContent: "flex-end" },
  modalCard: { backgroundColor: Zeno.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 14, borderTopWidth: 1, borderColor: Zeno.line },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  modalTitle: { color: Zeno.text, fontSize: 25, fontWeight: "900", marginTop: 4 },
  modalCopy: { color: Zeno.muted, lineHeight: 19, fontSize: 13 },
  codeInput: { backgroundColor: Zeno.panel, color: Zeno.cyan, minHeight: 112, borderRadius: 12, borderWidth: 1, borderColor: Zeno.line, padding: 14, fontFamily: "monospace", fontSize: 12, textAlignVertical: "top" },
  modalError: { color: Zeno.coral, fontSize: 12 },
});
