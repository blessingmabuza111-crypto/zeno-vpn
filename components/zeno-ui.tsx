import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type TextProps, type ViewProps } from "react-native";

import { Zeno, mono } from "@/lib/zeno/theme";

export function ZenoCard({ children, style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props}>{children}</View>;
}

export function Eyebrow({ children, style, ...props }: TextProps) {
  return <Text style={[styles.eyebrow, style]} {...props}>{children}</Text>;
}

export function MonoText({ children, style, ...props }: TextProps) {
  return <Text style={[styles.mono, style]} {...props}>{children}</Text>;
}

export function SectionTitle({ kicker, title, detail }: { kicker: string; title: string; detail?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <View style={styles.signalLine} />
      <View style={{ flex: 1 }}>
        <Eyebrow>{kicker}</Eyebrow>
        <Text style={styles.sectionHeading}>{title}</Text>
        {detail ? <Text style={styles.muted}>{detail}</Text> : null}
      </View>
    </View>
  );
}

type ActionButtonProps = Omit<PressableProps, "style"> & { label: string; icon?: keyof typeof Ionicons.glyphMap; variant?: "primary" | "secondary" | "danger" | "ghost"; loading?: boolean; style?: any };

export function ActionButton({ label, onPress, icon, variant = "primary", loading = false, disabled = false, style, ...props }: ActionButtonProps) {
  const color = variant === "primary" ? Zeno.bgDeep : variant === "danger" ? Zeno.coral : variant === "secondary" ? Zeno.cyan : Zeno.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, styles[`button_${variant}`], pressed && styles.pressed, (disabled || loading) && styles.disabled, style]}
      {...props}
    >
      {loading ? <ActivityIndicator color={color} size="small" /> : icon ? <Ionicons name={icon} color={color} size={16} /> : null}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({ value, onChange, label, detail }: { value: boolean; onChange: () => void; label: string; detail?: string }) {
  return (
    <Pressable onPress={onChange} style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {detail ? <Text style={styles.muted}>{detail}</Text> : null}
      </View>
      <View style={[styles.toggle, value && styles.toggleOn]}><View style={[styles.toggleKnob, value && styles.toggleKnobOn]} /></View>
    </Pressable>
  );
}

export function StatusPill({ label, tone = "muted" }: { label: string; tone?: "green" | "cyan" | "amber" | "coral" | "muted" }) {
  const color = { green: Zeno.green, cyan: Zeno.cyan, amber: Zeno.amber, coral: Zeno.coral, muted: Zeno.muted }[tone];
  return <View style={[styles.pill, { borderColor: `${color}55`, backgroundColor: `${color}12` }]}><View style={[styles.dot, { backgroundColor: color }]} /><Text style={[styles.pillText, { color }]}>{label}</Text></View>;
}

export function Divider() { return <View style={styles.divider} />; }

const styles = StyleSheet.create({
  card: { backgroundColor: Zeno.panel, borderRadius: 18, borderWidth: 1, borderColor: Zeno.line, padding: 16 },
  eyebrow: { color: Zeno.muted, fontSize: 10, letterSpacing: 1.6, fontWeight: "700", textTransform: "uppercase" },
  mono: { color: Zeno.cyan, fontFamily: mono, fontSize: 12 },
  muted: { color: Zeno.muted, fontSize: 12, lineHeight: 18 },
  sectionTitle: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 16 },
  signalLine: { width: 3, height: 40, borderRadius: 4, backgroundColor: Zeno.green, shadowColor: Zeno.green, shadowOpacity: 0.8, shadowRadius: 8 },
  sectionHeading: { color: Zeno.text, fontSize: 25, lineHeight: 30, fontWeight: "800", letterSpacing: -0.5, marginTop: 3 },
  button: { minHeight: 46, borderRadius: 12, paddingHorizontal: 16, gap: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1 },
  button_primary: { backgroundColor: Zeno.green, borderColor: Zeno.green },
  button_secondary: { backgroundColor: "transparent", borderColor: `${Zeno.cyan}88` },
  button_danger: { backgroundColor: "transparent", borderColor: `${Zeno.coral}88` },
  button_ghost: { backgroundColor: "transparent", borderColor: Zeno.line },
  buttonText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.4 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: `${Zeno.line}99` },
  toggleLabel: { color: Zeno.text, fontWeight: "700", fontSize: 14, marginBottom: 3 },
  toggle: { width: 48, height: 28, borderRadius: 20, padding: 3, justifyContent: "center", backgroundColor: Zeno.line },
  toggleOn: { backgroundColor: Zeno.greenDim },
  toggleKnob: { height: 22, width: 22, borderRadius: 12, backgroundColor: Zeno.muted },
  toggleKnobOn: { backgroundColor: Zeno.bgDeep, alignSelf: "flex-end" },
  pill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 5 },
  dot: { width: 6, height: 6, borderRadius: 6 },
  pillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  divider: { height: 1, backgroundColor: Zeno.line, marginVertical: 16 },
});
