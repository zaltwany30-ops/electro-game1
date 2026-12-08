// استبدل القيم التالية ببيانات إعدادات تطبيق الويب من لوحة تحكم مشروع electrotycoon-5a3ab
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_WEB_API_KEY",
  authDomain: "electrotycoon-5a3ab.firebaseapp.com",
  projectId: "electrotycoon-5a3ab",
  storageBucket: "electrotycoon-5a3ab.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const functions = firebase.app().functions("europe-west1");

const PLATFORM_TREASURY_ADDRESS = "0x4f5259132bba1fee8dc293205c638d57a70205b3";
const SUPPORTED_COINS = ["BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "TON"];

let currentUser = null;
let userDocData = { usdtBalance: 0, gameBalance: 0, spotHoldings: {} };
let liveCryptoPrices = { BTC: 95000, ETH: 3400, BNB: 650, SOL: 210, XRP: 2.2, DOGE: 0.38, TON: 6.1 };
let liveFiatRates = { USD: 1, USDT: 1, IQD: 1310, SAR: 3.75, AED: 3.67, EGP: 50.5, TRY: 35.0 };

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => { t.style.display = "none"; }, 5000);
}

// 1. تسجيل الدخول والخروج عبر Google
async function signInWithGoogle() {
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await auth.signInWithPopup(provider);
    showToast("تم تسجيل الدخول بحساب Google بنجاح.");
  } catch (err) {
    showToast("تعذر تسجيل الدخول: " + err.message);
  }
}

async function signOutUser() {
  await auth.signOut();
  showToast("تم تسجيل الخروج.");
}

auth.onAuthStateChanged(async (user) => {
  currentUser = user;
  const infoEl = document.getElementById("user-info");
  const loginBtn = document.getElementById("btn-google-login");
  const logoutBtn = document.getElementById("btn-logout");

  if (user) {
    infoEl.textContent = `${user.displayName || "مستخدم"} (${user.email})`;
    loginBtn.style.display = "none";
    logoutBtn.style.display = "inline-block";
    await ensureUserDocument(user);
    listenToUserData(user.uid);
    listenToTransactions(user.uid);
  } else {
    infoEl.textContent = "غير مسجل الدخول";
    loginBtn.style.display = "inline-block";
    logoutBtn.style.display = "none";
    userDocData = { usdtBalance: 0, gameBalance: 0, spotHoldings: {} };
    renderBalances();
  }
});

async function ensureUserDocument(user) {
  const userRef = db.collection("users").doc(user.uid);
  const snap = await userRef.get();
  if (!snap.exists) {
    await userRef.set({
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || "",
      usdtBalance: 0,
      gameBalance: 50,
      spotHoldings: {},
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
}

function listenToUserData(uid) {
  db.collection("users").doc(uid).onSnapshot((doc) => {
    if (doc.exists) {
      userDocData = doc.data();
      renderBalances();
      renderMarketTable();
    }
  });
}

function listenToTransactions(uid) {
  db.collection("transactions")
    .where("uid", "==", uid)
    .orderBy("createdAt", "desc")
    .limit(15)
    .onSnapshot((snap) => {
      const tbody = document.getElementById("tx-history-body");
      tbody.innerHTML = "";
      snap.forEach((doc) => {
        const tx = doc.data();
        const badgeClass = (tx.status === "COMPLETED" || tx.status === "APPROVED") ? "badge-ok" : "badge-wait";
        tbody.innerHTML += `
          <tr>
            <td>${tx.type || "-"}</td>
            <td>${Number(tx.amount || 0).toFixed(4)} ${tx.asset || "USDT"}</td>
            <td style="font-family:monospace;font-size:0.8rem;">${(tx.reference || "-").slice(0, 18)}...</td>
            <td><span class="badge ${badgeClass}">${tx.status || "PENDING"}</span></td>
          </tr>
        `;
      });
    }, () => {});
}

// 2. جلب الأسعار المباشرة وتحديث المحول
async function refreshMarketRates() {
  try {
    const getSpotRates = functions.httpsCallable("getSpotRates");
    const res = await getSpotRates();
    if (res.data && res.data.crypto) liveCryptoPrices = { ...liveCryptoPrices, ...res.data.crypto };
    if (res.data && res.data.fiat) liveFiatRates = { ...liveFiatRates, ...res.data.fiat };
  } catch (_) {
    // احتياطي مباشر من CoinGecko في حال تأخر السيرفر
    try {
      const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,binancecoin,solana,ripple,dogecoin,the-open-network&vs_currencies=usd");
      const d = await r.json();
      if (d.bitcoin) liveCryptoPrices.BTC = d.bitcoin.usd;
      if (d.ethereum) liveCryptoPrices.ETH = d.ethereum.usd;
      if (d.binancecoin) liveCryptoPrices.BNB = d.binancecoin.usd;
      if (d.solana) liveCryptoPrices.SOL = d.solana.usd;
      if (d.ripple) liveCryptoPrices.XRP = d.ripple.usd;
      if (d.dogecoin) liveCryptoPrices.DOGE = d.dogecoin.usd;
      if (d["the-open-network"]) liveCryptoPrices.TON = d["the-open-network"].usd;
    } catch (e) {}
  }
  renderBalances();
  renderMarketTable();
  updateTradePreview();
  convertCurrency();
}

function renderBalances() {
  const usdt = Number(userDocData.usdtBalance || 0);
  const game = Number(userDocData.gameBalance || 0);
  const holdings = userDocData.spotHoldings || {};

  let spotTotal = 0;
  for (const sym of SUPPORTED_COINS) {
    spotTotal += Number(holdings[sym] || 0) * Number(liveCryptoPrices[sym] || 0);
  }

  document.getElementById("usdt-balance").textContent = `${usdt.toFixed(2)} USDT`;
  document.getElementById("fiat-equivalent").textContent = `≈ ${(usdt * (liveFiatRates.IQD || 1310)).toLocaleString()} IQD`;
  document.getElementById("portfolio-value").textContent = `${spotTotal.toFixed(2)} USDT`;
  document.getElementById("game-balance").textContent = `${game.toFixed(2)} ELC`;
}

function renderMarketTable() {
  const tbody = document.getElementById("market-table-body");
  const holdings = userDocData.spotHoldings || {};
  tbody.innerHTML = "";
  for (const sym of SUPPORTED_COINS) {
    const price = Number(liveCryptoPrices[sym] || 0);
    const qty = Number(holdings[sym] || 0);
    const val = qty * price;
    tbody.innerHTML += `
      <tr>
        <td><b>${sym}</b> / USDT</td>
        <td>$${price.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
        <td>${qty.toFixed(6)}</td>
        <td>${val.toFixed(2)} USDT</td>
      </tr>
    `;
  }
}

function updateTradePreview() {
  const sym = document.getElementById("trade-symbol").value;
  const amt = parseFloat(document.getElementById("trade-usdt-amount").value) || 0;
  const price = Number(liveCryptoPrices[sym] || 0);
  const estQty = price > 0 ? (amt / price) : 0;
  document.getElementById("trade-preview").textContent =
    `السعر الحالي: $${price.toLocaleString()} | الكمية التقديرية: ${estQty.toFixed(6)} ${sym}`;
}

function convertCurrency() {
  const amt = parseFloat(document.getElementById("conv-amount").value) || 0;
  const from = document.getElementById("conv-from").value;
  const to = document.getElementById("conv-to").value;
  const rateFrom = liveFiatRates[from] || 1;
  const rateTo = liveFiatRates[to] || 1;
  const result = (amt / rateFrom) * rateTo;
  document.getElementById("conv-result").textContent = `${result.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${to}`;
  document.getElementById("conv-rate-info").textContent = `1 ${from} = ${(rateTo / rateFrom).toFixed(4)} ${to}`;
}

// 3. عمليات الإيداع والسحب والتداول عبر السيرفر
function copyTreasuryWallet() {
  navigator.clipboard.writeText(PLATFORM_TREASURY_ADDRESS);
  showToast("تم نسخ عنوان محفظة الإيداع (BEP20).");
}

async function submitBep20Deposit() {
  if (!currentUser) return showToast("يرجى تسجيل الدخول بحساب Google أولاً.");
  const txHash = document.getElementById("deposit-txhash").value.trim();
  if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
    return showToast("يرجى إدخال رمز معاملة TxHash صحيح مكون من 66 خانة.");
  }
  try {
    showToast("جاري التحقق من المعاملة على شبكة BNB Smart Chain...");
    const verifyBep20Deposit = functions.httpsCallable("verifyBep20Deposit");
    const res = await verifyBep20Deposit({ txHash });
    showToast(`تم تأكيد الإيداع وإضافة ${res.data.creditedAmount} USDT إلى رصيدك!`);
    document.getElementById("deposit-txhash").value = "";
  } catch (err) {
    showToast("فشل التحقق من الإيداع: " + err.message);
  }
}

async function submitRealWithdraw() {
  if (!currentUser) return showToast("يرجى تسجيل الدخول بحساب Google أولاً.");
  const walletAddress = document.getElementById("withdraw-address").value.trim();
  const amount = parseFloat(document.getElementById("withdraw-amount").value);
  if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
    return showToast("عنوان محفظة BEP20 غير صالح.");
  }
  if (!amount || amount < 10) {
    return showToast("الحد الأدنى للسحب الحقيقي هو 10 USDT.");
  }
  try {
    const requestRealWithdraw = functions.httpsCallable("requestRealWithdraw");
    await requestRealWithdraw({ walletAddress, amount });
    showToast("تم تسجيل طلب السحب وقفل الرصيد للمراجعة الأمنية والإرسال.");
    document.getElementById("withdraw-amount").value = "";
  } catch (err) {
    showToast("تعذر تنفيذ السحب: " + err.message);
  }
}

async function executeSpotOrder(side) {
  if (!currentUser) return showToast("يرجى تسجيل الدخول بحساب Google أولاً.");
  const symbol = document.getElementById("trade-symbol").value;
  const usdtAmount = parseFloat(document.getElementById("trade-usdt-amount").value);
  if (!usdtAmount || usdtAmount < 1) {
    return showToast("أدخل مبلغاً لا يقل عن 1 USDT.");
  }
  try {
    const fnName = side === "BUY" ? "executeSpotBuy" : "executeSpotSell";
    const fn = functions.httpsCallable(fnName);
    const res = await fn({ symbol, usdtAmount });
    showToast(`تم تنفيذ أمر ${side === "BUY" ? "الشراء" : "البيع"} بنجاح (${res.data.quantity.toFixed(6)} ${symbol}).`);
  } catch (err) {
    showToast("فشل تنفيذ الصفقة: " + err.message);
  }
}

async function earnGameReward() {
  if (!currentUser) return showToast("سجّل الدخول لحفظ نقاط اللعب.");
  await db.collection("users").doc(currentUser.uid).update({
    gameBalance: firebase.firestore.FieldValue.increment(10)
  });
  showToast("+10 ELC أضيفت إلى رصيد اللعب!");
}

// تشغيل التحديث الدوري
document.getElementById("treasury-wallet-display").textContent = PLATFORM_TREASURY_ADDRESS;
refreshMarketRates();
setInterval(refreshMarketRates, 30000);
