import type { Complaint, TrialPayload, UpdateNotice, UsageReport } from "./types";

// This secret is intentionally shared by the offline client and panel. It is not a replacement for
// a hosted entitlement service; it prevents accidental edits and makes pasted codes self-validating.
const SHARED_SECRET = "zeno-offline-v1::local-operator-key";

function encode(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decode(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===";
  const binary = atob(padded.slice(0, padded.length - (padded.length % 4)));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function checksum(value: string) {
  let hash = 2166136261;
  for (const char of `${SHARED_SECRET}:${value}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function makeCode(prefix: string, payload: unknown) {
  const body = encode(JSON.stringify(payload));
  return `${prefix}-${body}-${checksum(body)}`;
}

export function parseCode<T>(code: string, prefix: string): T {
  const clean = code.trim();
  const marker = `${prefix}-`;
  if (!clean.startsWith(marker)) throw new Error("Invalid code prefix");
  const remainder = clean.slice(marker.length);
  const separator = remainder.lastIndexOf("-");
  if (separator < 1) throw new Error("Invalid code format");
  const body = remainder.slice(0, separator);
  const signature = remainder.slice(separator + 1);
  if (checksum(body) !== signature) throw new Error("Signature check failed");
  return JSON.parse(decode(body)) as T;
}

export function makeTrialCode(payload: TrialPayload) {
  return makeCode("ZENO-TRIAL", payload);
}

export function parseTrialCode(code: string): TrialPayload {
  const clean = code.trim();
  const marker = "ZENO-TRIAL-";
  if (clean.startsWith(marker)) {
    const body = clean.slice(marker.length).trim();
    // New customer codes may carry JSON directly after the prefix. Legacy encoded
    // codes remain supported; this checksum is an integrity check, not a signature.
    if (body.startsWith("{")) {
      const payload = JSON.parse(body) as TrialPayload;
      if (typeof payload.xrayConfig === "string") JSON.parse(payload.xrayConfig);
      return payload;
    }
  }
  if (clean.startsWith("{")) {
    const parsed = JSON.parse(clean) as TrialPayload & { format?: string; codeType?: string };
    if (parsed.format !== "ZENO-TRIAL" && parsed.codeType !== "ZENO-TRIAL") {
      throw new Error("JSON trial code must identify format as ZENO-TRIAL");
    }
    if (typeof parsed.xrayConfig === "string") JSON.parse(parsed.xrayConfig);
    return parsed;
  }
  return parseCode<TrialPayload>(clean, "ZENO-TRIAL");
}

export function makeReportCode(report: UsageReport) {
  return makeCode("ZENO-REPORT", report);
}

export function parseReportCode(code: string) {
  return parseCode<UsageReport>(code, "ZENO-REPORT");
}

export function makeRevokeCode(payload: { trialId: string; deviceId?: string; reason: string; timestamp: string }) {
  return makeCode("ZENO-REVOKE", payload);
}

export function parseRevokeCode(code: string) {
  return parseCode<{ trialId: string; deviceId?: string; reason: string; timestamp: string }>(code, "ZENO-REVOKE");
}

export function makeUpdateCode(update: UpdateNotice) {
  return makeCode("ZENO-UPDATE", update);
}

export function parseUpdateCode(code: string) {
  return parseCode<UpdateNotice>(code, "ZENO-UPDATE");
}

export function makeComplaintCode(complaint: Complaint) {
  return makeCode("ZENO-COMPLAINT", complaint);
}

export function parseComplaintCode(code: string) {
  return parseCode<Complaint>(code, "ZENO-COMPLAINT");
}
