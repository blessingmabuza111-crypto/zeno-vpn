import { describe, expect, it } from "vitest";

import { makeReportCode, makeTrialCode, parseReportCode, parseTrialCode } from "./codes";

const trial = {
  trialId: "TR-TEST",
  trialName: "Test Lite",
  trialType: "FREE" as const,
  deviceLocked: false,
  deviceId: "ANY",
  expiry: "2099-01-01T00:00:00.000Z",
  protocol: "VLESS" as const,
  primary: { target: "edge.example.com", port: 443, uuid: "uuid", sni: "edge.example.com", path: "/ws" },
  dataLimitBytes: 5 * 1024 ** 3,
  status: "ACTIVE" as const,
  nonce: "nonce",
};

describe("offline signed codes", () => {
  it("round-trips a trial payload", () => {
    const code = makeTrialCode(trial);
    expect(parseTrialCode(code)).toEqual(trial);
  });

  it("accepts JSON-format trial codes after the ZENO-TRIAL prefix", () => {
    const jsonTrial = { ...trial, xrayConfig: { log: { loglevel: "warning" }, outbounds: [{ protocol: "freedom" }] } };
    expect(parseTrialCode(`ZENO-TRIAL-${JSON.stringify(jsonTrial)}`)).toEqual(jsonTrial);
  });

  it("rejects a tampered trial body", () => {
    const code = makeTrialCode(trial);
    expect(() => parseTrialCode(`${code}x`)).toThrow();
  });

  it("round-trips a usage report", () => {
    const report = {
      deviceId: "ZENO-TEST-123456",
      trialId: "TR-TEST",
      trialName: "Test Lite",
      connected: false,
      uploadBytes: 12,
      downloadBytes: 34,
      totalUsedBytes: 46,
      dataLeftBytes: 100,
      timestamp: "2026-12-16T00:00:00.000Z",
    };
    expect(parseReportCode(makeReportCode(report))).toEqual(report);
  });
});
