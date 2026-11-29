$dir = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ElectroGame'; New-Item -ItemType Directory -Force -Path $dir | Out-Null; @'
const CONFIG = {
  ADMIN_PASS: "Admin2026",
  TREASURY_ADDRESS: "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8",
  TG_BOT_TOKEN: "", TG_CHAT_ID: "",
  NETWORKS: {
    "0x38": { usdt: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
    "0x89": { usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    "0x61": { usdt: "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd", decimals: 18 }
  }
};
let detectedProvider = window.ethereum || null;
window.addEventListener("eip6963:announceProvider", e => { if (e.detail && e.detail.provider) detectedProvider = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const s = JSON.parse(localStorage.getItem("ET_PRO_V7") || "null") || {
  ecash: 3000, realEcash: 0, chips: 25, phones: 6, laptops: 2, tvs: 1, acc: 5,
  lvl: 1, shops: 1, decorBonus: 0, ownedDecors: [], mkt: 1.0, fee: 5, mult: 1.0, witOpen: true, txs: []
};
let userWallet = null, adminClicks = 0;
const trucks = [];
const $ = id => document.getElementById(id);
const log = (msg, err = false) => { if($("logBox")){ $("logBox").textContent = msg; $("logBox").style.color = err ? "#f87171" : "#34d399"; } };

function switchTab(id, btn) {
  document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
  document.querySelectorAll(".tab").forEach(e => e.classList.remove("active"));
  if($("tab-" + id)) $("tab-" + id).classList.add("active");
  if(btn) btn.classList.add("active");
}
function openAdmin() {
  if (++adminClicks >= 3) { adminClicks = 0; if (prompt("كلمة مرور المدير:") === CONFIG.ADMIN_PASS) { $("adminPanel").style.display = "block"; renderTx(); } }
}
function applyLocalAdmin() {
  s.fee = parseInt($("admFee").value) || 5; s.mult = parseFloat($("admMult").value) || 1.0; s.witOpen = $("admWit").value === "true";
  $("feeNote").textContent = "عمولة المنصة: " + s.fee + "%"; updateUI(); alert("✅ تم الحفظ!");
}
function renderTx() {
  const tb = $("txTableBody"); tb.textContent = "";
  s.txs.forEach(tx => {
    const tr = document.createElement("tr");
    [tx.date, tx.type, tx.wallet.slice(0,6)+"...", tx.amt+" USDT", tx.status].forEach(t => { const td = document.createElement("td"); td.textContent = t; tr.appendChild(td); });
    tb.appendChild(tr);
  });
}
const updateUI = () => {
  const m = s.mkt * s.mult * (1 + s.decorBonus);
  $("vEcash").textContent = Math.round(s.ecash).toLocaleString() + " eCash";
  $("vRealUsdt").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("wEligible").textContent = (s.realEcash / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips; $("vPhones").textContent = s.phones; $("vLaptops").textContent = s.laptops; $("vTvs").textContent = s.tvs; $("vAcc").textContent = s.acc;
  $("vDecor").textContent = "+" + Math.round(s.decorBonus * 100) + "% ربح";
  $("vLvl").textContent = "م" + s.lvl + " / " + s.shops + " محل";
  const d = Math.pow(0.95, s.lvl - 1);
  $("cPhone").textContent = "-" + Math.round(100 * d); $("cLap").textContent = "-" + Math.round(250 * d); $("cTv").textContent = "-" + Math.round(180 * d); $("cUpg").textContent = "-" + (600 * s.lvl) + " eCash";
  $("rPhone").textContent = "+" + Math.round((550 + (s.shops - 1) * 40) * m); $("rLap").textContent = "+" + Math.round((850 + (s.shops - 1) * 70) * m);
  $("rAcc").textContent = "+" + Math.round(450 * m); $("rExp").textContent = "+" + Math.round(2400 * m);
  for (let i = 1; i <= 3; i++) if (s.ownedDecors.includes(i) && $("dec" + i)) { $("dec" + i).textContent = "✅ مُركّب"; $("dec" + i).disabled = true; }
  localStorage.setItem("ET_PRO_V7", JSON.stringify(s));
};
setInterval(() => { s.mkt = +(0.85 + Math.random() * 0.45).toFixed(2); $("mktBadge").textContent = "📈 السوق: " + s.mkt + "x"; updateUI(); }, 10000);

const ctx = $("gameCanvas").getContext("2d");
const spawn = (fx, tx, col, lbl) => trucks.push({ x: fx, y: 100, tx, col, lbl });
function loop() {
  ctx.clearRect(0, 0, 860, 135); ctx.fillStyle = "#1e293b"; ctx.fillRect(50, 96, 760, 16);
  [{ x: 125, c: "#0284c7", t: "🚢 الميناء" }, { x: 430, c: "#d97706", t: "🏭 المصنع (م" + s.lvl + ")" }, { x: 735, c: "#059669", t: "🏪 المحال (" + s.shops + ")" }].forEach(n => {
    ctx.fillStyle = n.c + "33"; ctx.strokeStyle = n.c; ctx.lineWidth = 2; ctx.fillRect(n.x - 85, 12, 170, 68); ctx.strokeRect(n.x - 85, 12, 170, 68);
    ctx.fillStyle = "#fff"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center"; ctx.fillText(n.t, n.x, 50);
  });
  for (let i = trucks.length - 1; i >= 0; i--) {
    const t = trucks[i]; t.x += t.tx > t.x ? 5 : -5; ctx.fillStyle = t.col; ctx.fillRect(t.x - 16, t.y - 4, 32, 13);
    ctx.fillStyle = "#fff"; ctx.font = "11px sans-serif"; ctx.fillText(t.lbl, t.x, t.y - 9); if (Math.abs(t.x - t.tx) < 6) trucks.splice(i, 1);
  }
  requestAnimationFrame(loop);
}
loop();

const spend = a => { if (s.ecash < a) return false; s.ecash -= a; if (s.realEcash > 0) s.realEcash = Math.max(0, s.realEcash - a); return true; };
const earn = (a, real) => { s.ecash += a; if (real) s.realEcash += a; };

function buyChips() { if (!spend(200)) return log("⚠️ رصيد غير كافٍ!", true); s.chips += 15; spawn(125, 430, "#38bdf8", "🔌 رقائق"); updateUI(); log("🔌 تم شراء 15 رقاقة."); }
function buyAcc() { if (!spend(300)) return log("⚠️ رصيد غير كافٍ!", true); s.acc += 10; spawn(125, 735, "#38bdf8", "🎧 إكسسوارات"); updateUI(); log("🎧 تم استيراد 10 إكسسوارات."); }
function sellAcc() { if (s.acc < 5) return log("⚠️ المخزون أقل من 5!", true); const r = Math.round(450 * s.mkt * s.mult * (1 + s.decorBonus)); s.acc -= 5; earn(r, s.realEcash > 0); spawn(735, 830, "#10b981", "+" + r); updateUI(); log("🎧 بيع 5 إكسسوارات (+" + r + ")"); }
function buyDecor(id, cost, bonus) { if (!s.ownedDecors.includes(id) && spend(cost)) { s.ownedDecors.push(id); s.decorBonus += bonus; updateUI(); log("✨ تم تركيب الزينة وزيادة الأرباح!"); } else log("⚠️ رصيد غير كافٍ!", true); }

function mfg(t) {
  const d = Math.pow(0.95, s.lvl - 1);
  if (t === "phone") { const c = Math.round(100 * d); if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.phones += 5; spawn(430, 735, "#f59e0b", "📱 هواتف"); }
  if (t === "laptop") { const c = Math.round(250 * d); if (s.chips < 4 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 4; s.laptops += 2; spawn(430, 735, "#d97706", "💻 حواسيب"); }
  if (t === "tv") { const c = Math.round(180 * d); if (s.chips < 3 || !spend(c)) return log("⚠️ موارد غير كافية!", true); s.chips -= 3; s.tvs += 2; spawn(430, 735, "#b45309", "📺 شاشات"); }
  updateUI(); log("✅ تم التصنيع بنجاح!");
}
function sell(t) {
  const m = s.mkt * s.mult * (1 + s.decorBonus);
  if (t === "phone") { if (s.phones < 5) return log("⚠️ لا يوجد مخزون!", true); const r = Math.round((550 + (s.shops - 1) * 40) * m); s.phones -= 5; earn(r, s.realEcash > 0); spawn(735, 830, "#10b981", "+" + r); }
  if (t === "laptop") { if (s.laptops < 2) return log("⚠️ لا يوجد مخزون!", true); const r = Math.round((850 + (s.shops - 1) * 70) * m); s.laptops -= 2; earn(r, s.realEcash > 0); spawn(735, 830, "#10b981", "+" + r); }
  updateUI(); log("💵 تم البيع للأفراد بنجاح!");
}
function exportOrder() { if (s.phones < 5 || s.laptops < 2 || s.tvs < 2) return log("⚠️ يتطلب: 5 هواتف + 2 حاسوب + 2 شاشة!", true); const r = Math.round(2400 * s.mkt * s.mult * (1 + s.decorBonus)); s.phones -= 5; s.laptops -= 2; s.tvs -= 2; earn(r, s.realEcash > 0); spawn(735, 125, "#a855f7", "🌍 +" + r); updateUI(); log("🌍 تم التصدير (+" + r + ")"); }
function upgrade() { const c = 600 * s.lvl; if (!spend(c)) return log("⚠️ تحتاج " + c + " eCash!", true); s.lvl++; s.shops++; updateUI(); log("⬆️ تمت الترقية للمستوى " + s.lvl); }
function resetGame() { if (confirm("تصفير اللعبة؟")) { localStorage.removeItem("ET_PRO_V7"); location.reload(); } }

async function connectWallet() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = detectedProvider || window.ethereum;
  if (!p) return log("⚠️ لم يتم اكتشاف محفظة!", true);
  try {
    const acc = await p.request({ method: "eth_requestAccounts" });
    userWallet = String(Array.isArray(acc) ? acc.at(0) : acc); detectedProvider = p;
    $("connBtn").textContent = "✅ " + userWallet.slice(0, 6) + "..." + userWallet.slice(-4);
    log("🔗 تم الربط: " + userWallet);
  } catch (e) { log("❌ تعذر الربط: " + (e.message || "ملغى"), true); }
}
async function switchNetwork() { if (detectedProvider) try { await detectedProvider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: $("netSelect").value }] }); } catch {} }

async function depositUSDT() {
  if (!userWallet || !detectedProvider) return log("⚠️ اربط محفظتك أولاً!", true);
  try {
    const chainId = await detectedProvider.request({ method: "eth_chainId" });
    const net = CONFIG.NETWORKS[chainId] || CONFIG.NETWORKS["0x38"];
    const amt = parseFloat($("depAmt").value);
    if (!amt || amt <= 0) return log("⚠️ أدخل كمية صحيحة.", true);
    const wei = BigInt(Math.round(amt * 1000)) * (BigInt(10) ** BigInt(net.decimals - 3));
    const data = "0xa9059cbb" + CONFIG.TREASURY_ADDRESS.replace("0x", "").toLowerCase().padStart(64, "0") + wei.toString(16).padStart(64, "0");
    log("⏳ أكّد إرسال " + amt + " USDT في محفظتك...");
    const tx = await detectedProvider.request({ method: "eth_sendTransaction", params: [{ from: userWallet, to: net.usdt, data, gas: "0x15F90" }] });
    s.ecash += amt * 1000; s.realEcash += amt * 1000;
    s.txs.unshift({ date: new Date().toLocaleDateString("ar-EG"), type: "📥 إيداع", wallet: userWallet, amt, status: "مؤكد" });
    updateUI(); log("✅ تم إيداع " + amt + " USDT بنجاح!");
  } catch (e) { log("❌ فشل الإيداع: " + (e.message || "ملغى"), true); }
}

function withdrawUSDT() {
  if (!userWallet) return log("⚠️ اربط محفظتك أولاً!", true);
if (!s.witOpen) return log("⚠️ السحب مغلق مؤقتاً.", true);
if (s.realEcash < 1000) return log("⚠️ الحد الأدنى للسحب 1.00 USDT من الرصيد الحقيقي.", true);
const netUsdt = +((s.realEcash / 1000) * (1 - s.fee / 100)).toFixed(2);
s.ecash = Math.max(0, s.ecash - s.realEcash); s.realEcash = 0;
s.txs.unshift({ date: new Date().toLocaleDateString("ar-EG"), type: "📤 سحب", wallet: userWallet, amt: netUsdt, status: "قيد المراجعة" });
updateUI(); log("📤 تم إرسال طلب سحب " + netUsdt + " USDT للإدارة!");
}
updateUI();
'@ | Set-Content (Join-Path $dir 'app.js') -Encoding UTF8; explorer.exe $dir
