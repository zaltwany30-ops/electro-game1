async function updateElectroBalances(walletAddress) {
  try {
    if (!walletAddress) return;
    const cleanWallet = walletAddress.toLowerCase();

    // 1. محاولة مزامنة الرصيد من سيرفر Node.js إذا كان مضبوطاً
    if (window.BACKEND_URL) {
      const res = await fetch(`${window.BACKEND_URL.replace(/\/+$/, "")}/api/wallet/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: cleanWallet })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok && data.user) {
        const bal = Number(data.user.realBalanceUsd ?? 0);
        if (typeof syncGameRealBalance === "function") syncGameRealBalance(bal);
        return;
      }
    }

    // 2. قراءة مباشرة من Firestore إذا كانت متاحة
    if (window.firebase && typeof window.firebase.firestore === "function") {
      const snap = await window.firebase.firestore().collection("users").doc(cleanWallet).get();
      if (snap.exists) {
        const bal = Number(snap.data().realBalanceUsd ?? snap.data().balance ?? 0);
        if (typeof syncGameRealBalance === "function") syncGameRealBalance(bal);
      }
    }
  } catch (err) {
    console.warn("تعذر تحديث الأرصدة من السيرفر/Firestore:", err.message || err);
  }
}
