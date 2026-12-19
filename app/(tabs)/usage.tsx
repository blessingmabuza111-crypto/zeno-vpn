import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";

import { ActionButton, Eyebrow, MonoText, SectionTitle, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { useZeno } from "@/lib/zeno/provider";
import { clamp, formatBytes, formatCountdown, Zeno } from "@/lib/zeno/theme";

export default function UsageScreen() {
  const { activeTrial, connected, generateReport } = useZeno();
  const [notice, setNotice] = useState("");
  const used = activeTrial?.usedBytes ?? 0;
  const limit = activeTrial?.dataLimitBytes ?? null;
  const progress = useMemo(() => (limit ? clamp(used / limit) : 0), [limit, used]);
  const left = limit === null ? null : Math.max(limit - used, 0);

  async function exportReport() {
    const report = generateReport();
    if (report === "No trial loaded.") {
      setNotice(report);
      return;
    }
    await Share.share({ message: report, title: "ZENO usage report" });
    setNotice("Report generated. Share it with support for review.");
  }

  return (
    <ZenoScreen>
      <SectionTitle kicker="TELEMETRY / 02" title="Usage ledger" detail="Local counters only. No server-side usage is implied." />
      {!activeTrial ? (
        <ZenoCard style={styles.empty}><Ionicons name="bar-chart-outline" color={Zeno.muted} size={30} /><Text style={styles.emptyTitle}>No active trial</Text><Text style={styles.emptyCopy}>Redeem a signed trial on Home to begin local accounting.</Text></ZenoCard>
      ) : (
        <>
          <ZenoCard>
            <View style={styles.rowBetween}><View><Eyebrow>ACTIVE TRIAL</Eyebrow><Text style={styles.title}>{activeTrial.trialName}</Text><MonoText>{activeTrial.trialId}</MonoText></View><View style={styles.percent}><Text style={styles.percentText}>{limit === null ? "∞" : `${Math.round(progress * 100)}%`}</Text><Eyebrow>USED</Eyebrow></View></View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: limit === null ? "12%" : `${Math.max(progress * 100, 2)}%` }]} /></View>
            <View style={styles.rowBetween}><MonoText>{formatBytes(used)} USED</MonoText><MonoText>{left === null ? "UNLIMITED LEFT" : `${formatBytes(left)} LEFT`}</MonoText></View>
          </ZenoCard>
          <View style={styles.grid}>
            <ZenoCard style={styles.smallCard}><Eyebrow>UPLOAD</Eyebrow><Text style={styles.value}>{formatBytes(activeTrial.uploadBytes)}</Text><Text style={styles.muted}>local counter</Text></ZenoCard>
            <ZenoCard style={styles.smallCard}><Eyebrow>DOWNLOAD</Eyebrow><Text style={styles.value}>{formatBytes(activeTrial.downloadBytes)}</Text><Text style={styles.muted}>local counter</Text></ZenoCard>
          </View>
          <ZenoCard><View style={styles.rowBetween}><View><Eyebrow>EXPIRY</Eyebrow><Text style={styles.expiry}>{formatCountdown(activeTrial.expiry)}</Text></View><View style={styles.expiryIcon}><Ionicons name="time-outline" color={Zeno.amber} size={23} /></View></View><Text style={styles.muted}>{new Date(activeTrial.expiry).toLocaleString()}</Text></ZenoCard>
          <View style={styles.truthBox}><Ionicons name="information-circle-outline" color={Zeno.cyan} size={18} /><Text style={styles.truthText}>Counters advance only from a native VPN service reporting traffic. This build will not invent usage while the tunnel adapter is unavailable.</Text></View>
          <ActionButton label="Generate usage report" icon="share-outline" onPress={() => void exportReport()} />
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          <View style={styles.connectedLine}><View style={[styles.statusDot, { backgroundColor: connected ? Zeno.green : Zeno.muted }]} /><Text style={styles.muted}>{connected ? "Native tunnel reports connected" : "Disconnected · report will say connected=false"}</Text></View>
        </>
      )}
      <Text style={styles.footer}>ZENO VPN 1.0.0</Text>
    </ZenoScreen>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: "center", paddingVertical: 44, gap: 10 }, emptyTitle: { color: Zeno.text, fontSize: 20, fontWeight: "800" }, emptyCopy: { color: Zeno.muted, textAlign: "center", lineHeight: 19, maxWidth: 270 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, title: { color: Zeno.text, fontSize: 18, fontWeight: "800", marginVertical: 5 }, percent: { alignItems: "flex-end" }, percentText: { color: Zeno.green, fontSize: 32, fontWeight: "900" }, progressTrack: { height: 9, backgroundColor: Zeno.line, borderRadius: 8, overflow: "hidden", marginVertical: 20 }, progressFill: { height: "100%", backgroundColor: Zeno.green, borderRadius: 8 }, grid: { flexDirection: "row", gap: 12 }, smallCard: { flex: 1 }, value: { color: Zeno.text, fontSize: 23, fontWeight: "800", marginTop: 10 }, muted: { color: Zeno.muted, fontSize: 11, marginTop: 4 }, expiry: { color: Zeno.amber, fontSize: 24, fontWeight: "900", marginTop: 6 }, expiryIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: `${Zeno.amber}16` }, truthBox: { flexDirection: "row", gap: 9, padding: 13, backgroundColor: `${Zeno.cyan}0D`, borderColor: `${Zeno.cyan}44`, borderWidth: 1, borderRadius: 12 }, truthText: { flex: 1, color: Zeno.cyan, fontSize: 12, lineHeight: 18 }, notice: { color: Zeno.green, fontSize: 12, textAlign: "center" }, connectedLine: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 }, statusDot: { width: 7, height: 7, borderRadius: 7 }, footer: { color: Zeno.muted, fontSize: 10, letterSpacing: 1.1, textAlign: "center", marginTop: 8 },
});
