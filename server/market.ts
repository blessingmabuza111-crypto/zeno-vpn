import type { Express, Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "./db";
import { autoTrials, marketDealTemplates, marketSettings, onlineOrders } from "../drizzle/schema";

const DEFAULT_DEALS = [
  ["LITE R10", 10, 7], ["LITE R18", 18, 14], ["LITE R25", 25, 20], ["LITE R35", 35, 25], ["LITE R50", 50, 30],
  ["PREMIUM R15", 15, 7], ["PREMIUM R25", 25, 14], ["PREMIUM R45", 45, 20], ["PREMIUM R55", 55, 25], ["PREMIUM R70", 70, 30],
] as const;

type TemplateInput = { dealName: string; price: number; days: number; protocol: "VLESS" | "TROJAN" | "JSON"; config: Record<string, unknown>; enabled?: boolean };
type OrderInput = { name: string; code: string; paymentMethod: "Airtime" | "1Voucher" | "OTT Voucher"; recipientNumber: string; deviceId: string; phone: string; dealName: string; price: number; days: number };

const memory = { templates: [] as any[], orders: [] as any[], trials: [] as any[] };
let memoryAutoApprove = false;
const now = () => new Date();
const id = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
const clean = (v: unknown) => typeof v === "string" ? v.trim() : "";

function validPaymentCode(method: string, code: string) {
  if (!code || code.length < 4 || code.length > 120) return false;
  if (method === "Airtime") return /^(\*\d{2,4}\*[\d*#]+|\d{8,})$/.test(code.replace(/\s/g, ""));
  return /^[A-Za-z0-9][A-Za-z0-9\- ]{3,119}$/.test(code);
}
function trialCode(trial: any) {
  const body = Buffer.from(JSON.stringify(trial)).toString("base64url");
  let hash = 2166136261;
  for (const char of `zeno-offline-v1::local-operator-key:${body}`) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return `ZENO-TRIAL-${body}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
function toTemplate(row: any) { return { ...row, enabled: row.enabled === 1 || row.enabled === true, config: typeof row.config === "string" ? JSON.parse(row.config) : row.config }; }
function toOrder(row: any) { return { ...row, verifiedAt: row.verifiedAt instanceof Date ? row.verifiedAt.toISOString() : row.verifiedAt, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt }; }

async function listTemplates() {
  const db = await getDb();
  if (!db) return memory.templates.length ? memory.templates : DEFAULT_DEALS.map(([dealName, price, days]) => ({ id: `${dealName}-${days}`, dealName, price, days, protocol: "VLESS", config: {}, enabled: false }));
  try { return (await db.select().from(marketDealTemplates).orderBy(desc(marketDealTemplates.updatedAt))).map(toTemplate); } catch { return memory.templates; }
}
async function findTemplate(dealName: string, days: number) {
  const templates = await listTemplates();
  return templates.find((t: any) => t.dealName === dealName && Number(t.days) === days && t.enabled !== false);
}

async function getAutoApprove() {
  const db = await getDb();
  try { if (db) { const rows = await db.select().from(marketSettings).where(eq(marketSettings.id, 1)).limit(1); return rows[0]?.autoApproveFormatValid === 1; } } catch { /* fallback */ }
  return memoryAutoApprove;
}

async function fulfillOrder(order: any, db: any) {
  const template = await findTemplate(clean(order.dealName), Number(order.days));
  if (!template) return { error: "Create and enable a matching Market Deal Template first" };
  const trial = { trialId: `TR-${order.id}`, trialName: `${order.dealName} · ${order.days} DAYS`, trialType: "PAID", deviceLocked: true, deviceId: order.deviceId, expiry: new Date(Date.now() + order.days * 86400000).toISOString(), protocol: template.protocol, primary: template.config.primary ?? { target: "", port: 443 }, backup: template.config.backup, xrayConfig: template.config.xrayConfig, dataLimitBytes: 0, status: "ACTIVE", nonce: id("N"), orderId: order.id };
  const code = trialCode(trial);
  const trialRow = { id: trial.trialId, orderId: order.id, deviceId: order.deviceId, trial: JSON.stringify(trial), code, status: "ACTIVE" as const, expiresAt: new Date(trial.expiry), createdAt: now() };
  if (db) {
    await db.update(onlineOrders).set({ status: "VERIFIED", fulfillmentStatus: "FULFILLED", verifiedAt: now() }).where(eq(onlineOrders.id, order.id));
    await db.insert(autoTrials).values(trialRow);
  } else {
    order.status = "VERIFIED"; order.fulfillmentStatus = "FULFILLED"; order.verifiedAt = now();
    memory.trials = [trialRow, ...memory.trials.filter((t) => t.orderId !== order.id)];
  }
  return { trial, code };
}

export function registerMarketRoutes(app: Express) {
  app.get("/api/market/settings", async (_req, res) => res.json({ autoApproveFormatValid: await getAutoApprove() }));
  app.put("/api/market/settings", async (req, res) => {
    const enabled = req.body?.autoApproveFormatValid === true;
    const db = await getDb();
    try { if (db) await db.insert(marketSettings).values({ id: 1, autoApproveFormatValid: enabled ? 1 : 0 }).onDuplicateKeyUpdate({ set: { autoApproveFormatValid: enabled ? 1 : 0 } }); else memoryAutoApprove = enabled; } catch { memoryAutoApprove = enabled; }
    return res.json({ autoApproveFormatValid: enabled });
  });

  app.get("/api/market/deals", async (_req, res) => {
    const templates = await listTemplates();
    res.json(DEFAULT_DEALS.map(([dealName, price, days]) => ({ dealName, price, days, template: templates.find((t: any) => t.dealName === dealName && Number(t.days) === days) ?? null })));
  });

  app.get("/api/market/templates", async (_req, res) => res.json(await listTemplates()));
  app.post("/api/market/templates", async (req, res) => {
    const body = req.body as TemplateInput;
    if (!clean(body.dealName) || !Number.isFinite(body.price) || !Number.isInteger(body.days) || body.days < 1 || !["VLESS", "TROJAN", "JSON"].includes(body.protocol) || !body.config) return res.status(400).json({ error: "dealName, price, days, protocol and config are required" });
    const row = { id: id("TPL"), dealName: clean(body.dealName), price: Number(body.price), days: body.days, protocol: body.protocol, config: JSON.stringify(body.config), enabled: body.enabled === false ? 0 : 1, createdAt: now(), updatedAt: now() };
    const db = await getDb();
    try { if (db) { await db.insert(marketDealTemplates).values(row); return res.status(201).json(toTemplate(row)); } } catch { /* fallback keeps local development usable */ }
    memory.templates = [row, ...memory.templates.filter((t) => !(t.dealName === row.dealName && t.days === row.days))];
    return res.status(201).json(toTemplate(row));
  });

  app.get("/api/orders", async (_req, res) => {
    const db = await getDb();
    try { if (db) return res.json((await db.select().from(onlineOrders).orderBy(desc(onlineOrders.createdAt))).map(toOrder)); } catch { /* fallback */ }
    return res.json(memory.orders.map(toOrder));
  });
  app.post("/api/orders", async (req, res) => {
    const body = req.body as OrderInput;
    if (!clean(body.name) || !clean(body.deviceId) || !clean(body.phone) || !clean(body.dealName) || !Number.isInteger(body.days) || !validPaymentCode(body.paymentMethod, clean(body.code))) return res.status(400).json({ error: "Invalid order details or payment code format" });
    const order = { id: id("ORD"), name: clean(body.name), code: clean(body.code), paymentMethod: body.paymentMethod, recipientNumber: clean(body.recipientNumber), deviceId: clean(body.deviceId), phone: clean(body.phone), dealName: clean(body.dealName), price: Number(body.price), days: body.days, status: "PENDING" as const, fulfillmentStatus: "WAITING_VERIFICATION" as const, createdAt: now(), verifiedAt: null };
    const db = await getDb();
    try { if (db) await db.insert(onlineOrders).values(order); else memory.orders.unshift(order); } catch { memory.orders.unshift(order); }
    if (await getAutoApprove()) {
      try { const fulfilled = await fulfillOrder(order, db); if (!fulfilled.error) return res.status(201).json({ accepted: true, order: toOrder(order), message: "Order verified and fulfilled automatically.", trial: { ...fulfilled.trial, code: fulfilled.code } }); } catch { /* leave pending when the matching template is unavailable */ }
    }
    return res.status(201).json({ accepted: true, order: toOrder(order), message: "Order sent — verifying payment..." });
  });

  app.post("/api/orders/:id/verify", async (req, res) => {
    const orderId = req.params.id;
    const db = await getDb(); let order: any;
    try { if (db) { const rows = await db.select().from(onlineOrders).where(eq(onlineOrders.id, orderId)).limit(1); order = rows[0]; } } catch { /* fallback */ }
    order ||= memory.orders.find((o) => o.id === orderId);
    if (!order) return res.status(404).json({ error: "Order not found" });
    const fulfilled = await fulfillOrder(order, db);
    if (fulfilled.error) return res.status(409).json({ error: fulfilled.error });
    return res.json({ ok: true, order: toOrder(order), trial: { ...fulfilled.trial, code: fulfilled.code } });
  });

  app.get("/api/client/auto-trial", async (req, res) => {
    const deviceId = clean(req.query.deviceId); if (!deviceId) return res.status(400).json({ error: "deviceId is required" });
    const db = await getDb(); let rows: any[] = [];
    try { if (db) rows = await db.select().from(autoTrials).where(and(eq(autoTrials.deviceId, deviceId), eq(autoTrials.status, "ACTIVE"))).orderBy(desc(autoTrials.createdAt)); } catch { rows = []; }
    const trial = rows[0] ?? memory.trials.find((t) => t.deviceId === deviceId && t.status === "ACTIVE");
    if (!trial) return res.json({ available: false });
    const payload = typeof trial.trial === "string" ? JSON.parse(trial.trial) : trial.trial;
    if (new Date(payload.expiry).getTime() <= Date.now()) return res.json({ available: false, expired: true });
    return res.json({ available: true, trial: payload, code: trial.code });
  });

  app.post("/api/client/auto-trial/:id/status", async (req, res) => {
    const status = ["ACTIVE", "SUSPENDED", "STOPPED"].includes(req.body?.status) ? req.body.status : null; if (!status) return res.status(400).json({ error: "Invalid status" });
    const db = await getDb(); try { if (db) await db.update(autoTrials).set({ status }).where(eq(autoTrials.id, req.params.id)); } catch { /* fallback */ }
    const trial = memory.trials.find((t) => t.id === req.params.id); if (trial) trial.status = status;
    res.json({ ok: true, status });
  });
}
