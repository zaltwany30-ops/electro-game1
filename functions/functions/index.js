// ============================================================================
// Firebase Cloud Functions (Node.js 20+) - Secure Backend for ElectroTycoon 3D
// ============================================================================
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const { JsonRpcProvider, Interface, formatUnits, verifyMessage, isAddress } = require("ethers");

admin.initializeApp();
const db = admin.firestore();

// استخدام أكثر من عقدة RPC احتياطية لضمان الاستقرار العالي
const BSC_RPC_URLS = [
  "https://bsc-dataseed.binance.org/",
  "https://bsc-dataseed1.defibit.io/",
  "https://bsc-dataseed1.ninicoin.io/"
];

const USDT_CONTRACT = "0x55d398326f99059fF775485246999027B3197955".toLowerCase();
const TREASURY_WALLET = "0x4f5259132bba1fee8dc293205c638d57a70205b3".toLowerCase();

const transferInterface = new Interface([
  "event Transfer(address indexed from, address indexed to, uint256 value)"
]);

async function getReliableProvider() {
  for (const url of BSC_RPC_URLS) {
    try {
      const p = new JsonRpcProvider(url);
      await p.getBlockNumber();
      return p;
    } catch (_) {}
  }
  throw new HttpsError("unavailable", "شبكة البلوكشين مشغولة حالياً، حاول بعد لحظات.");
}

// ----------------------------------------------------------------------------
// 1. ربط وتوثيق محفظة اللاعب عبر التوقيع الرقمي (Cryptographic Proof)
// ----------------------------------------------------------------------------
exports.linkVerifiedWallet = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const { address, signature, message } = request.data;

  if (!isAddress(address) || !signature || !message) {
    throw new HttpsError("invalid-argument", "بيانات التوثيق غير مكتملة.");
  }

  // استخراج العنوان الموقع فعلياً ومطابقته
  const recoveredAddress = verifyMessage(message, signature);
  if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {
    throw new HttpsError("permission-denied", "التوقيع الرقمي لا يطابق عنوان المحفظة!");
  }

  // التأكد أن المحفظة غير مرتبطة بحساب لاعب آخر
  const existing = await db.collection("users")
    .where("verifiedWallet", "==", address.toLowerCase())
    .limit(1)
    .get();

  if (!existing.empty && existing.docs[0].id !== uid) {
    throw new HttpsError("already-exists", "هذه المحفظة مرتبطة بحساب آخر بالفعل.");
  }

  await db.collection("users").doc(uid).set({
    verifiedWallet: address.toLowerCase(),
    walletLinkedAt: admin.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  return { success: true, verifiedWallet: address.toLowerCase() };
});

// ----------------------------------------------------------------------------
// 2. التحقق المستقل من إيداع USDT (BEP20) على البلوكشين
// ----------------------------------------------------------------------------
exports.verifyDeposit = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const { txHash } = request.data;

  if (!txHash || !/^0x([A-Fa-f0-9]{64})$/.test(txHash)) {
    throw new HttpsError("invalid-argument", "رقم المعاملة غير صالح.");
  }

  const normalizedHash = txHash.toLowerCase();
  const txRef = db.collection("processed_deposits").doc(normalizedHash);
  const userRef = db.collection("users").doc(uid);

  // فحص سريع قبل الاتصال بالبلوكشين
  const preCheck = await txRef.get();
  if (preCheck.exists) {
    throw new HttpsError("already-exists", "تم احتساب هذه المعاملة مسبقاً.");
  }

  const provider = await getReliableProvider();
  const receipt = await provider.getTransactionReceipt(normalizedHash);

  if (!receipt || receipt.status !== 1) {
    throw new HttpsError("failed-precondition", "المعاملة لم تكتمل أو فشلت على الشبكة.");
  }

  // التحقق من عدد التأكيدات (Confirmations)
  const currentBlock = await provider.getBlockNumber();
  const confirmations = currentBlock - receipt.blockNumber;
  if (confirmations < 2) {
    throw new HttpsError("failed-precondition", "يرجى الانتظار بضع ثوانٍ لاكتمال تأكيدات الشبكة.");
  }

  // قراءة سجلات الأحداث (Logs) للتأكد من تحويل USDT حقيقي إلى محفظة الخزينة
  let validUsdtAmount = 0;
  let senderAddress = "";

  for (const log of receipt.logs) {
    if (log.address.toLowerCase() === USDT_CONTRACT) {
      try {
        const parsed = transferInterface.parseLog(log);
        if (parsed.args.to.toLowerCase() === TREASURY_WALLET) {
          validUsdtAmount += Number(formatUnits(parsed.args.value, 18));
          senderAddress = parsed.args.from.toLowerCase();
        }
      } catch (_) {}
    }
  }

  if (validUsdtAmount < 10) {
    throw new HttpsError("failed-precondition", "المعاملة لا تحتوي على إيداع USDT صالح بقيمة 10$ أو أكثر إلى الخزينة.");
  }

  // تنفيذ الإضافة في Transaction ذرية لمنع Race Conditions
  await db.runTransaction(async (t) => {
    const docSnap = await t.get(txRef);
    if (docSnap.exists) {
      throw new HttpsError("already-exists", "تم احتساب هذه المعاملة مسبقاً.");
    }

    t.set(txRef, {
      uid,
      sender: senderAddress,
      amount: validUsdtAmount,
      blockNumber: receipt.blockNumber,
      processedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    t.set(userRef, {
      realBalance: admin.firestore.FieldValue.increment(validUsdtAmount),
      totalDeposited: admin.firestore.FieldValue.increment(validUsdtAmount)
    }, { merge: true });
  });

  return { success: true, credited: validUsdtAmount };
});

// ----------------------------------------------------------------------------
// 3. معالجة طلب السحب الآمن (خصم ذري + سجل تدقيق)
// ----------------------------------------------------------------------------
exports.requestWithdrawal = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const { amount, toAddress, method } = request.data;

  if (typeof amount !== "number" || amount < 10 || amount > 500) {
    throw new HttpsError("invalid-argument", "مبلغ السحب المسموح بين 10$ و 500$.");
  }

  if (method === "USDT_BEP20" && !isAddress(toAddress)) {
    throw new HttpsError("invalid-argument", "عنوان المحفظة المستلمة غير صالح.");
  }

  const userRef = db.collection("users").doc(uid);
  const withdrawRef = db.collection("withdraw_requests").doc();

  await db.runTransaction(async (t) => {
    const userSnap = await t.get(userRef);
    if (!userSnap.exists) throw new HttpsError("not-found", "حساب المستخدم غير موجود.");

    const data = userSnap.data();
    const realBal = Number(data.realBalance || 0);

    if (realBal < amount) {
      throw new HttpsError("failed-precondition", "الرصيد الفعلي غير كافٍ.");
    }

    // منع السحب إلى عنوان الخزينة نفسه بالخطأ
    if (toAddress.toLowerCase() === TREASURY_WALLET) {
      throw new HttpsError("invalid-argument", "لا يمكن السحب إلى عنوان الخزينة.");
    }

    t.update(userRef, {
      realBalance: admin.firestore.FieldValue.increment(-amount),
      totalWithdrawn: admin.firestore.FieldValue.increment(amount)
    });

    t.set(withdrawRef, {
      uid,
      amount,
      toAddress,
      method,
      status: "pending_payout", // جاهز للدفع من محفظة السحب الساخنة (Hot Wallet)
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
  });

  return { success: true, requestId: withdrawRef.id };
});

// ----------------------------------------------------------------------------
// 4. التحويل الداخلي الآمن بين الأرصدة الثلاثة
// ----------------------------------------------------------------------------
exports.transferInternalBalance = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "يجب تسجيل الدخول.");
  const uid = request.auth.uid;
  const { from, to, amount } = request.data;

  const fieldMap = {
    game: "gameBalance",
    real: "realBalance",
    commission: "commissionBalance"
  };

  if (!fieldMap[from] || !fieldMap[to] || from === to) {
    throw new HttpsError("invalid-argument", "نوع الرصيد غير صالح.");
  }
  if (typeof amount !== "number" || amount <= 0) {
    throw new HttpsError("invalid-argument", "المبلغ غير صالح.");
  }

  const userRef = db.collection("users").doc(uid);
  await db.runTransaction(async (t) => {
    const snap = await t.get(userRef);
    const current = snap.exists ? Number(snap.data()[fieldMap[from]] || 0) : 0;
    if (current < amount) {
      throw new HttpsError("failed-precondition", "الرصيد المصدر غير كافٍ.");
    }

    t.update(userRef, {
      [fieldMap[from]]: admin.firestore.FieldValue.increment(-amount),
      [fieldMap[to]]: admin.firestore.FieldValue.increment(amount)
    });
  });

  return { success: true };
});
