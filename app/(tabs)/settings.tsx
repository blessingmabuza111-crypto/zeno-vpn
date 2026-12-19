import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton, Eyebrow, MonoText, SectionTitle, Toggle, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { useZeno } from "@/lib/zeno/provider";
import { Zeno } from "@/lib/zeno/theme";

export default function SettingsScreen() {
  const { deviceId, settings, toggleSetting, makeComplaint, importRevokeCode } = useZeno();
  const [modal, setModal] = useState<"complaint" | "revoke" | null>(null);
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  async function complaint() {
    if (!text.trim()) { setNotice("Write a complaint before sending it."); return; }
    const result = await makeComplaint(phone, text);
    setNotice(result.message);
    if (result.ok) { setPhone(""); setText(""); setModal(null); }
  }
  async function revoke() {
    const result = await importRevokeCode(code);
    setNotice(result.message);
    if (result.ok) { setCode(""); setModal(null); }
  }
  return (
    <ZenoScreen>
      <SectionTitle kicker="SETTINGS / 05" title="Device & support" detail="Manage this device and contact ZENO support." />
      <ZenoCard>
        <View style={styles.row}><View style={styles.deviceIcon}><Ionicons name="finger-print-outline" color={Zeno.green} size={20} /></View><View style={{ flex: 1 }}><Eyebrow>DEVICE ID</Eyebrow><MonoText style={styles.deviceId}>{deviceId || "ZENO-LOADING"}</MonoText></View><Pressable onPress={() => void Share.share({ message: deviceId, title: "ZENO Device ID" })}><Ionicons name="share-outline" color={Zeno.cyan} size={20} /></Pressable></View>
        <Text style={styles.helper}>Paid trials are accepted only when their embedded Device ID matches this local identity.</Text>
      </ZenoCard>
      <ZenoCard>
        <Eyebrow>TRAFFIC POLICY</Eyebrow>
        <Toggle label="Kill Switch" detail="Block traffic when a verified tunnel drops." value={settings.killSwitch} onChange={() => toggleSetting("killSwitch")} />
        <Toggle label="Split Tunneling" detail="Route selected apps outside the tunnel." value={settings.splitTunneling} onChange={() => toggleSetting("splitTunneling")} />
        <Toggle label="Custom DNS" detail="Use an explicit resolver when a native tunnel is available." value={settings.customDns} onChange={() => toggleSetting("customDns")} />
        <Toggle label="Auto-Reconnect" detail="Retry only after the native service reports a failure." value={settings.autoReconnect} onChange={() => toggleSetting("autoReconnect")} />
      </ZenoCard>
      <View style={styles.actionStack}><ActionButton label="Import revoke code" icon="lock-closed-outline" variant="danger" onPress={() => { setNotice(""); setModal("revoke"); }} /><ActionButton label="Contact support" icon="chatbubble-ellipses-outline" variant="ghost" onPress={() => { setNotice(""); setModal("complaint"); }} /></View>
      <View style={styles.version}><Text style={styles.versionText}>ZENO VPN 1.0.0</Text><Text style={styles.versionMeta}>LIVE PANEL / DEVICE STORAGE</Text></View>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}><View style={styles.backdrop}><View style={styles.modal}><View style={styles.modalHead}><View><Eyebrow>{modal === "complaint" ? "SUPPORT" : "SECURITY"}</Eyebrow><Text style={styles.modalTitle}>{modal === "complaint" ? "Complaint box" : "Revoke instruction"}</Text></View><Pressable onPress={() => setModal(null)}><Ionicons name="close" size={23} color={Zeno.muted} /></Pressable></View>{modal === "complaint" ? <><TextInput value={phone} onChangeText={setPhone} placeholder="Phone number" placeholderTextColor={Zeno.muted} style={styles.input} /><TextInput value={text} onChangeText={setText} multiline placeholder="What went wrong?" placeholderTextColor={Zeno.muted} style={[styles.input, styles.tall]} /><ActionButton label="Send complaint" icon="send-outline" onPress={() => void complaint()} /></> : <><TextInput value={code} onChangeText={setCode} multiline placeholder="ZENO-REVOKE-..." placeholderTextColor={Zeno.muted} style={[styles.input, styles.tall]} /><ActionButton label="Verify and apply" icon="shield-checkmark-outline" variant="danger" onPress={() => void revoke()} /></>}{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View></View></Modal>
    </ZenoScreen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 11 }, deviceIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: `${Zeno.green}14`, alignItems: "center", justifyContent: "center" }, deviceId: { marginTop: 5, fontSize: 13 }, helper: { color: Zeno.muted, lineHeight: 18, fontSize: 12, marginTop: 13 }, note: { flexDirection: "row", gap: 11 }, noteTitle: { color: Zeno.text, fontWeight: "800", fontSize: 14 }, actionStack: { gap: 10 }, version: { alignItems: "center", gap: 5, paddingVertical: 10 }, versionText: { color: Zeno.muted, letterSpacing: 1.2, fontSize: 10, fontWeight: "800" }, versionMeta: { color: `${Zeno.muted}99`, fontSize: 9, fontFamily: "monospace" }, notice: { color: Zeno.green, fontSize: 12, textAlign: "center", lineHeight: 17 }, backdrop: { flex: 1, backgroundColor: "#000000AA", justifyContent: "flex-end" }, modal: { backgroundColor: Zeno.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 13, borderTopWidth: 1, borderColor: Zeno.line }, modalHead: { flexDirection: "row", justifyContent: "space-between" }, modalTitle: { color: Zeno.text, fontSize: 24, fontWeight: "900", marginTop: 4 }, input: { backgroundColor: Zeno.panel, color: Zeno.text, borderWidth: 1, borderColor: Zeno.line, borderRadius: 12, padding: 13, fontSize: 13 }, tall: { minHeight: 110, textAlignVertical: "top" },
});
