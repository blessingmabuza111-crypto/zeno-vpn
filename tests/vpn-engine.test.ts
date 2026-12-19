import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ NativeModules: {}, Platform: { OS: "web" } }));
import { buildSingBoxConfig } from "../lib/zeno/vpn-engine";

const baseTrial = {
  trialId: "TR-TEST",
  trialName: "Test",
  trialType: "FREE" as const,
  deviceLocked: false,
  deviceId: "ANY",
  expiry: "2099-01-01T00:00:00.000Z",
  protocol: "VLESS" as const,
  primary: { target: "edge.example.com", port: 443 },
  dataLimitBytes: null,
  status: "ACTIVE" as const,
  importedAt: "2026-01-01T00:00:00.000Z",
  usedBytes: 0,
  uploadBytes: 0,
  downloadBytes: 0,
};

describe("sing-box profile builder", () => {
  it("builds a VLESS WebSocket TLS outbound", () => {
    const config = JSON.parse(buildSingBoxConfig({ ...baseTrial, protocol: "VLESS" }, {
      target: "edge.example.com",
      port: 443,
      uuid: "123e4567-e89b-12d3-a456-426614174000",
      sni: "cdn.example.com",
      path: "/vless",
      headerHost: "cdn.example.com",
    }));
    expect(config.outbounds[0]).toMatchObject({ type: "vless", server: "edge.example.com", server_port: 443 });
    expect(config.outbounds[0].tls).toMatchObject({ enabled: true, server_name: "cdn.example.com", insecure: false });
    expect(config.outbounds[0].transport).toEqual({ type: "ws", path: "/vless", headers: { Host: "cdn.example.com" } });
  });

  it("builds a Trojan WebSocket TLS outbound", () => {
    const config = JSON.parse(buildSingBoxConfig({ ...baseTrial, protocol: "TROJAN" }, {
      target: "trojan.example.com",
      port: 8443,
      password: "secret",
      sni: "trojan.example.com",
      path: "/trojan",
    }));
    expect(config.outbounds[0]).toMatchObject({ type: "trojan", server: "trojan.example.com", server_port: 8443, password: "secret" });
    expect(config.outbounds[0].transport.type).toBe("ws");
    expect(config.outbounds[0].tls.enabled).toBe(true);
  });

  it("handles an empty Trojan WebSocket path and omits an empty Host header", () => {
    const config = JSON.parse(buildSingBoxConfig({ ...baseTrial, protocol: "TROJAN" }, {
      target: "trojan.example.com", port: 443, password: "secret", path: "", headerHost: "",
    }));
    expect(config.outbounds[0].transport.path).toBe("");
    expect(config.outbounds[0].transport.headers).toBeUndefined();
  });

  it("parses target host:port and configures an HTTP proxy detour", () => {
    const config = JSON.parse(buildSingBoxConfig({ ...baseTrial, protocol: "TROJAN" }, {
      target: "tpnrpg.com:4442", port: 443, password: "t1dpsowu8hc3dfc9", sni: "tpnrpg.com", proxy: "102.132.104.41:8080", path: "", headerHost: "",
      payload: "CONNECT [host_port] HTTP/1.1[crlf]Host: m.ring.md:443[crlf]User-Agent: FBAV/0.0.0[crlf]X-IORG-BSID: @ZENO[crlf][crlf]",
    }));
    expect(config.outbounds[0]).toMatchObject({ server: "tpnrpg.com", server_port: 4442, password: "t1dpsowu8hc3dfc9", detour: "http-proxy", transport: { path: "" } });
    expect(config.outbounds[1]).toMatchObject({ type: "http", server: "102.132.104.41", server_port: 8080, headers: { Host: "m.ring.md:443", "User-Agent": "FBAV/0.0.0", "X-IORG-BSID": "@ZENO" } });
  });

  it("maps an Xray VLESS WebSocket outbound for a JSON trial", () => {
    const xrayConfig = { outbounds: [{ protocol: "vless", settings: { vnext: [{ address: "edge.example.com", port: 443, users: [{ id: "123e4567-e89b-12d3-a456-426614174000" }] }] }, streamSettings: { network: "ws", security: "tls", tlsSettings: { serverName: "cdn.example.com" }, wsSettings: { path: "/edge", headers: { Host: "cdn.example.com" } } } }] };
    const config = JSON.parse(buildSingBoxConfig({ ...baseTrial, protocol: "JSON", xrayConfig }, { target: "", port: 443 }));
    expect(config.outbounds[0]).toMatchObject({ type: "vless", server: "edge.example.com", uuid: "123e4567-e89b-12d3-a456-426614174000", tls: { server_name: "cdn.example.com" }, transport: { type: "ws", path: "/edge", headers: { Host: "cdn.example.com" } } });
  });

  it("rejects malformed credentials instead of creating a connection config", () => {
    expect(() => buildSingBoxConfig(baseTrial, { target: "edge.example.com", port: 443 })).toThrow("Connection Failed: Invalid Server Configuration");
  });
});
