import React from "react";
import { ScrollView, StyleSheet, View, type ScrollViewProps, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Zeno } from "@/lib/zeno/theme";

export function ZenoScreen({ children, contentContainerStyle, ...props }: ScrollViewProps & { contentContainerStyle?: ViewStyle }) {
  return (
    <View style={styles.outer}>
      <SafeAreaView edges={["top", "left", "right"]} style={styles.safe}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, contentContainerStyle]} {...props}>
          {children}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: Zeno.bgDeep },
  safe: { flex: 1, backgroundColor: Zeno.bgDeep },
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 28, gap: 14 },
});
