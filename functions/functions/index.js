const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

const REGION = "europe-west1";
const BSC_RPC_URL = "https://bsc-dataseed.binance.org/";
const USDT_BEP20_CONTRACT = "0x55d398326f99059ff775485246999027b3197955";
const TRANSFER_EVENT_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const DEPOSIT_FEE_RATE = 0.01;  // 1% عمولة إيداع
const TRADE_FEE_RATE = 0.002;   // 0.2% عمولة تداول فوري
const WITHDRAW_FEE_USDT = 1.0;  // 1 USDT رسوم شبكة السحب

function getTreasuryWallet() {
  const wallet = (process.env.PLATFORM_WALLET || "").trim().toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(wallet)) {
    throw new HttpsError("failed-precondition", "PLATFORM_WALLET is not configured properly on server.");
  }
  return wallet;
}

async function fetchLivePrices() {
  const cryptoRes = await fetch(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,binancecoin,solana,ripple,dogecoin,the-open-network&vs_currencies=usd"
  );
  const c = await cryptoRes.json();
  const crypto = {
    BTC: c.bitcoin?.usd || 0,
    ETH: c.ethereum?.usd || 0,
    BNB: c.binancecoin?.usd || 0,
    SOL: c.solana?.usd || 0,
    XRP: c.ripple?.usd || 0,
    DOGE: c.dogecoin?.usd || 0,
    TON: c["the-open-network"]?.usd || 0
  };

  let fiat = { USD: 1, USDT: 1, IQD: 1310, SAR: 3.75, AED: 3.67, EGP: 50.5, TRY: 35.0 };
  try {
    const fxRes = await fetch("https://open.er-api.com/v6/latest/USD");
    const fx = await fxRes.json();
    if (fx && fx.rates) {
      fiat = {
        USD: 1,
        USDT: 1,
        IQD: fx.rates.IQD || 1310,
        SAR: fx.rates.SAR || 3.75,
        AED: fx.rates.AED || 3.67,
        EGP: fx.rates.EGP || 50.5,
        TRY: fx.rates.TRY || 35.0
      };
    }
  } catch (_) {}

  return { crypto, fiat };
}

// 1. جلب الأسعار المباشرة
exports.getSpotRates = onCall({ region: REGION }, async () => {
  return await fetchLivePrices();
});

// 2. التحقق الفوري من إيداع USDT BEP20 على البلوكشين وإضافة الرصيد
exports.verifyBep20Deposit = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول أولاً.");
  const uid = request.auth.uid;
  const txHash = String(request.data?.txHash || "").trim().toLowerCase();

  if (!/^0x[a-f0-9]{64}$/.test(txHash)) {
    throw new HttpsError("invalid-argument", "صيغة TxHash غير صحيحة.");
  }

  const treasury = getTreasuryWallet();
  const usedTxRef = db.collection("processed_deposits").doc(txHash);

  // استعلام إيصال المعاملة من شبكة BNB Smart Chain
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
  const receipt = rpcJson.result;

  if (!receipt || receipt.status !== "0x1") {
    throw new HttpsError("failed-precondition", "المعاملة غير مؤكدة أو فاشلة على شبكة BSC.");
  }

  // فحص سجلات التحويل لعقد USDT BEP20 إلى عنوان خزينة المنصة
  let grossUsdt = 0;
  for (const log of receipt.logs || []) {
    if (
      log.address.toLowerCase() === USDT_BEP20_CONTRACT &&
      log.topics &&
      log.topics[0]?.toLowerCase() === TRANSFER_EVENT_TOPIC &&
      log.topics[2]
    ) {
      const toAddr = "0x" + log.topics[2].slice(-40).toLowerCase();
      if (toAddr === treasury) {
        const rawUnits = BigInt(log.data);
        grossUsdt += Number(rawUnits) / 1e18; // USDT على BSC يستخدم 18 خانة عشرية
      }
    }
  }

  if (grossUsdt < 1) {
    throw new HttpsError("not-found", "لم يتم العثور على تحويل USDT BEP20 إلى محفظة المنصة في هذه المعاملة.");
  }

  const fee = Number((grossUsdt * DEPOSIT_FEE_RATE).toFixed(4));
  const creditedAmount = Number((grossUsdt - fee).toFixed(4));

  await db.runTransaction(async (t) => {
    const existing = await t.get(usedTxRef);
    if (existing.exists) {
      throw new HttpsError("already-exists", "تم استخدام هذا الـ TxHash مسبقاً.");
    }

    const userRef = db.collection("users").doc(uid);
    const treasuryRef = db.collection("platform_stats").doc("treasury");

    t.set(usedTxRef, {
      uid,
      txHash,
      grossUsdt,
      fee,
      creditedAmount,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    t.set(userRef, {
      usdtBalance: admin.firestore.FieldValue.increment(creditedAmount)
    }, { merge: true });

    t.set(treasuryRef, {
      totalDepositsUsdt: admin.firestore.FieldValue.increment(grossUsdt),
      totalFeesUsdt: admin.firestore.FieldValue.increment(fee)
    }, { merge: true });

    const txDoc = db.collection("transactions").doc();
    t.set(txDoc, {
      uid,
      type: "DEPOSIT",
      asset: "USDT_BEP20",
      amount: creditedAmount,
      fee,
      reference: txHash,
      status: "COMPLETED",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });

  return { success: true, grossUsdt, fee, creditedAmount };
});

// 3. شراء فوري (Spot Buy)
exports.executeSpotBuy = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const symbol = String(request.data?.symbol || "").toUpperCase();
  const usdtAmount = Number(request.data?.usdtAmount || 0);

  if (usdtAmount < 1) throw new HttpsError("invalid-argument", "الحد الأدنى للصفقة 1 USDT.");

  const { crypto } = await fetchLivePrices();
  const price = crypto[symbol];
  if (!price || price <= 0) throw new HttpsError("invalid-argument", "عملة غير مدعومة حالياً.");

  const fee = Number((usdtAmount * TRADE_FEE_RATE).toFixed(6));
  const netUsdt = usdtAmount - fee;
  const quantity = Number((netUsdt / price).toFixed(8));

  await db.runTransaction(async (t) => {
    const userRef = db.collection("users").doc(uid);
    const snap = await t.get(userRef);
    const currentUsdt = Number(snap.data()?.usdtBalance || 0);

    if (currentUsdt < usdtAmount) {
      throw new HttpsError("failed-precondition", "رصيد USDT غير كافٍ.");
    }

    t.update(userRef, {
      usdtBalance: admin.firestore.FieldValue.increment(-usdtAmount),
      [`spotHoldings.${symbol}`]: admin.firestore.FieldValue.increment(quantity)
    });

    t.set(db.collection("platform_stats").doc("treasury"), {
      totalFeesUsdt: admin.firestore.FieldValue.increment(fee)
    }, { merge: true });

    t.set(db.collection("transactions").doc(), {
      uid,
      type: "SPOT_BUY",
      asset: symbol,
      amount: quantity,
      usdtSpent: usdtAmount,
      price,
      fee,
      reference: `${symbol}@${price}`,
      status: "COMPLETED",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });

  return { success: true, symbol, quantity, price, fee };
});

// 4. بيع فوري (Spot Sell)
exports.executeSpotSell = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const symbol = String(request.data?.symbol || "").toUpperCase();
  const usdtAmount = Number(request.data?.usdtAmount || 0);

  if (usdtAmount < 1) throw new HttpsError("invalid-argument", "الحد الأدنى للبيع 1 USDT.");

  const { crypto } = await fetchLivePrices();
  const price = crypto[symbol];
  if (!price || price <= 0) throw new HttpsError("invalid-argument", "عملة غير مدعومة.");

  const quantityNeeded = Number((usdtAmount / price).toFixed(8));
  const fee = Number((usdtAmount * TRADE_FEE_RATE).toFixed(6));
  const netUsdt = Number((usdtAmount - fee).toFixed(6));

  await db.runTransaction(async (t) => {
    const userRef = db.collection("users").doc(uid);
    const snap = await t.get(userRef);
    const currentQty = Number(snap.data()?.spotHoldings?.[symbol] || 0);

    if (currentQty < quantityNeeded) {
      throw new HttpsError("failed-precondition", `رصيدك من ${symbol} غير كافٍ.`);
    }

    t.update(userRef, {
      [`spotHoldings.${symbol}`]: admin.firestore.FieldValue.increment(-quantityNeeded),
      usdtBalance: admin.firestore.FieldValue.increment(netUsdt)
    });

    t.set(db.collection("platform_stats").doc("treasury"), {
      totalFeesUsdt: admin.firestore.FieldValue.increment(fee)
    }, { merge: true });

    t.set(db.collection("transactions").doc(), {
      uid,
      type: "SPOT_SELL",
      asset: symbol,
      amount: quantityNeeded,
      usdtReceived: netUsdt,
      price,
      fee,
      reference: `${symbol}@${price}`,
      status: "COMPLETED",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });

  return { success: true, symbol, quantity: quantityNeeded, netUsdt, fee };
});

// 5. طلب سحب حقيقي مع قفل الرصيد لمنع التكرار
exports.requestRealWithdraw = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const email = request.auth.token.email || "";
  const walletAddress = String(request.data?.walletAddress || "").trim();
  const amount = Number(request.data?.amount || 0);

  if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    throw new HttpsError("invalid-argument", "عنوان المحفظة المستلمة غير صحيح.");
  }
  if (amount < 10) {
    throw new HttpsError("invalid-argument", "الحد الأدنى للسحب 10 USDT.");
  }

  const netPayout = Number((amount - WITHDRAW_FEE_USDT).toFixed(4));

  await db.runTransaction(async (t) => {
    const userRef = db.collection("users").doc(uid);
    const snap = await t.get(userRef);
    const currentUsdt = Number(snap.data()?.usdtBalance || 0);

    if (currentUsdt < amount) {
      throw new HttpsError("failed-precondition", "الرصيد المتاح غير كافٍ للسحب.");
    }

    t.update(userRef, {
      usdtBalance: admin.firestore.FieldValue.increment(-amount),
      lockedWithdrawUsdt: admin.firestore.FieldValue.increment(amount)
    });

    const withdrawRef = db.collection("withdrawal_requests").doc();
    t.set(withdrawRef, {
      uid,
      email,
      method: "USDT_BEP20",
      walletAddress,
      requestedAmount: amount,
      fee: WITHDRAW_FEE_USDT,
      netPayout,
      status: "PENDING_REVIEW",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    t.set(db.collection("transactions").doc(withdrawRef.id), {
      uid,
      type: "WITHDRAW",
      asset: "USDT_BEP20",
      amount,
      fee: WITHDRAW_FEE_USDT,
      reference: walletAddress,
      status: "PENDING_REVIEW",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });

  return { success: true, netPayout };
});

// 6. اعتماد أو رفض السحب من لوحة المسؤول (ADMIN_EMAIL)
exports.approveOrRejectWithdraw = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "غير مصرح.");
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  if ((request.auth.token.email || "").toLowerCase() !== adminEmail) {
    throw new HttpsError("permission-denied", "هذه الصلاحية للمسؤول فقط.");
  }

  const { requestId, action, payoutTxHash } = request.data || {};
  const reqRef = db.collection("withdrawal_requests").doc(requestId);

  await db.runTransaction(async (t) => {
    const reqSnap = await t.get(reqRef);
    if (!reqSnap.exists) throw new HttpsError("not-found", "طلب السحب غير موجود.");
    const reqData = reqSnap.data();
    if (reqData.status !== "PENDING_REVIEW") {
      throw new HttpsError("failed-precondition", "تمت معالجة هذا الطلب مسبقاً.");
    }

    const userRef = db.collection("users").doc(reqData.uid);
    const txRef = db.collection("transactions").doc(requestId);

    if (action === "APPROVE") {
      t.update(userRef, {
        lockedWithdrawUsdt: admin.firestore.FieldValue.increment(-reqData.requestedAmount)
      });
      t.update(reqRef, {
        status: "APPROVED",
        payoutTxHash: payoutTxHash || "",
        reviewedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      t.update(txRef, {
        status: "APPROVED",
        reference: payoutTxHash || reqData.walletAddress
      });
    } else if (action === "REJECT") {
      t.update(userRef, {
        lockedWithdrawUsdt: admin.firestore.FieldValue.increment(-reqData.requestedAmount),
        usdtBalance: admin.firestore.FieldValue.increment(reqData.requestedAmount)
      });
      t.update(reqRef, {
        status: "REJECTED",
        reviewedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      t.update(txRef, { status: "REJECTED" });
    } else {
      throw new HttpsError("invalid-argument", "الإجراء يجب أن يكون APPROVE أو REJECT.");
    }
  });

  return { success: true };
});
