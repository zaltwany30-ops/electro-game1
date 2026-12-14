(() => {
  // منع تعارض إعادة تعريف STORAGE_KEY عبر النطاق العام
  const GAME_STORAGE_KEY = window.GAME_STORAGE_KEY || window.STORAGE_KEY || "et3_state_v2";
  window.GAME_STORAGE_KEY = GAME_STORAGE_KEY;

  // عدّل هذا الرابط إلى عنوان خادمك الحقيقي (مثلاً https://api.yourdomain.com أو http://localhost:8787 للتجربة المحلية)
  const BACKEND_BASE_URL = window.ELECTRO_BACKEND_URL || "http://localhost:8787";

  const state = {
    token: localStorage.getItem("electro_jwt") || "",
    availableToWithdrawUsd: 0,
    balanceUsd: 0,
    pendingWithdrawalsUsd: 0,
    walletAddress: ""
  };

  function authHeaders() {
    return {
      "Content-Type": "application/json",
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {})
    };
  }

  // تحديث عنصر في الصفحة يعرض المبلغ الحقيقي القابل للسحب فقط
  function renderRealWithdrawableUI() {
    const el = document.getElementById("real-withdrawable-amount");
    const statusEl = document.getElementById("real-withdraw-status");

    if (el) {
      el.textContent = state.token
        ? `${state.availableToWithdrawUsd.toFixed(2)} USDT`
        : "غير متصل بالخادم (0.00 USDT)";
    }
    if (statusEl && state.token) {
      statusEl.textContent = `الرصيد الكلي: ${state.balanceUsd.toFixed(2)} | المعلّق: ${state.pendingWithdrawalsUsd.toFixed(2)}`;
    }
  }

  // تسجيل الدخول بالمحفظة لإصدار JWT من الخادم
  async function loginWithWallet(walletAddress) {
    const res = await fetch(`${BACKEND_BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress })
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
      throw new Error(data.error || "فشل تسجيل الدخول بالمحفظة");
    }
    state.token = data.token;
    state.walletAddress = data.user?.walletAddress || walletAddress.toLowerCase();
    localStorage.setItem("electro_jwt", state.token);
    await fetchRealWithdrawableBalance();
    return data;
  }

  // جلب المبلغ الحقيقي القابل للسحب من الخادم (وليس من أرقام اللعبة المحلية)
  async function fetchRealWithdrawableBalance() {
    if (!state.token) {
      state.availableToWithdrawUsd = 0;
      renderRealWithdrawableUI();
      return null;
    }

    const res = await fetch(`${BACKEND_BASE_URL}/api/wallet/summary`, {
      method: "GET",
      headers: authHeaders()
    });
    const data = await res.json();
    if (!res.ok) {
      state.availableToWithdrawUsd = 0;
      renderRealWithdrawableUI();
      throw new Error(data.error || "تعذر قراءة الرصيد الحقيقي من الخادم");
    }

    state.balanceUsd = Number(data.balanceUsd || 0);
    state.pendingWithdrawalsUsd = Number(data.pendingWithdrawalsUsd || 0);
    state.availableToWithdrawUsd = Number(data.availableToWithdrawUsd || 0);
    state.walletAddress = data.walletAddress || state.walletAddress;

    renderRealWithdrawableUI();
    return data;
  }

  // إرسال طلب سحب حقيقي إلى الخادم ثم تحديث الرصيد الفعلي فوراً
  async function requestRealWithdrawal(amountUsd, destinationAddress) {
    const cleanAmount = Number(amountUsd);
    if (!state.token) {
      throw new Error("يجب تسجيل الدخول أولاً قبل طلب السحب");
    }
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error("أدخل مبلغاً صحيحاً أكبر من صفر");
    }
    if (cleanAmount > state.availableToWithdrawUsd) {
      throw new Error(`المبلغ المطلوب (${cleanAmount}) أكبر من المتاح فعلياً للسحب (${state.availableToWithdrawUsd})`);
    }

    const res = await fetch(`${BACKEND_BASE_URL}/api/withdraw`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        amountUsd: cleanAmount,
        destinationAddress: destinationAddress || state.walletAddress
      })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "فشل إنشاء طلب السحب");
    }

    await fetchRealWithdrawableBalance();
    return data;
  }

  // إتاحة الدوال للفحص المباشر من Console أو ربطها بالأزرار
  window.ElectroRealWithdraw = {
    loginWithWallet,
    fetchRealWithdrawableBalance,
    requestRealWithdrawal,
    getState: () => ({ ...state })
  };

  document.addEventListener("DOMContentLoaded", () => {
    renderRealWithdrawableUI();
    fetchRealWithdrawableBalance().catch(() => {});
  });
})();
