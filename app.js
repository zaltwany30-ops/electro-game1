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
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = slot.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + step / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = slot.textColor;
    ctx.font = "bold 17px Cairo, sans-serif";
    ctx.fillText(slot.label, r - 18, 6);
    ctx.restore();
  });
}

function renderWheelHistory() {
  const s = window.state;
  const spinsLbl = document.getElementById("lblSpins");
  if (spinsLbl) spinsLbl.textContent = `${s.spinsLeft} / 10`;

  const box = document.getElementById("boxWheel");
  if (!box) return;
  if (!s.wheelHistory.length) {
    box.innerHTML = `<div class="empty">لم تلف العجلة بعد.</div>`;
  } else {
    box.innerHTML = s.wheelHistory
      .slice(0, 10)
      .map((item) => `<div class="chip"><span>${item.label}</span><span class="ok">${item.time}</span></div>`)
      .join("");
  }
}

function bindWheel() {
  drawWheelCanvas();
  renderWheelHistory();

  document.getElementById("btnSpin")?.addEventListener("click", () => {
    const s = window.state;
    const resEl = document.getElementById("lblWheelResult");
    if (isSpinningWheel) return;
    if (s.spinsLeft <= 0) {
      return window.showToastMsg("نفدت محاولات عجلة الحظ لليوم.", "err");
    }
    if (s.chips < 1) {
      return window.showToastMsg("تحتاج إلى 1.00$ من رصيد اللعبة للدوران.", "err");
    }

    isSpinningWheel = true;
    s.chips = Number((s.chips - 1).toFixed(2));
    s.spinsLeft -= 1;

    const idx = Math.floor(Math.random() * WHEEL_SLOTS.length);
    const chosen = WHEEL_SLOTS[idx];
    const sliceDeg = 360 / WHEEL_SLOTS.length;
    const targetSliceCenter = idx * sliceDeg + sliceDeg / 2;
    const desiredMod = (360 - (targetSliceCenter % 360)) % 360;
    const curMod = ((currentWheelDeg % 360) + 360) % 360;
    const delta = ((desiredMod - curMod + 360) % 360) + 360 * 5;
    currentWheelDeg += delta;

    const cv = document.getElementById("wheelCv");
    if (cv) cv.style.transform = `rotate(${currentWheelDeg}deg)`;
    if (resEl) {
      resEl.textContent = "جاري الدوران...";
      resEl.className = "tmr";
    }

    setTimeout(() => {
      if (chosen.type === "win") {
        const prize = Number((chosen.amt * getRewardMultiplier()).toFixed(2));
        s.chips = Number((s.chips + prize).toFixed(2));
        if (resEl) {
          resEl.textContent = `ربحت ${money(prize)}!`;
          resEl.className = "tmr ready";
        }
        spawnConfetti();
      } else if (chosen.type === "retry") {
        s.chips = Number((s.chips + 1).toFixed(2));
        s.spinsLeft += 1;
        if (resEl) {
          resEl.textContent = "أعد المحاولة — تم إرجاع اللفة والمبلغ!";
          resEl.className = "tmr ready";
        }
      } else {
        if (resEl) {
          resEl.textContent = "حظ أوفر في اللفة القادمة";
          resEl.className = "tmr idle";
        }
      }

      s.wheelHistory.unshift({
        label: chosen.label,
        time: new Date().toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })
      });

      window.saveAndRender(true);
      renderWheelHistory();
      isSpinningWheel = false;
    }, 4450);
  });
}

function bindMiniGames() {
  const rpsLbl = document.getElementById("lblRps");
  const mehLbl = document.getElementById("lblMeh");
  const penLbl = document.getElementById("lblPen");
  if (rpsLbl) rpsLbl.textContent = `${window.state.rpsLeft} / 10`;
  if (mehLbl) mehLbl.textContent = `${window.state.mehLeft} / 10`;
  if (penLbl) penLbl.textContent = `${window.state.penLeft} / 10`;

  const rpsEmojis = { rock: "🪨", paper: "📄", scissors: "✂️" };
  document.querySelectorAll("#sec-rps .opt[data-rps]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = window.state;
      if (s.rpsLeft <= 0) return window.showToastMsg("نفدت محاولات التخمين لليوم.", "err");
      if (s.chips < 1) return window.showToastMsg("تحتاج إلى 1.00$ للعب.", "err");

      s.chips = Number((s.chips - 1).toFixed(2));
      s.rpsLeft -= 1;

      const playerChoice = btn.dataset.rps;
      const choices = ["rock", "paper", "scissors"];
      const botChoice = choices[Math.floor(Math.random() * choices.length)];

      const pEl = document.getElementById("rpsP");
      const bEl = document.getElementById("rpsB");
      const stEl = document.getElementById("rpsStatus");
      if (pEl) pEl.textContent = rpsEmojis[playerChoice];
      if (bEl) bEl.textContent = rpsEmojis[botChoice];

      const beats = { rock: "scissors", paper: "rock", scissors: "paper" };
      if (playerChoice === botChoice) {
        s.chips = Number((s.chips + 1).toFixed(2));
        if (stEl) {
          stEl.textContent = "تعادل — تم إرجاع 1.00$";
          stEl.className = "tmr";
        }
      } else if (beats[playerChoice] === botChoice) {
        const reward = Number((1.3 * getRewardMultiplier()).toFixed(2));
        s.chips = Number((s.chips + reward).toFixed(2));
        if (stEl) {
          stEl.textContent = `فوز! أضفنا ${money(reward)} إلى رصيد اللعبة`;
          stEl.className = "tmr ready";
        }
        spawnConfetti();
      } else if (stEl) {
        stEl.textContent = "خسرت هذه الجولة";
        stEl.className = "tmr idle";
      }

      if (rpsLbl) rpsLbl.textContent = `${s.rpsLeft} / 10`;
      window.saveAndRender(true);
    });
  });

  document.querySelectorAll(".meh-btn[data-cup]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = window.state;
      if (s.mehLeft <= 0) return window.showToastMsg("نفدت محاولات المحيبس لليوم.", "err");
      if (s.chips < 1) return window.showToastMsg("تحتاج إلى 1.00$ للعب.", "err");

      s.chips = Number((s.chips - 1).toFixed(2));
      s.mehLeft -= 1;

      const pick = Number(btn.dataset.cup);
      const ballCup = Math.floor(Math.random() * 3);
      const stEl = document.getElementById("mehStatus");
      const prizes = [0.2, 0.4, 0.7, 2.0];

      [0, 1, 2].forEach((i) => {
        const cup = document.getElementById(`cup${i}`);
        if (cup) cup.textContent = i === ballCup ? "⚽" : "🥤";
      });

      if (pick === ballCup) {
        const prize = Number((prizes[Math.floor(Math.random() * prizes.length)] * getRewardMultiplier()).toFixed(2));
        s.chips = Number((s.chips + prize).toFixed(2));
        if (stEl) {
          stEl.textContent = `أصبت الكوب الصحيح! ربحت ${money(prize)}`;
          stEl.className = "tmr ready";
        }
        spawnConfetti();
      } else if (stEl) {
        stEl.textContent = `الكرة كانت تحت الكوب ${ballCup + 1}`;
        stEl.className = "tmr idle";
      }

      if (mehLbl) mehLbl.textContent = `${s.mehLeft} / 10`;
      window.saveAndRender(true);
    });
  });

  const corners = ["left-top", "right-top", "center", "left-bottom", "right-bottom"];
  document.querySelectorAll("#sec-penalty .opt[data-corner]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const s = window.state;
      if (s.penLeft <= 0) return window.showToastMsg("نفدت محاولات ضربة الجزاء لليوم.", "err");
      if (s.chips < 1) return window.showToastMsg("تحتاج إلى 1.00$ للتسديد.", "err");

      s.chips = Number((s.chips - 1).toFixed(2));
      s.penLeft -= 1;

      const shot = btn.dataset.corner;
      const keeper = corners[Math.floor(Math.random() * corners.length)];
      const pEl = document.getElementById("penP");
      const bEl = document.getElementById("penB");
      const stEl = document.getElementById("penStatus");
      const prizes = [0.2, 0.4, 0.7, 2.0];

      if (pEl) pEl.textContent = "⚽";
      if (bEl) bEl.textContent = "🧤";

      if (shot !== keeper) {
        const prize = Number((prizes[Math.floor(Math.random() * prizes.length)] * getRewardMultiplier()).toFixed(2));
        s.chips = Number((s.chips + prize).toFixed(2));
        if (stEl) {
          stEl.textContent = `هدف! ربحت ${money(prize)}`;
          stEl.className = "tmr ready";
        }
        spawnConfetti();
      } else if (stEl) {
        stEl.textContent = "تصدى الحارس للكرة!";
        stEl.className = "tmr idle";
      }

      if (penLbl) penLbl.textContent = `${s.penLeft} / 10`;
      window.saveAndRender(true);
    });
  });
}

/* ── Bank & Requests ──────────────────────────────────────── */
function renderBank() {
  const s = window.state;
  const wLbl = document.getElementById("lblActiveWallet");
  if (wLbl) {
    wLbl.textContent = s.linkedAccount
      ? `${s.linkedMethod || "محفظة"}: ${s.linkedAccount}`
      : s.walletAddress
        ? `Web3: ${s.walletAddress}`
        : "غير مربوطة";
  }

  const box = document.getElementById("boxReqs");
  if (!box) return;
  if (!s.requests.length) {
    box.innerHTML = `<div class="empty">لا توجد طلبات حالياً.</div>`;
    return;
  }
  box.innerHTML = s.requests
    .slice(0, 10)
    .map(
      (r) =>
        `<div class="chip"><span>${r.type === "deposit" ? "📥 إيداع" : "⚡ سحب"} ${money(r.amount)} (${r.method}) • ${r.ref || "—"}</span><span class="pend">${r.status}</span></div>`
    )
    .join("");
}

function bindBank() {
  document.getElementById("btnLinkWallet")?.addEventListener("click", () => {
    const s = window.state;
    const method = document.getElementById("selWallet")?.value || "USDT_BEP20";
    const acc = (document.getElementById("inWalletAcc")?.value || "").trim();
    if (!acc) return window.showToastMsg("أدخل رقم المحفظة أو العنوان.", "err");
    s.linkedMethod = method;
    s.linkedAccount = acc;
    window.saveAndRender(true);
    window.showToastMsg("تم ربط المحفظة بنجاح.", "ok");
  });

  document.getElementById("btnSendReq")?.addEventListener("click", () => {
    const s = window.state;
    const type = document.getElementById("selReqType")?.value || "deposit";
    const method = document.getElementById("selReqMethod")?.value || "USDT_BEP20";
    const amt = Number(document.getElementById("inReqAmt")?.value || 0);
    const ref = (document.getElementById("inReqRef")?.value || "").trim();

    if (!Number.isFinite(amt) || amt < 1) {
      return window.showToastMsg("أدخل مبلغاً صحيحاً (1$ فأكثر).", "err");
    }
    if (type === "deposit" && amt > 1000) {
      return window.showToastMsg("الحد الأقصى للإيداع 1,000$.", "err");
    }
    if (type === "withdraw" && amt > 500) {
      return window.showToastMsg("الحد الأقصى للسحب 500$.", "err");
    }

    s.requests.unshift({
      id: "req_" + Date.now(),
      type,
      method,
      amount: amt,
      ref,
      status: "قيد المراجعة"
    });
    document.getElementById("inReqAmt").value = "";
    document.getElementById("inReqRef").value = "";
    window.saveAndRender(true);
    window.showToastMsg("تم إرسال الطلب بنجاح.", "ok");
  });
}

/* ── Admin Panel ──────────────────────────────────────────── */
function renderAdmin() {
  const s = window.state;
  const box = document.getElementById("boxAdmReqs");
  if (!box) return;
  if (!s.requests.length) {
    box.innerHTML = `<div class="empty">لا توجد طلبات.</div>`;
    return;
  }
  box.innerHTML = s.requests
    .map(
      (r, idx) => `
      <div class="chip">
        <span>${r.type === "deposit" ? "إيداع" : "سحب"} ${money(r.amount)} (${r.method}) — <b>${r.status}</b></span>
        <div class="row">
          <button class="btn btn-s btn-sm" onclick="decideReq(${idx}, 'مقبول')">قبول</button>
          <button class="btn btn-d btn-sm" onclick="decideReq(${idx}, 'مرفوض')">رفض</button>
        </div>
      </div>`
    )
    .join("");
}

window.decideReq = function (idx, decision) {
  const s = window.state;
  const req = s.requests[idx];
  if (!req) return;
  if (decision === "مقبول" && req.status === "قيد المراجعة") {
    if (req.type === "deposit") {
      s.realBalanceUsd = Number((s.realBalanceUsd + req.amount).toFixed(2));
    } else if (req.type === "withdraw" && s.realBalanceUsd >= req.amount) {
      s.realBalanceUsd = Number((s.realBalanceUsd - req.amount).toFixed(2));
    }
  }
  req.status = decision;
  window.saveAndRender(true);
};

function bindAdmin() {
  const modal = document.getElementById("adminModal");
  document.getElementById("btnAdmin")?.addEventListener("click", () => {
    if (isAdminSession) switchTab("admin");
    else modal?.classList.remove("hidden");
  });
  document.getElementById("btnAdminCancel")?.addEventListener("click", () => {
    modal?.classList.add("hidden");
  });
  document.getElementById("btnAdminLogin")?.addEventListener("click", () => {
    const pass = document.getElementById("inAdminPass")?.value || "";
    if (pass !== ADMIN_PASS) {
      return window.showToastMsg("كلمة المرور غير صحيحة.", "err");
    }
    isAdminSession = true;
    document.getElementById("inAdminPass").value = "";
    modal?.classList.add("hidden");
    switchTab("admin");
    window.showToastMsg("تم فتح لوحة الإدارة.", "ok");
  });

  document.getElementById("btnAdmCharge")?.addEventListener("click", () => {
    const target = document.getElementById("selAdmTarget")?.value || "realBalanceUsd";
    const amt = Number(document.getElementById("inAdmAmt")?.value || 0);
    if (!Number.isFinite(amt) || amt <= 0) return window.showToastMsg("أدخل مبلغاً صحيحاً.", "err");
    window.state[target] = Number((Number(window.state[target] || 0) + amt).toFixed(2));
    window.saveAndRender(true);
    window.showToastMsg("تم شحن الرصيد بنجاح.", "ok");
  });

  document.getElementById("btnAdmReset")?.addEventListener("click", () => {
    const target = document.getElementById("selAdmTarget")?.value || "realBalanceUsd";
    window.state[target] = 0;
    window.saveAndRender(true);
    window.showToastMsg("تم تصفير الرصيد المحدد.", "ok");
  });

  document.getElementById("btnAdmFinish")?.addEventListener("click", () => {
    const now = Date.now();
    (window.state.marketOrders || []).forEach((o) => {
      o.endsAt = now - 1000;
    });
    if (window.state.mining) {
      window.state.mining.endsAt = now - 1000;
    }
    window.saveAndRender(true);
    window.showToastMsg("تم إنهاء جميع العدادات.", "ok");
  });
}

/* ═══════════════════════════════════════════════════════════
   Wallet + Firestore + Backend Server Bridge (ethers v6)
   ═══════════════════════════════════════════════════════════ */
(function () {
  const BACKEND_URL = window.ELECTRO_BACKEND_URL || "https://YOUR-RENDER-SERVICE.onrender.com";

  let browserProvider = null;
  let signer = null;
  let connectedWallet = "";
  let unsubscribeUserDoc = null;

  function setChainUI({ connected, address = "", chainId = null }) {
    const hChain = document.getElementById("hChain");
    const badgeNet = document.getElementById("badgeNet");
    const chainCard = document.getElementById("chainCard");
    const w3Status = document.getElementById("w3Status");
    const btnDisconnect = document.getElementById("btnDisconnect");

    if (!connected || !address) {
      if (hChain) hChain.textContent = "غير متصل";
      if (badgeNet) {
        badgeNet.textContent = "⛓️ الشبكة: —";
        badgeNet.className = "badge warn";
      }
      if (chainCard) chainCard.classList.add("hidden");
      if (w3Status) {
        w3Status.textContent = "لم يتم ربط محفظة";
        w3Status.className = "tmr idle";
      }
      if (btnDisconnect) btnDisconnect.classList.add("hidden");
      return;
    }

    const isBsc = Number(chainId) === BSC_CHAIN_ID_DEC;
    if (hChain) hChain.textContent = isBsc ? `BSC • ${shortAddr(address)}` : `Chain ${chainId || "?"}`;
    if (badgeNet) {
      badgeNet.textContent = isBsc ? "⛓️ BSC Mainnet (56)" : `⚠️ شبكة غير BSC (${chainId || "?"})`;
      badgeNet.className = isBsc ? "badge live" : "badge warn";
    }
    if (chainCard) chainCard.classList.remove("hidden");
    if (w3Status) {
      w3Status.textContent = `متصل بالمحفظة: ${address}`;
      w3Status.className = "tmr ready";
    }
    if (btnDisconnect) btnDisconnect.classList.remove("hidden");

    const shortEl = document.getElementById("cAddrShort");
    const fullEl = document.getElementById("cAddrFull");
    if (shortEl) shortEl.textContent = shortAddr(address);
    if (fullEl) fullEl.textContent = address;
  }

  function applyRemoteRealBalance(newBalance) {
    const val = Number(newBalance);
    if (!Number.isFinite(val)) return;
    window.state.realBalanceUsd = Number(val.toFixed(2));
    window.saveAndRender(true);
  }

  function subscribeFirestoreWallet(walletAddress) {
    const cleanWallet = walletAddress.toLowerCase();
    if (typeof unsubscribeUserDoc === "function") {
      unsubscribeUserDoc();
      unsubscribeUserDoc = null;
    }
    if (!window.firebase || typeof window.firebase.firestore !== "function") return;

    let lastAppliedBal = null;
    unsubscribeUserDoc = window.firebase
      .firestore()
      .collection("users")
      .doc(cleanWallet)
      .onSnapshot(
        (doc) => {
          if (!doc.exists) return;
          const data = doc.data() || {};
          const rawBal = data.realBalanceUsd ?? data.balance;
          if (rawBal === undefined || rawBal === null) return;
          const bal = Number(Number(rawBal).toFixed(2));
          if (!Number.isFinite(bal) || bal === lastAppliedBal) return;

          lastAppliedBal = bal;
          window.state.realBalanceUsd = bal;
          const wReal = document.getElementById("wReal");
          const hReal = document.getElementById("hReal");
          if (wReal) wReal.textContent = bal.toFixed(2) + "$";
          if (hReal) hReal.textContent = bal.toFixed(2) + "$";
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(window.state));
          } catch (_) {}
        },
        (err) => {
          console.warn("Firestore snapshot notice:", err.message || err);
        }
      );
  }

  async function syncWalletWithBackend(walletAddress) {
    const cleanWallet = walletAddress.toLowerCase();
    window.state.walletAddress = cleanWallet;
    window.saveAndRender(true);
    subscribeFirestoreWallet(cleanWallet);

    if (!BACKEND_URL || BACKEND_URL.includes("YOUR-RENDER-SERVICE")) return null;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/api/wallet/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: cleanWallet }),
        signal: controller.signal
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok && data.user) {
        applyRemoteRealBalance(data.user.realBalanceUsd ?? data.user.balance ?? 0);
        return data.user;
      }
    } catch (err) {
      console.warn("Backend wallet sync error:", err.message || err);
    }
    return null;
  }

  window.updateElectroBalances = async function (walletAddress) {
    const targetAddr = (walletAddress || connectedWallet || window.state.walletAddress || "").trim();
    if (!targetAddr) return;

    await syncWalletWithBackend(targetAddr);

    if (browserProvider) {
      try {
        const bnbWei = await browserProvider.getBalance(targetAddr);
        const bnbFormatted = Number(ethers.formatEther(bnbWei)).toFixed(4);
        const cBnb = document.getElementById("cBnb");
        if (cBnb) cBnb.textContent = bnbFormatted;

        const erc20 = new ethers.Contract(
          USDT_BEP20_CONTRACT,
          ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"],
          browserProvider
        );
        const [rawBal, dec] = await Promise.all([erc20.balanceOf(targetAddr), erc20.decimals()]);
        const usdtFormatted = Number(ethers.formatUnits(rawBal, dec)).toFixed(2);
        const cUsdt = document.getElementById("cUsdt");
        if (cUsdt) cUsdt.textContent = usdtFormatted;
      } catch (err) {
        console.warn("On-chain token/BNB read skipped:", err.message || err);
      }
    }
  };

  window.ensureBscAndUsdtInMetaMask = async function () {
    if (!window.ethereum) {
      window.showToastMsg("لم يتم اكتشاف محفظة Web3 في المتصفح.", "err");
      return false;
    }
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: BSC_CHAIN_ID_HEX }]
      });
    } catch (err) {
      if (err && err.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [BSC_NETWORK_PARAMS]
        });
      } else {
        throw err;
      }
    }
    return true;
  };

  window.connectSafeWallet = async function () {
    if (!window.ethereum || typeof window.ethers === "undefined") {
      window.showToastMsg("تأكد من توفر محفظة Web3 ومكتبة ethers.js.", "err");
      return null;
    }
    try {
      browserProvider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await browserProvider.send("eth_requestAccounts", []);
      if (!accounts || !accounts.length) {
        window.showToastMsg("لم يتم اختيار أي حساب من المحفظة.", "err");
        return null;
      }

      signer = await browserProvider.getSigner();
      connectedWallet = (await signer.getAddress()).toLowerCase();
      const network = await browserProvider.getNetwork();
      const chainId = Number(network.chainId);

      setChainUI({ connected: true, address: connectedWallet, chainId });
      await window.updateElectroBalances(connectedWallet);
      window.showToastMsg(`تم ربط المحفظة: ${shortAddr(connectedWallet)}`, "ok");
      return connectedWallet;
    } catch (err) {
      console.error("Wallet connect error:", err);
      window.showToastMsg(err.message || "فشل ربط المحفظة.", "err");
      return null;
    }
  };

  function disconnectWallet() {
    signer = null;
    browserProvider = null;
    connectedWallet = "";
    window.state.walletAddress = "";
    if (typeof unsubscribeUserDoc === "function") {
      unsubscribeUserDoc();
      unsubscribeUserDoc = null;
    }
    window.saveAndRender(true);
    setChainUI({ connected: false });
    window.showToastMsg("تم قطع اتصال المحفظة.", "ok");
  }

  window.submitDepositTxHash = async function (txHashValue) {
    const walletAddress = (connectedWallet || window.state.walletAddress || "").toLowerCase();
    if (!walletAddress) {
      window.showToastMsg("اربط محفظتك أولاً قبل إرسال رمز المعاملة.", "err");
      return;
    }

    const inputEl =
      document.getElementById("inpDepositTxHash") ||
      document.getElementById("inReqRef") ||
      document.getElementById("inpWeb3DepositAmount");
    const txHash = String(txHashValue || (inputEl ? inputEl.value : "") || "").trim();

    if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      window.showToastMsg("أدخل رمز معاملة (TxHash) صحيح يبدأ بـ 0x وطوله 66 حرفاً.", "err");
      return;
    }
    if (!BACKEND_URL || BACKEND_URL.includes("YOUR-RENDER-SERVICE")) {
      window.showToastMsg("اضبط رابط سيرفر Node.js على Render أولاً.", "err");
      return;
    }

    const res = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/api/verify-deposit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        walletAddress,
        txHash,
        allowAnySender: true
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      window.showToastMsg(data.error || "تعذّر التحقق من المعاملة.", "err");
      return;
    }

    if (typeof data.realBalanceUsd === "number") {
      applyRemoteRealBalance(data.realBalanceUsd);
    } else {
      await syncWalletWithBackend(walletAddress);
    }
    spawnConfetti();
    window.showToastMsg(`تمت إضافة ${data.creditedAmount} USDT إلى رصيدك الفعلي!`, "ok");
  };

  window.submitWithdrawRequest = async function () {
    const walletAddress = (connectedWallet || window.state.walletAddress || "").toLowerCase();
    if (!walletAddress) {
      window.showToastMsg("اربط محفظتك أولاً.", "err");
      return;
    }

    const amtEl = document.getElementById("inWdAmt") || document.getElementById("inReqAmt");
    const toEl = document.getElementById("inWdTo") || document.getElementById("inWalletAcc");
    const amountUsd = Number(amtEl ? amtEl.value : 0);
    const destinationAddress = String((toEl && toEl.value) || walletAddress).trim();

    if (!Number.isFinite(amountUsd) || amountUsd < 1) {
      window.showToastMsg("أدخل مبلغ سحب صحيح (1$ فأكثر).", "err");
      return;
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(destinationAddress)) {
      window.showToastMsg("أدخل عنوان محفظة مستلمة صحيح (0x...).", "err");
      return;
    }
    if (!BACKEND_URL || BACKEND_URL.includes("YOUR-RENDER-SERVICE")) {
      window.showToastMsg("اضبط رابط سيرفر Node.js على Render أولاً.", "err");
      return;
    }

    const res = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/api/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        walletAddress,
        destinationAddress,
        amountUsd
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      window.showToastMsg(data.error || "فشل تنفيذ طلب السحب.", "err");
      return;
    }

    if (typeof data.realBalanceUsd === "number") {
      applyRemoteRealBalance(data.realBalanceUsd);
    } else {
      await syncWalletWithBackend(walletAddress);
    }
    window.showToastMsg(
      data.txHash ? `تم إرسال السحب! TxHash: ${shortAddr(data.txHash)}` : "تم تسجيل طلب السحب بنجاح.",
      "ok"
    );
  };

  function bindWalletBridgeEvents() {
    document.getElementById("btnConnectTop")?.addEventListener("click", () => window.connectSafeWallet());
    document.querySelectorAll(".w3-btn[data-wallet]").forEach((btn) => {
      btn.addEventListener("click", () => window.connectSafeWallet());
    });
    document.getElementById("btnSetupMetaMaskBsc")?.addEventListener("click", async () => {
      try {
        await window.ensureBscAndUsdtInMetaMask();
        await window.connectSafeWallet();
      } catch (err) {
        window.showToastMsg(err.message || "تعذر تفعيل شبكة BSC.", "err");
      }
    });
    document.getElementById("btnDisconnect")?.addEventListener("click", disconnectWallet);
    document.getElementById("btnRefreshChain")?.addEventListener("click", () => window.updateElectroBalances());
    document.getElementById("btnWithdrawChain")?.addEventListener("click", () => window.submitWithdrawRequest());
    document.getElementById("btnDirectWeb3Deposit")?.addEventListener("click", () => window.submitDepositTxHash());

    const depAddrEl = document.getElementById("depAddr");
    if (depAddrEl) depAddrEl.textContent = PLATFORM_TREASURY_ADDRESS;
    document.getElementById("btnCopyDep")?.addEventListener("click", () => {
      navigator.clipboard?.writeText(PLATFORM_TREASURY_ADDRESS);
      window.showToastMsg("تم نسخ عنوان خزينة اللعبة.", "ok");
    });

    if (window.ethereum) {
      window.ethereum.on?.("accountsChanged", async (accs) => {
        if (!accs || !accs.length) return disconnectWallet();
        connectedWallet = accs[0].toLowerCase();
        const net = browserProvider ? await browserProvider.getNetwork() : { chainId: BSC_CHAIN_ID_DEC };
        setChainUI({ connected: true, address: connectedWallet, chainId: Number(net.chainId) });
        await window.updateElectroBalances(connectedWallet);
      });
      window.ethereum.on?.("chainChanged", (hexChain) => {
        if (!connectedWallet) return;
        const dec = parseInt(hexChain, 16);
        setChainUI({ connected: true, address: connectedWallet, chainId: dec });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindNavigation();
    bindBalanceTransfer();
    bindCrypto();
    bindMining();
    bindWheel();
    bindMiniGames();
    bindBank();
    bindAdmin();
    bindWalletBridgeEvents();
    window.saveAndRender(false);

    if (window.ethereum && typeof window.ethers !== "undefined") {
      window.ethereum
        .request({ method: "eth_accounts" })
        .then(async (accs) => {
          if (accs && accs.length) {
            browserProvider = new ethers.BrowserProvider(window.ethereum);
            signer = await browserProvider.getSigner();
            connectedWallet = accs[0].toLowerCase();
            const net = await browserProvider.getNetwork();
            setChainUI({ connected: true, address: connectedWallet, chainId: Number(net.chainId) });
            await window.updateElectroBalances(connectedWallet);
          }
        })
        .catch(() => {});
    }
  });
})();
