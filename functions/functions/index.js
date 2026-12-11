const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

setGlobalOptions({ region: "europe-west1", maxInstances: 10, cors: true });

const db = admin.firestore();
const { FieldValue } = admin.firestore;

const BSC_RPC_URL = "https://bsc-dataseed.binance.org/";
const USDT_BEP20_CONTRACT = "0x55d398326f99059ff775485246999027b3197955";
const PLATFORM_TREASURY_WALLET = (process.env.PLATFORM_WALLET || "").toLowerCase();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "zaltwany30@gmail.com").toLowerCase();

const FEE_RATE = 0.02;
const MIN_DEPOSIT_USD = 1;
const MAX_DEPOSIT_USD = 1000;
const MIN_WITHDRAW_USD = 1;
const MAX_WITHDRAW_USD = 50000;

const DEFAULT_PRICES_USD = {
  BTC: 95000,
  ETH: 3200,
  SOL: 210,
  BNB: 650,
  USDT: 1,
  IQD: 1 / 1310,
  SAR: 1 / 3.75,
  AED: 1 / 3.6725
};

function roundUsd(v) {
  return Number((Number(v) || 0).toFixed(2));
}

function roundQty(v) {
  return Number((Number(v) || 0).toFixed(8));
}

function isAdminUser(auth) {
  if (!auth) return false;
  if (auth.token?.admin === true) return true;
  return String(auth.token?.email || "").toLowerCase() === ADMIN_EMAIL;
}

function readRealBalance(userData) {
  if (!userData) return 0;
  if (typeof userData.realBalanceUsd === "number" && Number.isFinite(userData.realBalanceUsd)) {
    return roundUsd(userData.realBalanceUsd);
  }
  if (typeof userData.real === "number" && Number.isFinite(userData.real)) {
    return roundUsd(userData.real);
  }
  return 0;
}

function normalizePortfolio(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  return {
    BTC: Math.max(0, Number(p.BTC) || 0),
    ETH: Math.max(0, Number(p.ETH) || 0),
    SOL: Math.max(0, Number(p.SOL) || 0),
    BNB: Math.max(0, Number(p.BNB) || 0),
    USDT: Math.max(0, Number(p.USDT) || 0),
    IQD: Math.max(0, Number(p.IQD) || 0),
    SAR: Math.max(0, Number(p.SAR) || 0),
    AED: Math.max(0, Number(p.AED) || 0)
  };
}

async function fetchLiveSpotPricesUsd() {
  const prices = Object.assign({}, DEFAULT_PRICES_USD);
  try {
    const [cryptoRes, fiatRes] = await Promise.allSettled([
      fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin,tether&vs_currencies=usd"),
      fetch("https://open.er-api.com/v6/latest/USD")
    ]);
    if (cryptoRes.status === "fulfilled" && cryptoRes.value.ok) {
      const c = await cryptoRes.value.json();
      if (c.bitcoin?.usd > 0) prices.BTC = Number(c.bitcoin.usd);
      if (c.ethereum?.usd > 0) prices.ETH = Number(c.ethereum.usd);
      if (c.solana?.usd > 0) prices.SOL = Number(c.solana.usd);
      if (c.binancecoin?.usd > 0) prices.BNB = Number(c.binancecoin.usd);
      if (c.tether?.usd > 0) prices.USDT = Number(c.tether.usd);
    }
    if (fiatRes.status === "fulfilled" && fiatRes.value.ok) {
      const f = await fiatRes.value.json();
      if (f.rates?.IQD > 0) prices.IQD = 1 / Number(f.rates.IQD);
      if (f.rates?.SAR > 0) prices.SAR = 1 / Number(f.rates.SAR);
      if (f.rates?.AED > 0) prices.AED = 1 / Number(f.rates.AED);
    }
  } catch (_) {}
  return prices;
}

exports.verifyBep20Deposit = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول أولاً.");
  if (!PLATFORM_TREASURY_WALLET) {
    throw new HttpsError("failed-precondition", "لم يتم ضبط عنوان محفظة خزينة المنصة في السيرفر.");
  }

  const uid = request.auth.uid;
  const txHash = String(request.data?.txHash || "").trim().toLowerCase();
  if (!/^0x[a-f0-9]{64}$/.test(txHash)) {
    throw new HttpsError("invalid-argument", "صيغة TxHash غير صحيحة.");
  }

  const rpcRes = await fetch(BSC_RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getTransactionReceipt",
      params: [txHash]
    })
  });
  const rpcJson = await rpcRes.json();
  const receipt = rpcJson?.result;

  if (!receipt || receipt.status !== "0x1") {
    throw new HttpsError("failed-precondition", "المعاملة غير مؤكدة على شبكة BSC بعد.");
  }

  const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
  const matchingLog = (receipt.logs || []).find((log) => {
    if (String(log.address || "").toLowerCase() !== USDT_BEP20_CONTRACT) return false;
    if (!Array.isArray(log.topics) || log.topics[0]?.toLowerCase() !== TRANSFER_TOPIC) return false;
    const toAddress = "0x" + String(log.topics[2] || "").slice(-40).toLowerCase();
    return toAddress === PLATFORM_TREASURY_WALLET;0xd9145CCE52D386f254917e481eB44e9943F39138
  });

  if (!matchingLog) {
    throw new HttpsError("failed-precondition", "لم يُعثر على تحويل USDT (BEP20) إلى محفظة المنصة في هذه المعاملة.");
  }

  const rawWei = BigInt(matchingLog.data);
  const amountUsd = roundUsd(Number(rawWei) / 1e18);

  if (amountUsd < MIN_DEPOSIT_USD || amountUsd > MAX_DEPOSIT_USD) {
    throw new HttpsError("out-of-range", `مبلغ الإيداع المسموح بين ${MIN_DEPOSIT_USD}$ و ${MAX_DEPOSIT_USD}$.`);
  }

  const usedTxRef = db.collection("verified_deposits").doc(txHash);
  const userRef = db.collection("users").doc(uid);
  const treasuryRef = db.collection("admin_treasury").doc("main");
  const ledgerRef = db.collection("ledger_transactions").doc();

  return db.runTransaction(async (tx) => {
    const usedSnap = await tx.get(usedTxRef);
    if (usedSnap.exists) {
      throw new HttpsError("already-exists", "تم اعتماد هذه المعاملة مسبقاً.");
    }

    const userSnap = await tx.get(userRef);
    const currentRealUsd = readRealBalance(userSnap.exists ? userSnap.data() : null);
    const nextRealUsd = roundUsd(currentRealUsd + amountUsd);

    tx.set(usedTxRef, {
      txHash,
      uid,
      amountUsd,
      network: "BSC_BEP20",
      verifiedAt: FieldValue.serverTimestamp()
    });

    tx.set(userRef, {
      real: nextRealUsd,
      realBalanceUsd: nextRealUsd,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(treasuryRef, {
      totalPlayersCustodyUsd: FieldValue.increment(amountUsd),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(ledgerRef, {
      txId: ledgerRef.id,
      uid,
      type: "DEPOSIT_BEP20",
      asset: "USDT",
      qty: amountUsd,
      grossUsd: amountUsd,
      netUsd: amountUsd,
      feeUsd: 0,
      txHash,
      status: "SETTLED",
      createdAt: FieldValue.serverTimestamp()
    });

    return { ok: true, amountUsd, realBalanceUsd: nextRealUsd, txId: ledgerRef.id };
  });
});

exports.executeSpotBuy = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول أولاً.");

  const uid = request.auth.uid;
  const asset = String(request.data?.asset || "").toUpperCase();
  const cleanUsd = roundUsd(request.data?.spendUsd);

  if (!Object.prototype.hasOwnProperty.call(DEFAULT_PRICES_USD, asset)) {
    throw new HttpsError("invalid-argument", "عملة غير مدعومة.");
  }
  if (!Number.isFinite(cleanUsd) || cleanUsd < 1) {
    throw new HttpsError("invalid-argument", "الحد الأدنى للشراء هو 1$.");
  }

  const prices = await fetchLiveSpotPricesUsd();
  const unitPriceUsd = prices[asset];
  const feeUsd = roundUsd(cleanUsd * FEE_RATE);
  const netInvestUsd = roundUsd(Math.max(0, cleanUsd - feeUsd));
  const boughtQty = roundQty(netInvestUsd / unitPriceUsd);

  const userRef = db.collection("users").doc(uid);
  const treasuryRef = db.collection("admin_treasury").doc("main");
  const ledgerRef = db.collection("ledger_transactions").doc();

  return db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError("not-found", "محفظة المستخدم غير موجودة.");

    const userData = userSnap.data() || {};
    if (userData.frozen === true) throw new HttpsError("permission-denied", "الحساب مجمّد.");

    const currentRealUsd = readRealBalance(userData);
    if (currentRealUsd < cleanUsd) throw new HttpsError("failed-precondition", "الرصيد الفعلي غير كافٍ.");

    const portfolio = normalizePortfolio(userData.spotPortfolio);
    const nextRealUsd = roundUsd(currentRealUsd - cleanUsd);
    portfolio[asset] = roundQty((portfolio[asset] || 0) + boughtQty);

    tx.set(userRef, {
      real: nextRealUsd,
      realBalanceUsd: nextRealUsd,
      spotPortfolio: portfolio,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(treasuryRef, {
      adminFeesProfitUsd: FieldValue.increment(feeUsd),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(ledgerRef, {
      txId: ledgerRef.id,
      uid,
      type: "SPOT_BUY",
      asset,
      qty: boughtQty,
      grossUsd: cleanUsd,
      netUsd: netInvestUsd,
      feeUsd,
      unitPriceUsd,
      status: "SETTLED",
      createdAt: FieldValue.serverTimestamp()
    });

    return { ok: true, boughtQty, feeUsd, realBalanceUsd: nextRealUsd, spotPortfolio: portfolio };
  });
});

exports.executeSpotSell = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول أولاً.");

  const uid = request.auth.uid;
  const asset = String(request.data?.asset || "").toUpperCase();
  const cleanQty = roundQty(request.data?.sellQty);

  if (!Object.prototype.hasOwnProperty.call(DEFAULT_PRICES_USD, asset)) {
    throw new HttpsError("invalid-argument", "عملة غير مدعومة.");
  }
  if (!Number.isFinite(cleanQty) || cleanQty <= 0) {
    throw new HttpsError("invalid-argument", "الكمية غير صحيحة.");
  }

  const prices = await fetchLiveSpotPricesUsd();
  const unitPriceUsd = prices[asset];
  const grossUsd = roundUsd(cleanQty * unitPriceUsd);
  const feeUsd = roundUsd(grossUsd * FEE_RATE);
  const netCreditUsd = roundUsd(Math.max(0, grossUsd - feeUsd));

  const userRef = db.collection("users").doc(uid);
  const treasuryRef = db.collection("admin_treasury").doc("main");
  const ledgerRef = db.collection("ledger_transactions").doc();

  return db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) throw new HttpsError("not-found", "محفظة المستخدم غير موجودة.");

    const userData = userSnap.data() || {};
    if (userData.frozen === true) throw new HttpsError("permission-denied", "الحساب مجمّد.");

    const portfolio = normalizePortfolio(userData.spotPortfolio);
    if ((portfolio[asset] || 0) < cleanQty) throw new HttpsError("failed-precondition", "الكمية غير كافية للبيع.");

    const currentRealUsd = readRealBalance(userData);
    portfolio[asset] = roundQty(portfolio[asset] - cleanQty);
    const nextRealUsd = roundUsd(currentRealUsd + netCreditUsd);

    tx.set(userRef, {
      real: nextRealUsd,
      realBalanceUsd: nextRealUsd,
      spotPortfolio: portfolio,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(treasuryRef, {
      adminFeesProfitUsd: FieldValue.increment(feeUsd),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(ledgerRef, {
      txId: ledgerRef.id,
      uid,
      type: "SPOT_SELL",
      asset,
      qty: cleanQty,
      grossUsd,
      netUsd: netCreditUsd,
      feeUsd,
      unitPriceUsd,
      status: "SETTLED",
      createdAt: FieldValue.serverTimestamp()
    });

    return { ok: true, soldQty: cleanQty, creditedUsd: netCreditUsd, feeUsd, realBalanceUsd: nextRealUsd, spotPortfolio: portfolio };
  });
});

exports.requestRealWithdraw = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول أولاً.");

  const uid = request.auth.uid;
  const amountUsd = roundUsd(request.data?.amountUsd);
  const method = String(request.data?.method || "").trim();
  const destination = String(request.data?.destination || "").trim();

  if (!Number.isFinite(amountUsd) || amountUsd < MIN_WITHDRAW_USD || amountUsd > MAX_WITHDRAW_USD) {
    throw new HttpsError("out-of-range", `مبلغ السحب المسموح بين ${MIN_WITHDRAW_USD}$ و ${MAX_WITHDRAW_USD}$.`);
  }
  if (!method || !destination) {
    throw new HttpsError("invalid-argument", "يرجى تحديد وسيلة السحب وعنوان الاستلام.");
  }

  const userRef = db.collection("users").doc(uid);
  const withdrawRef = db.collection("withdraw_requests").doc();
  const ledgerRef = db.collection("ledger_transactions").doc();

  try {
    return await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      const userData = userSnap.exists ? (userSnap.data() || {}) : {};

      if (userData.frozen === true) throw new HttpsError("permission-denied", "الحساب مجمّد.");

      const currentRealUsd = readRealBalance(userData);
      if (currentRealUsd < amountUsd) {
        throw new HttpsError("failed-precondition", "الرصيد الفعلي غير كافٍ للسحب.");
      }

      const nextRealUsd = roundUsd(currentRealUsd - amountUsd);

      tx.set(userRef, {
        email: request.auth.token?.email || userData.email || "",
        real: nextRealUsd,
        realBalanceUsd: nextRealUsd,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      tx.set(withdrawRef, {
        requestId: withdrawRef.id,
        uid,
        email: request.auth.token?.email || "",
        amountUsd,
        method,
        destination,
        status: "PENDING_REVIEW",
        createdAt: FieldValue.serverTimestamp()
      });

      tx.set(ledgerRef, {
        txId: ledgerRef.id,
        uid,
        type: "WITHDRAW_LOCK",
        asset: "USD",
        qty: amountUsd,
        grossUsd: amountUsd,
        netUsd: amountUsd,
        feeUsd: 0,
        status: "PENDING",
        createdAt: FieldValue.serverTimestamp()
      });

      return { ok: true, requestId: withdrawRef.id, realBalanceUsd: nextRealUsd };
    });
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    console.error("requestRealWithdraw error:", err);
    throw new HttpsError("failed-precondition", err?.message || "تعذر تنفيذ طلب السحب.");
  }
});

exports.getAdminTreasurySummary = onCall(async (request) => {
  if (!isAdminUser(request.auth)) {
    throw new HttpsError("permission-denied", "غير مصرح لك بالوصول إلى لوحة الإدارة.");
  }

  const treasurySnap = await db.collection("admin_treasury").doc("main").get();
  const pendingWithdrawsSnap = await db
    .collection("withdraw_requests")
    .where("status", "==", "PENDING_REVIEW")
    .limit(50)
    .get();

  return {
    ok: true,
    treasury: treasurySnap.exists ? treasurySnap.data() : { adminFeesProfitUsd: 0, totalPlayersCustodyUsd: 0 },
    pendingWithdraws: pendingWithdrawsSnap.docs.map((d) => d.data())
  };
});

exports.approveOrRejectWithdraw = onCall(async (request) => {
  if (!isAdminUser(request.auth)) {
    throw new HttpsError("permission-denied", "غير مصرح لك بتنفيذ هذا الإجراء.");
  }

  const requestId = String(request.data?.requestId || "").trim();
  const decision = String(request.data?.decision || "").trim().toUpperCase();
  const note = String(request.data?.note || "").trim();

  if (!requestId) {
    throw new HttpsError("invalid-argument", "رقم طلب السحب مطلوب.");
  }
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new HttpsError("invalid-argument", "القرار يجب أن يكون APPROVED أو REJECTED.");
  }

  const withdrawRef = db.collection("withdraw_requests").doc(requestId);
  const ledgerRef = db.collection("ledger_transactions").doc();
  const treasuryRef = db.collection("admin_treasury").doc("main");

  return db.runTransaction(async (tx) => {
    const withdrawSnap = await tx.get(withdrawRef);
    if (!withdrawSnap.exists) {
      throw new HttpsError("not-found", "طلب السحب غير موجود.");
    }

    const wData = withdrawSnap.data() || {};
    if (wData.status !== "PENDING_REVIEW") {
      throw new HttpsError("failed-precondition", "تمت معالجة هذا الطلب مسبقاً.");
    }

    const uid = String(wData.uid || "");
    const amountUsd = roundUsd(wData.amountUsd);
    const userRef = db.collection("users").doc(uid);
    const userSnap = await tx.get(userRef);

    if (decision === "REJECTED") {
      const currentRealUsd = readRealBalance(userSnap.exists ? userSnap.data() : null);
      const restoredRealUsd = roundUsd(currentRealUsd + amountUsd);

      if (userSnap.exists) {
        tx.set(userRef, {
          real: restoredRealUsd,
          realBalanceUsd: restoredRealUsd,
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
      }

      tx.set(withdrawRef, {
        status: "REJECTED",
        reviewNote: note || "مرفوض من الإدارة وتم إرجاع الرصيد",
        reviewedBy: request.auth.token?.email || request.auth.uid,
        reviewedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      tx.set(ledgerRef, {
        txId: ledgerRef.id,
        uid,
        type: "WITHDRAW_REFUND",
        asset: "USD",
        qty: amountUsd,
        grossUsd: amountUsd,
        netUsd: amountUsd,
        feeUsd: 0,
        requestId,
        status: "SETTLED",
        createdAt: FieldValue.serverTimestamp()
      });

      return {
        ok: true,
        requestId,
        status: "REJECTED",
        restoredRealUsd
      };
    }

    tx.set(withdrawRef, {
      status: "APPROVED",
      reviewNote: note || "معتمد من الإدارة",
      reviewedBy: request.auth.token?.email || request.auth.uid,
      reviewedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(treasuryRef, {
      totalSettledWithdrawsUsd: FieldValue.increment(amountUsd),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(ledgerRef, {
      txId: ledgerRef.id,
      uid,
      type: "WITHDRAW_APPROVED",
      asset: "USD",
      qty: amountUsd,
      grossUsd: amountUsd,
      netUsd: amountUsd,
      feeUsd: 0,
      requestId,
      status: "SETTLED",
      createdAt: FieldValue.serverTimestamp()
    });

    return {
      ok: true,
      requestId,
      status: "APPROVED"
    };
  });
});
