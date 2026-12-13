/* ═══════════════════════════════════════════════════════════
   ElectroTycoon 3D — Complete Application & Wallet Bridge (app.js)
   ═══════════════════════════════════════════════════════════ */

const STORAGE_KEY = "et3_state_v2";
const ADMIN_PASS = "electro2026";
const PLATFORM_TREASURY_ADDRESS = "0xd9145CCE52D386f254917e481eB44e9943F39138";
const USDT_BEP20_CONTRACT = "0x55d398326f99059fF775485246999027B3197955";
const BSC_CHAIN_ID_DEC = 56;
const BSC_CHAIN_ID_HEX = "0x38";

const BSC_NETWORK_PARAMS = {
  chainId: BSC_CHAIN_ID_HEX,
  chainName: "BNB Smart Chain",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: ["https://bsc-dataseed.binance.org/"],
  blockExplorerUrls: ["https://bscscan.com/"]
};

const ASSETS_CATALOG = [
  { id: "kiosk", name: "كشك إلكترونيات", icon: "🏪", price: 25, bonus: 3 },
  { id: "shop", name: "متجر هواتف وأجهزة", icon: "📱", price: 80, bonus: 7 },
  { id: "factory", name: "مصنع رقائق ذكية", icon: "🏭", price: 250, bonus: 15 },
  { id: "tower", name: "برج بيانات وتجارة", icon: "🏙️", price: 750, bonus: 28 }
];

const MARKET_DEVICES = [
  { id: "phone_x", name: "هاتف Electro X1", icon: "📱", price: 15, roiPct: 18, days: 5 },
  { id: "tab_pro", name: "لوحي CyberTab", icon: "💻", price: 45, roiPct: 24, days: 5 },
  { id: "rig_m1", name: "جهاز معالجة M1", icon: "🖥️", price: 120, roiPct: 32, days: 5 }
];

const WHEEL_SLOTS = [
  { label: "0.20$", type: "win", amt: 0.2, color: "#15803d", textColor: "#ecfdf5" },
  { label: "أعد المحاولة", type: "retry", amt: 0, color: "#0e7490", textColor: "#ecfeff" },
  { label: "0.40$", type: "win", amt: 0.4, color: "#c2410c", textColor: "#fff7ed" },
  { label: "حظ أوفر", type: "lose", amt: 0, color: "#881337", textColor: "#ffe4e6" },
  { label: "0.70$", type: "win", amt: 0.7, color: "#6d28d9", textColor: "#f5f3ff" },
  { label: "0.20$", type: "win", amt: 0.2, color: "#166534", textColor: "#dcfce7" },
  { label: "2.00$", type: "win", amt: 2.0, color: "#d97706", textColor: "#fffbeb" },
  { label: "حظ أوفر", type: "lose", amt: 0, color: "#9f1239", textColor: "#ffe4e6" }
];

const FX_RATES = {
  USDT: 1,
  BTC: 95000,
  ETH: 3400,
  SOL: 210,
  BNB: 680,
  IQD: 1 / 1310,
  SAR: 1 / 3.75,
  AED: 1 / 3.67
};

function defaultState() {
  return {
    userName: "زائر",
    level: 1,
    chips: 10.0,
    realBalanceUsd: 500.0,
    commissionUsd: 0.0,
    walletAddress: "",
    linkedMethod: "",
    linkedAccount: "",
    vault: { USDT: 0, BTC: 0, ETH: 0, SOL: 0, BNB: 0, IQD: 0, SAR: 0, AED: 0 },
    fxHistory: [],
    ownedAssets: [],
    marketOrders: [],
    spinsLeft: 10,
    rpsLeft: 10,
    mehLeft: 10,
    penLeft: 10,
    wheelHistory: [],
    mining: null,
    requests: [],
    withdrawals: []
  };
}

function loadState() {
  const base = defaultState();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && typeof raw === "object") {
      return {
        ...base,
        ...raw,
        vault: { ...base.vault, ...(raw.vault || {}) },
        fxHistory: Array.isArray(raw.fxHistory) ? raw.fxHistory : [],
        ownedAssets: Array.isArray(raw.ownedAssets) ? raw.ownedAssets : [],
        marketOrders: Array.isArray(raw.marketOrders) ? raw.marketOrders : [],
        wheelHistory: Array.isArray(raw.wheelHistory) ? raw.wheelHistory : [],
        requests: Array.isArray(raw.requests) ? raw.requests : [],
        withdrawals: Array.isArray(raw.withdrawals) ? raw.withdrawals : []
      };
    }
  } catch (_) {}
  return base;
}

window.state = loadState();
let isAdminSession = false;

function money(n) {
  const v = Number(n || 0);
  return (Number.isFinite(v) ? v : 0).toFixed(2) + "$";
}

function shortAddr(addr) {
  if (!addr || addr.length < 10) return addr || "—";
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

window.showToastMsg = function (msg, kind = "") {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.className = kind ? `show ${kind}` : "show";
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    el.className = "";
  }, 3400);
};

function spawnConfetti() {
  const cv = document.getElementById("fx");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  const colors = ["#22d3ee", "#a855f7", "#fbbf24", "#34d399", "#fb7185"];
  const parts = Array.from({ length: 55 }, () => ({
    x: cv.width / 2 + (Math.random() - 0.5) * 180,
    y: cv.height / 3,
    vx: (Math.random() - 0.5) * 9,
    vy: Math.random() * -8 - 2,
    sz: Math.random() * 6 + 4,
    c: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.25
  }));
  let frame = 0;
  function tick() {
    frame++;
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.sz / 2, -p.sz / 2, p.sz, p.sz * 0.65);
      ctx.restore();
    });
    if (frame < 75) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  }
  tick();
}

function getAssetsBonusPct() {
  const s = window.state;
  return (s.ownedAssets || []).reduce((acc, id) => {
    const item = ASSETS_CATALOG.find((a) => a.id === id);
    return acc + (item ? item.bonus : 0);
  }, 0);
}

function getRewardMultiplier() {
  const s = window.state;
  const lvlBonus = Math.max(0, (Number(s.level || 1) - 1) * 0.05);
  const assetBonus = getAssetsBonusPct() / 100;
  return 1 + lvlBonus + assetBonus;
}

window.saveAndRender = function (persist = true) {
  const s = window.state;
  s.chips = Number(Number(s.chips || 0).toFixed(2));
  s.realBalanceUsd = Number(Number(s.realBalanceUsd || 0).toFixed(2));
  s.commissionUsd = Number(Number(s.commissionUsd || 0).toFixed(2));
  s.level = Math.max(1, Math.floor(s.chips / 50) + 1);

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (_) {}
  }

  renderHeaderAndWallet();
  renderCrypto();
  renderMarket();
  renderAssets();
  renderMining();
  renderBank();
  renderAdmin();
};

function renderHeaderAndWallet() {
  const s = window.state;
  const setText = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setText("hUser", s.walletAddress ? shortAddr(s.walletAddress) : s.userName || "زائر");
  setText("hLevel", String(s.level || 1));
  setText("hChips", money(s.chips));
  setText("hReal", money(s.realBalanceUsd));
  setText("hCom", money(s.commissionUsd));

  setText("wChips", money(s.chips));
  setText("wReal", money(s.realBalanceUsd));
  setText("wCom", money(s.commissionUsd));

  const sumEl = document.getElementById("boxSummary");
  if (sumEl) {
    sumEl.innerHTML =
      `• المستوى: <b>${s.level}</b> | مضاعف العائد: <b>x${getRewardMultiplier().toFixed(2)}</b><br/>` +
      `• الأصول المملوكة: <b>${s.ownedAssets.length}</b> (+${getAssetsBonusPct()}%)<br/>` +
      `• المحفظة المتصلة: <b>${s.walletAddress ? shortAddr(s.walletAddress) : "غير متصلة"}</b>`;
  }
}

/* ── Navigation ───────────────────────────────────────────── */
function switchTab(tabName) {
  if (!tabName) return;
  document.querySelectorAll("#nav .tab").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.tab === tabName);
  });
  document.querySelectorAll("main > section.sec").forEach((sec) => {
    sec.classList.toggle("hidden", sec.id !== `sec-${tabName}`);
  });
}

function bindNavigation() {
  document.querySelectorAll("#nav .tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });
  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.go));
  });
}

/* ── Balance Transfer ─────────────────────────────────────── */
function bindBalanceTransfer() {
  const btn = document.getElementById("btnBalTransfer");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const s = window.state;
    const fromKey = document.getElementById("selFromBal")?.value;
    const toKey = document.getElementById("selToBal")?.value;
    const amt = Number(document.getElementById("inBalAmt")?.value || 0);

    if (!fromKey || !toKey || fromKey === toKey) {
      return window.showToastMsg("اختر رصيدين مختلفين للتحويل.", "err");
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      return window.showToastMsg("أدخل مبلغاً صحيحاً أكبر من 0.", "err");
    }
    if (Number(s[fromKey] || 0) < amt) {
      return window.showToastMsg("الرصيد المصدر غير كافٍ.", "err");
    }

    s[fromKey] = Number((s[fromKey] - amt).toFixed(2));
    s[toKey] = Number((s[toKey] + amt).toFixed(2));
    document.getElementById("inBalAmt").value = "";
    window.saveAndRender(true);
    window.showToastMsg(`تم تحويل ${money(amt)} بنجاح.`, "ok");
  });
}

/* ── Crypto Market ────────────────────────────────────────── */
function renderCrypto() {
  const s = window.state;
  const lblRates = document.getElementById("lblRates");
  if (lblRates) {
    lblRates.textContent = `BTC: ${money(FX_RATES.BTC)} • ETH: ${money(FX_RATES.ETH)} • SOL: ${money(FX_RATES.SOL)} • BNB: ${money(FX_RATES.BNB)} • USDT: 1.00$`;
  }
  const badgeFeed = document.getElementById("badgeFeed");
  if (badgeFeed) {
    badgeFeed.textContent = "📡 أسعار نشطة";
    badgeFeed.className = "badge live";
  }

  const buyUsd = Number(document.getElementById("inBuyUsd")?.value || 0);
  const buyAsset = document.getElementById("selBuyAsset")?.value || "USDT";
  const prevBuy = document.getElementById("previewBuy");
  if (prevBuy) {
    if (buyUsd > 0 && FX_RATES[buyAsset]) {
      const netUsd = buyUsd * 0.98;
      const qty = netUsd / FX_RATES[buyAsset];
      prevBuy.textContent = `ستحصل على ~ ${qty.toFixed(buyAsset === "IQD" ? 0 : 6)} ${buyAsset} (رسوم 2%)`;
    } else {
      prevBuy.textContent = "—";
    }
  }

  const vaultEl = document.getElementById("lblVault");
  if (vaultEl) {
    vaultEl.innerHTML = Object.entries(s.vault)
      .map(([k, v]) => `<b>${k}</b>: ${Number(v || 0).toFixed(k === "IQD" ? 0 : 6)}`)
      .join(" &nbsp;|&nbsp; ");
  }

  const fxBox = document.getElementById("boxFx");
  if (fxBox) {
    if (!s.fxHistory.length) {
      fxBox.innerHTML = `<div class="empty">لا توجد عمليات بعد.</div>`;
    } else {
      fxBox.innerHTML = s.fxHistory
        .slice(0, 12)
        .map((x) => `<div class="chip"><span>${x.text}</span><span class="ok">${x.time}</span></div>`)
        .join("");
    }
  }
}

function bindCrypto() {
  document.getElementById("inBuyUsd")?.addEventListener("input", renderCrypto);
  document.getElementById("selBuyAsset")?.addEventListener("change", renderCrypto);

  document.getElementById("btnBuy")?.addEventListener("click", () => {
    const s = window.state;
    const usd = Number(document.getElementById("inBuyUsd")?.value || 0);
    const asset = document.getElementById("selBuyAsset")?.value || "USDT";
    if (!Number.isFinite(usd) || usd < 1) {
      return window.showToastMsg("الحد الأدنى للشراء 1.00$.", "err");
    }
    if (s.chips < usd) {
      return window.showToastMsg("رصيد اللعبة غير كافٍ.", "err");
    }
    const fee = Number((usd * 0.02).toFixed(2));
    const netUsd = usd - fee;
    const qty = netUsd / FX_RATES[asset];

    s.chips = Number((s.chips - usd).toFixed(2));
    s.commissionUsd = Number((s.commissionUsd + fee).toFixed(2));
    s.vault[asset] = Number((Number(s.vault[asset] || 0) + qty).toFixed(6));
    s.fxHistory.unshift({
      text: `شراء ${qty.toFixed(asset === "IQD" ? 0 : 4)} ${asset} مقابل ${money(usd)}`,
      time: new Date().toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })
    });
    window.saveAndRender(true);
    window.showToastMsg(`تم شراء ${asset} بنجاح.`, "ok");
  });

  document.getElementById("btnSell")?.addEventListener("click", () => {
    const s = window.state;
    const fromAsset = document.getElementById("selFrom")?.value || "USDT";
    const toAsset = document.getElementById("selTo")?.value || "USD";
    const qty = Number(document.getElementById("inSellQty")?.value || 0);
    if (!Number.isFinite(qty) || qty <= 0) {
      return window.showToastMsg("أدخل كمية صحيحة للبيع.", "err");
    }
    const curQty = Number(s.vault[fromAsset] || 0);
    if (curQty < qty) {
      return window.showToastMsg(`رصيدك من ${fromAsset} غير كافٍ.`, "err");
    }
    const grossUsd = qty * (FX_RATES[fromAsset] || 1);
    const fee = Number((grossUsd * 0.02).toFixed(2));
    const netUsd = Math.max(0, grossUsd - fee);

    s.vault[fromAsset] = Number((curQty - qty).toFixed(6));
    s.commissionUsd = Number((s.commissionUsd + fee).toFixed(2));

    if (toAsset === "USD") {
      s.chips = Number((s.chips + netUsd).toFixed(2));
    } else {
      const bought = netUsd / (FX_RATES[toAsset] || 1);
      s.vault[toAsset] = Number((Number(s.vault[toAsset] || 0) + bought).toFixed(6));
    }

    s.fxHistory.unshift({
      text: `بيع ${qty} ${fromAsset} إلى ${toAsset}`,
      time: new Date().toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })
    });
    document.getElementById("inSellQty").value = "";
    window.saveAndRender(true);
    window.showToastMsg("تم تنفيذ عملية البيع بنجاح.", "ok");
  });
}

/* ── Market (5-day timer) ─────────────────────────────────── */
function renderMarket() {
  const s = window.state;
  const grid = document.getElementById("gridMarket");
  if (!grid) return;
  const mult = getRewardMultiplier();
  const now = Date.now();

  grid.innerHTML = MARKET_DEVICES.map((dev) => {
    const activeOrder = (s.marketOrders || []).find((o) => o.deviceId === dev.id && !o.claimed);
    const estPayout = Number((dev.price * (1 + dev.roiPct / 100) * mult).toFixed(2));

    if (activeOrder) {
      const remMs = Math.max(0, activeOrder.endsAt - now);
      const isReady = remMs === 0;
      const hrs = Math.floor(remMs / 3600000);
      const mins = Math.floor((remMs % 3600000) / 60000);
      return `
        <div class="card">
          <div class="card-h">${dev.icon} ${dev.name}</div>
          <div class="p-sub" style="margin:0">العائد المتوقع: <b style="color:#6ee7b7">${money(estPayout)}</b></div>
          <div class="tmr ${isReady ? "ready" : ""}">${isReady ? "جاهز للاستلام!" : `المتبقي: ${hrs}س ${mins}د`}</div>
          <button class="btn btn-s btn-block btn-sm" onclick="claimMarketOrder('${activeOrder.id}')" ${isReady ? "" : "disabled"}>
            💰 استلام رأس المال + الفائدة
          </button>
        </div>
      `;
    }

    return `
      <div class="card">
        <div class="card-h">${dev.icon} ${dev.name}</div>
        <div class="p-sub" style="margin:0">السعر: <b>${money(dev.price)}</b> • المدة: <b>${dev.days} أيام</b></div>
        <div class="p-sub" style="margin:4px 0 10px">العائد بعد المضاعف: <b style="color:#a5f3fc">${money(estPayout)}</b></div>
        <button class="btn btn-p btn-block btn-sm" onclick="buyMarketDevice('${dev.id}')">شراء — ${money(dev.price)}</button>
      </div>
    `;
  }).join("");
}

window.buyMarketDevice = function (deviceId) {
  const s = window.state;
  const dev = MARKET_DEVICES.find((d) => d.id === deviceId);
  if (!dev) return;
  if (s.chips < dev.price) {
    return window.showToastMsg("رصيد اللعبة غير كافٍ لشراء الجهاز.", "err");
  }
  s.chips = Number((s.chips - dev.price).toFixed(2));
  const mult = getRewardMultiplier();
  const payout = Number((dev.price * (1 + dev.roiPct / 100) * mult).toFixed(2));
  s.marketOrders.push({
    id: "ord_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    deviceId: dev.id,
    payout,
    endsAt: Date.now() + dev.days * 86400000,
    claimed: false
  });
  window.saveAndRender(true);
  window.showToastMsg(`تم شراء ${dev.name}.`, "ok");
};

window.claimMarketOrder = function (orderId) {
  const s = window.state;
  const ord = s.marketOrders.find((o) => o.id === orderId);
  if (!ord || ord.claimed || Date.now() < ord.endsAt) return;
  ord.claimed = true;
  s.chips = Number((s.chips + Number(ord.payout || 0)).toFixed(2));
  window.saveAndRender(true);
  spawnConfetti();
  window.showToastMsg(`تم استلام ${money(ord.payout)} في رصيد اللعبة!`, "ok");
};

/* ── Assets ───────────────────────────────────────────────── */
function renderAssets() {
  const s = window.state;
  const grid = document.getElementById("gridAssets");
  const bonusLbl = document.getElementById("lblAssetsBonus");
  if (bonusLbl) bonusLbl.textContent = String(getAssetsBonusPct());
  if (!grid) return;

  grid.innerHTML = ASSETS_CATALOG.map((a) => {
    const owned = (s.ownedAssets || []).includes(a.id);
    return `
      <div class="card">
        <div class="card-h">${a.icon} ${a.name}</div>
        <div class="p-sub" style="margin:0 0 10px">السعر: <b>${money(a.price)}</b> • زيادة دائمة: <b style="color:#6ee7b7">+${a.bonus}%</b></div>
        <button class="btn ${owned ? "btn-k" : "btn-v"} btn-block btn-sm" onclick="buyAsset('${a.id}')" ${owned ? "disabled" : ""}>
          ${owned ? "✅ مملوك" : `امتلاك — ${money(a.price)}`}
        </button>
      </div>
    `;
  }).join("");
}

window.buyAsset = function (assetId) {
  const s = window.state;
  const item = ASSETS_CATALOG.find((a) => a.id === assetId);
  if (!item || s.ownedAssets.includes(assetId)) return;
  if (s.chips < item.price) {
    return window.showToastMsg("رصيد اللعبة غير كافٍ لامتلاك الأصل.", "err");
  }
  s.chips = Number((s.chips - item.price).toFixed(2));
  s.ownedAssets.push(assetId);
  window.saveAndRender(true);
  spawnConfetti();
  window.showToastMsg(`تم امتلاك ${item.name} (+${item.bonus}%).`, "ok");
};

/* ── Mining ───────────────────────────────────────────────── */
function renderMining() {
  const s = window.state;
  const m = s.mining;
  const statusEl = document.getElementById("mStatus");
  const remEl = document.getElementById("mRemain");
  const payEl = document.getElementById("mPayout");
  const barEl = document.getElementById("mBar");
  const btnEl = document.getElementById("btnClaimMining");
  const badgeEl = document.getElementById("badgeMining");

  if (!m) {
    if (statusEl) statusEl.textContent = "لا يوجد اشتراك";
    if (remEl) remEl.textContent = "—";
    if (payEl) payEl.textContent = "0.00$";
    if (barEl) barEl.style.width = "0%";
    if (btnEl) btnEl.disabled = true;
    if (badgeEl) {
      badgeEl.textContent = "متوقف";
      badgeEl.className = "badge";
    }
    return;
  }

  const now = Date.now();
  const total = Math.max(1, m.endsAt - m.startedAt);
  const elapsed = Math.min(total, Math.max(0, now - m.startedAt));
  const pct = Math.min(100, Math.round((elapsed / total) * 100));
  const remMs = Math.max(0, m.endsAt - now);
  const days = Math.floor(remMs / 86400000);
  const hrs = Math.floor((remMs % 86400000) / 3600000);

  if (statusEl) statusEl.textContent = remMs === 0 ? "مكتمل" : "نشط";
  if (remEl) remEl.textContent = remMs === 0 ? "0ي 0س" : `${days}ي ${hrs}س`;
  if (payEl) payEl.textContent = money(m.payout);
  if (barEl) barEl.style.width = `${pct}%`;
  if (btnEl) btnEl.disabled = remMs > 0 || Boolean(m.claimed);
  if (badgeEl) {
    badgeEl.textContent = remMs === 0 ? "جاهز للاستلام" : "تعدين نشط";
    badgeEl.className = remMs === 0 ? "badge live" : "badge warn";
  }
}

function bindMining() {
  document.querySelectorAll("#sec-mining .plan").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = window.state;
      const usd = Number(btn.dataset.usd || 0);
      if (s.mining && !s.mining.claimed && Date.now() < s.mining.endsAt) {
        return window.showToastMsg("لديك اشتراك تعدين نشط بالفعل.", "err");
      }
      if (s.chips < usd) {
        return window.showToastMsg("رصيد اللعبة غير كافٍ.", "err");
      }
      const roiRate = 0.02 + Math.max(0, (s.level || 1) - 1) * 0.01 + getAssetsBonusPct() / 1000;
      const payout = Number((usd * (1 + roiRate)).toFixed(2));
      const now = Date.now();

      s.chips = Number((s.chips - usd).toFixed(2));
      s.mining = {
        stake: usd,
        payout,
        startedAt: now,
        endsAt: now + 20 * 86400000,
        claimed: false
      };
      window.saveAndRender(true);
      window.showToastMsg(`بدأ اشتراك التعدين بقيمة ${money(usd)}.`, "ok");
    });
  });

  document.getElementById("btnClaimMining")?.addEventListener("click", () => {
    const s = window.state;
    if (!s.mining || s.mining.claimed || Date.now() < s.mining.endsAt) return;
    s.mining.claimed = true;
    s.chips = Number((s.chips + Number(s.mining.payout || 0)).toFixed(2));
    window.saveAndRender(true);
    spawnConfetti();
    window.showToastMsg(`تم استلام عائد التعدين ${money(s.mining.payout)}.`, "ok");
  });
}

/* ── Wheel & Mini Games ───────────────────────────────────── */
let currentWheelDeg = 0;
let isSpinningWheel = false;

function drawWheelCanvas() {
  const cv = document.getElementById("wheelCv");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const cx = cv.width / 2;
  const cy = cv.height / 2;
  const r = Math.min(cx, cy) - 8;
  const step = (Math.PI * 2) / WHEEL_SLOTS.length;

  ctx.clearRect(0, 0, cv.width, cv.height);
  WHEEL_SLOTS.forEach((slot, i) => {
    const start = i * step - Math.PI / 2;
    const end = start + step;
    ctx.beginPath
