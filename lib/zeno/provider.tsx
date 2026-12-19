import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Platform } from "react-native";

import { makeReportCode, parseRevokeCode, parseTrialCode } from "./codes";
import { connectRealTunnel, disconnectRealTunnel, getNativeTrafficStats, isNativeTunnelConnected } from "./vpn-engine";
import { formatBytes } from "./theme";
import type { OperatorState, OperatorTrial, Trial, UpdateNotice } from "./types";
import { readJson, STORAGE_KEYS, writeJson } from "./storage";

const PANEL_API = "https://zenopanel-idqakoaq.manus.space";

type Settings = {
  killSwitch: boolean;
  splitTunneling: boolean;
  customDns: boolean;
  autoReconnect: boolean;
};

type ZenoContextValue = {
  deviceId: string;
  activeTrial: Trial | null;
  connected: boolean;
  connecting: boolean;
  connectionKey: string | null;
  lastError: string | null;
  settings: Settings;
  updates: UpdateNotice[];
  reactions: Record<string, string>;
  refreshUpdates: () => Promise<void>;
  reactToUpdate: (id: string, emoji: string) => void;
  operator: OperatorState;
  redeemCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  toggleConnection: () => Promise<void>;
  generateReport: () => string;
  toggleSetting: (key: keyof Settings) => void;
  importRevokeCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  makeComplaint: (phone: string, text: string) => Promise<{ ok: boolean; message: string }>;
  saveOperator: (next: OperatorState) => Promise<void>;
  setOperator: React.Dispatch<React.SetStateAction<OperatorState>>;
  openCall: (number: string) => void;
  openWhatsApp: (number: string, message: string) => void;
};

const DEFAULT_SETTINGS: Settings = {
  killSwitch: false,
  splitTunneling: false,
  customDns: false,
  autoReconnect: false,
};

const DEFAULT_OPERATOR: OperatorState = {
  password: "blessingmabuza",
  loggedIn: false,
  trials: [],
  bannedDevices: [],
  updates: [],
  complaints: [],
  history: [],
};

function makeDeviceId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const segment = (length: number) =>
    Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `ZENO-${segment(8)}-${segment(6)}`;
}

function normalizeTrial(payload: ReturnType<typeof parseTrialCode>, previous: Trial | null, sourceCode: string): Trial {
  const sameTrial = previous?.trialId === payload.trialId;
  return {
    ...payload,
    dataLimitBytes: payload.dataLimitBytes === 0 ? null : payload.dataLimitBytes,
    primary: payload.primary ?? { target: "", port: 443 },
    sourceCode,
    importedAt: sameTrial ? previous.importedAt : new Date().toISOString(),
    usedBytes: sameTrial ? previous.usedBytes : 0,
    uploadBytes: sameTrial ? previous.uploadBytes : 0,
    downloadBytes: sameTrial ? previous.downloadBytes : 0,
  };
}

export function ZenoProvider({ children }: { children: React.ReactNode }) {
  const [deviceId, setDeviceId] = useState("");
  const [activeTrial, setActiveTrial] = useState<Trial | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectionKey, setConnectionKey] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [updates, setUpdates] = useState<UpdateNotice[]>([]);
  const [reactions, setReactions] = useState<Record<string, string>>({});
  const [operator, setOperator] = useState<OperatorState>(DEFAULT_OPERATOR);
  const [hydrated, setHydrated] = useState(false);
  const trafficBaseline = useRef<{ uploadBytes: number; downloadBytes: number } | null>(null);
  const reportInFlight = useRef(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const existingDeviceId = await AsyncStorage.getItem(STORAGE_KEYS.deviceId);
      const resolvedDeviceId = existingDeviceId ?? makeDeviceId();
      if (!existingDeviceId) await AsyncStorage.setItem(STORAGE_KEYS.deviceId, resolvedDeviceId);
      const [trial, savedSettings, savedUpdates, savedOperator, savedReactions] = await Promise.all([
        readJson<Trial | null>(STORAGE_KEYS.activeTrial, null),
        readJson<Settings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
        readJson<UpdateNotice[]>(STORAGE_KEYS.updates, []),
        readJson<OperatorState>(STORAGE_KEYS.operator, DEFAULT_OPERATOR),
        readJson<Record<string, string>>(STORAGE_KEYS.reactions, {}),
      ]);
      if (!mounted) return;
      setDeviceId(resolvedDeviceId);
      setActiveTrial(trial);
      setSettings(savedSettings);
      setUpdates(savedUpdates);
      setOperator(savedOperator);
      setReactions(savedReactions);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (deviceId) void AsyncStorage.setItem(STORAGE_KEYS.deviceId, deviceId);
  }, [deviceId]);
  useEffect(() => {
    if (!hydrated) return;
    if (activeTrial) void writeJson(STORAGE_KEYS.activeTrial, activeTrial);
    else void AsyncStorage.removeItem(STORAGE_KEYS.activeTrial);
  }, [activeTrial, hydrated]);
  useEffect(() => { if (hydrated) void writeJson(STORAGE_KEYS.settings, settings); }, [hydrated, settings]);
  useEffect(() => { if (hydrated) void writeJson(STORAGE_KEYS.updates, updates); }, [hydrated, updates]);
  useEffect(() => { if (hydrated) void writeJson(STORAGE_KEYS.reactions, reactions); }, [hydrated, reactions]);
  useEffect(() => { if (hydrated) void writeJson(STORAGE_KEYS.operator, operator); }, [hydrated, operator]);

  useEffect(() => {
    if (!connected) return;
    const timer = setInterval(() => {
      void isNativeTunnelConnected().then((established) => {
        if (!established) {
          setConnected(false);
          setConnectionKey(null);
          setLastError("Connection stopped by Android.");
        }
      });
    }, 1200);
    return () => clearInterval(timer);
  }, [connected]);

  useEffect(() => {
    if (!connected || !activeTrial) return;
    const enforce = () => {
      const expired = new Date(activeTrial.expiry).getTime() <= Date.now();
      const exhausted = activeTrial.dataLimitBytes !== null && activeTrial.usedBytes >= activeTrial.dataLimitBytes;
      if (expired || exhausted || activeTrial.status !== "ACTIVE") {
        void disconnectRealTunnel(expired ? "Trial expired" : exhausted ? "Data limit reached" : "Trial inactive").catch(() => undefined).finally(() => {
          setConnected(false);
          setConnectionKey(null);
          setLastError(expired ? "Trial expired. Connection stopped." : exhausted ? "Data limit reached. Connection stopped." : "Trial is not active. Connection stopped.");
          if (expired) setActiveTrial((trial) => (trial ? { ...trial, status: "REVOKED" } : trial));
        });
      }
    };
    const timer = setInterval(enforce, 1000);
    enforce();
    return () => clearInterval(timer);
  }, [activeTrial, connected]);

  const refreshUpdates = useCallback(async () => {
    try {
      const response = await fetch(`${PANEL_API}/api/updates`, { method: "GET" });
      if (!response.ok) return;
      const data = await response.json();
      const notices: UpdateNotice[] = Array.isArray(data) ? data : Array.isArray(data?.updates) ? data.updates : [];
      if (!notices.every((item) => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.body === "string" && typeof item.timestamp === "string")) return;
      setUpdates(notices);
      await writeJson(STORAGE_KEYS.updates, notices);
    } catch {
      // Keep the last successful response in state/storage for offline viewing.
    }
  }, []);

  const reactToUpdate = useCallback((id: string, emoji: string) => {
    setReactions((current) => {
      const next = { ...current };
      if (next[id] === emoji) delete next[id]; else next[id] = emoji;
      return next;
    });
  }, []);

  useEffect(() => { void refreshUpdates(); }, [refreshUpdates]);

  useEffect(() => {
    if (!hydrated || !deviceId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const response = await fetch(`${PANEL_API}/api/client/auto-trial?deviceId=${encodeURIComponent(deviceId)}`);
        const data = await response.json();
        if (!cancelled && response.ok && data?.available && data.code) {
          await redeemCode(data.code);
        }
      } catch {
        // Keep the last locally imported trial when the panel is temporarily unreachable.
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 25_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [deviceId, hydrated]);

  useEffect(() => {
    if (!hydrated || !activeTrial?.sourceCode) return;
    let cancelled = false;
    const report = async () => {
      if (reportInFlight.current) return;
      reportInFlight.current = true;
      try {
        let uploadBytes = activeTrial.uploadBytes;
        let downloadBytes = activeTrial.downloadBytes;
        let usedBytes = activeTrial.usedBytes;
        if (connected) {
          const stats = await getNativeTrafficStats();
          const previous = trafficBaseline.current;
          trafficBaseline.current = stats;
          if (previous) {
            const uploadDelta = Math.max(0, stats.uploadBytes - previous.uploadBytes);
            const downloadDelta = Math.max(0, stats.downloadBytes - previous.downloadBytes);
            uploadBytes += uploadDelta;
            downloadBytes += downloadDelta;
            usedBytes += uploadDelta + downloadDelta;
            if (uploadDelta + downloadDelta > 0) {
              setActiveTrial((current) => current?.trialId === activeTrial.trialId ? { ...current, uploadBytes, downloadBytes, usedBytes } : current);
            }
          }
        } else {
          trafficBaseline.current = null;
        }
        const response = await fetch(`${PANEL_API}/api/reports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trialCode: activeTrial.sourceCode,
            deviceId,
            trialName: activeTrial.trialName,
            trialId: activeTrial.trialId,
            connected,
            uploadBytes,
            downloadBytes,
            totalUsedBytes: usedBytes,
            dataLeftBytes: activeTrial.dataLimitBytes === null ? null : Math.max(0, activeTrial.dataLimitBytes - usedBytes),
            timestamp: new Date().toISOString(),
          }),
        });
        if (response.ok) return;
        const decision = await response.json().catch(() => ({}));
        if (!cancelled && connected) {
          await disconnectRealTunnel(decision.error || "Panel rejected the connected trial").catch(() => undefined);
          setConnected(false);
          setConnectionKey(null);
          setLastError(decision.error || "Panel rejected the connected trial");
        }
      } catch {
        // Offline reports are retried on the next heartbeat; connect checks fail closed.
      } finally {
        reportInFlight.current = false;
      }
    };
    void report();
    const timer = setInterval(() => void report(), 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [activeTrial, connected, deviceId, hydrated]);

  const redeemCode = useCallback(
    async (code: string) => {
      try {
        const payload = parseTrialCode(code);
        if (!payload.trialId || !payload.trialName || !payload.expiry || (payload.protocol !== "JSON" && !payload.primary?.target) || (payload.protocol === "JSON" && !payload.xrayConfig)) {
          return { ok: false, message: "Rejected: incomplete trial configuration." };
        }
        if (payload.trialType !== "FREE" && payload.trialType !== "PAID") {
          return { ok: false, message: "Rejected: invalid trial type." };
        }
        if (payload.protocol !== "VLESS" && payload.protocol !== "TROJAN" && payload.protocol !== "JSON") {
          return { ok: false, message: "Rejected: invalid tunnel protocol." };
        }
        if (payload.trialType === "FREE" && (payload.deviceLocked || payload.deviceId !== "ANY")) {
          return { ok: false, message: "Rejected: FREE trial device policy is invalid." };
        }
        if (payload.trialType === "PAID" && (!payload.deviceLocked || !payload.deviceId)) {
          return { ok: false, message: "Rejected: PAID trial device lock is missing." };
        }
        if (payload.dataLimitBytes !== null && payload.dataLimitBytes !== 0 && (!Number.isSafeInteger(payload.dataLimitBytes) || payload.dataLimitBytes < 0)) {
          return { ok: false, message: "Rejected: invalid data limit." };
        }
        const expiryMs = new Date(payload.expiry).getTime();
        if (!Number.isFinite(expiryMs) || expiryMs <= Date.now()) {
          return { ok: false, message: "Rejected: trial expired." };
        }
        if (payload.status !== "ACTIVE") {
          return { ok: false, message: `Rejected: trial is ${payload.status.toLowerCase()}.` };
        }
        if (payload.deviceLocked && payload.deviceId !== deviceId) {
          return { ok: false, message: "Rejected: this paid trial belongs to another Device ID." };
        }
        if (operator.bannedDevices.some((entry) => entry.deviceId === deviceId)) {
          return { ok: false, message: "Rejected: this Device ID is banned." };
        }
        const response = await fetch(`${PANEL_API}/api/trials/validate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: code.trim(), deviceId }),
        });
        const decision = await response.json().catch(() => ({}));
        if (!response.ok || !decision.valid) return { ok: false, message: decision.error || "Panel validation unavailable; connect to the internet and retry." };
        if (activeTrial && activeTrial.trialId !== payload.trialId) {
          return { ok: false, message: "Rejected: one active trial is already loaded on this device." };
        }
        if (decision.trial?.trialType !== payload.trialType || decision.trial?.deviceId !== payload.deviceId || Boolean(decision.trial?.deviceLocked) !== Boolean(payload.deviceLocked)) {
          return { ok: false, message: "Rejected: panel device policy does not match this trial code." };
        }
        const trial = normalizeTrial({ ...payload, ...decision.trial }, activeTrial, code.trim());
        setActiveTrial(trial);
        setLastError(null);
        setOperator((current) => ({
          ...current,
          history: [`Redeemed ${trial.trialName} (${trial.trialId})`, ...current.history].slice(0, 100),
        }));
        return { ok: true, message: `${trial.trialName} loaded · ${formatBytes(trial.dataLimitBytes ?? 0)} limit` };
      } catch (error) {
        return { ok: false, message: `Rejected: ${error instanceof Error ? error.message : "invalid code"}.` };
      }
    },
    [activeTrial, deviceId, operator.bannedDevices],
  );

  const toggleConnection = useCallback(async () => {
    if (connected) {
      try { await disconnectRealTunnel(); } finally { setConnected(false); setConnectionKey(null); }
      return;
    }
    if (connecting) return;
    if (!activeTrial) {
      setLastError("No trial loaded. Redeem a valid code first.");
      return;
    }
    if (activeTrial.status !== "ACTIVE") {
      setLastError("Trial is not active. Connection blocked.");
      return;
    }
    if (new Date(activeTrial.expiry).getTime() <= Date.now()) {
      setActiveTrial((trial) => (trial ? { ...trial, status: "REVOKED" } : trial));
      setLastError("Trial expired. Connection blocked.");
      return;
    }
    if (activeTrial.dataLimitBytes !== null && activeTrial.usedBytes >= activeTrial.dataLimitBytes) {
      setLastError("Data limit reached. Connection blocked.");
      return;
    }
    if (!activeTrial.sourceCode) { setLastError("Trial is not linked to the live operator panel."); return; }
    setConnecting(true);
    try {
      try {
        const response = await fetch(`${PANEL_API}/api/trials/validate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: activeTrial.sourceCode, deviceId }),
        });
        const decision = await response.json().catch(() => ({}));
        if (!response.ok || !decision.valid) {
          await disconnectRealTunnel().catch(() => undefined);
          setConnected(false);
          setConnectionKey(null);
          setLastError(decision.error || "Panel validation unavailable.");
          return;
        }
      } catch {
        setConnected(false);
        setConnectionKey(null);
        setLastError("Panel validation unavailable. Connect to the internet and retry.");
        return;
      }
      setLastError(null);
      const result = await connectRealTunnel(activeTrial);
      if (result.ok) {
        setConnected(true);
        setConnectionKey(result.connectionKey ?? null);
      } else {
        setConnected(false);
        setConnectionKey(null);
        setLastError(result.message);
      }
    } finally {
      setConnecting(false);
    }
  }, [activeTrial, connected, connecting, deviceId]);

  const generateReport = useCallback(() => {
    if (!activeTrial) return "No trial loaded.";
    const report = {
      deviceId,
      trialId: activeTrial.trialId,
      trialName: activeTrial.trialName,
      connected,
      uploadBytes: activeTrial.uploadBytes,
      downloadBytes: activeTrial.downloadBytes,
      totalUsedBytes: activeTrial.usedBytes,
      dataLeftBytes:
        activeTrial.dataLimitBytes === null ? null : Math.max(activeTrial.dataLimitBytes - activeTrial.usedBytes, 0),
      timestamp: new Date().toISOString(),
    };
    return makeReportCode(report);
  }, [activeTrial, connected, deviceId]);

  const toggleSetting = useCallback((key: keyof Settings) => {
    setSettings((current) => ({ ...current, [key]: !current[key] }));
  }, []);

  const importRevokeCode = useCallback(async (code: string) => {
    try {
      const revoke = parseRevokeCode(code);
      if (activeTrial && activeTrial.trialId === revoke.trialId && (!revoke.deviceId || revoke.deviceId === deviceId)) {
        await disconnectRealTunnel();
        setConnected(false);
        setConnectionKey(null);
        setActiveTrial((trial) => (trial ? { ...trial, status: "REVOKED" } : trial));
      }
      return { ok: true, message: "Revoke instruction imported and applied locally." };
    } catch {
      return { ok: false, message: "Rejected: invalid revoke code." };
    }
  }, [activeTrial, deviceId]);

  const makeComplaint = useCallback(async (phone: string, text: string) => {
    try {
      const response = await fetch(`${PANEL_API}/api/complaints`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, phone: phone.trim(), text: text.trim(), timestamp: new Date().toISOString() }),
      });
      const result = await response.json().catch(() => ({}));
      return response.ok && result.accepted
        ? { ok: true, message: "Complaint sent to the operator panel." }
        : { ok: false, message: result.error || "Complaint could not be sent. Check your internet connection and retry." };
    } catch {
      return { ok: false, message: "Complaint could not be sent. Check your internet connection and retry." };
    }
  }, [deviceId]);

  const saveOperator = useCallback(async (next: OperatorState) => {
    setOperator(next);
    await writeJson(STORAGE_KEYS.operator, next);
  }, []);

  const openCall = useCallback((number: string) => {
    void Linking.openURL(`tel:${number.replace(/\s/g, "")}`);
  }, []);

  const openWhatsApp = useCallback((number: string, message: string) => {
    const url = `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
    void Linking.openURL(url);
  }, []);

  const value = useMemo<ZenoContextValue>(() => ({
    deviceId,
    activeTrial,
    connected,
    connecting,
    connectionKey,
    lastError,
    settings,
    updates,
    reactions,
    refreshUpdates,
    reactToUpdate,
    operator,
    redeemCode,
    toggleConnection,
    generateReport,
    toggleSetting,
    importRevokeCode,
    
    makeComplaint,
    saveOperator,
    setOperator,
    openCall,
    openWhatsApp,
  }), [activeTrial, connected, connecting, connectionKey, deviceId, generateReport, importRevokeCode, lastError, makeComplaint, openCall, openWhatsApp, operator, reactToUpdate, reactions, redeemCode, refreshUpdates, saveOperator, settings, toggleConnection, toggleSetting, updates]);

  return <ZenoContext.Provider value={value}>{children}</ZenoContext.Provider>;
}

const ZenoContext = createContext<ZenoContextValue | null>(null);

export function useZeno() {
  const value = useContext(ZenoContext);
  if (!value) throw new Error("useZeno must be used within ZenoProvider");
  return value;
}

export function getTrialSummary(trial: Trial | null) {
  if (!trial) return "NO ACTIVE TRIAL";
  const left = trial.dataLimitBytes === null ? "UNLIMITED" : formatBytes(Math.max(trial.dataLimitBytes - trial.usedBytes, 0));
  return `${trial.protocol} · ${left} LEFT`;
}

export function isWeb() {
  return Platform.OS === "web";
}
