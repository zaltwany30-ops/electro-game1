// ═══════════════════════════════════════════════════════════════
// 🔗 ElectroTycoon 3D - ربط المحفظة + Firestore + سيرفر Node.js
// ═══════════════════════════════════════════════════════════════
(function () {
  "use strict";

  // عدّل هذه القيم حسب إعداداتك الفعلية
  const BACKEND_URL = "https://your-service.onrender.com"; // ضع رابط خدمة Render الحقيقي هنا
  const TREASURY_WALLET = "0xd9145CCE52D386f254917e481eB44e9943F39138";
  const USDT_BEP20_ADDR = "0x55d398326f99059fF775485246999027B3197955";
  const BSC_CHAIN_ID_HEX = "0x38";

  const ERC20_READ_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
  ];

  let provider = null;
  let signer = null;
  let usdtReadContract = null;
  let unsubscribeUserDoc = null;

  function notify(msg) {
    if (typeof window.showToastMsg === "function") {
      window.showToastMsg(msg);
    } else {
      console.log(msg);
    }
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
  }

  async function loadEthers() {
    if (window.ethers) return;
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/ethers/6.13.4/ethers.umd.min.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("تعذر تحميل مكتبة ethers.js"));
      document.head.appendChild(script);
    });
  }

  async function switchToBSC() {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: BSC_CHAIN_ID_HEX }]
      });
    } catch (err) {
      if (err.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: BSC_CHAIN_ID_HEX,
            chainName: "BNB Smart Chain",
            nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
            rpcUrls: ["https://bsc-dataseed.binance.org/"],
            blockExplorerUrls: ["https://bscscan.com/"]
          }]
        });
      } else {
        throw err;
      }
    }
  }

  // قراءة ومزامنة رصيد اللعبة من Firestore للمستخدم المسجل عبر Google Auth
  window.watchGameBalanceFromFirestore = function (db, uid) {
    if (!db || !uid) return;
    if (typeof unsubscribeUserDoc === "function") {
      unsubscribeUserDoc();
      unsubscribeUserDoc = null;
    }

    // يدعم Firebase Compat (db.collection) أو Modular إذا مررت دالة الاشتراك
    if (typeof db.collection === "function") {
      unsubscribeUserDoc = db.collection("users").doc(uid).onSnapshot((doc) => {
        const data = doc.exists ? doc.data() : {};
        const bal = Number(data && data.balance ? data.balance : 0);
        const formatted = bal.toFixed(2);
        setText("wReal", formatted + "$");
        setText("hReal", formatted + "$");
        setText("game-balance", formatted + " $");
      }, (err) => {
        console.error("خطأ قراءة رصيد Firestore:", err);
      });
    }
  };

  // تحديث أرصدة المحفظة على BNB Chain
  async function refreshWalletBalances(walletAddr) {
    if (!provider || !usdtReadContract || !walletAddr) return;

    const shortAddr = walletAddr.slice(0, 6) + "..." + walletAddr.slice(-4);
    setText("cAddrShort", shortAddr);
    setText("cAddrFull", walletAddr);
    setText("hChain", "BSC (BEP20)");

    const [usdtRaw, bnbRaw] = await Promise.all([
      usdtReadContract.balanceOf(walletAddr),
      provider.getBalance(walletAddr)
    ]);

    const usdtFormatted = parseFloat(window.ethers.formatUnits(usdtRaw, 18)).toFixed(2);
    const bnbFormatted = parseFloat(window.ethers.formatUnits(bnbRaw, 18)).toFixed(4);

    setText("cUsdt", usdtFormatted);
    setText("cBnb", bnbFormatted);

    const chainCard = document.getElementById("chainCard");
    if (chainCard) chainCard.classList.remove("hidden");

    const w3Status = document.getElementById("w3Status");
    if (w3Status) {
      w3Status.innerHTML = `<span style="color:#10b981">✅ متصل: ${shortAddr}</span>`;
      w3Status.className = "tmr live";
    }
  }

  // ربط المحفظة
  window.connectElectroWallet = async function () {
    if (!window.ethereum) {
      alert("⚠️ لم يتم اكتشاف محفظة Web3. ثبّت MetaMask أو Binance Wallet أو Trust Wallet.");
      return false;
    }

    try {
      await loadEthers();
      await window.ethereum.request({ method: "eth_requestAccounts" });
      await switchToBSC();

      provider = new window.ethers.BrowserProvider(window.ethereum);
      signer = await provider.getSigner();
      usdtReadContract = new window.ethers.Contract(USDT_BEP20_ADDR, ERC20_READ_ABI, provider);

      const addr = await signer.getAddress();
      await refreshWalletBalances(addr);
      notify("✅ تم ربط المحفظة بشبكة BNB Smart Chain");
      return true;
    } catch (err) {
      console.error("فشل ربط المحفظة:", err);
      alert("❌ فشل ربط المحفظة: " + (err.reason || err.message));
      return false;
    }
  };

  // إرسال TxHash إلى سيرفر Node.js للتحقق وإضافة الرصيد في Firestore
  window.submitDepositTxHash = async function (customTxHash) {
    try {
      if (!BACKEND_URL || BACKEND_URL.includes("your-service.onrender.com")) {
        alert("⚠️ حدّث BACKEND_URL برابط سيرفر Node.js الحقيقي أولاً.");
        return;
      }

      const authObj = window.firebase && typeof window.firebase.auth === "function"
        ? window.firebase.auth()
        : null;
      const currentUser = authObj ? authObj.currentUser : null;

      if (!currentUser) {
        alert("⚠️ يرجى تسجيل الدخول بحساب Google أولاً.");
        return;
      }

      const inputEl = document.getElementById("inpDepositTxHash") || document.getElementById("inpWeb3DepositAmount");
      const rawHash = (customTxHash || (inputEl ? inputEl.value : "") || "").trim();

      if (!/^0x[a-fA-F0-9]{64}$/.test(rawHash)) {
        alert("⚠️ أدخل رمز معاملة (TxHash) صحيح يبدأ بـ 0x وطوله 66 حرفاً.");
        return;
      }

      notify("⏳ جاري التحقق من المعاملة عبر السيرفر...");
      const idToken = await currentUser.getIdToken(true);

      const response = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/api/verify-deposit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({
          txHash: rawHash,
          treasuryWallet: TREASURY_WALLET
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      alert(`✅ تم تأكيد الإيداع وإضافة ${data.creditedAmount} USDT إلى رصيدك!`);
      if (inputEl) inputEl.value = "";

      if (signer) {
        const addr = await signer.getAddress();
        await refreshWalletBalances(addr);
      }
    } catch (err) {
      console.error("فشل التحقق من الإيداع:", err);
      alert("❌ فشل التحقق من الإيداع: " + err.message);
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    const btnConnect = document.getElementById("btnConnectTop");
    if (btnConnect) {
      btnConnect.addEventListener("click", async function () {
        const ok = await window.connectElectroWallet();
        if (ok) {
          this.innerText = "🟢 متصل";
          this.classList.remove("btn-s");
          this.style.background = "#10b981";
        }
      });
    }

    const btnVerifyTx = document.getElementById("btnVerifyDepositTx") || document.getElementById("btnDirectWeb3Deposit");
    if (btnVerifyTx) {
      btnVerifyTx.addEventListener("click", function () {
        window.submitDepositTxHash();
      });
    }

    // ربط قراءة رصيد Firestore تلقائياً عند تغيّر حالة تسجيل الدخول
    if (window.firebase && typeof window.firebase.auth === "function" && typeof window.firebase.firestore === "function") {
      const db = window.firebase.firestore();
      window.firebase.auth().onAuthStateChanged(function (user) {
        if (user && user.uid) {
          window.watchGameBalanceFromFirestore(db, user.uid);
        }
      });
    }
  });
})();
