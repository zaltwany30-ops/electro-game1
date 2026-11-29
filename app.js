const CONFIG = {
  ADMIN_PASS: "Admin2026",
  TREASURY_ADDRESS: "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8",
  // اختياري: ضع توكن بوت تيليجرام ورقم حسابك لتصلك إشعارات السحب والإيداع فوراً على هاتفك
  TG_BOT_TOKEN: "", 
  TG_CHAT_ID: "",   
  NETWORKS: {
    "0x38": { usdt: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
    "0x89": { usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    "0x61": { usdt: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", decimals: 18 }
  }
};

let detectedProvider = window.ethereum || null;
window.addEventListener("eip6963:announceProvider", (e) => { if (e.detail && e.detail.provider) detectedProvider = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const saved = JSON.parse(localStorage.getItem("ET_PRO_V4") || "null");
const s = saved || {
  ecash: 3000, realEcash: 0, chips: 25, phones: 6, laptops: 2, tvs: 1, acc: 5,
  lvl: 1, shops: 1, decorBonus: 0, ownedDecors: [],
  mkt: 1.0, fee: 5, mult: 1.0, witOpen: true, txs: []
};

let userWallet = null, adminClicks = 0;
const trucks = [];
const $ = id => document.getElementById(id);

const log = (msg, err = false) => {
  $("logBox").textContent = msg;
  $("logBox").style.color = err ? "#f87171" : "#34d399";
  $("logBox").style.borderRightColor = err ? "#ef4444" : "#10b981";
};

function switchTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));
  $("tab-" + tabId).classList.add("active");
  btn.classList.add("active");
}

async function notifyAdmin(text) {
  if (!CONFIG.TG_BOT_TOKEN || !CONFIG.TG_CHAT_ID) return;
  fetch(`https://telegram.org{CONFIG.TG_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: CONFIG.TG_CHAT_ID, text })
  }).catch(() => {});
}

function openAdmin() {
  if (++adminClicks >= 3) {
    adminClicks = 0;
    if (prompt("أدخل كلمة مرور المدير السرية:") === CONFIG.ADMIN_PASS) {
      $("adminPanel").style.display = "block";
      renderTxTable();
    }
  }
}

function applyLocalAdmin() {
  s.fee = parseInt($("admFee").value) || 5;
  s.mult = parseFloat($("admMult").value) || 1.0;
  s.witOpen = $("admWit").value === "true";
  $("feeNote").textContent = `عمولة الشبكة والمنصة: ${s.fee}%`;
  updateUI(); alert("✅ تم تحديث إعدادات اللعبة!");
}

function renderTxTable() {
  const tb = $("txTableBody"); tb.textContent = "";
  s.txs.forEach(tx => {
    const tr = document.createElement("tr");
    const w = tx.wallet ? tx.wallet.slice(0, 6) + "..." + tx.wallet.slice(-4) : "Guest";
    [tx.date, tx.type, w, tx.amt + " USDT", tx.status].forEach(t => {
      const td = document.createElement("td"); td.textContent = t; tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}

const updateUI = () => {
  const totalMult = s.mkt * s.mult * (1 + s.decorBonus);
  $("vEcash").textContent = Math.round(s.ecash).toLocaleString() + " eCash";
  $("vRealUsdt").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("wEligible").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips; $("vPhones").textContent = s.phones;
  $("vLaptops").textContent = s.laptops; $("vTvs").textContent = s.tvs; $("vAcc").textContent = s.acc;
  $("vDecor").textContent = `+${Math.round(s.decorBonus * 100)}% ربح`;
  $("vLvl").textContent = `م${s.lvl} / ${s.shops} محل`;

  const d = Math.pow(0.95, s.lvl - 1);
  $("cPhone").textContent = `-${Math.round(100 * d)}`;
  $("cLap").textContent = `-${Math.round(250 * d)}`;
  $("cTv").textContent = `-${Math.round(180 * d)}`;
  $("cUpg").textContent = `-${600 * s.lvl} eCash`;

  $("rPhone").textContent = `+${Math.round((550 + (s.shops - 1) * 40) * totalMult)}`;
  $("rLap").textContent = `+${Math.round((850 + (s.shops - 1) * 70) * totalMult)}`;
  $("rAcc").textContent = `+${Math.round(450 * totalMult)}`;
  $("rExp").textContent = `+${Math.round(2400 * totalMult)}`;

  [1, 2, 3].forEach(id => {
    if (s.ownedDecors.includes(id)) {
      $("dec" + id).textContent = "✅ مُركّب في محالك";
      $("dec" + id).disabled = true;
    }
  });
  localStorage.setItem("ET_PRO_V4", JSON.stringify(s));
};

setInterval(() => {
  s.mkt = +(0.85 + Math.random() * 0.45).toFixed(2);
  $("mktBadge").textContent = `📈 السوق: ${s.mkt}x`;
  updateUI();
}, 10000);

// محرك الرسومات Canvas
const ctx = $("gameCanvas").getContext("2d");
const spawnTruck = (fx, tx, col, lbl) => trucks.push({ x: fx, y: 100, tx, col, lbl });
function drawLoop() {
  ctx.clearRect(0, 0, 860, 135);
  ctx.fillStyle = "#1e293b"; ctx.fillRect(50, 96, 760, 16);
  [{ x: 125, c: "#0284c7", t: "🚢 الميناء" }, { x: 430, c: "#d97706", t: `🏭 المصنع (م${s.lvl})` }, { x: 735, c: "#059669", t: `🏪 المحال (${s.shops})` }].forEach(n => {
    ctx.fillStyle = n.c + "33"; ctx.strokeStyle = n.c; ctx.lineWidth = 2;
    ctx.fillRect(n.x - 85, 12, 170, 68); ctx.strokeRect(n.x - 85, 12, 170, 68);
    ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.fillText(n.t, n.x, 50);
  });
  for (let i = trucks.length - 1; i >= 0; i--) {
    const t = trucks[i]; t.x += t.tx > t.x ? 5 : -5;
    ctx.fillStyle = t.col; ctx.fillRect(t.x - 16, t.y - 4, 32, 13);
    ctx.fillStyle = "#fff"; ctx.font = "11px sans-serif"; ctx.fillText(t.lbl, t.x, t.y - 9);
    if (Math.abs(t.x - t.tx) < 6) trucks.splice(i, 1);
  }
  requestAnimationFrame(drawLoop);
}
drawLoop();

function spend(amt) {
  if (s.ecash < amt) return false;
  s.ecash -= amt;
  if (s.realEcash > 0) s.realEcash = Math.max(0, s.realEcash - amt);
  return true;
}

function earn(amt, isRealProfit = false) {
  s.ecash += amt;
  if (isRealProfit) s.realEcash += amt;
}

function buyChips() { if (!spend(200)) return log("⚠️ رصيد غير كافٍ!", true); s.chips += 15; spawnTruck(125, 430, "#38bdf8", "🔌 رقائق"); updateUI(); log("🔌 تم شراء 15 رقاقة."); }
function buyAcc() { if (!spend(300)) return log("⚠️ رصيد غير كافٍ!", true); s.acc += 10; spawnTruck(125, 735, "#38bdf8", "🎧 إكسسوارات"); updateUI(); log("🎧 تم استيراد 10 أطقم إكسسوارات لمحالك."); }
function sellAcc() {
  if (s.acc < 5) return log("⚠️ المخزون أقل من 5 إكسسوارات!", true);
  const r = Math.round(450 * s.mkt * s.mult * (1 + s.decorBonus));
  s.acc -= 5; earn(r, s.realEcash > 0); spawnTruck(735, 830, "#10b981", "+" + r); updateUI(); log(`🎧 تم بيع 5 إكسسوارات بعائد +${r} eCash!`);
}

function buyDecor(id, cost, bonus) {
  if (s.ownedDecors.includes(id)) return;
  if (!spend(cost)) return log(`⚠️ تحتاج ${cost} eCash لشراء هذه الزينة!`, true);
  s.ownedDecors.push(id); s.decorBonus += bonus; updateUI();
  log(`✨ مبروك! تم تركيب الزينة وارتفعت أرباح مبيعاتك الدائمة بنسبة +${Math.round(bonus * 100)}%!`);
}

function mfg(t) {
  const d = Math.pow(0.95, s.lvl - 1);
  if (t === "phone") { const c = Math.round(100 * d); if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.phones += 5; spawnTruck(430, 735, "#f59e0b", "📱 هواتف"); }
  if (t === "laptop") { const c = Math.round(250 * d); if (s.chips < 4 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 4; s.laptops += 2; spawnTruck(430, 735, "#d97706", "💻 حواسيب"); }
  if (t === "tv") { const c = Math.round(180 * d); if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.tvs += 2; spawnTruck(430, 735, "#b45309", "📺 شاشات"); }
  updateUI(); log("✅ تم التصنيع بنجاح!");
}

function sell(t) {
  const m = s.mkt * s.mult * (1 + s.decorBonus);
  if (t === "phone") { if (s.phones < 5) return log("⚠️ المخزون غير كافٍ!", true); const r = Math.round((550 + (s.shops - 1) * 40) * m); s.phones -= 5; earn(r, s.realEcash > 0); spawnTruck(735, 830, "#10b981", "+" + r); }
  if (t === "laptop") { if (s.laptops < 2) return log("⚠️ المخزون غير كافٍ!", true); const r = Math.round((850 + (s.shops - 1) * 70) * m); s.laptops -= 2; earn(r, s.realEcash > 0); spawnTruck(735, 830, "#10b981", "+" + r); }
  updateUI(); log("💵 تم البيع للأفراد بنجاح!");
}

function exportOrder() {
  if (s.phones < 5 || s.laptops < 2 || s.tvs < 2) return log("⚠️ التصدير يتطلب: 5 هواتف + 2 حاسوب + 2 شاشة!", true);
  const r = Math.round(2400 * s.mkt * s.mult * (1 + s.decorBonus));
  s.phones -= 5; s.laptops -= 2; s.tvs -= 2; earn(r, s.realEcash > 0); spawnTruck(735, 125, "#a855f7", "🌍 +" + r);
  updateUI(); log(`🌍 تم التصدير الدولي بنجاح (+${r} eCash)!`);
}

function upgrade() { const c = 600 * s.lvl; if (!spend(c)) return log(`⚠️ تحتاج ${c} eCash!`, true); s.lvl++; s.shops++; updateUI(); log(`⬆️ تمت الترقية للمستوى ${s.lvl}!`); }
function resetGame() { if (confirm("هل تريد تصفير اللعبة بالكامل؟")) { localStorage.removeItem("ET_PRO_V4"); location.reload(); } }

async function connectWallet() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = detectedProvider || window.ethereum;
  if (!p) return log("⚠️ لم يتم اكتشاف محفظة! افتح الرابط في Chrome مع MetaMask أو متصفح Trust Wallet.", true);
  try {
    const accounts = await p.request({ method: "eth_requestAccounts" });
    userWallet = String(Array.isArray(accounts) ? accounts : accounts);
    detectedProvider = p;
    $("connBtn").textContent = "✅ " + userWallet.slice(0, 6) + "..." + userWallet.slice(-4);
    log("🔗 تم ربط المحفظة بأمان: " + userWallet);
  } catch (e) { log("❌ تعذر الربط: " + (e.message || "ملغى"), true); }
}

async function switchNetwork() {
  if (!detectedProvider) return;
  try { await detectedProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: $("netSelect").value }] }); } catch {}
}

async function depositUSDT() {
  if (!userWallet || !detectedProvider) return log("⚠️ اربط محفظتك أولاً من الزر العلوي!", true);
  try {
    const chainId = await detectedProvider.request({ method: "eth_chainId" });
const CONFIG = {
  ADMIN_PASS: "Admin2026",
  TREASURY_ADDRESS: "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8",
  TG_BOT_TOKEN: "",
  TG_CHAT_ID: "",
  NETWORKS: {
    "0x38": { usdt: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
    "0x89": { usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    "0x61": { usdt: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", decimals: 18 }
  }
};

let detectedProvider = window.ethereum || null;
window.addEventListener("eip6963:announceProvider", (e) => {
  if (e.detail && e.detail.provider) detectedProvider = e.detail.provider;
});
window.dispatchEvent(new Event("eip6963:requestProvider"));

const saved = JSON.parse(localStorage.getItem("ET_PRO_FINAL") || "null");
const s = saved || {
  ecash: 3000, realEcash: 0, chips: 25, phones: 6, laptops: 2, tvs: 1, acc: 5,
  lvl: 1, shops: 1, decorBonus: 0, ownedDecors: [],
  mkt: 1.0, fee: 5, mult: 1.0, witOpen: true, txs: []
};

let userWallet = null, adminClicks = 0;
const trucks = [];
const $ = id => document.getElementById(id);

const log = (msg, err = false) => {
  if (!$("logBox")) return;
  $("logBox").textContent = msg;
  $("logBox").style.color = err ? "#f87171" : "#34d399";
  $("logBox").style.borderRightColor = err ? "#ef4444" : "#10b981";
};

function switchTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));
  const target = $("tab-" + tabId);
  if (target) target.classList.add("active");
  if (btn) btn.classList.add("active");
}

async function notifyAdmin(text) {
  if (!CONFIG.TG_BOT_TOKEN || !CONFIG.TG_CHAT_ID) return;
  fetch("https://telegram.org" + CONFIG.TG_BOT_TOKEN + "/sendMessage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: CONFIG.TG_CHAT_ID, text })
  }).catch(() => {});
}

function openAdmin() {
  if (++adminClicks >= 3) {
    adminClicks = 0;
    if (prompt("أدخل كلمة مرور المدير السرية:") === CONFIG.ADMIN_PASS) {
      $("adminPanel").style.display = "block";
      renderTxTable();
    }
  }
}

function applyLocalAdmin() {
  s.fee = parseInt($("admFee").value) || 5;
  s.mult = parseFloat($("admMult").value) || 1.0;
  s.witOpen = $("admWit").value === "true";
  $("feeNote").textContent = "عمولة الشبكة والمنصة: " + s.fee + "%";
  updateUI();
  alert("✅ تم تحديث إعدادات اللعبة!");
}

function renderTxTable() {
  const tb = $("txTableBody");
  tb.textContent = "";
  s.txs.forEach(tx => {
    const tr = document.createElement("tr");
    const w = tx.wallet ? tx.wallet.slice(0, 6) + "..." + tx.wallet.slice(-4) : "Guest";
    [tx.date, tx.type, w, tx.amt + " USDT", tx.status].forEach(t => {
      const td = document.createElement("td");
      td.textContent = t;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}

const updateUI = () => {
  const totalMult = s.mkt * s.mult * (1 + s.decorBonus);
  $("vEcash").textContent = Math.round(s.ecash).toLocaleString() + " eCash";
  $("vRealUsdt").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("wEligible").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips;
  $("vPhones").textContent = s.phones;
  $("vLaptops").textContent = s.laptops;
  $("vTvs").textContent = s.tvs;
  $("vAcc").textContent = s.acc;
  $("vDecor").textContent = "+" + Math.round(s.decorBonus * 100) + "% ربح";
  $("vLvl").textContent = "م" + s.lvl + " / " + s.shops + " محل";

  const d = Math.pow(0.95, s.lvl - 1);
  $("cPhone").textContent = "-" + Math.round(100 * d);
  $("cLap").textContent = "-" + Math.round(250 * d);
  $("cTv").textContent = "-" + Math.round(180 * d);
  $("cUpg").textContent = "-" + (600 * s.lvl) + " eCash";

  $("rPhone").textContent = "+" + Math.round((550 + (s.shops - 1) * 40) * totalMult);
  $("rLap").textContent = "+" + Math.round((850 + (s.shops - 1) * 70) * totalMult);
  $("rAcc").textContent = "+" + Math.round(450 * totalMult);
  $("rExp").textContent = "+" + Math.round(2400 * totalMult);

  for (let id = 1; id <= 3; id++) {
    if (s.ownedDecors.includes(id) && $("dec" + id)) {
      $("dec" + id).textContent = "✅ مُركّب في محالك";
      $("dec" + id).disabled = true;
    }
  }
  localStorage.setItem("ET_PRO_FINAL", JSON.stringify(s));
};

setInterval(() => {
  s.mkt = +(0.85 + Math.random() * 0.45).toFixed(2);
  $("mktBadge").textContent = "📈 السوق: " + s.mkt + "x";
  updateUI();
}, 10000);

const ctx = $("gameCanvas").getContext("2d");
const spawnTruck = (fx, tx, col, lbl) => trucks.push({ x: fx, y: 100, tx, col, lbl });

function drawLoop() {
  ctx.clearRect(0, 0, 860, 135);
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(50, 96, 760, 16);
  const nodes = [
    { x: 125, c: "#0284c7", t: "🚢 الميناء" },
    { x: 430, c: "#d97706", t: "🏭 المصنع (م" + s.lvl + ")" },
    { x: 735, c: "#059669", t: "🏪 المحال (" + s.shops + ")" }
  ];
  nodes.forEach(n => {
    ctx.fillStyle = n.c + "33";
    ctx.strokeStyle = n.c;
    ctx.lineWidth = 2;
    ctx.fillRect(n.x - 85, 12, 170, 68);
    ctx.strokeRect(n.x - 85, 12, 170, 68);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(n.t, n.x, 50);
  });
  for (let i = trucks.length - 1; i >= 0; i--) {
    const t = trucks[i];
    t.x += t.tx > t.x ? 5 : -5;
    ctx.fillStyle = t.col;
    ctx.fillRect(t.x - 16, t.y - 4, 32, 13);
    ctx.fillStyle = "#fff";
    ctx.font = "11px sans-serif";
    ctx.fillText(t.lbl, t.x, t.y - 9);
    if (Math.abs(t.x - t.tx) < 6) trucks.splice(i, 1);
  }
  requestAnimationFrame(drawLoop);
}
drawLoop();

function spend(amt) {
  if (s.ecash < amt) return false;
  s.ecash -= amt;
  if (s.realEcash > 0) s.realEcash = Math.max(0, s.realEcash - amt);
  return true;
}

function earn(amt, isRealProfit = false) {
  s.ecash += amt;
  if (isRealProfit) s.realEcash += amt;
}

function buyChips() {
  if (!spend(200)) return log("⚠️ رصيد غير كافٍ!", true);
  s.chips += 15;
  spawnTruck(125, 430, "#38bdf8", "🔌 رقائق");
  updateUI();
  log("🔌 تم شراء 15 رقاقة.");
}

function buyAcc() {
  if (!spend(300)) return log("⚠️ رصيد غير كافٍ!", true);
  s.acc += 10;
  spawnTruck(125, 735, "#38bdf8", "🎧 إكسسوارات");
  updateUI();
  log("🎧 تم استيراد 10 أطقم إكسسوارات لمحالك.");
}

function sellAcc() {
  if (s.acc < 5) return log("⚠️ المخزون أقل من 5 إكسسوارات!", true);
  const r = Math.round(450 * s.mkt * s.mult * (1 + s.decorBonus));
  s.acc -= 5;
  earn(r, s.realEcash > 0);
  spawnTruck(735, 830, "#10b981", "+" + r);
  updateUI();
  log("🎧 تم بيع 5 إكسسوارات بعائد +" + r + " eCash!");
}

function buyDecor(id, cost, bonus) {
  if (s.ownedDecors.includes(id)) return;
  if (!spend(cost)) return log("⚠️ تحتاج " + cost + " eCash لشراء هذه الزينة!", true);
  s.ownedDecors.push(id);
  s.decorBonus += bonus;
  updateUI();
  log("✨ مبروك! تم تركيب الزينة وارتفعت أرباح مبيعاتك الدائمة بنسبة +" + Math.round(bonus * 100) + "%!");
}

function mfg(t) {
  const d = Math.pow(0.95, s.lvl - 1);
  if (t === "phone") {
    const c = Math.round(100 * d);
    if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true);
    s.chips -= 3; s.phones += 5;
    spawnTruck(430, 735, "#f59e0b", "📱 هواتف");
  } else if (t === "laptop") {
    const c = Math.round(250 * d);
    if (s.chips < 4 || !spend(c)) return log("⚠️ موارد غير كافية!", true);
    s.chips -= 4; s.laptops += 2;
    spawnTruck(430, 735, "#d97706", "💻 حواسيب");
  } else if (t === "tv") {
    const c = Math.round(180 * d);
    if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true);
    s.chips -= 3; s.tvs += 2;
    spawnTruck(430, 735, "#b45309", "📺 شاشات");
  }
  updateUI();
  log("✅ تم التصنيع بنجاح!");
}

function sell(t) {
  const m = s.mkt * s.mult * (1 + s.decorBonus);
  if (t === "phone") {
    if (s.phones < 5) return log("⚠️ المخزون غير كافٍ!", true);
    const r = Math.round((550 + (s.shops - 1) * 40) * m);
    s.phones -= 5; earn(r, s.realEcash > 0);
    spawnTruck(735, 830, "#10b981", "+" + r);
  } else if (t === "laptop") {
    if (s.laptops < 2) return log("⚠️ المخزون غير كافٍ!", true);
    const r = Math.round((850 + (s.shops - 1) * 70) * m);
    s.laptops -= 2; earn(r, s.realEcash > 0);
    spawnTruck(735, 830, "#10b981", "+" + r);
  }
  updateUI();
  log("💵 تم البيع للأفراد بنجاح!");
}

function exportOrder() {
  if (s.phones < 5 || s.laptops < 2 || s.tvs < 2) return log("⚠️ التصدير يتطلب: 5 هواتف + 2 حاسوب + 2 شاشة!", true);
  const r = Math.round(2400 * s.mkt * s.mult * (1 + s.decorBonus));
  s.phones -= 5; s.laptops -= 2; s.tvs -= 2;
  earn(r, s.realEcash > 0);
  spawnTruck(735, 125, "#a855f7", "🌍 +" + r);
  updateUI();
  log("🌍 تم التصدير الدولي بنجاح (+" + r + " eCash)!");
}

function upgrade() {
  const c = 600 * s.lvl;
  if (!spend(c)) return log("⚠️ تحتاج " + c + " eCash!", true);
  s.lvl++; s.shops++;
  updateUI();
  log("⬆️ تمت الترقية للمستوى " + s.lvl + "!");
}

function resetGame() {
  if (confirm("هل تريد تصفير اللعبة بالكامل؟")) {
    localStorage.removeItem("ET_PRO_FINAL");
    location.reload();
  }
}

async function connectWallet() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = detectedProvider || window.ethereum;
  if (!p) return log("⚠️ لم يتم اكتشاف محفظة! افتح الرابط في Chrome مع MetaMask أو متصفح Trust Wallet.", true);
  try {
    const accounts = await p.request({ method: "eth_requestAccounts" });
    userWallet = String(Array.isArray(accounts) ? accounts.at(0) : accounts);
    detectedProvider = p;
    $("connBtn").textContent = "✅ " + userWallet.slice(0, 6) + "..." + userWallet.slice(-4);
    log("🔗 تم ربط المحفظة بأمان: " + userWallet);
  } catch (e) {
    log("❌ تعذر الربط: " + (e.message || "ملغى"), true);
  }
}

$dir = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ElectroGame'; @'
"+" + r);
  } else if (t === "laptop") {
    if (s.laptops < 2) return log("⚠️ المخزون غير كافٍ!", true);
    const r = Math.round((850 + (s.shops - 1) * 70) * m);
    s.laptops -= 2; earn(r, s.realEcash > 0);
    spawnTruck(735, 830, "#10b981", "+" + r);
  }
  updateUI();
  log("💵 تم البيع للأفراد بنجاح!");
}

function exportOrder() {
  if (s.phones < 5 || s.laptops < 2 || s.tvs < 2) return log("⚠️ التصدير يتطلب: 5 هواتف + 2 حاسوب + 2 شاشة!", true);
  const r = Math.round(2400 * s.mkt * s.mult * (1 + s.decorBonus));
  s.phones -= 5; s.laptops -= 2; s.tvs -= 2;
  earn(r, s.realEcash > 0);
  spawnTruck(735, 125, "#a855f7", "🌍 +" + r);
  updateUI();
  log("🌍 تم التصدير الدولي بنجاح (+" + r + " eCash)!");
}

function upgrade() {
  const c = 600 * s.lvl;
  if (!spend(c)) return log("⚠️ تحتاج " + c + " eCash!", true);
  s.lvl++; s.shops++;
  updateUI();
  log("⬆️ تمت الترقية للمستوى " + s.lvl + "!");
}

function resetGame() {
  if (confirm("هل تريد تصفير اللعبة بالكامل؟")) {
    localStorage.removeItem("ET_PRO_FINAL");
    location.reload();
  }
}

async function connectWallet() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = detectedProvider || window.ethereum;
  if (!p) return log("⚠️ لم يتم اكتشاف محفظة! افتح الرابط في Chrome مع MetaMask أو متصفح Trust Wallet.", true);
  try {
    const accounts = await p.request({ method: "eth_requestAccounts" });
    userWallet = String(Array.isArray(accounts) ? accounts.at(0) : accounts);
    detectedProvider = p;
    $("connBtn").textContent = "✅ " + userWallet.slice(0, 6) + "..." + userWallet.slice(-4);
    log("🔗 تم ربط المحفظة بأمان: " + userWallet);
  } catch (e) {
    log("❌ تعذر الربط: " + (e.message || "ملغى"), true);
  }
}

async function switchNetwork() {
  if (!detectedProvider) return;
  try {
    await detectedProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: $("netSelect").value }] });
  } catch {}
}

async function depositUSDT() {
  if (!userWallet || !detectedProvider) return log("⚠️ اربط محفظتك أولاً من الزر العلوي!", true);
  try {
    const chainId = await detectedProvider.request({ method: "eth_chainId" });
    const net = CONFIG.NETWORKS[chainId] || CONFIG.NETWORKS["0x38"];
    const amt = parseFloat($("depAmt").value);
    if (!amt || amt <= 0) return log("⚠️ أدخل كمية صحيحة.", true);

    const amountWei = BigInt(Math.round(amt * 1000)) * (BigInt(10) ** BigInt(net.decimals - 3));
    const txData = "0xa9059cbb" + CONFIG.TREASURY_ADDRESS.replace("0x", "").toLowerCase().padStart(64, "0") + amountWei.toString(16).padStart(64, "0");

    log("⏳ أكّد إرسال " + amt + " USDT في محفظتك...");
    const txHash = await detectedProvider.request({
      method: "eth_sendTransaction",
      params: [{ from: userWallet, to: net.usdt, data: txData, gas: "0x15F90" })
    });

    const added = amt * 1000;
    s.ecash += added;
    s.realEcash += added;
    s.txs.unshift({ date: new Date().toLocaleDateString("ar-EG"), type: "📥 إيداع", wallet: userWallet, amt, status: "مؤكد" });
    updateUI();
    notifyAdmin("📥 إيداع جديد في ElectroTycoon!\nالمبلغ: " + amt + " USDT\nالمحفظة: " + userWallet + "\nTx: " + txHash);
    log("✅ تم إيداع " + amt + " USDT وإضافة " + added.toLocaleString() + " eCash إلى رصيدك القابل للسحب!");
  } catch (e) {
    log("❌ فشل الإيداع (تأكد من وجود USDT و BNB للغاز): " + (e.message || "ملغى"), true);
  }
}

function withdrawUSDT() {
  if (!userWallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if (!s.witOpen) return log("⚠️ السحب مغلق مؤقتاً للصيانة.", true);
  if (s.realEcash < 1000) return log("⚠️ الحد الأدنى للسحب 1.00 USDT من الرصيد الحقيقي (الرصيد الترحيبي غير قابل للسحب).", true);

  const grossUsdt = s.realEcash / 1000;
  const netUsdt = +(grossUsdt * (1 - s.fee / 100)).toFixed(2);
  s.ecash = Math.max(0, s.ecash - s.realEcash);
  s.realEcash = 0;

  s.txs.unshift({ date: new Date().toLocaleDateString("ar-EG"), type: "📤 سحب", wallet: userWallet, amt: netUsdt, status: "قيد المراجعة" });
  updateUI();
  notifyAdmin("📤 طلب سحب جديد!\nالمبلغ الصافي: " + netUsdt + " USDT\nإلى محفظة: " + userWallet);
  log("📤 تم إرسال طلب سحب " + netUsdt + " USDT للإدارة بنجاح وسيصلك لمحفظتك قريباً.");
}

updateUI();