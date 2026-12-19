import AsyncStorage from "@react-native-async-storage/async-storage";

export const STORAGE_KEYS = {
  deviceId: "zeno.deviceId",
  activeTrial: "zeno.activeTrial",
  settings: "zeno.settings",
  usage: "zeno.usage",
  updates: "zeno.updates",
  reactions: "zeno.updateReactions",
  operator: "zeno.operator",
} as const;

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}
