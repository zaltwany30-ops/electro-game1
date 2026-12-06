// wallet-bridge.js — الملف الكامل لربط المحافظ الحقيقية والسوق الفوري مع Firebase Cloud Functions
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

// استبدل العنوان التالي بعنوان محفظة خزينة المنصة الحقيقي على شبكة BNB Smart Chain (0x...)
const PLATFORM_TREASURY_ADDRESS = "0x0000000000000000000000000000000000000000";
const USDT_BEP20_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_ID_HEX = "0x38"; // BNB Smart Chain Mainnet (56)

const app = getApps()[0] || initializeApp({
  apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
  authDomain: "electrotycoon-5a3ab.firebaseapp.com",
  projectId: "electrotycoon-5a3ab"
});

const auth = getAuth(app);
const functions = getFunctions(app, "europe-west1");

const fnVerifyBep20Deposit = httpsCallable(functions, "verifyBep20Deposit");
const fnRequestRealWithdraw = httpsCallable(functions, "requestRealWithdraw");
const fnExecuteSpotBuy = httpsCallable(functions, "executeSpotBuy");
const fnExecuteSpotSell = httpsCallable(functions, "executeSpotSell");
const fnAdminSummary = httpsCallable(functions, "getAdminTreasurySummary");

function notify(msg) {
  if (typeof window.showToastMsg === "function") {
    window.showToastMsg(msg);
  } else {
    alert(msg);
  }
}

function hasValidTreasuryAddress() {
  return /^0x[a-fA-F0-9]{40}$/.test(PLATFORM_TREASURY_ADDRESS) && !PLATFORM_TREASURY_ADDRESS.endsWith("000000");
}

// 1. إيداع مباشر من محفظة Web3 (MetaMask / Trust Wallet / Binance Wallet) إلى محفظة المنصة
window.depositDirectFromWeb3Wallet = async function (amountUsd) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }
  if (!window.ethereum) {
    return notify("لم يتم اكتشاف محفظة Web3 في المتصفح.");
  }
  if (!hasValidTreasuryAddress()) {
    return notify("يرجى ضبط عنوان محفظة خزينة المنصة الحقيقي في wallet-bridge.js أولاً.");
  }

  const cleanAmt = Number(amountUsd);
  if (!Number.isFinite(cleanAmt) || cleanAmt < 10 || cleanAmt > 1000) {
    return notify("مبلغ الإيداع المسموح بين 10$ و 1000$.");
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BSC_CHAIN_ID_HEX }]
    });

    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    const sender = accounts[0];

    const methodId = "0xa9059cbb";
    const paddedTo = PLATFORM_TREASURY_ADDRESS.toLowerCase().replace("0x", "").padStart(64, "0");
    const weiAmount = BigInt(Math.round(cleanAmt * 1e6)) * BigInt(1e12);
    const paddedValue = weiAmount.toString(16).padStart(64, "0");
    const txData = methodId + paddedTo + paddedValue;

    notify("⏳ يرجى تأكيد معاملة إرسال USDT داخل محفظتك...");
    const txHash = await window.ethereum.request({
      method: "eth_sendTransaction",
      params: [{
        from: sender,
        to: USDT_BEP20_CONTRACT,
        data: txData
      }]
    });

    notify("🔍 تم إرسال المعاملة! جاري التحقق من الشبكة وإضافة الرصيد الفعلي...");
    await new Promise((resolve) => setTimeout(resolve, 6000));
    return await window.verifyDepositTxHashOnServer(txHash);
  } catch (err) {
    notify("❌ تعذر إتمام التحويل من المحفظة: " + (err?.message || "تم الإلغاء"));
  }
};

// 2. التحقق من TxHash (سواء بعد التحويل المباشر أو الإدخال اليدوي) واعتماده في السيرفر
window.verifyDepositTxHashOnServer = async function (txHash) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }

  const cleanHash = String(txHash || "").trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(cleanHash)) {
    return notify("يرجى إدخال TxHash صحيح يبدأ بـ 0x.");
  }

  try {
    const res = await fnVerifyBep20Deposit({ txHash: cleanHash });
    if (res.data?.ok) {
      if (window.state) {
        window.state.realBalanceUsd = Number(res.data.realBalanceUsd);
        window.saveAndRender?.(false);
      }
      notify(`✅ تم تأكيد الإيداع الحقيقي: +${Number(res.data.amountUsd).toFixed(2)}$ في رصيدك الفعلي`);
      return res.data;
    }
  } catch (err) {
    notify("⚠️ " + (err?.message || "المعاملة قيد التأكيد على الشبكة، أعد المحاولة بعد ثوانٍ."));
  }
};

// 3. إرسال طلب سحب حقيقي آمن (يقفل الرصيد في السيرفر لمنع التكرار)
window.submitSecureRealWithdraw = async function ({ amountUsd, method, destination }) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }

  try {
    const res = await fnRequestRealWithdraw({
      amountUsd: Number(amountUsd),
      method: String(method || "").trim(),
      destination: String(destination || "").trim()
    });
    if (res.data?.ok) {
      if (window.state) {
        window.state.realBalanceUsd = Number(res.data.realBalanceUsd);
        window.saveAndRender?.(false);
      }
      notify(`✅ تم تسجيل طلب السحب الحقيقي وقفل الرصيد (رقم الطلب: ${res.data.requestId})`);
      return res.data;
    }
  } catch (err) {
    notify("❌ " + (err?.message || "تعذر تنفيذ طلب السحب."));
  }
};

// 4. الشراء والبيع الفوري الحقيقي عبر السيرفر مع عمولة الإدارة 2%
window.serverSpotBuy = async function (asset, spendUsd) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }

  try {
    const res = await fnExecuteSpotBuy({ asset, spendUsd: Number(spendUsd) });
    if (res.data?.ok && window.state) {
      window.state.realBalanceUsd = Number(res.data.realBalanceUsd);
      window.state.realVault = Object.assign({}, window.state.realVault, res.data.spotPortfolio);
      window.saveAndRender?.(false);
      notify(`✅ تم الشراء الفوري: +${res.data.boughtQty} ${asset}`);
    }
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "فشل تنفيذ أمر الشراء."));
  }
};

window.serverSpotSell = async function (asset, sellQty) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }

  try {
    const res = await fnExecuteSpotSell({ asset, sellQty: Number(sellQty) });
    if (res.data?.ok && window.state) {
      window.state.realBalanceUsd = Number(res.data.realBalanceUsd);
      window.state.realVault = Object.assign({}, window.state.realVault, res.data.spotPortfolio);
      window.saveAndRender?.(false);
      notify(`✅ تم البيع الفوري: +${Number(res.data.creditedUsd).toFixed(2)}$ إلى الرصيد الفعلي`);
    }
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "فشل تنفيذ أمر البيع."));
  }
};

// 5. جلب ملخص خزينة الإدارة وطلبات السحب المعلقة (للأدمن فقط)
window.loadAdminTreasuryFromServer = async function () {
  const res = await fnAdminSummary();
  return res.data;
};

// 6. ربط تلقائي مع عناصر الإيداع والسحب في الواجهة إن وُجدت
document.addEventListener("click", async (event) => {
  const target = event.target && event.target.closest ? event.target.closest("button") : null;
  if (!target) return;

  if (target.id === "btnDirectWeb3Deposit") {
    event.preventDefault();
    event.stopImmediatePropagation();
    const amt = Number(document.getElementById("inpReqAmount")?.value || document.getElementById("inpWeb3DepositAmount")?.value || 10);
    await window.depositDirectFromWeb3Wallet(amt);
    return;
  }

  if (target.id === "btnSendReq" && auth.currentUser) {
    const reqType = document.getElementById("selReqType")?.value || "deposit";
    const reqMethod = document.getElementById("selReqMethod")?.value || "USDT_BEP20";
    const reqAmount = Number(document.getElementById("inpReqAmount")?.value || 0);
    const reqRef = String(document.getElementById("inpReqRef")?.value || "").trim();

    if (reqType === "deposit" && /^0x[a-fA-F0-9]{64}$/.test(reqRef)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await window.verifyDepositTxHashOnServer(reqRef);
      return;
    }

    if (reqType === "withdraw" && reqAmount >= 10 && reqRef) {
      event.preventDefault();
      event.stopImmediatePropagation();
      await window.submitSecureRealWithdraw({
        amountUsd: reqAmount,
        method: reqMethod,
        destination: reqRef
      });
    }
  }
}, true);
