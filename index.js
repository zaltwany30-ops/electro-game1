#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════
 *  ElectroTycoon 3D — Cloud Account Server
 *  Node.js فقط، بدون أي مكتبات خارجية (zero dependencies)
 *
 *  التشغيل:
 *    GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com \
 *    JWT_SECRET=سر_طويل_عشوائي \
 *    DEPOSIT_ADDRESS=0x... \
 *    node server/index.js
 *
 *  المنفذ: PORT (افتراضي 8787)
 * ═══════════════════════════════════════════════════════════════
 */
"use strict";

const http = require("http");
const https = require("https");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

/* ─────────────── الإعدادات ─────────────── */
const CFG = {
  PORT: Number(process.env.PORT || 8787),
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  JWT_SECRET: process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex"),
  DEPOSIT_ADDRESS: (process.env.DEPOSIT_ADDRESS || "").toLowerCase(),
  USDT_BEP20: "0x55d398326f99059ff775485246999027b3197955",
  RPC: process.env.BSC_RPC || "https://bsc-dataseed.binance.org",
  DATA: process.env.DATA_FILE || path.join(__dirname, "data.json"),
  ORIGIN: process.env.ALLOW_ORIGIN || "*",
  ADMIN_KEY: process.env.ADMIN_KEY || "",
  MIN_DEPOSIT: 0.5,
  MIN_WITHDRAW: 5,
  MAX_WITHDRAW: 500
};

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

/* ─────────────── التخزين ─────────────── */
let DB = { users: {}, ledger: [], withdrawals: [], usedTx: {} };
try {
  if (fs.existsSync(CFG.DATA)) DB = Object.assign(DB, JSON.parse(fs.readFileSync(CFG.DATA, "utf8")));
} catch (e) { console.error("⚠️  تعذّر قراءة data.json — بدء قاعدة جديدة"); }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = CFG.DATA + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(DB, null, 1));
    fs.renameSync(tmp, CFG.DATA);
  }, 120);
}

/* ─────────────── أدوات ─────────────── */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const now = () => Date.now();

function b64u(buf) {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function signJwt(payload, days) {
  const head = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64u(JSON.stringify(Object.assign({}, payload, {
    iat: Math.floor(now() / 1000),
    exp: Math.floor(now() / 1000) + (days || 30) * 86400
  })));
  const sig = b64u(crypto.createHmac("sha256", CFG.JWT_SECRET).update(head + "." + body).digest());
  return head + "." + body + "." + sig;
}
function verifyJwt(tok) {
  try {
    const parts = String(tok).split(".");
    if (parts.length !== 3) return null;
    const expect = b64u(crypto.createHmac("sha256", CFG.JWT_SECRET).update(parts[0] + "." + parts[1]).digest());
    if (parts[2] !== expect) return null;
    const p = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (p.exp && p.exp * 1000 < now()) return null;
    return p;
  } catch (e) { return null; }
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on("error", reject);
  });
}
function postJson(url, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const data = JSON.stringify(body);
    const req = https.request({
      hostname: u.hostname, path: u.pathname + u.search, method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }
    }, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    });
    req.on("error", reject);
    req.write(data); req.end();
  });
}

/* ─────────────── المستخدمون ─────────────── */
function newUser(profile) {
  return {
    id: "u_" + crypto.randomBytes(9).toString("hex"),
    googleSub: profile.sub || null,
    email: profile.email || null,
    name: profile.name || "لاعب",
    picture: profile.picture || "",
    createdAt: now(),
    balances: { chips: 10, real: 0, commission: 0 },
    wallet: null,
    stats: { games: 0, wagered: 0, won: 0 },
    banned: false
  };
}
function publicUser(u) {
  return {
    id: u.id, email: u.email, name: u.name, picture: u.picture,
    balances: u.balances, wallet: u.wallet, stats: u.stats, createdAt: u.createdAt
  };
}
function findOrCreateByGoogle(p) {
  let u = Object.values(DB.users).find((x) => x.googleSub === p.sub);
  if (!u) { u = newUser(p); DB.users[u.id] = u; save(); }
  else {
    u.name = p.name || u.name; u.email = p.email || u.email; u.picture = p.picture || u.picture;
    save();
  }
  return u;
}

/* ─────────────── التحقق من Google ─────────────── */
async function verifyGoogleIdToken(idToken) {
  if (!CFG.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID غير مضبوط على الخادم");
  const info = await getJson("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
  if (!info || info.error_description) throw new Error(info.error_description || "رمز Google غير صالح");
  if (info.aud !== CFG.GOOGLE_CLIENT_ID) throw new Error("الرمز صادر لتطبيق آخر (aud mismatch)");
  if (info.iss !== "accounts.google.com" && info.iss !== "https://accounts.google.com") throw new Error("مُصدر غير موثوق");
  if (Number(info.exp) * 1000 < now()) throw new Error("انتهت صلاحية الرمز");
  return { sub: info.sub, email: info.email, name: info.name || info.email, picture: info.picture };
}

/* ─────────────── التحقق من الإيداع على BSC ─────────────── */
async function verifyDepositOnChain(hash) {
  hash = String(hash || "").trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(hash)) throw new Error("صيغة TxHash غير صحيحة");
  if (!CFG.DEPOSIT_ADDRESS || /^0x0{40}$/.test(CFG.DEPOSIT_ADDRESS)) throw new Error("عنوان الإيداع غير مضبوط على الخادم");
  if (DB.usedTx[hash]) throw new Error("هذه المعاملة معتمدة مسبقاً");

  const rc = await postJson(CFG.RPC, { jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [hash] });
  if (rc.error) throw new Error("RPC: " + rc.error.message);
  const rec = rc.result;
  if (!rec) throw new Error("المعاملة غير مؤكدة بعد");
  if (rec.status !== "0x1") throw new Error("المعاملة فشلت على الشبكة");

  let total = BigInt(0), hits = 0;
  for (const l of rec.logs || []) {
    if (!l.address || l.address.toLowerCase() !== CFG.USDT_BEP20) continue;
    if (!l.topics || !l.topics[0] || l.topics[0].toLowerCase() !== TRANSFER_TOPIC) continue;
    if (!l.topics[2] || l.topics[2].toLowerCase().slice(-40) !== CFG.DEPOSIT_ADDRESS.slice(2)) continue;
    total += BigInt(l.data); hits++;
  }
  if (!hits) throw new Error("لا يوجد تحويل USDT إلى عنوان المنصة");
  const usd = Number(total) / 1e18;
  if (usd < CFG.MIN_DEPOSIT) throw new Error("المبلغ أقل من الحد الأدنى (" + CFG.MIN_DEPOSIT + "$)");
  return { usd: usd, from: rec.from, block: parseInt(rec.blockNumber, 16) };
}

/* ─────────────── HTTP ─────────────── */
function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": CFG.ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store"
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let d = "", n = 0;
    req.on("data", (c) => { n += c.length; if (n > 1e6) { reject(new Error("body too large")); req.destroy(); } d += c; });
    req.on("end", () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(new Error("JSON غير صالح")); } });
    req.on("error", reject);
  });
}
function auth(req) {
  const h = req.headers.authorization || "";
  const tok = h.indexOf("Bearer ") === 0 ? h.slice(7) : "";
  const p = verifyJwt(tok);
  if (!p || !DB.users[p.uid]) return null;
  return DB.users[p.uid];
}

const routes = {
  "GET /api/health": async () => ({
    ok: true, service: "electrotycoon-cloud", version: "1.0.0",
    google: !!CFG.GOOGLE_CLIENT_ID, deposit: !!CFG.DEPOSIT_ADDRESS, users: Object.keys(DB.users).length
  }),

  "POST /api/auth/google": async (req) => {
    const b = await readBody(req);
    if (!b.credential) throw new Error("credential مطلوب");
    const profile = await verifyGoogleIdToken(b.credential);
    const u = findOrCreateByGoogle(profile);
    if (u.banned) throw new Error("الحساب محظور");
    return { token: signJwt({ uid: u.id }), user: publicUser(u) };
  },

  "GET /api/me": async (req) => {
    const u = auth(req);
    if (!u) return { error: "غير مصرّح", code: 401 };
    return { user: publicUser(u) };
  },

  "POST /api/wallet/link": async (req) => {
    const u = auth(req); if (!u) return { error: "غير مصرّح", code: 401 };
    const b = await readBody(req);
    const addr = String(b.address || "").toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(addr)) throw new Error("عنوان غير صالح");
    const taken = Object.values(DB.users).find((x) => x.wallet === addr && x.id !== u.id);
    if (taken) throw new Error("العنوان مرتبط بحساب آخر");
    u.wallet = addr; save();
    return { user: publicUser(u) };
  },

  "POST /api/game/result": async (req) => {
    const u = auth(req); if (!u) return { error: "غير مصرّح", code: 401 };
    const b = await readBody(req);
    const game = String(b.game || "unknown").slice(0, 24);
    const delta = Math.max(-50, Math.min(50, Number(b.delta) || 0));
    if (!delta) throw new Error("delta مطلوب");
    u.balances.chips = r2(u.balances.chips + delta);
    if (u.balances.chips < 0) u.balances.chips = 0;
    u.stats.games++;
    if (delta > 0) u.stats.won = r2(u.stats.won + delta);
    DB.ledger.unshift({ id: crypto.randomBytes(6).toString("hex"), uid: u.id, game: game, delta: r2(delta), at: now() });
    DB.ledger = DB.ledger.slice(0, 2000);
    save();
    return { balances: u.balances };
  },

  "POST /api/deposit/verify": async (req) => {
    const u = auth(req); if (!u) return { error: "غير مصرّح", code: 401 };
    const b = await readBody(req);
    const info = await verifyDepositOnChain(b.txHash);
    const hash = String(b.txHash).toLowerCase();
    DB.usedTx[hash] = { uid: u.id, at: now(), usd: info.usd };
    u.balances.real = r2(u.balances.real + info.usd);
    DB.ledger.unshift({ id: crypto.randomBytes(6).toString("hex"), uid: u.id, game: "deposit", delta: r2(info.usd), tx: hash, at: now() });
    save();
    return { balances: u.balances, amount: r2(info.usd), from: info.from, block: info.block };
  },

  "POST /api/withdraw/request": async (req) => {
    const u = auth(req); if (!u) return { error: "غير مصرّح", code: 401 };
    const b = await readBody(req);
    const amt = r2(b.amount), to = String(b.address || "").toLowerCase();
    if (!(amt >= CFG.MIN_WITHDRAW)) throw new Error("الحد الأدنى للسحب " + CFG.MIN_WITHDRAW + "$");
    if (amt > CFG.MAX_WITHDRAW) throw new Error("الحد الأقصى للسحب " + CFG.MAX_WITHDRAW + "$");
    if (!/^0x[0-9a-f]{40}$/.test(to)) throw new Error("عنوان غير صالح");
    if (u.balances.real < amt) throw new Error("الرصيد غير كافٍ");
    u.balances.real = r2(u.balances.real - amt);
    const w = { id: crypto.randomBytes(8).toString("hex"), uid: u.id, amount: amt, address: to, status: "pending", at: now() };
    DB.withdrawals.unshift(w); save();
    return { withdrawal: w, balances: u.balances };
  },

  "GET /api/ledger": async (req) => {
    const u = auth(req); if (!u) return { error: "غير مصرّح", code: 401 };
    return {
      ledger: DB.ledger.filter((x) => x.uid === u.id).slice(0, 60),
      withdrawals: DB.withdrawals.filter((x) => x.uid === u.id).slice(0, 30)
    };
  },

  "GET /api/admin/withdrawals": async (req, url) => {
    if (!CFG.ADMIN_KEY || url.searchParams.get("key") !== CFG.ADMIN_KEY) return { error: "غير مصرّح", code: 401 };
    return { withdrawals: DB.withdrawals.slice(0, 100) };
  },
  "POST /api/admin/withdrawals/decide": async (req, url) => {
    if (!CFG.ADMIN_KEY || url.searchParams.get("key") !== CFG.ADMIN_KEY) return { error: "غير مصرّح", code: 401 };
    const b = await readBody(req);
    const w = DB.withdrawals.find((x) => x.id === b.id);
    if (!w) throw new Error("الطلب غير موجود");
    if (w.status !== "pending") throw new Error("تمت معالجته مسبقاً");
    w.status = b.approve ? "approved" : "rejected";
    w.decidedAt = now();
    if (!b.approve) { const u = DB.users[w.uid]; if (u) u.balances.real = r2(u.balances.real + w.amount); }
    save();
    return { withdrawal: w };
  }
};

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url, "http://localhost");
  const key = req.method + " " + url.pathname;
  const fn = routes[key];
  if (!fn) return send(res, 404, { error: "المسار غير موجود" });
  try {
    const out = await fn(req, url);
    const code = out && out.code ? out.code : 200;
    send(res, code, out);
  } catch (e) {
    send(res, 400, { error: e && e.message ? e.message : "خطأ" });
  }
});

server.listen(CFG.PORT, () => {
  console.log("╔══════════════════════════════════════════════╗");
  console.log("║  ElectroTycoon Cloud  —  http://0.0.0.0:" + CFG.PORT);
  console.log("╚══════════════════════════════════════════════╝");
  console.log(" Google Client ID :", CFG.GOOGLE_CLIENT_ID ? "✅ مضبوط" : "❌ غير مضبوط");
  console.log(" Deposit Address  :", CFG.DEPOSIT_ADDRESS ? "✅ " + CFG.DEPOSIT_ADDRESS : "❌ غير مضبوط");
  console.log(" Storage          :", CFG.DATA);
});
