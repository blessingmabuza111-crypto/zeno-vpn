export const Zeno = {
  bg: "#071117",
  bgDeep: "#04090D",
  panel: "#0D1B22",
  panelRaised: "#12242D",
  line: "#20353E",
  text: "#F1F7F2",
  muted: "#8EA3A8",
  green: "#B9FF5A",
  greenDim: "#79B63B",
  cyan: "#54F3E3",
  amber: "#FFCC66",
  coral: "#FF6B6B",
  white: "#FFFFFF",
};

export const mono = "monospace";

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatCountdown(expiry: string | null) {
  if (!expiry) return "NO TRIAL";
  const remaining = new Date(expiry).getTime() - Date.now();
  if (remaining <= 0) return "EXPIRED";
  const hours = Math.floor(remaining / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}D ${hours % 24}H LEFT`;
  return `${hours}H ${Math.floor((remaining % 3_600_000) / 60_000)}M LEFT`;
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}
