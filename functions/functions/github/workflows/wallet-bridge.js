// wallet-bridge.js — نسخة مستقلة بدون import خارجي تعمل مباشرة مع Firebase المحمّل في index.html
(function () {
  const PLATFORM_TREASURY_ADDRESS = "0x4f5259132bba1fee8dc293205c638d57a70205b3";
  const USDT_BEP20_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
  const BSC_CHAIN_ID_HEX = "0x38";

  const BSC_NETWORK_PARAMS = {
    chainId: BSC_CHAIN_ID_HEX,
    chainName: "BNB Smart Chain",
    nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
    rpcUrls: ["https://bsc-dataseed.binance.org/"],
    blockExplorerUrls: ["https://bscscan.com/"]
  };

  function getFirebaseAuthAndFunctions() {
    if (!window.firebase) return { auth: null, functions: null };
    if (!firebase.apps.length) {
      firebase.initializeApp({
        apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
        authDomain: "electrotycoon-5a3ab.firebaseapp.com",
        projectId: "electrotycoon-5a3ab"
      });
    }
    const auth = firebase.auth ? firebase.auth() : null;
    const functions = firebase.app().functions ? firebase.app().functions("europe-west1") : null;
    return { auth, functions };
  }

  function callServerFn(fnName, payload) {
    const { functions } = getFirebaseAuthAndFunctions();
    if (!functions || typeof functions.httpsCallable !== "function") {
      return Promise.reject(new Error("خدمة Cloud Functions غير مهيأة."));
    }
    const callable = functions.httpsCallable(fnName);
    return callable(payload);
  }

  function notify(msg) {
    if (typeof window.showToastMsg === "function") {
      window.showToastMsg(msg);
    } else {
      alert(msg);
    }
  }

  function readNumericField(ids) {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const raw = String(el.value ?? "").trim();
      if (raw !== "") {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
    return 0;
  }

  function readTextField(ids) {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const raw = String(el.value ?? "").trim();
      if (raw !== "") return raw;
    }
    return "";
  }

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
  }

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
    try {
      await window.ethereum.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC20",
          options: { address: USDT_BEP20_CONTRACT, symbol: "USDT", decimals: 18 }
        }
      });
    } catch (_) {}
    return true;
  };

  window.verifyDepositTxHashOnServer = async function (txHash, silentRetry = false) {
    const { auth } = getFirebaseAuthAndFunctions();
    if (!auth?.currentUser) {
      if (!silentRetry) notify("يرجى تسجيل الدخول أولاً.");
      return null;
    }
    const cleanHash = String(txHash || "").trim();
    if (!/^0x[a-fA-F0-9]{64}$/.test(cleanHash)) {
      if (!silentRetry) notify("يرجى إدخال TxHash صحيح يبدأ بـ 0x.");
      return null;
    }
    try {
      const res = await callServerFn("verifyBep20Deposit", { txHash: cleanHash });
      if (res.data?.ok) {
        syncLocalState(res.data);
        notify(`✅ تمت إضافة ${Number(res.data.amountUsd || 0).toFixed(2)}$ إلى رصيدك الفعلي`);
        return res.data;
      }
    } catch (err) {
      if (!silentRetry) notify("⚠️ " + (err?.message || "المعاملة قيد التأكيد."));
    }
    return null;
  };

  window.depositDirectFromWeb3Wallet = async function (amountUsd) {
    const { auth } = getFirebaseAuthAndFunctions();
    if (!auth?.currentUser) {
      return notify("يرجى تسجيل الدخول أولاً.");
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(PLATFORM_TREASURY_ADDRESS) || PLATFORM_TREASURY_ADDRESS.endsWith("000000")) {
      return notify("يرجى ضبط عنوان خزينة المنصة الحقيقي في wallet-bridge.js.");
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

      const txParams = { from: sender, to: USDT_BEP20_CONTRACT, data: txData };
      try {
        const est = await window.ethereum.request({ method: "eth_estimateGas", params: [txParams] });
        if (est) txParams.gas = est;
      } catch (_) {
        txParams.gas = "0x15F90";
      }

      notify("⏳ أكّد تحويل USDT داخل MetaMask...");
      const txHash = await window.ethereum.request({ method: "eth_sendTransaction", params: [txParams] });

      for (let i = 1; i <= 8; i++) {
        await new Promise((r) => setTimeout(r, 3500));
        const verified = await window.verifyDepositTxHashOnServer(txHash, true);
        if (verified && verified.ok) return verified;
      }
      notify("⏳ المعاملة قيد التأكيد على الشبكة: " + txHash);
      return { ok: false, pending: true, txHash };
    } catch (err) {
      notify("❌ تعذر إتمام الإيداع: " + (err?.message || "تم الإلغاء"));
      return null;
    }
  };

  window.submitSecureRealWithdraw = async function ({ amountUsd, method = "USDT_BEP20", destination }) {
    const { auth } = getFirebaseAuthAndFunctions();
    if (!auth?.currentUser) {
      return notify("يرجى تسجيل الدخول أولاً.");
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
      const res = await callServerFn("requestRealWithdraw", {
        amountUsd: cleanAmt,
        method: String(method || "USDT_BEP20").trim(),
        destination: cleanDest
      });
      if (res.data?.ok) {
        syncLocalState(res.data);
        notify(`✅ تم تسجيل طلب سحب ${cleanAmt.toFixed(2)}$ إلى ${cleanDest.slice(0, 8)}... (قيد المراجعة)`);
        return res.data;
      }
    } catch (err) {
      notify("❌ " + (err?.message || "تعذر تنفيذ طلب السحب."));
    }
    return null;
  };

  window.decideWithdrawRequestOnServer = async function ({ requestId, decision, note = "" }) {
    const { auth } = getFirebaseAuthAndFunctions();
    if (!auth?.currentUser) return null;
    try {
      const res = await callServerFn("approveOrRejectWithdraw", { requestId, decision, note });
      if (res.data?.ok) {
        notify(decision === "APPROVED" ? `✅ تم اعتماد السحب (${requestId})` : `↩️ تم رفض السحب (${requestId})`);
      }
      return res.data;
    } catch (err) {
      notify("❌ " + (err?.message || "تعذر معالجة طلب السحب."));
      return null;
    }
  };

  // اعتراض النقرات على السحب لمنع فتح نافذة Sending من محفظة اللاعب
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
      const reqType = String(document.getElementById("selReqType")?.value || "").toLowerCase();

      if (btnId === "btnsetupmetamaskbsc") {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
        await window.ensureBscAndUsdtInMetaMask();
        return;
      }

      if (btnId === "btnDirectWeb3Deposit" || btnText.includes("إيداع من المحفظة")) {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
        const amt = readNumericField(["inpWeb3DepositAmount", "inReqAmt", "inpReqAmount"]) || 10;
        await window.depositDirectFromWeb3Wallet(amt);
        return;
      }

      const isWithdraw =
        reqType === "withdraw" ||
        btnId === "btnwithdrawchain" ||
        btnId.includes("withdraw") ||
        btnText.includes("سحب") ||
        btnText.toLowerCase().includes("withdraw");

      if (isWithdraw) {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();

        const amountUsd = readNumericField(["inWdAmt", "inReqAmt", "inpReqAmount"]);
        const method = String(document.getElementById("selReqMethod")?.value || "USDT_BEP20").trim();
        const destination = readTextField(["inWdTo", "inReqRef", "inpReqRef"]);

        await window.submitSecureRealWithdraw({ amountUsd, method, destination });
        return;
      }
    },
    true
  );
})();
