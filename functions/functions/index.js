const DEPOSIT_FEE_RATE = 0.02; // عمولة الإيداع التلقائية (0 = بدون عمولة إيداع)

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
    return toAddress === PLATFORM_TREASURY_WALLET;
  });

  if (!matchingLog) {
    throw new HttpsError("failed-precondition", "لم يُعثر على تحويل USDT (BEP20) إلى محفظة المنصة في هذه المعاملة.");
  }

  const rawWei = BigInt(matchingLog.data);
  const grossUsd = roundUsd(Number(rawWei) / 1e18);

  if (grossUsd < MIN_DEPOSIT_USD || grossUsd > MAX_DEPOSIT_USD) {
    throw new HttpsError("out-of-range", `مبلغ الإيداع المسموح بين ${MIN_DEPOSIT_USD}$ و ${MAX_DEPOSIT_USD}$.`);
  }

  const feeUsd = roundUsd(grossUsd * DEPOSIT_FEE_RATE);
  const netCreditUsd = roundUsd(Math.max(0, grossUsd - feeUsd));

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
    const nextRealUsd = roundUsd(currentRealUsd + netCreditUsd);

    tx.set(usedTxRef, {
      txHash,
      uid,
      grossUsd,
      feeUsd,
      amountUsd: netCreditUsd,
      network: "BSC_BEP20",
      verifiedAt: FieldValue.serverTimestamp()
    });

    tx.set(userRef, {
      real: nextRealUsd,
      realBalanceUsd: nextRealUsd,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(treasuryRef, {
      totalPlayersCustodyUsd: FieldValue.increment(netCreditUsd),
      adminFeesProfitUsd: FieldValue.increment(feeUsd),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(ledgerRef, {
      txId: ledgerRef.id,
      uid,
      type: "DEPOSIT_BEP20",
      asset: "USDT",
      qty: netCreditUsd,
      grossUsd,
      netUsd: netCreditUsd,
      feeUsd,
      txHash,
      status: "SETTLED",
      createdAt: FieldValue.serverTimestamp()
    });

    return {
      ok: true,
      grossUsd,
      feeUsd,
      amountUsd: netCreditUsd,
      realBalanceUsd: nextRealUsd,
      txId: ledgerRef.id
    };
  });
});
