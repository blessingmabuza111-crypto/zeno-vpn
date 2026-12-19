import { NativeModules, Platform } from "react-native";
import type { ServerProfile, Trial } from "./types";

export type VpnResult = { ok: true; connectionKey?: string | null } | { ok: false; message: string };

type NativeVpn = {
  connect(configJson: string): Promise<VpnResult>;
  disconnect(reason?: string): Promise<void>;
  isConnected(): Promise<boolean>;
  getTrafficStats(): Promise<{ uploadBytes: number; downloadBytes: number }>;
};

const INVALID_CONFIGURATION = "Connection Failed: Invalid Server Configuration";

function getNativeVpn(): NativeVpn | undefined {
  // NativeModules is intentionally resolved only from a user-triggered operation.
  return Platform.OS === "android" ? (NativeModules.ZenoVpn as NativeVpn | undefined) : undefined;
}

function assertProfile(profile: ServerProfile, protocol: Trial["protocol"]): void {
  const { host: target, port } = splitHostPort(profile.target.trim(), profile.port);
  const path = profile.path?.trim() ?? "/";
  if (!target || target.length > 253 || /\s/.test(target) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(INVALID_CONFIGURATION);
  }
  if ((path !== "" && !path.startsWith("/")) || /[\r\n]/.test(path)) throw new Error(INVALID_CONFIGURATION);
  if (protocol === "VLESS" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(profile.uuid?.trim() || "")) {
    throw new Error(INVALID_CONFIGURATION);
  }
  if (protocol === "TROJAN" && !profile.password?.trim()) throw new Error(INVALID_CONFIGURATION);
}

function splitHostPort(value: string, defaultPort: number): { host: string; port: number } {
  const clean = value.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  const ipv6 = clean.match(/^\[([^\]]+)\]:(\d+)$/);
  if (ipv6) return { host: ipv6[1], port: Number(ipv6[2]) };
  const match = clean.match(/^([^:]+):(\d+)$/);
  return match ? { host: match[1], port: Number(match[2]) } : { host: clean, port: defaultPort };
}

function parseProxyPayload(payload: string | undefined, target: string, port: number): Record<string, string> | undefined {
  if (!payload?.trim()) return undefined;
  const expanded = payload.replace(/\[crlf\]/gi, "\r\n").replace(/\[host_port\]/gi, `${target}:${port}`);
  const lines = expanded.split(/\r?\n/).filter(Boolean);
  if (!/^CONNECT\s+\S+\s+HTTP\/1\.[01]$/i.test(lines[0] || "")) throw new Error(INVALID_CONFIGURATION);
  const headers: Record<string, string> = {};
  for (const line of lines.slice(1)) {
    const separator = line.indexOf(":");
    if (separator < 1) throw new Error(INVALID_CONFIGURATION);
    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name) || /[\r\n]/.test(value)) throw new Error(INVALID_CONFIGURATION);
    headers[name] = value;
  }
  return Object.keys(headers).length ? headers : undefined;
}

function mapXrayConfigToSingBox(supplied: any): string | null {
  const outbound = supplied?.outbounds?.find((item: any) => ["vless", "trojan"].includes(item?.protocol));
  if (!outbound) return null;
  const kind = outbound.protocol as "vless" | "trojan";
  const stream = outbound.streamSettings ?? {};
  const ws = stream.wsSettings ?? {};
  const tlsSettings = stream.tlsSettings ?? {};
  const tlsEnabled = stream.security === "tls" || Boolean(tlsSettings.serverName);
  const endpoint = kind === "vless" ? outbound.settings?.vnext?.[0] : outbound.settings?.servers?.[0];
  const user = kind === "vless" ? endpoint?.users?.[0] : endpoint;
  if (!endpoint?.address || !Number.isInteger(Number(endpoint.port)) || !user) return null;
  const proxy: Record<string, any> = {
    type: kind,
    tag: "proxy",
    server: endpoint.address,
    server_port: Number(endpoint.port),
    ...(kind === "vless" ? { uuid: user.id, flow: user.flow || undefined } : { password: user.password }),
  };
  if (tlsEnabled) proxy.tls = { enabled: true, server_name: tlsSettings.serverName || ws.headers?.Host || endpoint.address };
  if (stream.network === "ws") proxy.transport = { type: "ws", path: ws.path || "", ...(ws.headers?.Host ? { headers: { Host: ws.headers.Host } } : {}) };
  if (stream.network === "grpc") proxy.transport = { type: "grpc", service_name: stream.grpcSettings?.serviceName || "" };
  return JSON.stringify({
    log: { level: "warn" },
    dns: { servers: [{ type: "udp", tag: "remote-dns", server: "8.8.8.8", server_port: 53, detour: "proxy" }], final: "remote-dns", strategy: "prefer_ipv4" },
    inbounds: [{ type: "tun", tag: "tun-in", interface_name: "zeno0", address: ["172.19.0.1/30", "fdfe:dcba:9876::1/126"], mtu: 1500, auto_route: true, strict_route: true, stack: "system", sniff: true }],
    outbounds: [proxy, { type: "direct", tag: "direct" }, { type: "block", tag: "block" }, { type: "dns", tag: "dns" }],
    route: { auto_detect_interface: true, final: "proxy", rules: [{ protocol: "dns", outbound: "dns" }] },
  });
}

export function buildSingBoxConfig(trial: Trial, profile: ServerProfile): string {
  if (trial.xrayConfig) {
    const supplied = typeof trial.xrayConfig === "string" ? JSON.parse(trial.xrayConfig) : trial.xrayConfig;
    // sing-box/libbox requires its own schema. A supplied complete sing-box config is
    // passed through; Xray-shaped JSON is retained in the trial but mapped below via profile.
    if ((supplied as any)?.inbounds?.some?.((item: any) => item.type === "tun") && Array.isArray((supplied as any).outbounds)) return JSON.stringify(supplied);
    const mapped = mapXrayConfigToSingBox(supplied);
    if (mapped) return mapped;
  }
  if (trial.protocol === "JSON") throw new Error(INVALID_CONFIGURATION);
  assertProfile(profile, trial.protocol);
  const { host: target, port } = splitHostPort(profile.target.trim(), profile.port);
  const path = profile.path?.trim() ?? "/";
  const sni = profile.sni?.trim() || target;
  const headerHost = profile.headerHost?.trim() || (trial.protocol === "VLESS" ? sni : "");
  if (!sni || /[\r\n]/.test(sni) || /[\r\n]/.test(headerHost)) throw new Error(INVALID_CONFIGURATION);
  const tls = { enabled: true, server_name: sni, insecure: false };
  const transport = { type: "ws", path, ...(headerHost ? { headers: { Host: headerHost } } : {}) };
  const outbound: Record<string, any> = trial.protocol === "VLESS"
    ? { type: "vless", tag: "proxy", server: target, server_port: port, uuid: profile.uuid?.trim(), tls, transport }
    : { type: "trojan", tag: "proxy", server: target, server_port: port, password: profile.password?.trim(), tls, transport };
  const outbounds: Record<string, any>[] = [outbound];
  if (profile.proxy?.trim()) {
    const proxyEndpoint = splitHostPort(profile.proxy.trim(), 8080);
    if (!proxyEndpoint.host || proxyEndpoint.port < 1 || proxyEndpoint.port > 65535) throw new Error(INVALID_CONFIGURATION);
    outbound.detour = "http-proxy";
    const headers = parseProxyPayload(profile.payload, target, port);
    outbounds.push({ type: "http", tag: "http-proxy", server: proxyEndpoint.host, server_port: proxyEndpoint.port, ...(headers ? { headers } : {}) });
  }
  outbounds.push({ type: "direct", tag: "direct" }, { type: "block", tag: "block" }, { type: "dns", tag: "dns" });

  return JSON.stringify({
    log: { level: "warn" },
    dns: {
      servers: [{ type: "udp", tag: "remote-dns", server: "8.8.8.8", server_port: 53, detour: "proxy" }],
      final: "remote-dns",
      strategy: "prefer_ipv4",
    },
    inbounds: [{
      type: "tun",
      tag: "tun-in",
      interface_name: "zeno0",
      address: ["172.19.0.1/30", "fdfe:dcba:9876::1/126"],
      mtu: 1500,
      auto_route: true,
      strict_route: true,
      stack: "system",
      sniff: true,
    }],
    outbounds,
    route: {
      auto_detect_interface: true,
      final: "proxy",
      rules: [{ protocol: "dns", outbound: "dns" }],
    },
  });
}

/** Native loading begins only inside the user-triggered connect call. */
export async function connectRealTunnel(trial: Trial): Promise<VpnResult> {
  const nativeVpn = getNativeVpn();
  if (!nativeVpn) return { ok: false, message: INVALID_CONFIGURATION };
  const profiles = [trial.primary, ...(trial.backup ? [trial.backup] : [])];
  for (const profile of profiles) {
    const config = buildSingBoxConfig(trial, profile);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const result = await nativeVpn.connect(config);
        if (result.ok) return result;
      } catch {
        // The native service fails closed; retry the same real profile once before
        // moving to the signed backup profile.
      }
      await nativeVpn.disconnect("Disconnected").catch(() => undefined);
    }
  }
  return { ok: false, message: INVALID_CONFIGURATION };
}

export async function disconnectRealTunnel(reason = "Disconnected"): Promise<void> {
  const nativeVpn = getNativeVpn();
  if (nativeVpn) await nativeVpn.disconnect(reason);
}

export async function isNativeTunnelConnected(): Promise<boolean> {
  const nativeVpn = getNativeVpn();
  if (!nativeVpn) return false;
  try { return await nativeVpn.isConnected(); } catch { return false; }
}

export async function getNativeTrafficStats(): Promise<{ uploadBytes: number; downloadBytes: number }> {
  const nativeVpn = getNativeVpn();
  if (!nativeVpn) return { uploadBytes: 0, downloadBytes: 0 };
  try { return await nativeVpn.getTrafficStats(); }
  catch { return { uploadBytes: 0, downloadBytes: 0 }; }
}
