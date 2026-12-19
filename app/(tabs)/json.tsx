import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput } from "react-native";

import { ActionButton, Eyebrow, SectionTitle, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { useZeno } from "@/lib/zeno/provider";
import { Zeno } from "@/lib/zeno/theme";

export default function JsonScreen() {
  const { connected, activeTrial, redeemCode, toggleConnection } = useZeno();
  const [json, setJson] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function importProfile() {
    const source = json.trim();
    if (!source) {
      setNotice("Paste a panel-issued JSON trial profile first.");
      return;
    }
    setBusy(true);
    const code = source.startsWith("{") ? `ZENO-TRIAL-${source}` : source;
    const result = await redeemCode(code);
    setNotice(result.message);
    setBusy(false);
    if (result.ok) setJson("");
  }

  return (
    <ZenoScreen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <SectionTitle kicker="JSON / 02" title="Import a JSON profile" detail="Panel-issued VLESS or Trojan JSON is converted to a native outbound only after live entitlement validation." />
        <ZenoCard style={styles.card}>
          <Eyebrow>PROFILE JSON</Eyebrow>
          <TextInput
            value={json}
            onChangeText={setJson}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Paste the ZENO trial JSON here"
            placeholderTextColor={Zeno.muted}
            style={styles.input}
          />
          <ActionButton label="Validate and import" icon="code-download-outline" loading={busy} onPress={() => void importProfile()} />
          {notice ? <Text style={[styles.notice, notice.startsWith("Rejected") && styles.error]}>{notice}</Text> : null}
        </ZenoCard>
        <ZenoCard style={styles.card}>
          <Eyebrow>REAL TUNNEL</Eyebrow>
          <Text style={styles.state}>{connected ? "CONNECTED" : activeTrial ? "READY TO CONNECT" : "NO PROFILE LOADED"}</Text>
          <Text style={styles.copy}>A Connection Key appears only after Android establishes the real tunnel and passes its health check.</Text>
          {activeTrial ? <ActionButton label={connected ? "Disconnect" : "Connect"} icon={connected ? "power" : "flash-outline"} variant={connected ? "danger" : "primary"} onPress={() => void toggleConnection()} /> : null}
        </ZenoCard>
        <Text style={styles.footer}>ZENO VPN 1.0.0</Text>
      </KeyboardAvoidingView>
    </ZenoScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  input: { backgroundColor: Zeno.panel, color: Zeno.cyan, minHeight: 190, borderRadius: 12, borderWidth: 1, borderColor: Zeno.line, padding: 14, fontFamily: "monospace", fontSize: 12, textAlignVertical: "top" },
  notice: { color: Zeno.green, fontSize: 12, lineHeight: 17 },
  error: { color: Zeno.coral },
  state: { color: Zeno.text, fontSize: 20, fontWeight: "900", marginTop: 4 },
  copy: { color: Zeno.muted, lineHeight: 19, fontSize: 13 },
  footer: { color: Zeno.muted, fontSize: 10, letterSpacing: 1.1, textAlign: "center", marginTop: 8 },
});
