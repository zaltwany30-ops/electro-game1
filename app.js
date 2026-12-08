/* ══════════════════════════════════════════════════════════════
   ElectroTycoon 3D — app.js
   ══════════════════════════════════════════════════════════════ */
(function () {
"use strict";

/* ─────────── الإعدادات (عدّلها من هنا) ─────────── */
var CFG = {
  // معرّف OAuth من Firebase لتفعيل دخول جوجل الحقيقي
  GOOGLE_CLIENT_ID: "956953704141-f3g0capo04n0r6i56dda5l47i1uc1cqa.apps.googleusercontent.com",

   DEPOSIT_ADDRESS: "0x4f5259132bba1fee8dc293205c638d57a70205b3",
  USDT_BEP20: "0x55d398326f99059fF775485246999027B3197955",
  CHAIN_ID: 56,
  CHAIN_HEX: "0x38",
  CHAIN_NAME: "BNB Smart Chain",
  RPC: "https://bsc-dataseed.binance.org",
  EXPLORER: "https://bscscan.com",
  ADMIN_PASS: "admin2026",
  // عنوان خادم الحساب السحابي (Node.js) — اتركه فارغاً للعمل محلياً بدون سحابة
  // مثال: "https://electrotycoon-cloud.onrender.com"
  API_BASE: ""
};

var $ = function (id) { return document.getElementById(id); };
var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
var DAY = 86400000;

function r2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function fmt(n) { return (Number(n) || 0).toFixed(2) + "$"; }
function num(n, d) { return (Number(n) || 0).toFixed(d === undefined ? 2 : d); }
function todayKey() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function short(a) { return a ? a.slice(0, 6) + "…" + a.slice(-4) : "—"; }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

/* ─────────── Toast ─────────── */
var toastT;
function toast(msg, kind) {
  var el = $("toast");
  el.textContent = msg;
  el.className = "show" + (kind ? " " + kind : "");
  clearTimeout(toastT);
  toastT = setTimeout(function () { el.className = ""; }, 3200);
}

/* ─────────── صوت خفيف ─────────── */
var AC = null;
function beep(freq, dur, type) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "sine";
    o.frequency.value = freq || 660;
    g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.09, AC.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (dur || 0.18));
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + (dur || 0.18) + 0.02);
  } catch (e) {}
}
function sWin() { beep(740, .12); setTimeout(function () { beep(980, .18); }, 110); }
function sLose() { beep(240, .2, "triangle"); }

/* ─────────── Confetti ─────────── */
var fx = $("fx"), fxc = fx.getContext("2d"), parts = [], fxRun = false;
function sizeFx() { fx.width = innerWidth; fx.height = innerHeight; }
sizeFx();
function confetti(n) {
  n = n || 70;
  var colors = ["#22d3ee", "#a855f7", "#fbbf24", "#34d399", "#fb7185", "#60a5fa"];
  for (var i = 0; i < n; i++) {
    parts.push({
      x: innerWidth / 2 + (Math.random() - .5) * 260,
      y: innerHeight * .42,
      vx: (Math.random() - .5) * 11,
      vy: -Math.random() * 13 - 3,
      g: .32 + Math.random() * .2,
      s: 3 + Math.random() * 5,
      c: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * 6.28,
      vr: (Math.random() - .5) * .3,
      life: 120
    });
  }
  if (!fxRun) { fxRun = true; requestAnimationFrame(fxLoop); }
}
function fxLoop() {
  fxc.clearRect(0, 0, fx.width, fx.height);
  for (var i = parts.length - 1; i >= 0; i--) {
    var p = parts[i];
    p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
    if (p.life <= 0 || p.y > fx.height + 40) { parts.splice(i, 1); continue; }
    fxc.save(); fxc.translate(p.x, p.y); fxc.rotate(p.rot);
    fxc.globalAlpha = Math.min(1, p.life / 45);
    fxc.fillStyle = p.c; fxc.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 1.6);
    fxc.restore();
  }
  if (parts.length) requestAnimationFrame(fxLoop);
  else { fxRun = false; fxc.clearRect(0, 0, fx.width, fx.height); }
}

/* ─────────── الحالة ─────────── */
var DEF = {
  level: 1, opsCount: 0,
  chips: 10, realBalanceUsd: 0, commissionUsd: 0,
  spinDay: "", spinsUsed: 0, wheelRot: 0, wheelHistory: [],
  rpsDay: "", rpsUsed: 0, mehDay: "", mehUsed: 0, penDay: "", penUsed: 0,
  cryptoVault: { USDT: 0, BTC: 0, ETH: 0, SOL: 0, BNB: 0, IQD: 0, SAR: 0, AED: 0 },
  fxHistory: [], ownedAssets: {}, assetsBonus: 0,
  timers: {}, subActive: null, requests: [], linkedWallet: null,
  user: null, wallet: null
};
var S;
try {
  S = Object.assign(JSON.parse(JSON.stringify(DEF)), JSON.parse(localStorage.getItem("et3_state_v2") || "{}"));
  S.cryptoVault = Object.assign({ USDT: 0, BTC: 0, ETH: 0, SOL: 0, BNB: 0, IQD: 0, SAR: 0, AED: 0 }, S.cryptoVault || {});
} catch (e) { S = JSON.parse(JSON.stringify(DEF)); }

function save() { try { localStorage.setItem("et3_state_v2", JSON.stringify(S)); } catch (e) {} }
function resetDaily() {
  var t = todayKey();
  if (S.spinDay !== t) { S.spinDay = t; S.spinsUsed = 0; }
  if (S.rpsDay !== t) { S.rpsDay = t; S.rpsUsed = 0; }
  if (S.mehDay !== t) { S.mehDay = t; S.mehUsed = 0; }
  if (S.penDay !== t) { S.penDay = t; S.penUsed = 0; }
}
function ops() {
  S.opsCount++;
  var l = 1 + Math.floor(S.opsCount / 10);
  if (l > S.level) { S.level = l; toast("🎉 ارتفع مستواك إلى م" + l, "ok"); beep(880, .16); }
}
function com(a) { S.commissionUsd = r2(S.commissionUsd + a); }

/* ─────────── التبويبات ─────────── */
function goTab(name) {
  $$(".sec").forEach(function (s) { s.classList.add("hidden"); });
  var sec = $("sec-" + name);
  if (sec) sec.classList.remove("hidden");
  $$(".tab").forEach(function (x) { x.classList.toggle("is-active", x.dataset.tab === name); });
  if (name === "wheel") drawWheel();
  if (name === "web3") refreshChainUI();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$$(".tab").forEach(function (b) { b.onclick = function () { goTab(b.dataset.tab); }; });
$$("[data-go]").forEach(function (b) { b.onclick = function () { goTab(b.dataset.go); }; });

/* ─────────── تحويل الأرصدة ─────────── */
$("btnBalTransfer").onclick = function () {
  var from = $("selFromBal").value, to = $("selToBal").value, amt = r2(Number($("inBalAmt").value));
  if (from === to) return toast("اختر رصيدين مختلفين", "err");
  if (!(amt > 0)) return toast("أدخل مبلغاً صحيحاً", "err");
  if ((S[from] || 0) < amt) return toast("الرصيد غير كافٍ", "err");
  S[from] = r2(S[from] - amt); S[to] = r2(S[to] + amt);
  $("inBalAmt").value = "";
  save(); renderAll(); beep(700, .1);
  toast("🔄 تم تحويل " + fmt(amt), "ok");
};

/* ─────────── الأسعار ─────────── */
var RATES = { USDT: 1, BTC: 1 / 95000, ETH: 1 / 3200, SOL: 1 / 210, BNB: 1 / 620, IQD: 1310, SAR: 3.75, AED: 3.6725 };
var FEED_OK = false;

function setFeed(ok, txt) {
  FEED_OK = ok;
  var b = $("badgeFeed");
  b.className = "badge " + (ok ? "live" : "warn");
  b.textContent = txt;
}
function updateRatesLabel() {
  $("lblRates").textContent =
    (FEED_OK ? "📡 أسعار لحظية: " : "📡 أسعار تقديرية: ") +
    "BTC $" + Math.round(1 / RATES.BTC).toLocaleString("en") +
    " • ETH $" + Math.round(1 / RATES.ETH).toLocaleString("en") +
    " • BNB $" + Math.round(1 / RATES.BNB).toLocaleString("en") +
    " • SOL $" + (1 / RATES.SOL).toFixed(2) +
    " • 1$ = " + Math.round(RATES.IQD).toLocaleString("en") + " IQD";
}

function fetchPrices() {
  // 1) Binance public API
  var BINANCE_HOSTS = ["https://data-api.binance.vision", "https://api.binance.com", "https://api1.binance.com"];
  var syms = encodeURIComponent('["BTCUSDT","ETHUSDT","SOLUSDT","BNBUSDT"]');
  var chain = Promise.reject(0);
  BINANCE_HOSTS.forEach(function (h) {
    chain = chain.catch(function () {
      return fetch(h + "/api/v3/ticker/price?symbols=" + syms).then(function (r) { if (!r.ok) throw 0; return r.json(); });
    });
  });
  chain
    .then(function (arr) {
      arr.forEach(function (t) {
        var p = Number(t.price);
        if (!p) return;
        if (t.symbol === "BTCUSDT") RATES.BTC = 1 / p;
        if (t.symbol === "ETHUSDT") RATES.ETH = 1 / p;
        if (t.symbol === "SOLUSDT") RATES.SOL = 1 / p;
        if (t.symbol === "BNBUSDT") RATES.BNB = 1 / p;
      });
      setFeed(true, "📡 Binance مباشر");
      updateRatesLabel(); renderPreviews();
    })
    .catch(function () {
      // 2) CoinGecko fallback
      fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,binancecoin&vs_currencies=usd")
        .then(function (r) { return r.json(); })
        .then(function (c) {
          if (c.bitcoin) RATES.BTC = 1 / c.bitcoin.usd;
          if (c.ethereum) RATES.ETH = 1 / c.ethereum.usd;
          if (c.solana) RATES.SOL = 1 / c.solana.usd;
          if (c.binancecoin) RATES.BNB = 1 / c.binancecoin.usd;
          setFeed(true, "📡 CoinGecko مباشر");
          updateRatesLabel(); renderPreviews();
        })
        .catch(function () { setFeed(false, "📡 أسعار تقديرية"); updateRatesLabel(); });
    });

  fetch("https://open.er-api.com/v6/latest/USD")
    .then(function (r) { return r.json(); })
    .then(function (f) {
      if (f && f.rates) {
        if (f.rates.IQD) RATES.IQD = f.rates.IQD;
        if (f.rates.SAR) RATES.SAR = f.rates.SAR;
        if (f.rates.AED) RATES.AED = f.rates.AED;
        updateRatesLabel(); renderPreviews();
      }
    })
    .catch(function () {});
}
fetchPrices();
setInterval(fetchPrices, 45000);

/* ─────────── معاينات السوق ─────────── */
function renderPreviews() {
  var usd = Number($("inBuyUsd").value) || 0, a = $("selBuyAsset").value;
  if (usd > 0) {
    var fee = r2(usd * 0.02), qty = (usd - fee) * RATES[a];
    $("previewBuy").className = "tmr";
    $("previewBuy").textContent = "ستحصل على ≈ " + (a === "IQD" ? Math.round(qty).toLocaleString("en") : qty.toFixed(a === "BTC" ? 6 : 4)) + " " + a + " • عمولة " + fmt(fee);
  } else { $("previewBuy").className = "tmr idle"; $("previewBuy").textContent = "—"; }

  var q = Number($("inSellQty").value) || 0, from = $("selFrom").value;
  if (q > 0) {
    var gross = q / RATES[from], f2 = r2(gross * 0.02);
    $("previewSell").className = "tmr";
    $("previewSell").textContent = "ستحصل على ≈ " + fmt(gross - f2) + " • عمولة " + fmt(f2);
  } else { $("previewSell").className = "tmr idle"; $("previewSell").textContent = "—"; }
}
["inBuyUsd", "selBuyAsset", "inSellQty", "selFrom"].forEach(function (id) {
  var el = $(id); if (el) { el.addEventListener("input", renderPreviews); el.addEventListener("change", renderPreviews); }
});

/* ─────────── شراء / بيع ─────────── */
$("btnBuy").onclick = function () {
  var usd = r2(Number($("inBuyUsd").value)), a = $("selBuyAsset").value;
  if (usd < 1) return toast("الحد الأدنى 1.00$", "err");
  if (S.chips < usd) return toast("رصيد اللعبة غير كافٍ", "err");
  var fee = r2(usd * 0.02), qty = (usd - fee) * RATES[a];
  qty = a === "IQD" ? Math.round(qty) : r2(qty);
  S.chips = r2(S.chips - usd);
  S.cryptoVault[a] = r2((S.cryptoVault[a] || 0) + qty);
  S.fxHistory.unshift({ s: "شراء " + a, f: fee });
  S.fxHistory = S.fxHistory.slice(0, 10);
  com(fee); ops(); save(); renderAll(); beep(760, .1);
  toast("✅ اشتريت " + qty + " " + a + " — عمولة " + fmt(fee), "ok");
};

$("btnSell").onclick = function () {
  var from = $("selFrom").value, q = Number($("inSellQty").value), to = $("selTo").value;
  if (!(q > 0)) return toast("أدخل كمية صحيحة", "err");
  var have = S.cryptoVault[from] || 0;
  if (have < q) return toast("الرصيد غير كافٍ", "err");
  var gross = q / RATES[from], fee = r2(gross * 0.02), net = gross - fee;
  S.cryptoVault[from] = r2(have - q);
  if (to === "USD") S.chips = r2(S.chips + net);
  else S.cryptoVault[to] = r2((S.cryptoVault[to] || 0) + net * RATES[to]);
  S.fxHistory.unshift({ s: "بيع " + from + " → " + (to === "USD" ? "$" : to), f: fee });
  S.fxHistory = S.fxHistory.slice(0, 10);
  com(fee); ops(); save(); renderAll(); beep(700, .1);
  toast("✅ تم البيع — عمولة " + fmt(fee), "ok");
};

/* ─────────── السوق (عدادات) ─────────── */
var SLOTS = {
  mktPhone: { icon: "📱", label: "هاتف ذكي", cost: 10, interest: 0.03, days: 5 },
  mktLaptop: { icon: "💻", label: "حاسوب محمول", cost: 20, interest: 0.035, days: 5 },
  mktScreen: { icon: "🖥️", label: "شاشة احترافية", cost: 30, interest: 0.05, days: 5 }
};
var mHtml = "";
Object.keys(SLOTS).forEach(function (k) {
  var c = SLOTS[k];
  mHtml += '<div class="card"><div class="card-h">' + c.icon + " " + c.label + "</div>" +
    '<div class="p-sub" style="margin:0">الشراء: <strong style="color:#fde68a">' + fmt(c.cost) + "</strong> • فائدة <strong style=\"color:#6ee7b7\">" +
    (c.interest * 100).toFixed(1) + "%</strong> • " + c.days + " أيام</div>" +
    '<div id="tmr_' + k + '" class="tmr idle">متاح</div>' +
    '<div class="meter"><div id="bar_' + k + '"></div></div>' +
    '<div class="g2"><button id="buy_' + k + '" class="btn btn-p">شراء</button><button id="clm_' + k + '" class="btn btn-s" disabled>استلام</button></div></div>';
});
$("gridMarket").innerHTML = mHtml;

Object.keys(SLOTS).forEach(function (k) {
  var c = SLOTS[k];
  $("buy_" + k).onclick = function () {
    if (S.timers[k]) return toast("يوجد عدّاد نشط", "err");
    if (S.chips < c.cost) return toast("الرصيد غير كافٍ", "err");
    S.chips = r2(S.chips - c.cost);
    S.timers[k] = { start: Date.now(), end: Date.now() + c.days * DAY };
    ops(); save(); renderAll(); beep(620, .1);
    toast("⏳ بدأ العدّاد — " + c.days + " أيام", "ok");
  };
  $("clm_" + k).onclick = function () {
    var t = S.timers[k];
    if (!t || Date.now() < t.end) return toast("لم ينتهِ بعد", "err");
    var bonus = 1 + (S.level - 1) * 0.01 + (S.assetsBonus / 100);
    var pay = r2(c.cost + c.cost * c.interest * bonus);
    S.chips = r2(S.chips + pay); S.timers[k] = null;
    ops(); save(); renderAll(); sWin(); confetti(50);
    toast("💰 استلمت " + fmt(pay), "ok");
  };
});

/* ─────────── العجلة ─────────── */
/* 12 خانة — «حظ أوفر» تتخلّل بين كل نتيجة وأخرى */
var LUCK = { t: "حظ أوفر", v: 0, retry: false, kind: "luck", c1: "#f43f5e", c2: "#9f1239", tc: "#fff" };
var RETRY = { t: "أعد المحاولة", v: 0, retry: true, kind: "retry", c1: "#22d3ee", c2: "#0e7490", tc: "#04202b" };
function prize(v, c1, c2, tc) { return { t: v.toFixed(2) + "$", v: v, retry: false, kind: "win", c1: c1, c2: c2, tc: tc }; }
var WHEEL = [
  prize(2.00, "#facc15", "#f59e0b", "#3b2600"),
  LUCK,
  prize(0.70, "#a78bfa", "#7c3aed", "#fff"),
  LUCK,
  prize(0.40, "#fb923c", "#ea580c", "#2a1200"),
  LUCK,
  prize(0.20, "#4ade80", "#15803d", "#052e16"),
  LUCK,
  prize(0.70, "#a78bfa", "#7c3aed", "#fff"),
  LUCK,
  prize(0.40, "#fb923c", "#ea580c", "#2a1200"),
  RETRY
];
var spinning = false;
function drawWheel() {
  var c = $("wheelCv"), x = c.getContext("2d");
  var cx = c.width / 2, cy = c.height / 2, r = cx - 6, arc = Math.PI * 2 / WHEEL.length;
  x.clearRect(0, 0, c.width, c.height);
  for (var i = 0; i < WHEEL.length; i++) {
    var s = WHEEL[i], a0 = -Math.PI / 2 + i * arc;
    var g = x.createRadialGradient(cx, cy, r * .18, cx, cy, r);
    g.addColorStop(0, s.c1); g.addColorStop(1, s.c2);
    x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, a0, a0 + arc); x.closePath();
    x.fillStyle = g; x.fill();
    x.strokeStyle = "rgba(4,7,15,.9)"; x.lineWidth = 3; x.stroke();
    x.save(); x.translate(cx, cy); x.rotate(a0 + arc / 2);
    x.textAlign = "right"; x.textBaseline = "middle";
    x.fillStyle = s.tc; x.font = "900 13px Cairo, sans-serif";
    x.fillText(s.t, r - 18, 0);
    x.restore();
  }
  // حلقة خارجية
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2);
  x.strokeStyle = "rgba(34,211,238,.85)"; x.lineWidth = 3; x.stroke();
}
drawWheel();

$("btnSpin").onclick = function () {
  if (spinning) return;
  resetDaily();
  if (S.spinsUsed >= 10) return toast("انتهت محاولات اليوم — عد غداً", "err");
  if (S.chips < 1) return toast("تحتاج 1.00$ للفة", "err");
  spinning = true;
  $("btnSpin").disabled = true;
  S.chips = r2(S.chips - 1); S.spinsUsed++; S.lastGame = "wheel"; com(1); save(); renderAll();
  beep(520, .08);

  var i = Math.floor(Math.random() * WHEEL.length);
  var deg = 360 / WHEEL.length, center = i * deg + deg / 2;
  var target = (360 - (center % 360)) % 360;
  var cur = ((S.wheelRot % 360) + 360) % 360;
  S.wheelRot += 7 * 360 + ((target - cur + 360) % 360);
  $("wheelCv").style.transform = "rotate(" + S.wheelRot + "deg)";
  $("lblWheelResult").className = "tmr";
  $("lblWheelResult").textContent = "🎡 يدور…";

  setTimeout(function () {
    var sl = WHEEL[i], out;
    if (sl.retry) { S.spinsUsed = Math.max(0, S.spinsUsed - 1); out = "🔁 أعد المحاولة — استُرجعت اللفة"; sLose(); }
    else if (sl.v > 0) { S.chips = r2(S.chips + sl.v); ops(); out = "🎉 ربحت " + fmt(sl.v); sWin(); confetti(80); }
    else { out = "🍀 حظ أوفر"; sLose(); }
    S.wheelHistory.unshift(out); S.wheelHistory = S.wheelHistory.slice(0, 8);
    $("lblWheelResult").className = "tmr ready";
    $("lblWheelResult").textContent = out;
    toast(out, sl.v > 0 ? "ok" : "");
    spinning = false; $("btnSpin").disabled = false;
    save(); renderAll();
  }, 4500);
};

/* ─────────── حجرة ورقة مقص ─────────── */
var RPS_META = { rock: ["حجرة", "🪨"], paper: ["ورقة", "📄"], scissors: ["مقص", "✂️"] };
$$("[data-rps]").forEach(function (b) {
  b.onclick = function () {
    resetDaily();
    if (S.rpsUsed >= 10) return toast("انتهت محاولات اليوم", "err");
    if (S.chips < 1) return toast("تحتاج 1.00$", "err");
    var pick = b.dataset.rps, bot = ["rock", "paper", "scissors"][Math.floor(Math.random() * 3)];
    var pe = $("rpsP"), be = $("rpsB");
    pe.textContent = RPS_META[pick][1]; be.textContent = RPS_META[bot][1];
    pe.classList.remove("pop"); be.classList.remove("pop");
    void pe.offsetWidth; pe.classList.add("pop"); be.classList.add("pop");

    S.chips = r2(S.chips - 1); S.rpsUsed++; S.lastGame = "rps"; com(1);
    var out;
    if (pick === bot) { S.chips = r2(S.chips + 1); out = "🤝 تعادل — استرجاع المبلغ"; }
    else if ((pick === "rock" && bot === "scissors") || (pick === "paper" && bot === "rock") || (pick === "scissors" && bot === "paper")) {
      S.chips = r2(S.chips + 1.30); ops(); out = "🎉 فوز! +0.30$"; sWin(); confetti(40);
    } else { out = "💔 خسارة — 1.00$"; sLose(); }
    $("rpsStatus").className = "tmr ready";
    $("rpsStatus").textContent = out;
    toast(out, out.indexOf("فوز") > -1 ? "ok" : "");
    save(); renderAll();
  };
});

/* ─────────── جوائز ثابتة مشتركة (المحيبس / ضربات الجزاء) ─────────── */
var PRIZE_VALUES = [0.20, 0.40, 0.70, 2.00];
var MEH_TABLE = [
  { kind: "win", v: 0.20, w: 20 },
  { kind: "win", v: 0.40, w: 12 },
  { kind: "win", v: 0.70, w: 8 },
  { kind: "win", v: 2.00, w: 2 },
  { kind: "luck", v: 0, w: 45 },
  { kind: "retry", v: 0, w: 13 }
];
var PEN_TABLE = [
  { kind: "win", v: 0.20, w: 18 },
  { kind: "win", v: 0.40, w: 12 },
  { kind: "win", v: 0.70, w: 8 },
  { kind: "win", v: 2.00, w: 2 },
  { kind: "luck", v: 0, w: 48 },
  { kind: "retry", v: 0, w: 12 }
];
function drawPrize(table) {
  var total = 0, i;
  for (i = 0; i < table.length; i++) total += table[i].w;
  var r = Math.random() * total;
  for (i = 0; i < table.length; i++) { r -= table[i].w; if (r <= 0) return table[i]; }
  return table[table.length - 1];
}
/* إضافة ربح — تُزامَن مع الحساب السحابي إن كان مربوطاً */
function credit(v, game) {
  v = r2(v);
  S.chips = r2(S.chips + v);
  S.lastGame = game;
  return v;
}

/* ─────────── المحيبس ─────────── */
var mehBusy = false;
$$(".meh-btn").forEach(function (b) {
  b.onclick = function () {
    if (mehBusy) return;
    resetDaily();
    if (S.mehUsed >= 10) return toast("انتهت محاولات اليوم", "err");
    if (S.chips < 1) return toast("تحتاج 1.00$", "err");
    mehBusy = true;
    var cups = [$("cup0"), $("cup1"), $("cup2")];
    S.chips = r2(S.chips - 1); S.mehUsed++; S.lastGame = "mahibis"; com(1); save(); renderAll();
    cups.forEach(function (c) { c.classList.add("shake"); c.textContent = "🥤"; });
    $("mehStatus").className = "tmr";
    $("mehStatus").textContent = "⏳ جاري الخلط…";
    beep(420, .07);
    var chosen = Number(b.dataset.cup);
    setTimeout(function () {
      cups.forEach(function (c) { c.classList.remove("shake"); });
      var ball = Math.floor(Math.random() * 3), found = (ball === chosen);
      cups[ball].textContent = "⚽";
      cups[ball].classList.add("pop");

      var out, res;
      if (found) {
        res = drawPrize(MEH_TABLE);
        if (res.kind === "win") {
          credit(res.v, "mahibis");
          ops(); out = "🎉 فوز! +" + res.v.toFixed(2) + "$"; sWin(); confetti(70);
        } else {
          out = "🟡 الكرة ظهرت لكن الحظ لم يحالفك — حظ أوفر"; sLose();
        }
      } else {
        res = drawPrize(MEH_TABLE);
        if (res.kind === "retry") {
          S.chips = r2(S.chips + 1); S.mehUsed = Math.max(0, S.mehUsed - 1);
          out = "🔁 كرر المحاولة — استُرجعت اللعبة";
        } else {
          out = "💔 الكرة في كوب آخر — حظ أوفر";
        }
        sLose();
      }
      $("mehStatus").className = "tmr ready";
      $("mehStatus").textContent = out;
      toast(out, res.kind === "win" ? "ok" : "");
      save(); renderAll();
      setTimeout(function () {
        cups.forEach(function (c) { c.textContent = "🥤"; c.classList.remove("pop"); });
        mehBusy = false;
      }, 2200);
    }, 1500);
  };
});

/* ─────────── ضربة جزاء ─────────── */
var CORNERS = { "left-top": "↖️", "right-top": "↗️", "center": "⬆️", "left-bottom": "↙️", "right-bottom": "↘️" };
var PEN_KEYS = Object.keys(CORNERS);
$$("[data-corner]").forEach(function (b) {
  b.onclick = function () {
    resetDaily();
    if (S.penUsed >= 10) return toast("انتهت محاولات اليوم", "err");
    if (S.chips < 1) return toast("تحتاج 1.00$", "err");
    $("penP").textContent = CORNERS[b.dataset.corner];
    $("penB").textContent = "🏃";
    $("penStatus").className = "tmr";
    $("penStatus").textContent = "⚽ الكرة تنطلق…";
    S.chips = r2(S.chips - 1); S.penUsed++; S.lastGame = "penalty"; com(1); save(); renderAll();
    beep(560, .08);
    var shot = b.dataset.corner;
    setTimeout(function () {
      var keeper = PEN_KEYS[Math.floor(Math.random() * PEN_KEYS.length)], saved = (keeper === shot);
      $("penB").textContent = saved ? "🧤" : "💨";
      var out, res;
      if (!saved) {
        res = drawPrize(PEN_TABLE);
        if (res.kind === "win") {
          credit(res.v, "penalty");
          ops(); out = "\u26bd \u0647\u062f\u0648\u0648\u0648\u0644! +" + res.v.toFixed(2) + "$"; sWin(); confetti(70);
        } else {
          out = "\ud83d\udfe1 \u0647\u062f\u0641 \u0644\u0643\u0646 \u0627\u0644\u062d\u0638 \u0644\u0645 \u064a\u062d\u0627\u0644\u0641\u0643 \u2014 \u062d\u0638 \u0623\u0648\u0641\u0631"; sLose();
        }
      } else {
        res = drawPrize(PEN_TABLE);
        if (res.kind === "retry") {
          S.chips = r2(S.chips + 1); S.penUsed = Math.max(0, S.penUsed - 1);
          out = "\ud83d\udd01 \u0627\u0644\u062d\u0627\u0631\u0633 \u0627\u0631\u062a\u0643\u0628 \u062e\u0637\u0623\u064b \u2014 \u0643\u0631\u0631 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629";
        } else {
          out = "\ud83e\udde4 \u062a\u0635\u062f\u0651\u0649 \u0627\u0644\u062d\u0627\u0631\u0633! \u062d\u0638 \u0623\u0648\u0641\u0631";
        }
        sLose();
      }
      $("penStatus").className = "tmr ready";
      $("penStatus").textContent = out;
      toast(out, res.kind === "win" ? "ok" : "");
      save(); renderAll();
    }, 950);
  };
});

/* ─────────── الأصول ─────────── */
var ASSETS = [
  { id: "shop_kiosk", icon: "🏪", label: "محل إلكترونيات محلي", cost: 6, bonus: 3 },
  { id: "shop_mall", icon: "🏬", label: "معرض أجهزة متكامل", cost: 14, bonus: 6 },
  { id: "plant_chips", icon: "🔌", label: "مصنع إلكترونيات دقيقة", cost: 10, bonus: 2 },
  { id: "plant_smart", icon: "🏗️", label: "مجمع صناعات تقنية", cost: 22, bonus: 10 },
  { id: "corp_dist", icon: "📦", label: "شركة توزيع إلكترونيات", cost: 18, bonus: 8 },
  { id: "corp_tech", icon: "🌐", label: "شركة تقنية إقليمية", cost: 35, bonus: 15 }
];
$("gridAssets").innerHTML = ASSETS.map(function (a) {
  return '<button id="as_' + a.id + '" class="btn btn-p" style="text-align:right;padding:14px;line-height:1.7">' +
    a.icon + " " + a.label + "<br/><small>" + fmt(a.cost) + " • +" + a.bonus + "% عائد</small></button>";
}).join("");
ASSETS.forEach(function (a) {
  $("as_" + a.id).onclick = function () {
    if (S.ownedAssets[a.id]) return toast("مملوك بالفعل", "err");
    if (S.chips < a.cost) return toast("الرصيد غير كافٍ", "err");
    S.chips = r2(S.chips - a.cost); S.ownedAssets[a.id] = true; S.assetsBonus += a.bonus; ops();
    save(); renderAll(); sWin(); confetti(45);
    toast("✅ أصبحت تملك: " + a.label, "ok");
  };
});

/* ─────────── التعدين ─────────── */
$$(".plan").forEach(function (b) {
  b.onclick = function () {
    var usd = Number(b.dataset.usd);
    if (S.subActive && S.subActive.end > Date.now()) return toast("يوجد اشتراك نشط", "err");
    if (S.chips < usd) return toast("الرصيد غير كافٍ", "err");
    S.chips = r2(S.chips - usd);
    S.subActive = { principal: usd, lvl: S.level, start: Date.now(), end: Date.now() + 20 * DAY };
    save(); renderAll(); beep(640, .12);
    toast("⏳ بدأ التعدين لمدة 20 يوم", "ok");
  };
});
$("btnClaimMining").onclick = function () {
  var sub = S.subActive;
  if (!sub || Date.now() < sub.end) return toast("لم يكتمل بعد", "err");
  var pay = r2(sub.principal * (1 + 0.02 + Math.max(0, sub.lvl - 1) * 0.01));
  S.chips = r2(S.chips + pay); S.subActive = null; ops();
  save(); renderAll(); sWin(); confetti(60);
  toast("💰 استلمت " + fmt(pay), "ok");
};

/* ─────────── المحافظ / الطلبات ─────────── */
$("btnLinkWallet").onclick = function () {
  var acc = $("inWalletAcc").value.trim();
  if (acc.length < 5) return toast("أدخل رقماً/عنواناً صحيحاً", "err");
  S.linkedWallet = { provider: $("selWallet").value, account: acc };
  $("inWalletAcc").value = "";
  save(); renderAll(); toast("🔗 تم ربط المحفظة", "ok");
};
$("btnSendReq").onclick = function () {
  var type = $("selReqType").value, method = $("selReqMethod").value;
  var amt = r2(Number($("inReqAmt").value)), ref = $("inReqRef").value.trim();
  if (!(amt >= 10)) return toast("الحد الأدنى 10$", "err");
  if (type === "withdraw" && amt > 500) return toast("الحد الأقصى للسحب 500$", "err");
  if (type === "deposit" && amt > 1000) return toast("الحد الأقصى للإيداع 1000$", "err");
  if (!ref) return toast("أدخل رقم المرجع", "err");
  S.requests.unshift({
    type: type, method: method, amount: amt, ref: ref,
    status: "pending", ts: Date.now(),
    who: S.user ? (S.user.email || S.user.name) : "زائر"
  });
  S.requests = S.requests.slice(0, 25);
  $("inReqAmt").value = ""; $("inReqRef").value = "";
  save(); renderAll(); toast("✅ أُرسل الطلب — بانتظار الإدارة", "ok");
};

/* ═══════════════════════════════════════════════
   Google Identity Services
   ═══════════════════════════════════════════════ */
function decodeJwt(t) {
  try {
    var p = t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  } catch (e) { return null; }
}
function setUser(u) {
  S.user = u; save(); renderUser();
  if (u) { toast("👋 أهلاً " + (u.name || u.email), "ok"); beep(820, .12); }
}
function renderUser() {
  var u = S.user;
  $("hUser").textContent = u ? (u.name || u.email) : "زائر";
  if (u) {
    $("googleUserBox").classList.remove("hidden");
    $("btnGoogleFallback").classList.add("hidden");
    $("gName").textContent = u.name || "مستخدم";
    $("gEmail").textContent = u.email || "";
    if (u.picture) { $("gAvatar").src = u.picture; $("gAvatar").style.display = "block"; }
    else { $("gAvatar").style.display = "none"; }
  } else {
    $("googleUserBox").classList.add("hidden");
    $("btnGoogleFallback").classList.remove("hidden");
  }
}
var gInitTried = false;
function initGoogle() {
  if (gInitTried) return;
  var configured = CFG.GOOGLE_CLIENT_ID && CFG.GOOGLE_CLIENT_ID.indexOf("YOUR_") !== 0;
  if (!configured || !window.google || !window.google.accounts) return;
  gInitTried = true;
  try {
    window.google.accounts.id.initialize({
      client_id: CFG.GOOGLE_CLIENT_ID,
      callback: function (res) {
        var p = decodeJwt(res.credential);
        if (p) setUser({ name: p.name, email: p.email, picture: p.picture, sub: p.sub, provider: "google" });
      }
    });
    window.google.accounts.id.renderButton($("googleSlot"), {
      theme: "filled_black", size: "large", shape: "pill",
      text: "continue_with", locale: "ar", width: 320
    });
    $("btnGoogleFallback").classList.add("hidden");
  } catch (e) { gInitTried = false; }
}
var gTries = 0;
window.addEventListener("load", function () {
  var iv = setInterval(function () {
    initGoogle();
    if (gInitTried || ++gTries > 20) clearInterval(iv);
  }, 500);
});

$("btnGoogleFallback").onclick = function () {
  if (gInitTried) return;
  $("googleModal").classList.remove("hidden");
  $("inDemoName").value = "";
  setTimeout(function () { $("inDemoName").focus(); }, 60);
};
$("btnDemoCancel").onclick = function () { $("googleModal").classList.add("hidden"); };
$("btnDemoGo").onclick = function () {
  var n = $("inDemoName").value.trim();
  if (n.length < 2) return toast("أدخل اسماً صحيحاً", "err");
  $("googleModal").classList.add("hidden");
  setUser({ name: n, email: "", picture: "", provider: "demo" });
};
$("inDemoName").addEventListener("keydown", function (e) { if (e.key === "Enter") $("btnDemoGo").click(); });
$("btnGoogleOut").onclick = function () {
  S.user = null; save(); renderUser();
  try { if (window.google && window.google.accounts) window.google.accounts.id.disableAutoSelect(); } catch (e) {}
  toast("🚪 تم تسجيل الخروج");
};

/* ═══════════════════════════════════════════════
   Web3 — BNB Smart Chain
   ═══════════════════════════════════════════════ */
var W = { provider: null, address: null, chainId: null, kind: null };

function pickProvider(kind) {
  var eth = window.ethereum;
  if (kind === "binance") {
    if (window.BinanceChain) return window.BinanceChain;
    if (eth && eth.isBinance) return eth;
    if (window.ethereum && window.ethereum.providers) {
      var p = window.ethereum.providers.find(function (x) { return x.isBinance; });
      if (p) return p;
    }
    return eth || null;
  }
  if (kind === "metamask") {
    if (window.ethereum && window.ethereum.providers) {
      var m = window.ethereum.providers.find(function (x) { return x.isMetaMask && !x.isBraveWallet; });
      if (m) return m;
    }
    if (eth && eth.isMetaMask) return eth;
    return eth || null;
  }
  if (kind === "trust") {
    if (window.ethereum && window.ethereum.providers) {
      var t = window.ethereum.providers.find(function (x) { return x.isTrust || x.isTrustWallet; });
      if (t) return t;
    }
    if (eth && (eth.isTrust || eth.isTrustWallet)) return eth;
    return eth || null;
  }
  return eth || null;
}

function detectWallets() {
  var any = !!window.ethereum;
  var st = {
    binance: (window.BinanceChain || (window.ethereum && window.ethereum.isBinance)) ? "متاح ✅" : (any ? "عبر المتصفح" : "غير مثبت"),
    metamask: (window.ethereum && window.ethereum.isMetaMask) ? "متاح ✅" : (any ? "عبر المتصفح" : "غير مثبت"),
    trust: (window.ethereum && (window.ethereum.isTrust || window.ethereum.isTrustWallet)) ? "متاح ✅" : (any ? "عبر المتصفح" : "غير مثبت"),
    injected: any ? "متاح ✅" : "غير مثبت"
  };
  Object.keys(st).forEach(function (k) {
    var el = $("st-" + k);
    if (el) el.textContent = st[k];
    var btn = document.querySelector('[data-wallet="' + k + '"]');
    if (btn) btn.classList.toggle("off", !any && k !== "injected");
  });
  return any;
}
detectWallets();

async function switchToBSC() {
  var hex = CFG.CHAIN_HEX;
  try {
    await W.provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
  } catch (e) {
    if (e && (e.code === 4902 || (e.data && e.data.originalError && e.data.originalError.code === 4902))) {
      await W.provider.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hex, chainName: CFG.CHAIN_NAME,
          nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
          rpcUrls: [CFG.RPC], blockExplorerUrls: [CFG.EXPLORER]
        }]
      });
    } else throw e;
  }
}

async function connectWallet(kind) {
  var p = pickProvider(kind);
  if (!p) {
    toast("لا توجد محفظة Web3 — ثبّت Binance Wallet أو MetaMask", "err");
    return;
  }
  W.provider = p; W.kind = kind;
  try {
    var accs = await p.request({ method: "eth_requestAccounts" });
    if (!accs || !accs.length) throw new Error("no accounts");
    W.address = accs[0];
    try { await switchToBSC(); } catch (e) {}
    var cid = await p.request({ method: "eth_chainId" });
    W.chainId = parseInt(cid, 16);
    S.wallet = { address: W.address, chainId: W.chainId, kind: kind };
    save();
    $("w3Status").className = "tmr ready";
    $("w3Status").textContent = "✅ متصل: " + short(W.address) + " • " + (W.chainId === 56 ? "BSC" : "شبكة " + W.chainId);
    $("btnDisconnect").classList.remove("hidden");
    $("chainCard").classList.remove("hidden");
    $("hChain").textContent = W.chainId === 56 ? "BSC" : "#" + W.chainId;
    $("badgeNet").className = "badge live";
    $("badgeNet").textContent = "⛓️ " + (W.chainId === 56 ? "BNB Smart Chain" : "شبكة " + W.chainId);
    toast("🔗 تم ربط المحفظة", "ok"); beep(880, .12);
    await readChainBalances();
    bindWalletEvents(p);
  } catch (e) {
    $("w3Status").className = "tmr";
    $("w3Status").textContent = "❌ فشل الاتصال: " + (e && e.message ? e.message : "مرفوض");
    toast("تم رفض الاتصال أو حدث خطأ", "err");
  }
}

function bindWalletEvents(p) {
  if (p.__et3bound) return;
  p.__et3bound = true;
  p.on && p.on("accountsChanged", function (accs) {
    if (!accs || !accs.length) { disconnectWallet(); return; }
    W.address = accs[0];
    S.wallet.address = W.address; save();
    $("w3Status").textContent = "✅ متصل: " + short(W.address);
    readChainBalances();
  });
  p.on && p.on("chainChanged", function (cid) {
    W.chainId = parseInt(cid, 16);
    S.wallet.chainId = W.chainId; save();
    $("hChain").textContent = W.chainId === 56 ? "BSC" : "#" + W.chainId;
    $("badgeNet").textContent = "⛓️ شبكة " + W.chainId;
    readChainBalances();
  });
}

function disconnectWallet() {
  W.provider = null; W.address = null; W.chainId = null;
  S.wallet = null; save();
  $("w3Status").className = "tmr idle";
  $("w3Status").textContent = "لم يتم ربط محفظة";
  $("btnDisconnect").classList.add("hidden");
  $("chainCard").classList.add("hidden");
  $("hChain").textContent = "غير متصل";
  $("badgeNet").className = "badge warn";
  $("badgeNet").textContent = "⛓️ الشبكة: —";
  toast("🔌 تم قطع الاتصال");
}

async function readChainBalances() {
  if (!W.provider || !W.address) return;
  try {
    var bnbHex = await W.provider.request({ method: "eth_getBalance", params: [W.address, "latest"] });
    var bnb = parseInt(bnbHex, 16) / 1e18;
    $("cBnb").textContent = bnb.toFixed(4);

    var data = "0x70a08231" + W.address.slice(2).toLowerCase().padStart(64, "0");
    var res = await W.provider.request({
      method: "eth_call",
      params: [{ to: CFG.USDT_BEP20, data: data }, "latest"]
    });
    var usdt = 0;
    if (res && res !== "0x") {
      usdt = Number(BigInt(res)) / 1e18;
    }
    $("cUsdt").textContent = usdt.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    $("cAddrShort").textContent = short(W.address);
    $("cAddrFull").textContent = W.address;
  } catch (e) {
    toast("تعذّر قراءة الأرصدة على الشبكة", "err");
  }
}

function refreshChainUI() {
  if (S.wallet && S.wallet.address && !W.address) {
    $("w3Status").className = "tmr";
    $("w3Status").textContent = "🔄 محفظة محفوظة: " + short(S.wallet.address) + " — أعد الربط للتحديث";
    $("hChain").textContent = "محفوظة";
  }
  if (W.address) readChainBalances();
}

$$("[data-wallet]").forEach(function (b) {
  b.onclick = function () { connectWallet(b.dataset.wallet); };
});
$("btnConnectTop").onclick = function () {
  goTab("web3");
  setTimeout(function () {
    if (!W.address) connectWallet("injected");
  }, 250);
};
$("btnDisconnect").onclick = disconnectWallet;
$("btnRefreshChain").onclick = function () { readChainBalances(); toast("🔄 تم التحديث", "ok"); };

/* الإيداع */
function initDeposit() {
  $("depAddr").textContent = CFG.DEPOSIT_ADDRESS;
  var q = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=" + encodeURIComponent(CFG.DEPOSIT_ADDRESS);
  $("qrImg").src = q;
  $("qrImg").onerror = function () { $("qrBox").innerHTML = '<div style="color:#0f172a;font-size:11px;text-align:center;font-weight:800">QR<br/>غير متاح</div>'; };
}
initDeposit();
$("btnCopyDep").onclick = function () {
  var t = CFG.DEPOSIT_ADDRESS;
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("📋 تم نسخ العنوان", "ok"); });
  else { toast("انسخ يدوياً: " + t); }
};

/* السحب الحقيقي عبر توقيع المحفظة */
$("btnWithdrawChain").onclick = async function () {
  if (!W.provider || !W.address) return toast("اربط محفظتك أولاً", "err");
  if (W.chainId !== 56) return toast("بدّل الشبكة إلى BSC أولاً", "err");
  var amt = Number($("inWdAmt").value), to = $("inWdTo").value.trim();
  if (!(amt > 0)) return toast("أدخل مبلغاً صحيحاً", "err");
  if (!/^0x[a-fA-F0-9]{40}$/.test(to)) return toast("عنوان المستلم غير صالح", "err");

  var amountWei = BigInt(Math.round(amt * 1e6)) * BigInt(1e12); // 18 decimals
  var data = "0xa9059cbb" + to.slice(2).toLowerCase().padStart(64, "0") + amountWei.toString(16).padStart(64, "0");
  try {
    var tx = await W.provider.request({
      method: "eth_sendTransaction",
      params: [{ from: W.address, to: CFG.USDT_BEP20, data: data, value: "0x0" }]
    });
    toast("✅ أُرسلت المعاملة: " + short(tx), "ok");
    confetti(60); sWin();
    S.requests.unshift({
      type: "withdraw", method: "USDT_BEP20", amount: r2(amt), ref: tx,
      status: "onchain", ts: Date.now(),
      who: S.user ? (S.user.email || S.user.name) : "زائر"
    });
    save(); renderAll();
    $("inWdAmt").value = ""; $("inWdTo").value = "";
    setTimeout(readChainBalances, 4000);
  } catch (e) {
    toast("❌ فشلت المعاملة أو تم رفضها", "err");
  }
};

/* ═══════════════════════════════════════════════
   الإدارة
   ═══════════════════════════════════════════════ */
var adminMode = false;
try { adminMode = sessionStorage.getItem("et3_admin") === "1"; } catch (e) {}
function applyAdminUI() { $("btnAdmin").textContent = adminMode ? "🛡️" : "🔐"; }
applyAdminUI();
$("btnAdmin").onclick = function () {
  if (adminMode) {
    var s = $("sec-admin");
    s.classList.toggle("hidden");
    if (!s.classList.contains("hidden")) { renderAdminReqs(); s.scrollIntoView({ behavior: "smooth" }); }
    return;
  }
  $("adminModal").classList.remove("hidden");
  $("inAdminPass").value = "";
  setTimeout(function () { $("inAdminPass").focus(); }, 60);
};
$("btnAdminCancel").onclick = function () { $("adminModal").classList.add("hidden"); };
$("btnAdminLogin").onclick = function () {
  if ($("inAdminPass").value === CFG.ADMIN_PASS) {
    adminMode = true;
    try { sessionStorage.setItem("et3_admin", "1"); } catch (e) {}
    $("adminModal").classList.add("hidden");
    applyAdminUI();
    $("sec-admin").classList.remove("hidden");
    renderAdminReqs();
    toast("🛡️ مرحباً بالإدارة", "ok");
  } else toast("❌ كلمة مرور خاطئة", "err");
};
$("inAdminPass").addEventListener("keydown", function (e) { if (e.key === "Enter") $("btnAdminLogin").click(); });

$("btnAdmCharge").onclick = function () {
  var amt = r2(Number($("inAdmAmt").value)), f = $("selAdmTarget").value;
  if (!(amt > 0)) return toast("أدخل مبلغاً", "err");
  S[f] = r2(S[f] + amt);
  $("inAdmAmt").value = "";
  save(); renderAll(); toast("✅ تم شحن " + fmt(amt), "ok");
};
$("btnAdmReset").onclick = function () {
  S[$("selAdmTarget").value] = 0; save(); renderAll(); toast("🧹 تم التصفير");
};
$("btnAdmFinish").onclick = function () {
  var now = Date.now(), n = 0;
  Object.keys(S.timers).forEach(function (k) { if (S.timers[k]) { S.timers[k].end = now - 1000; n++; } });
  if (S.subActive) { S.subActive.end = now - 1000; n++; }
  save(); renderAll(); toast(n ? "⏩ تم إنهاء " + n + " عدّاد" : "لا عدادات نشطة", "ok");
};
function renderAdminReqs() {
  var box = $("boxAdmReqs");
  if (!S.requests.length) { box.innerHTML = '<div class="empty">لا توجد طلبات.</div>'; return; }
  box.innerHTML = S.requests.map(function (r, i) {
    var st = r.status === "approved" ? '<span class="ok">مقبول ✅</span>' :
             r.status === "rejected" ? '<span class="no">مرفوض ❌</span>' :
             r.status === "onchain" ? '<span class="ok">على الشبكة ⛓️</span>' :
             '<span class="pend">قيد المراجعة ⏳</span>';
    return '<div class="chip"><span>' + (r.type === "deposit" ? "📥 إيداع" : "⚡ سحب") + " • " + fmt(r.amount) +
      " • " + esc(r.method) + " • " + st + '<br/><small style="color:#8b9cb6">' + esc(r.who || "زائر") + " • " + esc(String(r.ref).slice(0, 24)) + "</small></span>" +
      (r.status === "pending" ? '<span><button class="btn btn-s btn-sm adm-ok" data-i="' + i + '">قبول</button> <button class="btn btn-d btn-sm adm-no" data-i="' + i + '">رفض</button></span>' : "") + "</div>";
  }).join("");
  $$(".adm-ok").forEach(function (b) {
    b.onclick = function () {
      var r = S.requests[Number(b.dataset.i)];
      r.status = "approved";
      if (r.type === "deposit") S.chips = r2(S.chips + r.amount);
      save(); renderAdminReqs(); renderAll(); toast("✅ تم القبول", "ok");
    };
  });
  $$(".adm-no").forEach(function (b) {
    b.onclick = function () {
      S.requests[Number(b.dataset.i)].status = "rejected";
      save(); renderAdminReqs(); toast("❌ تم الرفض");
    };
  });
}

/* ═══════════════════════════════════════════════
   العرض
   ═══════════════════════════════════════════════ */
function renderAll() {
  resetDaily();
  $("hChips").textContent = fmt(S.chips);
  $("hReal").textContent = fmt(S.realBalanceUsd);
  $("hCom").textContent = fmt(S.commissionUsd);
  $("hLevel").textContent = S.level;
  $("wChips").textContent = fmt(S.chips);
  $("wReal").textContent = fmt(S.realBalanceUsd);
  $("wCom").textContent = fmt(S.commissionUsd);
  $("lblAssetsBonus").textContent = S.assetsBonus;
  if (S.user) $("hUser").textContent = S.user.name || S.user.email;

  var v = S.cryptoVault;
  $("lblVault").innerHTML =
    "• USDT: <strong>" + num(v.USDT) + "</strong> • BTC: <strong>" + num(v.BTC, 6) + "</strong> • ETH: <strong>" + num(v.ETH, 5) + "</strong><br/>" +
    "• SOL: <strong>" + num(v.SOL, 4) + "</strong> • BNB: <strong>" + num(v.BNB, 4) + "</strong><br/>" +
    "• IQD: <strong>" + Math.round(v.IQD || 0).toLocaleString("en") + "</strong> • SAR: <strong>" + num(v.SAR) + "</strong> • AED: <strong>" + num(v.AED) + "</strong>";

  $("lblSpins").textContent = (10 - S.spinsUsed) + " / 10";
  $("lblRps").textContent = (10 - S.rpsUsed) + " / 10";
  $("lblMeh").textContent = (10 - S.mehUsed) + " / 10";
  $("lblPen").textContent = (10 - S.penUsed) + " / 10";
  $("lblActiveWallet").textContent = S.linkedWallet ? (S.linkedWallet.account + " (" + S.linkedWallet.provider + ")") : "غير مربوطة";

  $("boxFx").innerHTML = S.fxHistory.length
    ? S.fxHistory.map(function (h) { return '<div class="chip"><span>' + esc(h.s) + '</span><span style="color:#e9d5ff">عمولة +' + fmt(h.f) + " 💠</span></div>"; }).join("")
    : '<div class="empty">لا توجد عمليات بعد.</div>';

  $("boxWheel").innerHTML = S.wheelHistory.length
    ? S.wheelHistory.map(function (h) { return '<div class="chip">' + esc(h) + "</div>"; }).join("")
    : '<div class="empty">لم تلف العجلة بعد.</div>';

  $("boxReqs").innerHTML = S.requests.length
    ? S.requests.map(function (r) {
        var st = r.status === "approved" ? '<span class="ok">مقبول ✅</span>' :
                 r.status === "rejected" ? '<span class="no">مرفوض ❌</span>' :
                 r.status === "onchain" ? '<span class="ok">على الشبكة ⛓️</span>' :
                 '<span class="pend">قيد المراجعة ⏳</span>';
        return '<div class="chip"><span>' + (r.type === "deposit" ? "📥 إيداع" : "⚡ سحب") + " • " + fmt(r.amount) + " • " + esc(r.method) + "</span>" + st + "</div>";
      }).join("")
    : '<div class="empty">لا توجد طلبات.</div>';

  // العدادات
  Object.keys(SLOTS).forEach(function (k) {
    var t = S.timers[k], el = $("tmr_" + k), bar = $("bar_" + k), buy = $("buy_" + k), clm = $("clm_" + k);
    if (!el) return;
    if (!t) { el.className = "tmr idle"; el.textContent = "متاح"; bar.style.width = "0%"; buy.disabled = false; clm.disabled = true; }
    else {
      var rem = t.end - Date.now(), pct = Math.min(100, (Date.now() - t.start) / (t.end - t.start) * 100);
      bar.style.width = pct.toFixed(1) + "%"; buy.disabled = true;
      if (rem <= 0) { el.className = "tmr ready"; el.textContent = "✅ جاهز للاستلام"; clm.disabled = false; }
      else {
        el.className = "tmr";
        el.textContent = "⏳ " + Math.floor(rem / DAY) + "ي " + Math.floor(rem % DAY / 3600000) + "س " + Math.floor(rem % 3600000 / 60000) + "د";
        clm.disabled = true;
      }
    }
  });

  // التعدين
  var sub = S.subActive;
  if (!sub) {
    $("mStatus").textContent = "لا يوجد اشتراك"; $("mRemain").textContent = "—";
    $("mPayout").textContent = "0.00$"; $("mBar").style.width = "0%"; $("btnClaimMining").disabled = true;
    $("badgeMining").className = "badge"; $("badgeMining").textContent = "غير نشط";
  } else {
    var rem2 = sub.end - Date.now(), eff = Math.min(20 * DAY, Date.now() - sub.start);
    $("mPayout").textContent = fmt(sub.principal * (1 + 0.02 + Math.max(0, sub.lvl - 1) * 0.01));
    $("mBar").style.width = ((eff / (20 * DAY)) * 100).toFixed(1) + "%";
    $("mRemain").textContent = rem2 > 0 ? Math.ceil(rem2 / DAY) + " يوم" : "مكتمل";
    $("mStatus").textContent = rem2 > 0 ? "قيد التشغيل" : "✅ مكتمل";
    $("btnClaimMining").disabled = rem2 > 0;
    $("badgeMining").className = "badge " + (rem2 > 0 ? "live" : "warn");
    $("badgeMining").textContent = rem2 > 0 ? "⛏️ يعمل" : "✅ جاهز";
  }

  // ملخص
  var owned = Object.keys(S.ownedAssets).length;
  $("boxSummary").innerHTML =
    "المستوى: <strong>م" + S.level + "</strong> • العمليات: <strong>" + S.opsCount + "</strong><br/>" +
    "الأصول المملوكة: <strong>" + owned + " / " + ASSETS.length + "</strong> • عائد إضافي: <strong>+" + S.assetsBonus + "%</strong><br/>" +
    "محفظة Web3: <strong>" + (W.address ? short(W.address) : (S.wallet ? short(S.wallet.address) : "غير مربوطة")) + "</strong><br/>" +
    "الحساب: <strong>" + (S.user ? esc(S.user.name || S.user.email) : "زائر") + "</strong>";

  renderPreviews();
}

setInterval(renderAll, 1000);
renderUser();
renderAll();
updateRatesLabel();
renderPreviews();

/* ═══════════════════════════════════════════════
   خلفية المدينة ثلاثية الأبعاد (Canvas)
   ═══════════════════════════════════════════════ */
(function city() {
  var cv = $("bgCity"), ctx = cv.getContext("2d");
  var W2 = 0, H2 = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
  var buildings = [], cars = [], stars = [];
  var mouse = { x: 0, y: 0 }, mx = 0, my = 0;

  function resize() {
    W2 = innerWidth; H2 = innerHeight;
    cv.width = W2 * dpr; cv.height = H2 * dpr;
    cv.style.width = W2 + "px"; cv.style.height = H2 + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }
  function build() {
    buildings = []; cars = []; stars = [];
    var N = Math.min(170, Math.floor(W2 / 10));
    for (var i = 0; i < N; i++) {
      var gx = Math.random() * 22 - 11, gy = Math.random() * 22 - 11;
      buildings.push({
        gx: gx, gy: gy,
        h: 14 + Math.random() * 78,
        w: 0.55 + Math.random() * 0.45,
        hue: Math.random() < .55 ? 195 : (Math.random() < .6 ? 265 : 45),
        seed: Math.random() * 100,
        lit: Math.random() < .72
      });
    }
    for (var c = 0; c < 14; c++) {
      cars.push({ lane: Math.random() < .5 ? 0 : 1, t: Math.random(), sp: .0008 + Math.random() * .0016, hue: Math.random() < .5 ? 190 : 45 });
    }
    for (var s = 0; s < 90; s++) stars.push({ x: Math.random() * W2, y: Math.random() * H2 * .55, r: Math.random() * 1.4, a: Math.random() });
  }
  var tileW = 33, tileH = 16.5;
  function project(gx, gy) {
    return { x: W2 / 2 + (gx - gy) * tileW + mx * 26, y: H2 * .80 + (gx + gy) * tileH + my * 12 };
  }
  var t0 = 0;
  function draw(ts) {
    if (!t0) t0 = ts;
    var time = (ts - t0) / 1000;
    mx += (mouse.x - mx) * .04; my += (mouse.y - my) * .04;
    ctx.clearRect(0, 0, W2, H2);

    // نجوم
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = .18 + Math.abs(Math.sin(time * .8 + st.a * 6)) * .45;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }
    ctx.globalAlpha = 1;

    // شبكة أرضية
    ctx.strokeStyle = "rgba(56,189,248,.10)"; ctx.lineWidth = 1;
    for (var g = -12; g <= 12; g++) {
      var a = project(g, -12), b = project(g, 12);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      var c = project(-12, g), d = project(12, g);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }

    // مباني (ترتيب حسب العمق)
    buildings.sort(function (p, q) { return (p.gx + p.gy) - (q.gx + q.gy); });
    for (var k = 0; k < buildings.length; k++) {
      var b = buildings[k];
      var p = project(b.gx, b.gy);
      var pulse = Math.sin(time * .7 + b.seed) * 5;
      var h = b.h + pulse;
      var w = tileW * b.w * .78, hh = tileH * b.w * .78;
      if (p.y - h > H2 + 60 || p.x < -140 || p.x > W2 + 140) continue;

      var topY = p.y - h;
      // وجه يمين
      ctx.beginPath();
      ctx.moveTo(p.x, topY); ctx.lineTo(p.x + w, topY + hh / 2);
      ctx.lineTo(p.x + w, p.y + hh / 2); ctx.lineTo(p.x, p.y); ctx.closePath();
      ctx.fillStyle = "hsla(" + b.hue + ",70%,26%,.85)"; ctx.fill();
      // وجه يسار
      ctx.beginPath();
      ctx.moveTo(p.x, topY); ctx.lineTo(p.x - w, topY + hh / 2);
      ctx.lineTo(p.x - w, p.y + hh / 2); ctx.lineTo(p.x, p.y); ctx.closePath();
      ctx.fillStyle = "hsla(" + b.hue + ",75%,17%,.9)"; ctx.fill();
      // سقف
      ctx.beginPath();
      ctx.moveTo(p.x, topY); ctx.lineTo(p.x + w, topY + hh / 2);
      ctx.lineTo(p.x, topY + hh); ctx.lineTo(p.x - w, topY + hh / 2); ctx.closePath();
      ctx.fillStyle = "hsla(" + b.hue + ",85%,42%,.9)"; ctx.fill();
      // حواف نيون
      ctx.strokeStyle = "hsla(" + b.hue + ",95%,62%,.55)"; ctx.lineWidth = 1;
      ctx.stroke();

      // نوافذ
      if (b.lit) {
        ctx.fillStyle = "hsla(" + (b.hue === 45 ? 45 : 190) + ",100%,72%,.75)";
        var rows = Math.max(2, Math.floor(h / 16));
        for (var r = 0; r < rows; r++) {
          if (Math.sin(b.seed + r * 3.1 + time * .5) < -.3) continue;
          var yy = topY + 8 + r * 15;
          if (yy > p.y - 4) break;
          ctx.fillRect(p.x - w * .55, yy, 3, 3);
          ctx.fillRect(p.x + w * .28, yy, 3, 3);
        }
      }
    }

    // سيارات على الطرق
    for (var ci = 0; ci < cars.length; ci++) {
      var car = cars[ci];
      car.t += car.sp;
      if (car.t > 1) car.t -= 1;
      var pos = car.lane === 0 ? project(-11 + car.t * 22, 0.6) : project(0.6, -11 + car.t * 22);
      ctx.globalAlpha = .9;
      ctx.fillStyle = "hsla(" + car.hue + ",100%,70%,.95)";
      ctx.fillRect(pos.x - 2, pos.y - 2, 5, 3);
      ctx.globalAlpha = .28;
      ctx.fillStyle = "hsla(" + car.hue + ",100%,70%,.6)";
      ctx.fillRect(pos.x - 14, pos.y - 1, 12, 1.5);
      ctx.globalAlpha = 1;
    }

    requestAnimationFrame(draw);
  }

  window.addEventListener("resize", function () { clearTimeout(window.__rz); window.__rz = setTimeout(resize, 180); });
  window.addEventListener("mousemove", function (e) {
    mouse.x = (e.clientX / innerWidth - .5) * 2;
    mouse.y = (e.clientY / innerHeight - .5) * 2;
  });
  window.addEventListener("resize", sizeFx);
  resize();
  requestAnimationFrame(draw);
})();


/* ═══════════════════════════════════════════════════════════════════
   CLOUD — الحساب السحابي الحقيقي
   • تسجيل دخول جوجل يُتحقَّق منه على الخادم (oauth2.googleapis.com/tokeninfo)
   • جلسة JWT موقّعة بـ HMAC-SHA256
   • مزامنة الرصيد مع الخادم (الخادم هو المصدر الرسمي للحساب)
   • تحقّق إيداع USDT-BEP20 على الشبكة + طلبات سحب
   ═══════════════════════════════════════════════════════════════════ */
var CLOUD = (function () {
  var TK = "et3_token";
  var lastChips = null, syncTimer = null, syncBusy = false;

  function base() { return String(CFG.API_BASE || "").replace(/\/+$/, ""); }
  function enabled() { return !!base(); }

  function call(path, opts) {
    opts = opts || {};
    var h = { "Content-Type": "application/json" };
    if (api.token) h.Authorization = "Bearer " + api.token;
    var ctl = null, to = null;
    try { ctl = new AbortController(); to = setTimeout(function () { ctl.abort(); }, 20000); } catch (e) {}
    return fetch(base() + path, {
      method: opts.method || (opts.body ? "POST" : "GET"),
      headers: h,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { error: "رد غير صالح من الخادم" }; }
        if (!r.ok || j.error) throw new Error(j.error || ("HTTP " + r.status));
        return j;
      });
    }).then(function (j) { if (to) clearTimeout(to); return j; },
      function (e) {
        if (to) clearTimeout(to);
        throw new Error(e && e.name === "AbortError" ? "انتهت مهلة الاتصال بالخادم" : (e && e.message ? e.message : "فشل الاتصال"));
      });
  }

  function setToken(t) {
    api.token = t || "";
    try { if (t) localStorage.setItem(TK, t); else localStorage.removeItem(TK); } catch (e) {}
  }

  /* شارة الحالة أعلى الشاشة */
  function badge() {
    var el = $("cloudBadge");
    if (!el) {
      el = document.createElement("div");
      el.id = "cloudBadge";
      el.style.cssText = "position:fixed;top:10px;left:10px;z-index:9990;display:inline-flex;align-items:center;gap:7px;" +
        "padding:7px 14px;border-radius:999px;font:900 11px Cairo,sans-serif;cursor:pointer;" +
        "background:rgba(8,12,24,.85);border:1px solid rgba(148,163,184,.35);color:#cbd5e1;" +
        "backdrop-filter:blur(10px);box-shadow:0 6px 22px rgba(0,0,0,.45);transition:.25s;user-select:none";
      el.onclick = accountUI;
      document.body.appendChild(el);
    }
    var on = enabled() && api.token;
    var who = (S.user && (S.user.name || S.user.email)) || "حسابي";
    el.innerHTML = on
      ? '<span style="width:8px;height:8px;border-radius:50%;background:#4ade80;box-shadow:0 0 10px #4ade80"></span>☁️ ' + esc(who)
      : (enabled()
        ? '<span style="width:8px;height:8px;border-radius:50%;background:#facc15"></span>☁️ اربط حسابك'
        : '<span style="width:8px;height:8px;border-radius:50%;background:#94a3b8"></span>☁️ محلي');
    el.style.borderColor = on ? "rgba(74,222,128,.55)" : (enabled() ? "rgba(250,204,21,.45)" : "rgba(148,163,184,.35)");
    el.style.color = on ? "#bbf7d0" : (enabled() ? "#fde68a" : "#cbd5e1");
    return el;
  }

  /* تحديث الحالة المحلية من رد الخادم (الخادم هو المرجع) */
  function hydrate(u) {
    if (!u) return;
    S.cloudId = u.id;
    if (u.balances) {
      S.chips = r2(u.balances.chips);
      S.realBalanceUsd = r2(u.balances.real);
      if (u.balances.commission != null) S.commissionUsd = r2(u.balances.commission);
      lastChips = S.chips;
    }
    if (u.wallet) S.linkedWallet = { account: u.wallet, provider: "سحابي" };
    if (u.name || u.email) {
      S.user = Object.assign({}, S.user || {}, {
        name: u.name || (S.user && S.user.name),
        email: u.email || (S.user && S.user.email),
        picture: u.picture || (S.user && S.user.picture),
        cloud: true
      });
    }
    save(); renderAll(); badge();
  }

  /* دفع فرق الرصيد إلى الخادم على دفعات (الحد ±50 لكل طلب) */
  function push(delta, game, cb) {
    var d = delta;
    if (Math.abs(d) > 50) d = d > 0 ? 50 : -50;
    result(game, d).then(function (j) {
      var rest = r2(delta - d);
      if (Math.abs(rest) >= 0.01) push(rest, game, cb); else cb(j, null);
    }, function (e) { cb(null, e); });
  }

  function syncChips() {
    if (!enabled() || !api.token) return;
    if (lastChips === null) { lastChips = r2(S.chips); return; }
    if (Math.abs(r2(S.chips - lastChips)) < 0.01) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      if (syncBusy) return;
      syncBusy = true;
      var delta = r2(S.chips - lastChips);
      if (Math.abs(delta) < 0.01) { syncBusy = false; return; }
      push(delta, S.lastGame || "game", function (j) {
        lastChips = r2(S.chips);
        if (j && j.balances) S.realBalanceUsd = r2(j.balances.real);
        syncBusy = false;
        renderAll();
      });
    }, 900);
  }

  function login(credential) {
    if (!enabled()) return Promise.resolve(null);
    return call("/api/auth/google", { body: { credential: credential } }).then(function (j) {
      setToken(j.token);
      hydrate(j.user);
      toast("☁️ تم ربط الحساب السحابي: " + (j.user.name || j.user.email), "ok");
      beep(900, .14);
      return j;
    }, function (e) {
      toast("⚠️ تعذّر ربط الحساب السحابي: " + e.message, "err");
      return null;
    });
  }

  function me() {
    if (!api.token) return Promise.resolve(null);
    return call("/api/me").then(function (j) { hydrate(j.user); return j.user; },
      function () { return null; });
  }

  function result(game, delta) {
    return call("/api/game/result", { body: { game: String(game || "game").slice(0, 24), delta: r2(delta) } });
  }

  function linkWallet(address) {
    if (!api.token) return Promise.reject(new Error("سجّل الدخول أولاً"));
    return call("/api/wallet/link", { body: { address: address } }).then(function (j) {
      hydrate(j.user); toast("🔗 تم ربط المحفظة بالحساب السحابي", "ok"); return j.user;
    });
  }

  function verifyDeposit(txHash) {
    if (!api.token) return Promise.reject(new Error("سجّل الدخول أولاً"));
    return call("/api/deposit/verify", { body: { txHash: txHash } }).then(function (j) {
      hydrate({ id: S.cloudId, balances: j.balances });
      toast("✅ إيداع مؤكَّد على الشبكة: +" + fmt(j.amount), "ok");
      return j;
    });
  }

  function requestWithdraw(amount, address) {
    if (!api.token) return Promise.reject(new Error("سجّل الدخول أولاً"));
    return call("/api/withdraw/request", { body: { amount: r2(amount), address: address } }).then(function (j) {
      hydrate({ id: S.cloudId, balances: j.balances });
      return j.withdrawal;
    });
  }

  function ledger() {
    if (!api.token) return Promise.resolve({ ledger: [], withdrawals: [] });
    return call("/api/ledger");
  }

  function logout() {
    setToken("");
    S.cloudId = null;
    lastChips = null;
    badge();
    toast("🚪 تم الخروج من الحساب السحابي", "ok");
  }

  /* نافذة الحساب والسجل */
  function accountUI() {
    if (!enabled()) {
      toast("☁️ لم يُضبط عنوان الخادم — أضِفه من ⚙️ الإعدادات", "err");
      if ($("btnCfg")) $("btnCfg").click();
      return;
    }
    var m = $("cloudModal");
    if (!m) {
      m = document.createElement("div");
      m.id = "cloudModal";
      m.className = "backdrop hidden";
      m.innerHTML = '<div class="modal" style="max-width:560px">' +
        '<div class="modal-h">☁️ الحساب السحابي الحقيقي</div>' +
        '<div class="modal-b" id="cloudBody"></div>' +
        '<div class="modal-f">' +
        '<button id="btnCloudRefresh" class="btn btn-g">🔄 تحديث</button>' +
        '<button id="btnCloudOut" class="btn btn-k">🚪 خروج</button>' +
        '<button id="btnCloudClose" class="btn btn-k">إغلاق</button>' +
        '</div></div>';
      document.body.appendChild(m);
      $("btnCloudClose").onclick = function () { m.classList.add("hidden"); };
      $("btnCloudRefresh").onclick = function () { refresh(); };
      $("btnCloudOut").onclick = function () { logout(); m.classList.add("hidden"); };
      m.addEventListener("click", function (e) { if (e.target === m) m.classList.add("hidden"); });
    }
    m.classList.remove("hidden");
    refresh();

    function statBox(v, l, c) {
      return '<div style="flex:1;min-width:0;padding:10px 8px;border-radius:14px;text-align:center;' +
        'background:rgba(255,255,255,.04);border:1px solid rgba(148,163,184,.18)">' +
        '<div style="font:900 15px Rajdhani,Cairo,sans-serif;color:' + c + '">' + v + '</div>' +
        '<div style="font:800 10px Cairo,sans-serif;color:#94a3b8;margin-top:3px">' + l + '</div></div>';
    }

    function refresh() {
      var b = $("cloudBody");
      if (!b) return;
      if (!api.token) {
        b.innerHTML = '<div class="p-sub" style="line-height:2;margin:0">' +
          'سجّل الدخول بجوجل لإنشاء <strong>حساب سحابي حقيقي</strong>. يتم التحقق من رمز جوجل على الخادم ' +
          'ثم إصدار جلسة آمنة (JWT)، ويُحفظ رصيدك على الخادم لا في المتصفح.</div>';
        return;
      }
      b.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
      me().then(function () { return ledger(); }).then(function (j) {
        var rows = ((j && j.ledger) || []).map(function (x) {
          var pos = x.delta >= 0;
          return '<div class="chip"><span>' + esc(x.game) + '</span><span style="color:' +
            (pos ? "#86efac" : "#fda4af") + '">' + (pos ? "+" : "") + fmt(x.delta) + '</span></div>';
        }).join("") || '<div class="empty">لا حركات بعد.</div>';
        var ws = ((j && j.withdrawals) || []).map(function (w) {
          var cls = w.status === "approved" ? "ok" : w.status === "rejected" ? "no" : "pend";
          var ar = w.status === "approved" ? "مقبول" : w.status === "rejected" ? "مرفوض" : "قيد المراجعة";
          return '<div class="chip"><span>⚡ ' + fmt(w.amount) + ' → ' + short(w.address) + '</span><span class="' + cls + '">' + ar + '</span></div>';
        }).join("");
        b.innerHTML =
          '<div class="p-sub" style="margin:0 0 10px">👤 ' + esc((S.user && (S.user.name || S.user.email)) || "لاعب") +
            ' <span style="color:#4ade80">• متصل</span></div>' +
          '<div style="display:flex;gap:8px;margin:0 0 14px">' +
            statBox(fmt(S.chips), "رصيد اللعب", "#e9d5ff") +
            statBox(fmt(S.realBalanceUsd), "رصيد حقيقي", "#86efac") +
            statBox(fmt(S.commissionUsd), "عمولات", "#fcd34d") +
          '</div>' +
          '<label class="p-sub" style="display:block;margin:0 0 5px">سحب إلى عنوان BEP20 (الحد الأدنى 5$)</label>' +
          '<div style="display:flex;gap:8px">' +
            '<input id="cwAmt" class="in" placeholder="10.00" style="flex:1" inputmode="decimal"/>' +
            '<input id="cwAddr" class="in" placeholder="0x..." style="flex:2" autocomplete="off"/>' +
          '</div>' +
          '<button id="btnCwGo" class="btn btn-g" style="margin-top:8px;width:100%">⚡ إرسال طلب سحب</button>' +
          '<div class="p-sub" style="margin:14px 0 6px">📜 آخر الحركات</div>' + rows +
          (ws ? '<div class="p-sub" style="margin:12px 0 6px">⚡ طلبات السحب</div>' + ws : "");
        var go = $("btnCwGo");
        if (go) go.onclick = function () {
          var a = parseFloat($("cwAmt").value), ad = $("cwAddr").value.trim();
          if (!(a > 0)) return toast("أدخل مبلغاً صحيحاً", "err");
          go.disabled = true;
          requestWithdraw(a, ad).then(function () {
            toast("✅ تم إرسال طلب السحب للمراجعة", "ok");
            refresh();
          }, function (e) { toast("⚠️ " + e.message, "err"); go.disabled = false; });
        };
      }, function (e) {
        b.innerHTML = '<div class="empty">تعذّر الاتصال بالخادم: ' + esc(e.message) + '</div>';
      });
    }
  }

  var api = {
    token: "",
    enabled: enabled, base: base, setToken: setToken,
    login: login, me: me, result: result, syncChips: syncChips,
    linkWallet: linkWallet, verifyDeposit: verifyDeposit,
    requestWithdraw: requestWithdraw, ledger: ledger,
    logout: logout, hydrate: hydrate, account: accountUI, badge: badge
  };
  try { api.token = localStorage.getItem(TK) || ""; } catch (e) {}
  return api;
})();
window.CLOUD = CLOUD;

/* مزامنة تلقائية مع الخادم بعد كل تغيير في الرصيد */
(function () {
  var _renderAll = renderAll;
  renderAll = function () {
    _renderAll.apply(null, arguments);
    try { CLOUD.syncChips(); } catch (e) {}
  };
  window.addEventListener("load", function () {
    try { CLOUD.badge(); } catch (e) {}
    if (CLOUD.token) setTimeout(function () { CLOUD.me(); }, 800);
    setInterval(function () { if (CLOUD.token) CLOUD.me(); }, 60000);
  });
})();

})();
// ═══════════════════════════════════════════════════════════════
// 🔗 الربط الحقيقي بالعقد الذكي على BNB Smart Chain
// ═══════════════════════════════════════════════════════════════

const ELECTRO_CONTRACT_ADDR = "0xd9145CCE52D386f254917e481eB44e9943F39138";
const USDT_BEP20_ADDR = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_ID = "0x38";

const ELECTRO_ABI = [
    "function deposit(uint256 amount) external",
    "function withdraw(uint256 amount) external",
    "function playerBalances(address) external view returns (uint256)",
    "function approve(address spender, uint256 amount) external",
    "function addBalance(address player, uint256 amount) external",
    "function owner() external view returns (address)",
    "function balanceOf(address account) external view returns (uint256)"
];

let electroProvider, electroSigner, electroContract, electroUsdt;

// ═══════ إضافة مكتبة Ethers.js ديناميكياً ═══════
(function loadEthers() {
    if (window.ethers) return initElectroWallet();
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/ethers/6.7.0/ethers.umd.min.js";
    s.onload = initElectroWallet;
    document.head.appendChild(s);
})();

// ═══════ ربط المحفظة (MetaMask / Binance / Trust) ═══════
async function initElectroWallet() {
    if (!window.ethereum) return;
    
    try {
        // التبديل إلى BSC
        try {
            await window.ethereum.request({
                method: "wallet_switchEthereumChain",
                params: [{ chainId: BSC_CHAIN_ID }]
            });
        } catch (e) {
            if (e.code === 4902) {
                await window.ethereum.request({
                    method: "wallet_addEthereumChain",
                    params: [{
                        chainId: BSC_CHAIN_ID,
                        chainName: "BNB Smart Chain",
                        nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
                        rpcUrls: ["https://bsc-dataseed.binance.org/"],
                        blockExplorerUrls: ["https://bscscan.com/"]
                    }]
                });
            }
        }

        electroProvider = new ethers.BrowserProvider(window.ethereum);
        electroSigner = await electroProvider.getSigner();
        electroContract = new ethers.Contract(ELECTRO_CONTRACT_ADDR, ELECTRO_ABI, electroSigner);
        electroUsdt = new ethers.Contract(USDT_BEP20_ADDR, ELECTRO_ABI, electroSigner);

        const addr = await electroSigner.getAddress();
        console.log("✅ متصل بالعقد الذكي:", addr);

        // تحديث الواجهة
        if (typeof window.showToastMsg === "function") {
            window.showToastMsg("✅ تم ربط المحفظة بالعقد الذكي");
        }

        // تحديث الأرصدة في الواجهة
        await updateElectroBalances(addr);

        // ربط الأزرار
        bindElectroButtons();

    } catch (err) {
        console.error("فشل الربط:", err);
    }
}

// ═══════ تحديث الأرصدة ═══════
async function updateElectroBalances(addr) {
    try {
        // رصيد USDT في المحفظة
        const usdtBal = await electroUsdt.balanceOf(addr);
        const usdtFormatted = parseFloat(ethers.formatUnits(usdtBal, 18)).toFixed(2);
        if (document.getElementById("cUsdt")) {
            document.getElementById("cUsdt").innerText = usdtFormatted;
        }

        // رصيد BNB
        const bnbBal = await electroProvider.getBalance(addr);
        const bnbFormatted = parseFloat(ethers.formatUnits(bnbBal, 18)).toFixed(4);
        if (document.getElementById("cBnb")) {
            document.getElementById("cBnb").innerText = bnbFormatted;
        }

        // رصيد اللعبة في العقد
        const gameBal = await electroContract.playerBalances(addr);
        const gameFormatted = parseFloat(ethers.formatUnits(gameBal, 18)).toFixed(2);
        
        // تحديث جميع عناصر الرصيد في الواجهة
        if (document.getElementById("wReal")) document.getElementById("wReal").innerText = gameFormatted + "$";
        if (document.getElementById("hReal")) document.getElementById("hReal").innerText = gameFormatted + "$";
        if (document.getElementById("game-balance")) document.getElementById("game-balance").innerText = gameFormatted + " $";

        // تحديث عنوان المحفظة
        if (document.getElementById("cAddrShort")) {
            document.getElementById("cAddrShort").innerText = addr.slice(0,6) + "..." + addr.slice(-4);
        }
        if (document.getElementById("cAddrFull")) {
            document.getElementById("cAddrFull").innerText = addr;
        }

    } catch (err) {
        console.error("خطأ في تحديث الأرصدة:", err);
    }
}

// ═══════ ربط الأزرار ═══════
function bindElectroButtons() {
    // زر الإيداع
    const btnDeposit = document.getElementById("btnDirectWeb3Deposit");
    if (btnDeposit) {
        btnDeposit.onclick = async function() {
            const amt = document.getElementById("inpWeb3DepositAmount")?.value;
            if (!amt || amt <= 0) return alert("أدخل مبلغاً صحيحاً");
            
            try {
                const wei = ethers.parseUnits(amt.toString(), 18);
                
                // 1. الموافقة (Approve)
                if (typeof window.showToastMsg === "function") window.showToastMsg("⏳ جاري طلب الموافقة...");
                const txApprove = await electroUsdt.approve(ELECTRO_CONTRACT_ADDR, wei);
                await txApprove.wait();
                
                // 2. الإيداع
                if (typeof window.showToastMsg === "function") window.showToastMsg("⏳ جاري الإيداع...");
                const txDeposit = await electroContract.deposit(wei);
                await txDeposit.wait();
                
                if (typeof window.showToastMsg === "function") window.showToastMsg("✅ تم الإيداع بنجاح!");
                alert("✅ تم الإيداع بنجاح!");
                
                const addr = await electroSigner.getAddress();
                await updateElectroBalances(addr);
            } catch (err) {
                alert("خطأ في الإيداع: " + (err.reason || err.message));
            }
        };
    }

    // زر السحب
    const btnWithdraw = document.getElementById("btnWithdrawChain");
    if (btnWithdraw) {
        btnWithdraw.onclick = async function() {
            const amt = document.getElementById("inWdAmt")?.value;
            if (!amt || amt <= 0) return alert("أدخل مبلغاً صحيحاً");
            
            try {
                const wei = ethers.parseUnits(amt.toString(), 18);
                if (typeof window.showToastMsg === "function") window.showToastMsg("⏳ جاري السحب...");
                
                const tx = await electroContract.withdraw(wei);
                await tx.wait();
                
                if (typeof window.showToastMsg === "function") window.showToastMsg("✅ تم السحب لمحفظتك!");
                alert("✅ تم السحب لمحفظتك!");
                
                const addr = await electroSigner.getAddress();
                await updateElectroBalances(addr);
            } catch (err) {
                alert("فشل السحب: " + (err.reason || err.message));
            }
        };
    }

    // زر ربط المحفظة في الهيدر
    const btnConnect = document.getElementById("btnConnectTop");
    if (btnConnect) {
        btnConnect.onclick = async function() {
            await initElectroWallet();
            btnConnect.innerText = "🟢 متصل";
        };
    }

    // زر شحن رصيد للاعب (للإدارة)
    window.adminAddBalance = async function() {
        const addr = document.getElementById("admin-addr")?.value;
        const amt = document.getElementById("admin-amt")?.value;
        if (!addr || !amt) return alert("أدخل البيانات كاملة");
        
        try {
            const wei = ethers.parseUnits(amt.toString(), 18);
            const tx = await electroContract.addBalance(addr, wei);
            await tx.wait();
            alert("✅ تم شحن الرصيد للاعب!");
        } catch (err) {
            alert("فشل الشحن: " + err.message);
        }
    };
}
