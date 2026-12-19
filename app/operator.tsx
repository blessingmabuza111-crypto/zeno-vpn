import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton, Divider, Eyebrow, MonoText, StatusPill, ZenoCard } from "@/components/zeno-ui";
import { ZenoScreen } from "@/components/zeno-screen";
import { makeRevokeCode, makeTrialCode, makeUpdateCode, parseComplaintCode, parseReportCode } from "@/lib/zeno/codes";
import { useZeno } from "@/lib/zeno/provider";
import { formatBytes, formatCountdown, Zeno } from "@/lib/zeno/theme";
import type { DataUnit, OperatorTrial, Protocol, ServerProfile, TrialType } from "@/lib/zeno/types";

const UNITS: DataUnit[] = ["B", "KB", "MB", "GB", "TB", "Unlimited"];
const OPERATOR_USERNAME = "zenotech";
const OPERATOR_PASSWORD = "blessingmabuza";
const PANEL_API = "https://zenopanel-idqakoaq.manus.space";
type PanelTab = "CREATE" | "PROFILES" | "DASHBOARD" | "ORDERS" | "TEMPLATES" | "UPDATES" | "COMPLAINTS" | "SETTINGS";

function Field({ label, value, onChangeText, placeholder, secureTextEntry = false, multiline = false }: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; secureTextEntry?: boolean; multiline?: boolean }) {
  return <View style={styles.field}><Eyebrow>{label}</Eyebrow><TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={Zeno.muted} secureTextEntry={secureTextEntry} multiline={multiline} style={[styles.input, multiline && styles.multiline]} /></View>;
}

export default function OperatorScreen() {
  const router = useRouter();
  const { deviceId, operator, setOperator } = useZeno();
  const [tab, setTabState] = useState<PanelTab>("CREATE");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [idle, setIdle] = useState(0);
  const [protocol, setProtocol] = useState<Protocol>("VLESS");
  const [trialType, setTrialType] = useState<TrialType>("FREE");
  const [trialName, setTrialName] = useState("");
  const [target, setTarget] = useState("");
  const [backupTarget, setBackupTarget] = useState("");
  const [port, setPort] = useState("443");
  const [deviceLock, setDeviceLock] = useState("");
  const [uuid, setUuid] = useState("");
  const [secret, setSecret] = useState("");
  const [sni, setSni] = useState("");
  const [path, setPath] = useState("/ws");
  const [proxy, setProxy] = useState("");
  const [headerHost, setHeaderHost] = useState("");
  const [payload, setPayload] = useState("");
  const [expiry, setExpiry] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString());
  const [limitValue, setLimitValue] = useState("5");
  const [limitUnit, setLimitUnit] = useState<DataUnit>("GB");
  const [generated, setGenerated] = useState("");
  const [notice, setNotice] = useState("");
  const [reportCode, setReportCode] = useState("");
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateBody, setUpdateBody] = useState("");
  const [banId, setBanId] = useState("");
  const [banReason, setBanReason] = useState("");
  const [complaintCode, setComplaintCode] = useState("");
  const [restoreText, setRestoreText] = useState("");

  useEffect(() => {
    if (!operator.loggedIn) return;
    const tick = setInterval(() => setIdle((seconds) => seconds + 1), 1000);
    return () => clearInterval(tick);
  }, [operator.loggedIn]);

  useEffect(() => {
    if (idle >= 900 && operator.loggedIn) {
      setOperator((current) => ({ ...current, loggedIn: false }));
    }
  }, [idle, operator.loggedIn, setOperator]);

  function login() {
    if (username === OPERATOR_USERNAME && password === OPERATOR_PASSWORD) {
      setOperator((current) => ({ ...current, loggedIn: true }));
      setLoginError("");
      setIdle(0);
    } else setLoginError("Login rejected. Check the operator username and password.");
  }

  function setTab(next: PanelTab) { setIdle(0); setNotice(""); setTabState(next); }
  const activeTab = tab;

  function dataLimitBytes() {
    if (limitUnit === "Unlimited") return null;
    const multiplier = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }[limitUnit];
    const value = Number(limitValue);
    return Number.isFinite(value) && value > 0 ? Math.round(value * multiplier) : 0;
  }

  function createTrial() {
    if (!trialName.trim() || !target.trim()) { setNotice("Trial Name and Target Server are required."); return; }
    if (trialType === "PAID" && !deviceLock.trim()) { setNotice("PAID TRIAL requires a Device ID."); return; }
    if (protocol === "VLESS" && !uuid.trim()) { setNotice("VLESS requires a UUID."); return; }
    if (protocol === "TROJAN" && !secret.trim()) { setNotice("Trojan requires a password."); return; }
    const parsedPort = Number(port);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) { setNotice("Port must be an integer from 1 to 65535."); return; }
    const parsedExpiry = new Date(expiry);
    if (!Number.isFinite(parsedExpiry.getTime()) || parsedExpiry.getTime() <= Date.now()) { setNotice("Expiry must be a future date and exact time."); return; }
    const limit = dataLimitBytes();
    if (limit === 0) { setNotice("Data limit must be greater than zero or Unlimited."); return; }
    const trialId = `TR-${Date.now().toString(36).toUpperCase()}`;
    const profile: ServerProfile = { target: target.trim(), port: parsedPort, uuid: protocol === "VLESS" ? uuid.trim() : undefined, password: protocol === "TROJAN" ? secret.trim() : undefined, sni: sni.trim() || target.trim(), payload: payload.trim() || undefined, proxy: proxy.trim() || undefined, path: path.trim() || "/", headerHost: headerHost.trim() || sni.trim() || target.trim() };
    const backup: ServerProfile | undefined = backupTarget.trim() ? { ...profile, target: backupTarget.trim() } : undefined;
    const trial = {
      trialId,
      trialName: trialName.trim(),
      trialType,
      deviceLocked: trialType === "PAID",
      deviceId: trialType === "PAID" ? deviceLock.trim() : "ANY",
      expiry: parsedExpiry.toISOString(),
      protocol,
      primary: profile,
      backup,
      dataLimitBytes: limit,
      status: "ACTIVE" as const,
      nonce: Math.random().toString(36).slice(2),
    };
    const code = makeTrialCode(trial);
    const operatorTrial: OperatorTrial = { ...trial, importedAt: new Date().toISOString(), createdAt: new Date().toISOString(), usedBytes: 0, uploadBytes: 0, downloadBytes: 0, importedCount: 0, connectedCount: 0, reports: [] };
    setOperator((current) => ({ ...current, trials: [operatorTrial, ...current.trials], history: [`Created ${trialName} (${trialId})`, ...current.history].slice(0, 100) }));
    setGenerated(code);
    setNotice("Trial generated and stored locally. Copy/share the signed code.");
  }

  function changeTrialStatus(trialId: string, status: OperatorTrial["status"]) {
    setOperator((current) => ({ ...current, trials: current.trials.map((trial) => trial.trialId === trialId ? { ...trial, status } : trial), history: [`${status} ${trialId}`, ...current.history].slice(0, 100) }));
  }

  function revokeTrial(trial: OperatorTrial) {
    const code = makeRevokeCode({ trialId: trial.trialId, reason: "Operator revoked trial", timestamp: new Date().toISOString() });
    void Share.share({ message: code, title: "ZENO revoke code" });
    setNotice("Revoke code generated for imported devices.");
  }

  function importReport() {
    try {
      const report = parseReportCode(reportCode);
      setOperator((current) => ({ ...current, trials: current.trials.map((trial) => trial.trialId === report.trialId ? { ...trial, importedCount: trial.importedCount + 1, connectedCount: report.connected ? trial.connectedCount + 1 : trial.connectedCount, usedBytes: report.totalUsedBytes, uploadBytes: report.uploadBytes, downloadBytes: report.downloadBytes, reports: [report, ...trial.reports].slice(0, 50) } : trial), history: [`Imported report for ${report.trialId}`, ...current.history].slice(0, 100) }));
      setReportCode(""); setNotice("Report accepted and offline stats updated.");
    } catch { setNotice("Report rejected: signature or format invalid."); }
  }

  function createUpdate() {
    if (!updateTitle.trim() || !updateBody.trim()) { setNotice("Update title and body are required."); return; }
    const update = { id: `UP-${Date.now().toString(36)}`, title: updateTitle.trim(), body: updateBody.trim(), timestamp: new Date().toISOString() };
    const code = makeUpdateCode(update);
    setOperator((current) => ({ ...current, updates: [update, ...current.updates], history: [`Created update ${update.id}`, ...current.history].slice(0, 100) }));
    setUpdateTitle(""); setUpdateBody("");
    void Share.share({ message: code, title: "ZENO update code" });
    setNotice("Update saved and signed code prepared.");
  }

  function addBan() {
    if (!banId.trim()) { setNotice("Device ID is required."); return; }
    setOperator((current) => ({ ...current, bannedDevices: [{ deviceId: banId.trim(), reason: banReason.trim() || "No reason supplied", timestamp: new Date().toISOString() }, ...current.bannedDevices.filter((item) => item.deviceId !== banId.trim())] }));
    setBanId(""); setBanReason(""); setNotice("Device ID banned locally.");
  }

  function importComplaint() {
    try {
      const complaint = parseComplaintCode(complaintCode);
      setOperator((current) => ({ ...current, complaints: [complaint, ...current.complaints.filter((item) => item.timestamp !== complaint.timestamp || item.deviceId !== complaint.deviceId)], history: [`Imported complaint from ${complaint.deviceId}`, ...current.history].slice(0, 100) }));
      setComplaintCode(""); setNotice("Complaint accepted and stored locally.");
    } catch { setNotice("Complaint rejected: signature or format invalid."); }
  }

  const totals = useMemo(() => {
    const trials = operator.trials;
    const used = trials.reduce((sum, trial) => sum + trial.usedBytes, 0);
    const upload = trials.reduce((sum, trial) => sum + trial.uploadBytes, 0);
    const download = trials.reduce((sum, trial) => sum + trial.downloadBytes, 0);
    const connected = trials.reduce((sum, trial) => sum + trial.connectedCount, 0);
    return { used, upload, download, connected, active: trials.filter((trial) => trial.status === "ACTIVE").length };
  }, [operator.trials]);

  if (!operator.loggedIn) {
    return <ZenoScreen contentContainerStyle={styles.loginScreen}><View style={styles.loginMark}><Ionicons name="shield-half-outline" color={Zeno.green} size={34} /></View><Eyebrow>LOCAL OPERATOR WORKSPACE</Eyebrow><Text style={styles.loginTitle}>Z.S VPN / CONTROL</Text><Text style={styles.loginCopy}>Offline panel. No cloud services. Session expires after inactivity.</Text><ZenoCard style={styles.loginCard}><Field label="USERNAME" value={username} onChangeText={setUsername} placeholder="username" /><Field label="PASSWORD" value={password} onChangeText={setPassword} placeholder="password" secureTextEntry /><ActionButton label="Unlock panel" icon="lock-open-outline" onPress={login} />{loginError ? <Text style={styles.error}>{loginError}</Text> : null}<Text style={styles.loginHint}>Use the operator credentials supplied by ZENO.</Text></ZenoCard><ActionButton label="Back to client" variant="ghost" icon="arrow-back" onPress={() => router.back()} /></ZenoScreen>;
  }

  return (
    <ZenoScreen>
      <View style={styles.panelTop}><View><Eyebrow>OPERATOR PANEL / LOCAL</Eyebrow><Text style={styles.panelTitle}>Z.S VPN CONTROL</Text></View><Pressable onPress={() => setOperator((current) => ({ ...current, loggedIn: false }))}><StatusPill label="LOG OUT" tone="coral" /></Pressable></View>
      <View style={styles.tabRail}>{(["CREATE", "PROFILES", "DASHBOARD", "ORDERS", "TEMPLATES", "UPDATES", "COMPLAINTS", "SETTINGS"] as PanelTab[]).map((item) => <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, activeTab === item && styles.tabActive]}><Text style={[styles.tabText, activeTab === item && styles.tabTextActive]}>{item}</Text></Pressable>)}</View>
      {activeTab === "CREATE" ? <CreatePanel protocol={protocol} setProtocol={setProtocol} trialType={trialType} setTrialType={setTrialType} trialName={trialName} setTrialName={setTrialName} target={target} setTarget={setTarget} backupTarget={backupTarget} setBackupTarget={setBackupTarget} port={port} setPort={setPort} deviceLock={deviceLock} setDeviceLock={setDeviceLock} uuid={uuid} setUuid={setUuid} secret={secret} setSecret={setSecret} sni={sni} setSni={setSni} path={path} setPath={setPath} proxy={proxy} setProxy={setProxy} headerHost={headerHost} setHeaderHost={setHeaderHost} payload={payload} setPayload={setPayload} expiry={expiry} setExpiry={setExpiry} limitValue={limitValue} setLimitValue={setLimitValue} limitUnit={limitUnit} setLimitUnit={setLimitUnit} createTrial={createTrial} generated={generated} setGenerated={setGenerated} notice={notice} /> : null}
      {activeTab === "PROFILES" ? <ProfilesPanel trials={operator.trials} changeTrialStatus={changeTrialStatus} deleteTrial={(trialId: string) => changeTrialStatus(trialId, "DELETED")} revokeTrial={revokeTrial} reportCode={reportCode} setReportCode={setReportCode} importReport={importReport} notice={notice} /> : null}
      {activeTab === "DASHBOARD" ? <DashboardPanel totals={totals} operator={operator} /> : null}
      {activeTab === "ORDERS" ? <OrdersPanel /> : null}
      {activeTab === "TEMPLATES" ? <TemplatesPanel /> : null}
      {activeTab === "UPDATES" ? <UpdatesPanel updates={operator.updates} updateTitle={updateTitle} setUpdateTitle={setUpdateTitle} updateBody={updateBody} setUpdateBody={setUpdateBody} createUpdate={createUpdate} notice={notice} /> : null}
      {activeTab === "COMPLAINTS" ? <ComplaintsPanel complaints={operator.complaints} complaintCode={complaintCode} setComplaintCode={setComplaintCode} importComplaint={importComplaint} /> : null}
      {activeTab === "SETTINGS" ? <SettingsPanel operator={operator} setOperator={setOperator} deviceId={deviceId} banId={banId} setBanId={setBanId} banReason={banReason} setBanReason={setBanReason} addBan={addBan} restoreText={restoreText} setRestoreText={setRestoreText} /> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <Text style={styles.footer}>Z.S VPN 1.0.0 · OFFLINE-REPORTED STATS ONLY</Text>
    </ZenoScreen>
  );
}

function CreatePanel(props: any) {
  return <View style={styles.panelBody}><Eyebrow>CREATION / GENERATOR</Eyebrow><Text style={styles.sectionTitle}>Issue a signed trial</Text><Field label="TRIAL NAME" value={props.trialName} onChangeText={props.setTrialName} placeholder="e.g. December Lite" /><View style={styles.choiceRow}><Choice label="VLESS" active={props.protocol === "VLESS"} onPress={() => props.setProtocol("VLESS")} /><Choice label="TROJAN" active={props.protocol === "TROJAN"} onPress={() => props.setProtocol("TROJAN")} /></View><View style={styles.choiceRow}><Choice label="FREE TRIAL" active={props.trialType === "FREE"} onPress={() => props.setTrialType("FREE")} /><Choice label="PAID TRIAL" active={props.trialType === "PAID"} onPress={() => props.setTrialType("PAID")} /></View>{props.trialType === "PAID" ? <Field label="DEVICE ID / REQUIRED FOR PAID" value={props.deviceLock} onChangeText={props.setDeviceLock} placeholder="ZENO-..." /> : <View style={styles.freeNote}><Ionicons name="earth-outline" color={Zeno.green} size={17} /><Text style={styles.freeNoteText}>FREE TRIAL · device lock disabled · universal redemption</Text></View>}<Field label={props.protocol === "VLESS" ? "SERVER TARGET" : "TARGET SERVER"} value={props.target} onChangeText={props.setTarget} placeholder="edge.example.com" /><View style={styles.twoCol}><View style={{ flex: 1 }}><Field label="PORT" value={props.port} onChangeText={props.setPort} placeholder="443" /></View><View style={{ flex: 1 }}><Field label="BACKUP SERVER" value={props.backupTarget} onChangeText={props.setBackupTarget} placeholder="optional" /></View></View>{props.protocol === "VLESS" ? <Field label="UUID" value={props.uuid} onChangeText={props.setUuid} placeholder="uuid" /> : <Field label="PASSWORD" value={props.secret} onChangeText={props.setSecret} placeholder="password" secureTextEntry /> }<Field label="SNI" value={props.sni} onChangeText={props.setSni} placeholder="cdn.example.com" /><View style={styles.twoCol}><View style={{ flex: 1 }}><Field label="PATH" value={props.path} onChangeText={props.setPath} placeholder="/ws" /></View><View style={{ flex: 1 }}><Field label="PROXY" value={props.proxy} onChangeText={props.setProxy} placeholder="optional" /></View></View><Field label="HEADER HOST" value={props.headerHost} onChangeText={props.setHeaderHost} placeholder="optional" /><Field label="PAYLOAD" value={props.payload} onChangeText={props.setPayload} placeholder="optional" multiline /><Field label="EXPIRY DATE + EXACT TIME (ISO)" value={props.expiry} onChangeText={props.setExpiry} placeholder="2026-12-31T23:59:00.000Z" /><Eyebrow>DATA LIMIT</Eyebrow><View style={styles.limitRow}><TextInput value={props.limitValue} onChangeText={props.setLimitValue} keyboardType="numeric" style={[styles.input, styles.limitInput]} />{UNITS.map((unit) => <Choice key={unit} label={unit} active={props.limitUnit === unit} onPress={() => props.setLimitUnit(unit)} compact />)}</View><ActionButton label="Generate ZENO-TRIAL code" icon="sparkles-outline" onPress={props.createTrial} />{props.generated ? <View style={styles.generated}><View style={styles.rowBetween}><Eyebrow>SIGNED CODE</Eyebrow><Pressable onPress={() => void Share.share({ message: props.generated, title: "ZENO trial code" })}><Ionicons name="share-outline" color={Zeno.cyan} size={20} /></Pressable></View><Text selectable style={styles.codeText}>{props.generated}</Text><ActionButton label="Share code" icon="share-outline" variant="secondary" onPress={() => void Share.share({ message: props.generated, title: "ZENO trial code" })} /></View> : null}</View>;
}

function Choice({ label, active, onPress, compact = false }: { label: string; active: boolean; onPress: () => void; compact?: boolean }) { return <Pressable onPress={onPress} style={[styles.choice, compact && styles.choiceCompact, active && styles.choiceActive]}><Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text></Pressable>; }

function ProfilesPanel({ trials, changeTrialStatus, deleteTrial, revokeTrial, reportCode, setReportCode, importReport }: any) {
  return <View style={styles.panelBody}><Eyebrow>PROFILES / TRIALS MANAGEMENT</Eyebrow><Text style={styles.sectionTitle}>Issued trials</Text><View style={styles.importBox}><Field label="PASTE ZENO-REPORT CODE · OFFLINE ONLY" value={reportCode} onChangeText={setReportCode} multiline /><ActionButton label="Import report" icon="download-outline" variant="secondary" onPress={importReport} /></View>{trials.length === 0 ? <ZenoCard style={styles.empty}><Text style={styles.emptyText}>No trials created yet.</Text></ZenoCard> : trials.map((trial: OperatorTrial) => <ZenoCard key={trial.trialId} style={styles.profileCard}><View style={styles.rowBetween}><View style={{ flex: 1 }}><Eyebrow>{trial.trialType} · {trial.protocol}</Eyebrow><Text style={styles.profileName}>{trial.trialName}</Text><MonoText>{trial.trialId}</MonoText></View><StatusPill label={trial.status} tone={trial.status === "ACTIVE" ? "green" : "coral"} /></View><View style={styles.statStrip}><Stat label="IMPORTED" value={String(trial.importedCount)} /><Stat label="CONNECTED" value={String(trial.connectedCount)} /><Stat label="USED" value={formatBytes(trial.usedBytes)} /><Stat label="LEFT" value={trial.dataLimitBytes === null ? "∞" : formatBytes(Math.max(trial.dataLimitBytes - trial.usedBytes, 0))} /></View><Text style={styles.profileMeta}>{trial.primary.target} · expires {formatCountdown(trial.expiry)}</Text><View style={styles.buttonWrap}><ActionButton label={trial.status === "ACTIVE" ? "Turn off" : "Turn on"} variant="ghost" onPress={() => changeTrialStatus(trial.trialId, trial.status === "ACTIVE" ? "OFF" : "ACTIVE")} style={styles.smallAction} /><ActionButton label="Suspend" variant="danger" onPress={() => changeTrialStatus(trial.trialId, "SUSPENDED")} style={styles.smallAction} /><ActionButton label="Delete" variant="danger" onPress={() => deleteTrial(trial.trialId)} style={styles.smallAction} /><ActionButton label="Revoke code" variant="secondary" onPress={() => revokeTrial(trial)} style={styles.smallAction} /></View></ZenoCard>)}</View>;
}

function Stat({ label, value }: { label: string; value: string }) { return <View style={styles.stat}><Eyebrow>{label}</Eyebrow><Text style={styles.statValue}>{value}</Text></View>; }

function DashboardPanel({ totals, operator }: any) {
  return <View style={styles.panelBody}><Eyebrow>DASHBOARD / VPN-WIDE</Eyebrow><Text style={styles.sectionTitle}>Offline command view</Text><View style={styles.dashboardGrid}><ZenoCard style={styles.dash}><Eyebrow>TRIALS ACTIVE</Eyebrow><Text style={styles.dashValue}>{totals.active}</Text></ZenoCard><ZenoCard style={styles.dash}><Eyebrow>CONNECTED REPORTS</Eyebrow><Text style={styles.dashValue}>{totals.connected}</Text></ZenoCard><ZenoCard style={styles.dash}><Eyebrow>IMPORTED TOTAL</Eyebrow><Text style={styles.dashValue}>{operator.trials.reduce((sum: number, trial: OperatorTrial) => sum + trial.importedCount, 0)}</Text></ZenoCard><ZenoCard style={styles.dash}><Eyebrow>USED TOTAL</Eyebrow><Text style={styles.dashValue}>{formatBytes(totals.used)}</Text></ZenoCard></View><ZenoCard><Eyebrow>TRAFFIC SPLIT</Eyebrow><View style={styles.rowBetween}><Text style={styles.metricLabel}>Upload</Text><MonoText>{formatBytes(totals.upload)}</MonoText></View><Divider /><View style={styles.rowBetween}><Text style={styles.metricLabel}>Download</Text><MonoText>{formatBytes(totals.download)}</MonoText></View><Divider /><Text style={styles.helper}>These totals are calculated from the latest locally imported ZENO-REPORT codes. They are not live server data.</Text></ZenoCard><ZenoCard><Eyebrow>STATUS COUNTS</Eyebrow>{(["ACTIVE", "OFF", "SUSPENDED", "DELETED"] as const).map((status) => <View key={status} style={styles.rowBetween}><Text style={styles.metricLabel}>{status}</Text><MonoText>{operator.trials.filter((trial: OperatorTrial) => trial.status === status).length}</MonoText></View>)}<View style={styles.rowBetween}><Text style={styles.metricLabel}>BANNED DEVICE IDs</Text><MonoText>{operator.bannedDevices.length}</MonoText></View></ZenoCard></View>;
}

function OrdersPanel() {
  const [orders, setOrders] = useState<any[]>([]); const [notice, setNotice] = useState("");
  async function load() { try { const response = await fetch(`${PANEL_API}/api/orders`); const data = await response.json(); setOrders(Array.isArray(data) ? data : []); } catch { setNotice("Orders unavailable. Check the live panel connection."); } }
  useEffect(() => { void load(); const timer = setInterval(() => void load(), 25_000); return () => clearInterval(timer); }, []);
  async function verify(order: any) { try { const response = await fetch(`${PANEL_API}/api/orders/${order.id}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dealName: order.dealName, days: order.days }) }); const data = await response.json(); setNotice(response.ok ? `Fulfilled ${order.id} · locked to ${order.deviceId}` : data.error || "Verification failed"); await load(); } catch { setNotice("Verification failed."); } }
  return <View style={styles.panelBody}><Eyebrow>ONLINE ORDERS / CUSTOMERS</Eyebrow><Text style={styles.sectionTitle}>Payment queue</Text>{orders.length === 0 ? <ZenoCard style={styles.empty}><Text style={styles.emptyText}>No online orders yet.</Text></ZenoCard> : orders.map((order) => <ZenoCard key={order.id} style={styles.profileCard}><View style={styles.rowBetween}><View style={{ flex: 1 }}><Eyebrow>{order.status} · {order.paymentMethod}</Eyebrow><Text style={styles.profileName}>{order.name} · {order.dealName}</Text><MonoText>{order.id}</MonoText></View><StatusPill label={order.fulfillmentStatus || order.status} tone={order.status === "VERIFIED" ? "green" : "coral"} /></View><Text style={styles.helper}>Device ID: {order.deviceId}{`\n`}Phone: {order.phone}{`\n`}Recipient: {order.recipientNumber}{`\n`}Code: {order.code}</Text>{order.status === "PENDING" ? <ActionButton label="Verify payment & auto-fulfill" icon="checkmark-circle-outline" onPress={() => void verify(order)} /> : null}</ZenoCard>)}{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View>;
}

function TemplatesPanel() {
  const [dealName, setDealName] = useState("LITE R10"); const [price, setPrice] = useState("10"); const [days, setDays] = useState("7"); const [protocol, setProtocol] = useState<Protocol>("VLESS"); const [target, setTarget] = useState(""); const [port, setPort] = useState("443"); const [uuid, setUuid] = useState(""); const [sni, setSni] = useState(""); const [notice, setNotice] = useState(""); const [templates, setTemplates] = useState<any[]>([]);
  async function load() { try { const response = await fetch(`${PANEL_API}/api/market/templates`); setTemplates(await response.json()); } catch { /* panel may be offline */ } }
  useEffect(() => { void load(); }, []);
  async function save() { if (!dealName.trim() || !target.trim() || !Number(port)) { setNotice("Deal name, target server and port are required."); return; } try { const response = await fetch(`${PANEL_API}/api/market/templates`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dealName: dealName.trim(), price: Number(price), days: Number(days), protocol, config: { primary: { target: target.trim(), port: Number(port), uuid: protocol === "VLESS" ? uuid.trim() : undefined, password: protocol === "TROJAN" ? uuid.trim() : undefined, sni: sni.trim() || target.trim(), path: "/", headerHost: sni.trim() || target.trim() } } }) }); const data = await response.json(); setNotice(response.ok ? "Template saved. It will be used for verified matching orders." : data.error || "Template save failed."); await load(); } catch { setNotice("Template save failed."); } }
  return <View style={styles.panelBody}><Eyebrow>MARKET / SETTINGS</Eyebrow><Text style={styles.sectionTitle}>Market Deal Templates</Text><ZenoCard><Field label="DEAL NAME / EXACT MATCH" value={dealName} onChangeText={setDealName} placeholder="LITE R10" /><View style={styles.twoCol}><View style={{ flex: 1 }}><Field label="PRICE" value={price} onChangeText={setPrice} /></View><View style={{ flex: 1 }}><Field label="DAYS" value={days} onChangeText={setDays} /></View></View><View style={styles.choiceRow}><Choice label="VLESS" active={protocol === "VLESS"} onPress={() => setProtocol("VLESS")} /><Choice label="TROJAN" active={protocol === "TROJAN"} onPress={() => setProtocol("TROJAN")} /><Choice label="JSON" active={protocol === "JSON"} onPress={() => setProtocol("JSON")} /></View><Field label="TARGET SERVER" value={target} onChangeText={setTarget} placeholder="edge.example.com" /><View style={styles.twoCol}><View style={{ flex: 1 }}><Field label="PORT" value={port} onChangeText={setPort} /></View><View style={{ flex: 1 }}><Field label={protocol === "VLESS" ? "UUID" : "PASSWORD"} value={uuid} onChangeText={setUuid} /></View></View><Field label="SNI" value={sni} onChangeText={setSni} placeholder="optional" /><Text style={styles.helper}>Data limit is always UNLIMITED (0). Auto-approval remains off until the operator verifies payment.</Text><ActionButton label="Save template" icon="save-outline" onPress={() => void save()} /></ZenoCard>{templates.map((template) => <ZenoCard key={template.id}><View style={styles.rowBetween}><Text style={styles.profileName}>{template.dealName}</Text><StatusPill label={template.enabled === false ? "OFF" : "READY"} tone={template.enabled === false ? "coral" : "green"} /></View><Text style={styles.helper}>{template.protocol} · {template.days} days · {template.config?.primary?.target || "No target"}</Text></ZenoCard>)}{notice ? <Text style={styles.notice}>{notice}</Text> : null}</View>;
}

function UpdatesPanel({ updates, updateTitle, setUpdateTitle, updateBody, setUpdateBody, createUpdate }: any) { return <View style={styles.panelBody}><Eyebrow>UPDATES / ADS</Eyebrow><Text style={styles.sectionTitle}>Publish a signed notice</Text><Field label="TITLE" value={updateTitle} onChangeText={setUpdateTitle} placeholder="Maintenance notice" /><Field label="BODY" value={updateBody} onChangeText={setUpdateBody} placeholder="Announcement text" multiline /><ActionButton label="Generate ZENO-UPDATE code" icon="megaphone-outline" onPress={createUpdate} /><Divider />{updates.map((update: any) => <ZenoCard key={update.id}><Eyebrow>{update.id} · {new Date(update.timestamp).toLocaleString()}</Eyebrow><Text style={styles.profileName}>{update.title}</Text><Text style={styles.helper}>{update.body}</Text></ZenoCard>)}</View>; }

function ComplaintsPanel({ complaints, complaintCode, setComplaintCode, importComplaint }: any) { return <View style={styles.panelBody}><Eyebrow>COMPLAINTS</Eyebrow><Text style={styles.sectionTitle}>Imported support codes</Text><Field label="PASTE ZENO-COMPLAINT CODE" value={complaintCode} onChangeText={setComplaintCode} multiline /><ActionButton label="Import complaint" icon="download-outline" variant="secondary" onPress={importComplaint} />{complaints.length === 0 ? <ZenoCard style={styles.empty}><Text style={styles.emptyText}>No complaint codes imported.</Text><Text style={styles.helper}>Complaint codes are stored locally after signature validation.</Text></ZenoCard> : complaints.map((item: any) => <ZenoCard key={`${item.deviceId}-${item.timestamp}`}><MonoText>{item.deviceId}</MonoText><Text style={styles.helper}>{item.phone || "No phone supplied"}</Text><Text style={styles.helper}>{item.text}</Text></ZenoCard>)}</View>; }

function SettingsPanel({ operator, setOperator, deviceId, banId, setBanId, banReason, setBanReason, addBan, restoreText, setRestoreText }: any) {
  const [autoApprove, setAutoApprove] = useState(false);
  const [marketNotice, setMarketNotice] = useState("");
  useEffect(() => { fetch(`${PANEL_API}/api/market/settings`).then((response) => response.json()).then((data) => setAutoApprove(data.autoApproveFormatValid === true)).catch(() => setMarketNotice("Live market settings unavailable.")); }, []);
  async function toggleAutoApprove() {
    const next = !autoApprove;
    try { const response = await fetch(`${PANEL_API}/api/market/settings`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ autoApproveFormatValid: next }) }); if (!response.ok) throw new Error(); setAutoApprove(next); setMarketNotice(next ? "Auto-approve is ON. Format-valid orders will fulfill automatically when a matching template exists." : "Auto-approve is OFF. Orders require manual verification."); } catch { setMarketNotice("Could not save the live market setting."); }
  }
  function exportBackup() { void Share.share({ message: JSON.stringify({ ...operator, loggedIn: false }, null, 2), title: "ZENO operator backup" }); }
  function restoreBackup() { try { const parsed = JSON.parse(restoreText); if (!Array.isArray(parsed.trials) || !Array.isArray(parsed.bannedDevices)) throw new Error("shape"); setOperator({ ...parsed, loggedIn: true }); setRestoreText(""); } catch { /* keep restore non-destructive */ } }
  return <View style={styles.panelBody}><Eyebrow>SETTINGS & FIXTURES</Eyebrow><Text style={styles.sectionTitle}>Panel controls</Text><ZenoCard><Eyebrow>MARKET AUTOMATION</Eyebrow><Text style={styles.helper}>Auto-approve format-valid market orders (ON/OFF)</Text><ActionButton label={autoApprove ? "ON · Auto-fulfill enabled" : "OFF · Manual Verify required"} icon={autoApprove ? "flash-outline" : "hand-left-outline"} variant={autoApprove ? "primary" : "secondary"} onPress={() => void toggleAutoApprove()} />{marketNotice ? <Text style={styles.notice}>{marketNotice}</Text> : null}</ZenoCard><ZenoCard><Eyebrow>BAN DEVICE ID</Eyebrow><Field label="DEVICE ID" value={banId} onChangeText={setBanId} placeholder="ZENO-..." /><Field label="REASON" value={banReason} onChangeText={setBanReason} placeholder="reason" /><ActionButton label="Ban device" icon="ban-outline" variant="danger" onPress={addBan} />{operator.bannedDevices.map((item: any) => <View key={item.deviceId} style={styles.banRow}><MonoText>{item.deviceId}</MonoText><Text style={styles.helper}>{item.reason}</Text><Pressable onPress={() => setOperator((current: any) => ({ ...current, bannedDevices: current.bannedDevices.filter((ban: any) => ban.deviceId !== item.deviceId) }))}><Ionicons name="close-circle-outline" color={Zeno.coral} size={18} /></Pressable></View>)}</ZenoCard><ZenoCard><Eyebrow>BACKUP / RESTORE JSON</Eyebrow><Text style={styles.helper}>Export the complete local operator state or paste a previously exported JSON snapshot.</Text><ActionButton label="Export full backup" icon="share-outline" variant="secondary" onPress={exportBackup} /><Field label="RESTORE JSON" value={restoreText} onChangeText={setRestoreText} placeholder="{ ... }" multiline /><ActionButton label="Restore local state" icon="refresh-outline" variant="ghost" onPress={restoreBackup} /></ZenoCard><ZenoCard><Eyebrow>OPERATOR IDENTITY</Eyebrow><Text style={styles.helper}>Current client Device ID</Text><MonoText>{deviceId}</MonoText><Text style={styles.helper}>Live market settings and orders are stored on the panel backend.</Text></ZenoCard></View>;
}

const styles = StyleSheet.create({
  loginScreen: { alignItems: "stretch", justifyContent: "center", flexGrow: 1, paddingTop: 70 }, loginMark: { width: 70, height: 70, borderRadius: 22, backgroundColor: `${Zeno.green}14`, alignItems: "center", justifyContent: "center", alignSelf: "center", marginBottom: 18 }, loginTitle: { color: Zeno.text, fontSize: 30, fontWeight: "900", letterSpacing: 1, marginTop: 5 }, loginCopy: { color: Zeno.muted, lineHeight: 19, marginTop: 9, marginBottom: 22 }, loginCard: { gap: 13 }, loginHint: { color: Zeno.muted, fontSize: 11, lineHeight: 16 }, panelTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 15 }, panelTitle: { color: Zeno.text, fontSize: 26, fontWeight: "900", marginTop: 4 }, tabRail: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 16 }, tab: { paddingHorizontal: 9, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: Zeno.line }, tabActive: { borderColor: Zeno.green, backgroundColor: `${Zeno.green}14` }, tabText: { color: Zeno.muted, fontSize: 9, letterSpacing: 0.5, fontWeight: "800" }, tabTextActive: { color: Zeno.green }, panelBody: { gap: 12 }, sectionTitle: { color: Zeno.text, fontSize: 22, fontWeight: "900", marginTop: -5, marginBottom: 2 }, field: { gap: 6 }, input: { backgroundColor: Zeno.panel, borderColor: Zeno.line, borderWidth: 1, borderRadius: 10, color: Zeno.text, minHeight: 42, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 }, multiline: { minHeight: 84, textAlignVertical: "top" }, choiceRow: { flexDirection: "row", gap: 8 }, choice: { flex: 1, borderWidth: 1, borderColor: Zeno.line, borderRadius: 9, paddingVertical: 11, alignItems: "center" }, choiceCompact: { flex: 0, paddingHorizontal: 9, paddingVertical: 9 }, choiceActive: { borderColor: Zeno.green, backgroundColor: `${Zeno.green}14` }, choiceText: { color: Zeno.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.5 }, choiceTextActive: { color: Zeno.green }, freeNote: { flexDirection: "row", alignItems: "center", gap: 8, padding: 11, backgroundColor: `${Zeno.green}0D`, borderRadius: 10 }, freeNoteText: { color: Zeno.green, fontSize: 11, fontWeight: "700" }, twoCol: { flexDirection: "row", gap: 9 }, limitRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }, limitInput: { width: 64 }, generated: { gap: 10, padding: 13, backgroundColor: `${Zeno.cyan}0B`, borderWidth: 1, borderColor: `${Zeno.cyan}55`, borderRadius: 12 }, codeText: { color: Zeno.cyan, fontFamily: "monospace", fontSize: 10, lineHeight: 16 }, rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }, importBox: { gap: 10 }, empty: { alignItems: "center", gap: 8, paddingVertical: 28 }, emptyText: { color: Zeno.muted, fontSize: 13 }, profileCard: { gap: 12 }, profileName: { color: Zeno.text, fontSize: 18, fontWeight: "900", marginVertical: 5 }, statStrip: { flexDirection: "row", justifyContent: "space-between", gap: 5, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: Zeno.line }, stat: { flex: 1 }, statValue: { color: Zeno.text, fontSize: 13, fontWeight: "800", marginTop: 4 }, profileMeta: { color: Zeno.muted, fontSize: 11 }, buttonWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, smallAction: { minHeight: 34, flexGrow: 1, paddingHorizontal: 9 }, dashboardGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, dash: { width: "47%", minHeight: 90 }, dashValue: { color: Zeno.green, fontSize: 24, fontWeight: "900", marginTop: 12 }, metricLabel: { color: Zeno.text, fontSize: 13 }, helper: { color: Zeno.muted, fontSize: 11, lineHeight: 17, marginTop: 6 }, banRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Zeno.line }, notice: { color: Zeno.green, fontSize: 12, lineHeight: 17, textAlign: "center", paddingVertical: 7 }, error: { color: Zeno.coral, fontSize: 12 }, footer: { color: Zeno.muted, textAlign: "center", fontSize: 9, letterSpacing: 0.8, marginTop: 12 },
});
