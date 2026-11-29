const CONFIG = {
  ADMIN_PASS: "Admin2026",
  TREASURY_ADDRESS: "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8",
  NETWORKS: {
    "0x38": { usdt: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
    "0x89": { usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    "0x61": { usdt: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", decimals: 18 }
  }
};

let detectedProvider = window.ethereum || null;
window.addEventListener("eip6963:announceProvider", (e) => { if (e.detail && e.detail.provider) detectedProvider = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const saved = JSON.parse(localStorage.getItem("ET_SPLIT_V1") || "null");
const s = saved || { ecash: 3000, chips: 25, phones: 6, laptops: 2, tvs: 1, lvl: 1, shops: 1, mkt: 1.0, fee: 5, mult: 1.0, witOpen: true, txs: [] };
let userWallet = null, adminClicks = 0;
const trucks = [];
const $ = id => document.getElementById(id);

const log = (msg, err = false) => { $("logBox").textContent = msg; $("logBox").style.color = err ? "#f87171" : "#34d399"; };

function openAdmin() {
  if (++adminClicks >= 3) {
    adminClicks = 0;
    if (prompt("أدخل كلمة مرور المدير السرية:") === CONFIG.ADMIN_PASS) { $("adminPanel").style.display = "block"; renderTxTable(); }
  }
}

function applyLocalAdmin() {
  s.fee = parseInt($("admFee").value) || 5; s.mult = parseFloat($("admMult").value) || 1.0; s.witOpen = $("admWit").value === "true";
  $("feeNote").textContent = `1,000 eCash = 1 USDT | عمولة المنصة ${s.fee}%`; updateUI(); alert("✅ تم التطبيق!");
}

function renderTxTable() {
  const tb = $("txTableBody"); tb.textContent = "";
  s.txs.forEach(tx => {
    const tr = document.createElement("tr");
    [tx.date, tx.type, tx.wallet.slice(0,8)+"...", tx.amt+" USDT", tx.status].forEach(t => { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); });
    tb.appendChild(tr);
  });
}

const updateUI = () => {
  const m = s.mkt * s.mult;
  $("vEcash").textContent = Math.round(s.ecash).toLocaleString() + " eCash";
  $("vChips").textContent = s.chips; $("vPhones").textContent = s.phones; $("vLaptops").textContent = s.laptops; $("vTvs").textContent = s.tvs;
  $("vLvl").textContent = `م${s.lvl} / ${s.shops} محل`; $("vUsdt").textContent = (s.ecash / 1000).toFixed(2) + " USDT";
  const d = Math.pow(0.95, s.lvl - 1);
  $("cPhone").textContent = `-${Math.round(100 * d)} eCash`; $("cLap").textContent = `-${Math.round(250 * d)} eCash`;
  $("cTv").textContent = `-${Math.round(180 * d)} eCash`; $("cUpg").textContent = `-${600 * s.lvl} eCash`;
  $("rPhone").textContent = `+${Math.round((550 + (s.shops - 1) * 40) * m)} eCash`;
  $("rLap").textContent = `+${Math.round((850 + (s.shops - 1) * 70) * m)} eCash`;
  $("rExp").textContent = `+${Math.round(2400 * m)} eCash`;
  localStorage.setItem("ET_SPLIT_V1", JSON.stringify(s));
};

setInterval(() => { s.mkt = +(0.85 + Math.random() * 0.45).toFixed(2); $("mktBadge").textContent = `📈 السوق: ${(s.mkt * s.mult).toFixed(2)}x`; updateUI(); }, 10000);

const ctx = $("gameCanvas").getContext("2d");
const spawnTruck = (fx, tx, col, lbl) => trucks.push({ x: fx, y: 104, tx, col, lbl });
function drawLoop() {
  ctx.clearRect(0, 0, 860, 140); ctx.fillStyle = "#1e293b"; ctx.fillRect(50, 100, 760, 16);
  [{ x: 125, c: "#0284c7", t: "🚢 الميناء" }, { x: 430, c: "#d97706", t: `🏭 المصنع (م${s.lvl})` }, { x: 735, c: "#059669", t: `🏪 المحال (${s.shops})` }].forEach(n => {
    ctx.fillStyle = n.c + "33"; ctx.strokeStyle = n.c; ctx.lineWidth = 2; ctx.fillRect(n.x - 85, 14, 170, 70); ctx.strokeRect(n.x - 85, 14, 170, 70);
    ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.fillText(n.t, n.x, 53);
  });
  for (let i = trucks.length - 1; i >= 0; i--) {
    const t = trucks[i]; t.x += t.tx > t.x ? 5 : -5; ctx.fillStyle = t.col; ctx.fillRect(t.x - 16, t.y - 4, 32, 13);
    ctx.fillStyle = "#fff"; ctx.font = "11px sans-serif"; ctx.fillText(t.lbl, t.x, t.y - 9); if (Math.abs(t.x - t.tx) < 6) trucks.splice(i, 1);
  }
  requestAnimationFrame(drawLoop);
}
drawLoop();

function buyChips() { if (s.ecash < 200) return log("⚠️ رصيد غير كافٍ!", true); s.ecash -= 200; s.chips += 15; spawnTruck(125, 430, "#38bdf8", "🔌 رقائق"); updateUI(); log("🔌 تم شراء 15 رقاقة."); }
function importContainer() { if (s.ecash < 1200) return log("⚠️ تحتاج 1,200 eCash!", true); s.ecash -= 1200; s.phones += 5; s.laptops += 2; s.tvs += 1; spawnTruck(125, 735, "#0284c7", "📦 حاوية"); updateUI(); log("🚢 وصلت حاوية الاستيراد!"); }
function mfg(t) {
  const d = Math.pow(0.95, s.lvl - 1);
  if (t === "phone") { const c = Math.round(100 * d); if (s.chips < 3 || s.ecash < c) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.ecash -= c; s.phones += 5; spawnTruck(430, 735, "#f59e0b", "📱 هواتف"); }
  if (t === "laptop") { const c = Math.round(250 * d); if (s.chips < 4 || s.ecash < c) return log("⚠️ موارد غير كافية!", true); s.chips -= 4; s.ecash -= c; s.laptops += 2; spawnTruck(430, 735, "#d97706", "💻 حواسيب"); }
  if (t === "tv") { const c = Math.round(180 * d); if (s.chips < 3 || s.ecash < c) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.ecash -= c; s.tvs += 2; spawnTruck(430, 735, "#b45309", "📺 شاشات"); }
  updateUI(); log("✅ تم التصنيع بنجاح!");
}
function sell(t) {
  const m = s.mkt * s.mult;
  if (t === "phone") { if (s.phones < 5) return log("⚠️ المخزون غير كافٍ!", true); const r = Math.round((550 + (s.shops - 1) * 40) * m); s.phones -= 5; s.ecash += r; spawnTruck(735, 830, "#10b981", "+" + r); }
  if (t === "laptop") { if (s.laptops < 2) return log("⚠️ المخزون غير كافٍ!", true); const r = Math.round((850 + (s.shops - 1) * 70) * m); s.laptops -= 2; s.ecash += r; spawnTruck(735, 830, "#10b981", "+" + r); }
  updateUI(); log("💵 تم البيع للأفراد بنجاح!");
}
function exportOrder() { if (s.phones < 5 || s.laptops < 2 || s.tvs < 2) return log("⚠️ يتطلب: 5 هواتف + 2 حاسوب + 2 شاشة!", true); const r = Math.round(2400 * s.mkt * s.mult); s.phones -= 5; s.laptops -= 2; s.tvs -= 2; s.ecash += r; spawnTruck(735, 125, "#a855f7", "🌍 +" + r); updateUI(); log(`🌍 تم التصدير (+${r} eCash)!`); }
function upgrade() { const c = 600 * s.lvl; if (s.ecash < c) return log(`⚠️ تحتاج ${c} eCash!`, true); s.ecash -= c; s.lvl++; s.shops++; updateUI(); log(`⬆️ تمت الترقية للمستوى ${s.lvl}!`); }
function resetGame() { if (confirm("تصفير التقدم؟")) { localStorage.removeItem("ET_SPLIT_V1"); location.reload(); } }

async function connectWallet() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = detectedProvider || window.ethereum;
  if (!p) return log("⚠️ لم يتم اكتشاف محفظة! افتح الرابط الخارجي في Chrome مع MetaMask.", true);
  try {
    const accounts = await p.request({ method: "eth_requestAccounts" });
    userWallet = String(Array.isArray(accounts) ? accounts : accounts);
    detectedProvider = p;
    $("connBtn").textContent = "✅ " + userWallet.slice(0, 6) + "..." + userWallet.slice(-4);
    $("connBtn").style.background = "#047857";
    log("🔗 تم ربط المحفظة بنجاح: " + userWallet);
  } catch (e) { log("❌ تعذر الربط: " + (e.message || "تم إلغاء الطلب"), true); }
}

async function switchNetwork() {
  if (!detectedProvider) return;
  const chainId = $("netSelect").value;
  try { await detectedProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] }); } catch (e) {}
}

async function depositUSDT() {
  if (!userWallet || !detectedProvider) return log("⚠️ اضغط على 'ربط محفظة Web3' أولاً!", true);
  try {
    const chainId = await detectedProvider.request({ method: "eth_chainId" });
    const net = CONFIG.NETWORKS[chainId] || CONFIG.NETWORKS["0x38"];
    const amt = parseInt($("depAmt").value);
    if (!amt || amt <= 0) return log("⚠️ أدخل كمية صحيحة.", true);
    const amountHex = (BigInt(amt) * (BigInt(10) ** BigInt(net.decimals))).toString(16).padStart(64, "0");
    const toHex = CONFIG.TREASURY_ADDRESS.replace("0x", "").toLowerCase().padStart(64, "0");
    const txHash = await detectedProvider.request({ method: "eth_sendTransaction", params: [{ from: userWallet, to: net.usdt, data: "0xa9059cbb" + toHex + amountHex }] });
    s.ecash += amt * 1000;
    s.txs.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: '📥 إيداع', wallet: userWallet, amt: amt, status: 'مؤكد' });
    updateUI(); log(`✅ تم إيداع ${amt} USDT بنجاح! Tx: ${txHash.slice(0, 12)}...`);
  } catch (e) { log("❌ فشل الإيداع: " + (e.message || "ملغى"), true); }
}

function withdrawUSDT() {
  if (!userWallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if (!s.witOpen) return log("⚠️ السحب مغلق مؤقتاً.", true);
  if (s.ecash < 1000) return log("⚠️ الحد الأدنى للسحب 1,000 eCash.", true);
  const netUsdt = +((s.ecash / 1000) * (1 - s.fee / 100)).toFixed(2);
  s.ecash = 0; s.txs.unshift({ date: new Date().toLocaleDateString('ar-EG'), type: '📤 سحب', wallet: userWallet, amt: netUsdt, status: 'قيد المراجعة' });
  updateUI(); log(`📤 تم تسجيل طلب سحب ${netUsdt} USDT للإدارة.`);
}

updateUI();
