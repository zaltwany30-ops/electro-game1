// wallet-bridge.js — كود كامل لربط الرصيد الفعلي في اللعبة بالمحافظ الحقيقية (BEP20) وعرض السحب والإيداع
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

// استبدل العنوان التالي بعنوان محفظة خزينة المنصة الحقيقي لاستقبال USDT (BEP20)
const PLATFORM_TREASURY_ADDRESS = "0x0000000000000000000000000000000000000000";
const USDT_BEP20_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_ID_HEX = "0x38"; // BNB Smart Chain Mainnet (56)

const BSC_NETWORK_PARAMS = {
  chainId: BSC_CHAIN_ID_HEX,
  chainName: "BNB Smart Chain",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: ["https://bsc-dataseed.binance.org/"],
  blockExplorerUrls: ["https://bscscan.com/"]
};

const app = getApps()[0] || initializeApp({
  apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
  authDomain: "electrotycoon-5a3ab.firebaseapp.com",
  projectId: "electrotycoon-5a3ab"
});

const auth = getAuth(app);
const functions = getFunctions(app, "europe-west1");

// دوال السيرفر الآمنة
const fnVerifyBep20Deposit = httpsCallable(functions, "verifyBep20Deposit");
const fnRequestRealWithdraw = httpsCallable(functions, "requestRealWithdraw");
const fnExecuteSpotBuy = httpsCallable(functions, "executeSpotBuy");
const fnExecuteSpotSell = httpsCallable(functions, "executeSpotSell");
const fnAdminSummary = httpsCallable(functions, "getAdminTreasurySummary");
const fnDecideWithdraw = httpsCallable(functions, "approveOrRejectWithdraw");

const STATUS_LABELS_AR = {
  PENDING_REVIEW: "قيد المراجعة",
  APPROVED: "معتمد",
  REJECTED: "مرفوض (تم إرجاع الرصيد)",
  WITHDRAW_LOCK: "سحب من الرصيد الفعلي (قيد المراجعة)",
  WITHDRAW_APPROVED: "سحب معتمد",
  WITHDRAW_REFUND: "استرجاع سحب مرفوض",
  DEPOSIT_BEP20: "إيداع مؤكد (BEP20)"
};

// سجل محلي لطلبات السحب في الجلسة لضمان ظهورها فوراً في الواجهة
const localWithdrawRecords = [];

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

function formatAmountUsd(val) {
  const num = Number(val || 0);
  return `${Number.isFinite(num) ? num.toFixed(2) : "0.00"}$`;
}

// 1. تبديل شبكة MetaMask إلى BNB Smart Chain وإضافة رمز USDT لتجنب غموض العرض
window.ensureBscAndUsdtInMetaMask = async function () {
  if (!window.ethereum) {
    notify("لم يتم اكتشاف محفظة MetaMask / Web3 في المتصفح.");
    return false;
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BSC_CHAIN_ID_HEX }]
    });
  } catch (switchErr) {
    if (switchErr?.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [BSC_NETWORK_PARAMS]
      });
    } else {
      throw switchErr;
    }
  }

  // طلب إضافة رمز USDT (BEP20) في المحفظة لضمان وضوح الاسم والرصيد
  try {
    await window.ethereum.request({
      method: "wallet_watchAsset",
      params: {
        type: "ERC20",
        options: {
          address: USDT_BEP20_CONTRACT,
          symbol: "USDT",
          decimals: 18
        }
      }
    });
  } catch (_) {
    // تجاهل إذا رفض المستخدم إضافة الرمز أو كان مضافاً مسبقاً
  }

  return true;
};

// 2. تحديث الحالة المحلية وعرض سجل السحوبات في الواجهة
function syncLocalState(data) {
  if (!window.state || !data) return;
  if (typeof data.realBalanceUsd === "number") {
    window.state.realBalanceUsd = Number(data.realBalanceUsd);
  }
  if (data.spotPortfolio && typeof data.spotPortfolio === "object") {
    window.state.realVault = Object.assign({}, window.state.realVault || {}, data.spotPortfolio);
  }
  if (typeof window.saveAndRender === "function") {
    window.saveAndRender(false);
  }
  window.renderWithdrawFeedInUI();
}

window.formatWithdrawItem = function (item = {}) {
  const rawKey = String(item.status || item.type || "PENDING_REVIEW").toUpperCase();
  const statusLabel = STATUS_LABELS_AR[rawKey] || "قيد المراجعة";
  const amountText = formatAmountUsd(item.amountUsd ?? item.qty ?? 0);
  const methodText = item.method || item.asset || "USDT_BEP20";
  const destText = item.destination ? ` ← ${item.destination}` : "";
  const idText = item.requestId ? ` #${String(item.requestId).slice(0, 8)}` : "";

  return {
    title: `سحب ${amountText} (${methodText})${idText}`,
    statusLabel,
    subtitle: `${statusLabel}${destText}`,
    amountText
  };
};

window.renderWithdrawFeedInUI = function () {
  const container =
    document.getElementById("withdrawHistoryBox") ||
    document.getElementById("realWithdrawList") ||
    document.getElementById("txHistoryList");

  if (!container || !localWithdrawRecords.length) return;

  container.innerHTML = localWithdrawRecords
    .map((rec) => {
      const view = window.formatWithdrawItem(rec);
      return `
        <div class="withdraw-item" style="padding:10px;margin:6px 0;border-radius:8px;border:1px solid rgba(255,255,255,0.12);display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <div style="font-weight:700;">${view.title}</div>
            <div style="font-size:12px;opacity:0.85;">${view.subtitle}</div>
          </div>
          <span style="padding:4px 10px;border-radius:6px;font-size:12px;background:rgba(255,255,255,0.08);">${view.statusLabel}</span>
        </div>
      `;
    })
    .join("");
};

// 3. إيداع من المحفظة الحقيقية (MetaMask) إلى الرصيد الفعلي في اللعبة
window.depositDirectFromWeb3Wallet = async function (amountUsd) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }
  if (!hasValidTreasuryAddress()) {
    return notify("يرجى ضبط عنوان محفظة خزينة المنصة الحقيقي في wallet-bridge.js أولاً.");
  }

  const cleanAmt = Number(amountUsd);
  if (!Number.isFinite(cleanAmt) || cleanAmt < 10 || cleanAmt > 1000) {
    return notify("مبلغ الإيداع المسموح بين 10$ و 1000$.");
  }

  try {
    const ready = await window.ensureBscAndUsdtInMetaMask();
    if (!ready) return null;

    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    const sender = accounts[0];

    const methodId = "0xa9059cbb";
    const paddedTo = PLATFORM_TREASURY_ADDRESS.toLowerCase().replace("0x", "").padStart(64, "0");
    const weiAmount = BigInt(Math.round(cleanAmt * 1e6)) * BigInt(1e12);
    const paddedValue = weiAmount.toString(16).padStart(64, "0");
    const txData = methodId + paddedTo + paddedValue;

    const txParams = {
      from: sender,
      to: USDT_BEP20_CONTRACT,
      data: txData
    };

    // تقدير الغاز بأمان لتجنب ظهور Network fee: Unavailable قدر الإمكان
    try {
      const estimatedGas = await window.ethereum.request({
        method: "eth_estimateGas",
        params: [txParams]
      });
      if (estimatedGas) {
        txParams.gas = estimatedGas;
      }
    } catch (_) {
      txParams.gas = "0x15F90"; // 90,000 gas احتياطي لتحويل BEP20
    }

    notify("⏳ أكّد تحويل USDT داخل MetaMask لإضافته إلى رصيدك الفعلي...");
    const txHash = await window.ethereum.request({
      method: "eth_sendTransaction",
      params: [txParams]
    });

    notify("🔍 تم إرسال التحويل! جاري التحقق من الشبكة وإضافة الرصيد الفعلي...");
    for (let attempt = 1; attempt <= 8; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3500));
      const verified = await window.verifyDepositTxHashOnServer(txHash, true);
      if (verified && verified.ok) {
        return verified;
      }
    }

    notify("⏳ المعاملة قيد التأكيد على الشبكة، تحقق لاحقاً عبر TxHash: " + txHash);
    return { ok: false, pending: true, txHash };
  } catch (err) {
    notify("❌ تعذر إتمام الإيداع من المحفظة: " + (err?.message || "تم الإلغاء أو فشل التحقق"));
    return null;
  }
};

// 4. التحقق من TxHash واعتماده في رصيد اللعبة الفعلي عبر السيرفر
window.verifyDepositTxHashOnServer = async function (txHash, silentRetry = false) {
  if (!auth.currentUser) {
    if (!silentRetry) notify("يرجى تسجيل الدخول بحساب Google أولاً.");
    return null;
  }

  const cleanHash = String(txHash || "").trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(cleanHash)) {
    if (!silentRetry) notify("يرجى إدخال TxHash صحيح يبدأ بـ 0x.");
    return null;
  }

  try {
    const res = await fnVerifyBep20Deposit({ txHash: cleanHash });
    if (res.data?.ok) {
      syncLocalState(res.data);
      notify(`✅ تمت إضافة ${formatAmountUsd(res.data.amountUsd)} إلى رصيدك الفعلي`);
      return res.data;
    }
  } catch (err) {
    if (!silentRetry) {
      notify("⚠️ " + (err?.message || "المعاملة قيد التأكيد، أعد المحاولة بعد ثوانٍ."));
    }
  }
  return null;
};

// 5. سحب من الرصيد الفعلي في اللعبة إلى المحفظة الحقيقية (عبر السيرفر دون فتح Sending من محفظة اللاعب)
window.submitSecureRealWithdraw = async function ({ amountUsd, method = "USDT_BEP20", destination }) {
  if (!auth.currentUser) {
    return notify("يرجى تسجيل الدخول بحساب Google أولاً.");
  }

  const cleanAmt = Number(amountUsd);
  const cleanDest = String(destination || "").trim();

  if (!Number.isFinite(cleanAmt) || cleanAmt < 10) {
    return notify("أدخل مبلغ سحب صحيحاً (10$ على الأقل).");
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(cleanDest)) {
    return notify("أدخل عنوان محفظة EVM صحيحاً يبدأ بـ 0x.");
  }

  try {
    const res = await fnRequestRealWithdraw({
      amountUsd: cleanAmt,
      method: String(method || "USDT_BEP20").trim(),
      destination: cleanDest
    });

    if (res.data?.ok) {
      const record = {
        requestId: res.data.requestId || `WD-${Date.now()}`,
        amountUsd: cleanAmt,
        method: String(method || "USDT_BEP20").trim(),
        destination: cleanDest,
        status: "PENDING_REVIEW",
        createdAt: new Date().toISOString()
      };
      localWithdrawRecords.unshift(record);
      syncLocalState(res.data);

      notify(
        `✅ تم تسجيل سحب ${formatAmountUsd(cleanAmt)} إلى ${cleanDest.slice(0, 8)}... (${STATUS_LABELS_AR.PENDING_REVIEW})`
      );
      return res.data;
    }
  } catch (err) {
    notify("❌ " + (err?.message || "تعذر تنفيذ طلب السحب من السيرفر."));
  }
  return null;
};

// 6. الشراء والبيع الفوري الحقيقي عبر السيرفر (عمولة الإدارة 2%)
window.serverSpotBuy = async function (asset, spendUsd) {
  if (!auth.currentUser) return notify("يرجى تسجيل الدخول أولاً.");
  try {
    const res = await fnExecuteSpotBuy({ asset, spendUsd: Number(spendUsd) });
    if (res.data?.ok) {
      syncLocalState(res.data);
      notify(`✅ تم الشراء الفوري: +${res.data.boughtQty} ${asset}`);
    }
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "فشل تنفيذ أمر الشراء."));
    return null;
  }
};

window.serverSpotSell = async function (asset, sellQty) {
  if (!auth.currentUser) return notify("يرجى تسجيل الدخول أولاً.");
  try {
    const res = await fnExecuteSpotSell({ asset, sellQty: Number(sellQty) });
    if (res.data?.ok) {
      syncLocalState(res.data);
      notify(`✅ تم البيع الفوري: +${formatAmountUsd(res.data.creditedUsd)} إلى الرصيد الفعلي`);
    }
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "فشل تنفيذ أمر البيع."));
    return null;
  }
};

// 7. دوال الإدارة: ملخص الخزينة واعتماد أو رفض السحب
window.loadAdminTreasuryFromServer = async function () {
  if (!auth.currentUser) return null;
  try {
    const res = await fnAdminSummary();
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "تعذر جلب ملخص الخزينة."));
    return null;
  }
};

window.decideWithdrawRequestOnServer = async function ({ requestId, decision, note = "" }) {
  if (!auth.currentUser) return null;
  try {
    const res = await fnDecideWithdraw({ requestId, decision, note });
    if (res.data?.ok) {
      const targetRec = localWithdrawRecords.find((r) => r.requestId === requestId);
      if (targetRec) targetRec.status = decision;
      window.renderWithdrawFeedInUI();
      notify(
        decision === "APPROVED"
          ? `✅ تم اعتماد طلب السحب (${requestId})`
          : `↩️ تم رفض طلب السحب (${requestId}) وإرجاع الرصيد للاعب`
      );
    }
    return res.data;
  } catch (err) {
    notify("❌ " + (err?.message || "تعذر معالجة طلب السحب."));
    return null;
  }
};

// 8. اعتراض النقرات لمنع فتح نافذة Sending في MetaMask عند السحب وتوجيه الإيداع والسحب للسيرفر
document.addEventListener(
  "click",
  async (event) => {
    const btn =
      event.target && event.target.closest
        ? event.target.closest("button, [role='button'], input[type='submit']")
        : null;
    if (!btn) return;

    const btnId = String(btn.id || "").toLowerCase();
    const btnText = String(btn.innerText || btn.textContent || "").trim();
    const reqTypeEl = document.getElementById("selReqType");
    const reqType = reqTypeEl ? String(reqTypeEl.value || "").toLowerCase() : "";

    // زر إعداد شبكة BSC وإضافة USDT في MetaMask
    if (btnId === "btnsetupmetamaskbsc") {
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
      await window.ensureBscAndUsdtInMetaMask();
      return;
    }

    // زر الإيداع المباشر من المحفظة الحقيقية إلى الرصيد الفعلي
    if (btnId === "btnDirectWeb3Deposit" || btnText.includes("إيداع من المحفظة")) {
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
      const amt = Number(
        document.getElementById("inpReqAmount")?.value ||
          document.getElementById("inpWeb3DepositAmount")?.value ||
          10
      );
      await window.depositDirectFromWeb3Wallet(amt);
      return;
    }

    // تحديد ما إذا كان الضغط على عملية سحب (لمنع فتح نافذة Sending من محفظة اللاعب)
    const isWithdraw =
      reqType === "withdraw" ||
      btnId.includes("withdraw") ||
      btnText.includes("سحب") ||
      btnText.toLowerCase().includes("withdraw");

    if (isWithdraw) {
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();

      const amountUsd = Number(
        document.getElementById("inpReqAmount")?.value ||
          document.getElementById("inpWithdrawAmount")?.value ||
          0
      );
      const method = String(document.getElementById("selReqMethod")?.value || "USDT_BEP20").trim();
      const destination = String(
        document.getElementById("inpReqRef")?.value ||
          document.getElementById("inpWithdrawAddr")?.value ||
          ""
      ).trim();

      await window.submitSecureRealWithdraw({ amountUsd, method, destination });
      return;
    }

    // إذا كان طلب إيداع عبر TxHash مُدخل يدوياً
    if (btnId === "btnSendReq" && reqType === "deposit" && auth.currentUser) {
      const txHash = String(document.getElementById("inpReqRef")?.value || "").trim();
      if (/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
        await window.verifyDepositTxHashOnServer(txHash);
      }
    }
  },
  true
);
