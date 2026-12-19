import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, StyleSheet } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Zeno } from "@/lib/zeno/theme";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 10 : Math.max(insets.bottom, 8);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Zeno.green,
        tabBarInactiveTintColor: Zeno.muted,
        tabBarButton: HapticTab,
        tabBarLabelStyle: styles.label,
        tabBarStyle: { height: 62 + bottomPadding, paddingTop: 7, paddingBottom: bottomPadding, backgroundColor: Zeno.bg, borderTopColor: Zeno.line, borderTopWidth: 1 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color }) => <IconSymbol size={22} name="house.fill" color={color} /> }} />
      <Tabs.Screen name="usage" options={{ title: "Usage", tabBarIcon: ({ color }) => <IconSymbol size={22} name="paperplane.fill" color={color} /> }} />
      <Tabs.Screen name="json" options={{ title: "JSON", tabBarIcon: ({ color }) => <IconSymbol size={22} name="chevron.left.forwardslash.chevron.right" color={color} /> }} />
      <Tabs.Screen name="market" options={{ title: "Market", tabBarIcon: ({ color }) => <IconSymbol size={22} name="chevron.right" color={color} /> }} />
      <Tabs.Screen name="updates" options={{ title: "Updates", tabBarIcon: ({ color }) => <IconSymbol size={22} name="chevron.left.forwardslash.chevron.right" color={color} /> }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: ({ color }) => <IconSymbol size={22} name="paperplane.fill" color={color} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ label: { fontSize: 10, fontWeight: "700", letterSpacing: 0.2 }, });
