require("dotenv").config();
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { ethers } = require("ethers");

const PORT = Number(process.env.PORT || 8787);
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const JWT_SECRET = process.env.JWT_SECRET || "";
const DEPOSIT_ADDRESS = (process.env.DEPOSIT_ADDRESS || "").trim().toLowerCase();
const BSC_RPC = process.env.BSC_RPC || "https://bsc-dataseed.binance.org";
const DATA_FILE = path.resolve(process.env.DATA_FILE || "./data.json");
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "*";
const ADMIN_KEY = process.env.ADMIN_KEY || "";

// عقد USDT (BEP-20) على شبكة BSC الرئيسية
const USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const ERC20_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function transfer(address to, uint256 amount) returns (bool)"
];

if (!JWT_SECRET || JWT_SECRET.includes("ضع_هنا")) {
  console.warn("تحذير: يرجى تعيين JWT_SECRET قوي في ملف .env");
}
if (!ADMIN_KEY || ADMIN_KEY.includes("ضع_مفتاحاً")) {
  console.warn("تحذير: يرجى تعيين ADMIN_KEY قوي في ملف .env");
}

const app = express();
const oauthClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
const provider = new ethers.JsonRpcProvider(BSC_RPC);
const usdtContract = new ethers.Contract(USDT_CONTRACT, ERC20_ABI, provider);

// إعداد CORS
const allowedOrigins = ALLOW_ORIGIN === "*"
  ? "*"
  : ALLOW_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (allowedOrigins === "*" || !origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-admin-key"]
  })
);

app.use(express.json());

// قراءة وكتابة قاعدة البيانات المحلية (JSON)
function loadDb() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = { users: {}, deposits: [], withdrawals: [] };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const parsed = JSON.parse(raw || "{}");
  return {
    users: parsed.users || {},
    deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
    withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : []
  };
}

function saveDb(db) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tempPath = `${DATA_FILE}.${process.pid}.tmp`; fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), "utf8"); fs.renameSync(tempPath, DATA_FILE); }  function isValidEvmAddress(addr) { return typeof addr === "string" && /^0x[a-fA-F0-9]{40}$/.test(addr.trim()); }  function getOrCreateUser(db, key) { if (!db.users[key]) { db.users[key] = { id: key, walletAddress: isValidEvmAddress(key) ? key.toLowerCase() : null, email: null, balanceUsd: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }; } return db.users[key]; }  // التحقق من رمز JWT للمستخدم function requireAuth(req, res, next) { const authHeader = req.headers.authorization \vert{}\vert{} ""; const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : ""; if (!token) { return res.status(401).json({ error: "Missing Bearer token" }); } try { req.userPayload = jwt.verify(token, JWT_SECRET); return next(); } catch { return res.status(401).json({ error: "Invalid or expired token" }); } }  // التحقق من صلاحية الإدارة function requireAdmin(req, res, next) { const key = req.headers["x-admin-key"] \vert{}\vert{} req.body?.adminKey \vert{}\vert{} ""; if (!ADMIN_KEY \vert{}\vert{} key !== ADMIN_KEY) { return res.status(403).json({ error: "Forbidden: invalid admin key" }); } return next(); }  // فحص الصحة والإعدادات العامة app.get("/health", async (req, res) => { try { const blockNumber = await provider.getBlockNumber(); return res.json({ ok: true, port: PORT, depositAddress: DEPOSIT_ADDRESS \vert{}\vert{} null, bscBlockNumber: blockNumber }); } catch (err) { return res.status(500).json({ ok: false, error: err.message }); } });  // تسجيل الدخول عبر Google ID Token أو عنوان محفظة وإصدار JWT app.post("/auth/login", async (req, res) => { try { const { idToken, walletAddress } = req.body \vert{}\vert{} {}; const db = loadDb();  if (idToken) { if (!oauthClient \vert{}\vert{} !GOOGLE_CLIENT_ID) { return res.status(500).json({ error: "GOOGLE_CLIENT_ID is not configured" }); } const ticket = await oauthClient.verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID }); const payload = ticket.getPayload(); const userId = `google:${payload.sub}`;
      const user = getOrCreateUser(db, userId);
      user.email = payload.email || user.email;
      if (isValidEvmAddress(walletAddress)) {
        user.walletAddress = walletAddress.trim().toLowerCase();
      }
      user.updatedAt = new Date().toISOString();
      saveDb(db);

      const token = jwt.sign({ sub: userId, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
      return res.json({ ok: true, token, user });
    }

    if (isValidEvmAddress(walletAddress)) {
      const normalized = walletAddress.trim().toLowerCase();
      const user = getOrCreateUser(db, normalized);
      user.walletAddress = normalized;
      user.updatedAt = new Date().toISOString();
      saveDb(db);

      const token = jwt.sign({ sub: normalized, walletAddress: normalized }, JWT_SECRET, {
        expiresIn: "7d"
      });
      return res.json({ ok: true, token, user });
    }

    return res.status(400).json({ error: "Provide a valid idToken or walletAddress" });
  } catch (err) {
    return res.status(401).json({ error: err.message || "Authentication failed" });
  }
});

// مزامنة بيانات المستخدم والمحفظة
app.post("/api/wallet/sync", requireAuth, (req, res) => {
  const db = loadDb();
  const userId = req.userPayload.sub;
  const user = getOrCreateUser(db, userId);
  const { walletAddress } = req.body || {};

  if (walletAddress !== undefined) {
    if (!isValidEvmAddress(walletAddress)) {
      return res.status(400).json({ error: "Invalid walletAddress" });
    }
    user.walletAddress = walletAddress.trim().toLowerCase();
  }

  user.updatedAt = new Date().toISOString();
  saveDb(db);
  return res.json({ ok: true, user });
});

// تأكيد إيداع USDT (BEP-20) عبر التحقق من txHash على شبكة BSC
app.post("/api/deposit/verify", requireAuth, async (req, res) => {
  try {
    const { txHash } = req.body || {};
    if (!txHash || typeof txHash !== "string" || !/^0x[a-fA-F0-9]{64}$/.test(txHash.trim())) {
      return res.status(400).json({ error: "Invalid txHash" });
    }
    if (!isValidEvmAddress(DEPOSIT_ADDRESS)) {
      return res.status(500).json({ error: "DEPOSIT_ADDRESS is not configured" });
    }

    const cleanHash = txHash.trim().toLowerCase();
    const db = loadDb();

    if (db.deposits.some((d) => d.txHash === cleanHash)) {
      return res.status(409).json({ error: "Transaction already credited" });
    }

    const receipt = await provider.getTransactionReceipt(cleanHash);
    if (!receipt || receipt.status !== 1) {
      return res.status(400).json({ error: "Transaction not confirmed or failed on BSC" });
    }

    // فحص Transfer event على عقد USDT (BEP-20) متجهاً إلى DEPOSIT_ADDRESS
    const transferTopic = ethers.id("Transfer(address,address,uint256)");
    const decimals = await usdtContract.decimals();
    let creditedAmount = 0;

    for (const log of receipt.logs) {
      if (
        log.address.toLowerCase() === USDT_CONTRACT.toLowerCase() &&
        log.topics &&
        log.topics[0] === transferTopic &&
        log.topics.length >= 3
      ) {
        const toAddr = ("0x" + log.topics[2].slice(26)).toLowerCase();
        if (toAddr === DEPOSIT_ADDRESS) {
          const rawAmount = BigInt(log.data);
          creditedAmount += Number(ethers.formatUnits(rawAmount, decimals));
        }
      }
    }

    if (creditedAmount <= 0) {
      return res.status(400).json({ error: "No USDT transfer to DEPOSIT_ADDRESS found in receipt" });
    }

    const user = getOrCreateUser(db, req.userPayload.sub);
    user.balanceUsd = Number((Number(user.balanceUsd || 0) + creditedAmount).toFixed(6));
    user.updatedAt = new Date().toISOString();

    const record = {
      id: crypto.randomUUID(),
      userId: user.id,
      txHash: cleanHash,
      amountUsd: creditedAmount,
      createdAt: new Date().toISOString()
    };
    db.deposits.push(record);
    saveDb(db);

    return res.json({ ok: true, deposit: record, balanceUsd: user.balanceUsd });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Deposit verification failed" });
  }
});

// إنشاء طلب سحب (يُخصم مؤقتاً ويُوضع في قائمة الانتظار لاعتماده من الإدارة)
app.post("/api/withdraw", requireAuth, (req, res) => {
  const { amountUsd, destinationAddress } = req.body || {};
  const amount = Number(amountUsd);
  const db = loadDb();
  const user = getOrCreateUser(db, req.userPayload.sub);
  const targetWallet = (destinationAddress || user.walletAddress || "").trim().toLowerCase();

  if (!isValidEvmAddress(targetWallet)) {
    return res.status(400).json({ error: "Valid destination wallet address is required" });
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: "Amount must be greater than 0" });
  }
  if (Number(user.balanceUsd || 0) < amount) {
    return res.status(400).json({ error: "Insufficient balance" });
  }

  user.balanceUsd = Number((Number(user.balanceUsd) - amount).toFixed(6));
  user.updatedAt = new Date().toISOString();

  const withdrawal = {
    id: crypto.randomUUID(),
    userId: user.id,
    toAddress: targetWallet,
    amountUsd: amount,
    status: "pending", // pending | approved | rejected
    txHash: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.withdrawals.push(withdrawal);
  saveDb(db);

  return res.json({ ok: true, withdrawal, balanceUsd: user.balanceUsd });
});

// لوحة الإدارة: عرض السحوبات
app.get("/api/admin/withdrawals", requireAdmin, (req, res) => {
  const db = loadDb();
  return res.json({ ok: true, withdrawals: db.withdrawals });
});

// لوحة الإدارة: اعتماد أو رفض طلب سحب
app.post("/api/admin/withdrawals/:id/decision", requireAdmin, async (req, res) => {
  const { action, txHash } = req.body || {}; // action: "approve" | "reject"
  const db = loadDb();
  const item = db.withdrawals.find((w) => w.id === req.params.id);

  if (!item) {
    return res.status(404).json({ error: "Withdrawal request not found" });
  }
  if (item.status !== "pending") {
    return res.status(400).json({ error: `Request is already ${item.status}` });
  }

  if (action === "reject") {
    const user = getOrCreateUser(db, item.userId);
    user.balanceUsd = Number((Number(user.balanceUsd || 0) + Number(item.amountUsd)).toFixed(6));
    user.updatedAt = new Date().toISOString();
    item.status = "rejected";
    item.updatedAt = new Date().toISOString();
    saveDb(db);
    return res.json({ ok: true, withdrawal: item, refundedBalanceUsd: user.balanceUsd });
  }

  if (action === "approve") {
    item.status = "approved";
    if (txHash) item.txHash = String(txHash).trim();
    item.updatedAt = new Date().toISOString();
    saveDb(db);
    return res.json({ ok: true, withdrawal: item });
  }

  return res.status(400).json({ error: "Invalid action. Use 'approve' or 'reject'" });
});

app.listen(PORT, () => {
  console.log(`Standalone server running on http://localhost:${PORT}`);
});
app.post("/api/trade/order", async (req, res) => {
  // معالجة الطلب وإرجاع JSON
});
