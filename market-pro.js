(function () {
  "use strict";

  const COUNTRY_PRESETS = [
    { code: "IQ", label: "🇮🇶 العراق — دينار عراقي (IQD)", currency: "IQD" },
    { code: "SA", label: "🇸🇦 السعودية — ريال سعودي (SAR)", currency: "SAR" },
    { code: "AE", label: "🇦🇪 الإمارات — درهم إماراتي (AED)", currency: "AED" },
    { code: "EG", label: "🇪🇬 مصر — جنيه مصري (EGP)", currency: "EGP" },
    { code: "KW", label: "🇰🇼 الكويت — دينار كويتي (KWD)", currency: "KWD" },
    { code: "JO", label: "🇯🇴 الأردن — دينار أردني (JOD)", currency: "JOD" },
    { code: "TR", label: "🇹🇷 تركيا — ليرة تركية (TRY)", currency: "TRY" },
    { code: "DE", label: "🇪🇺 منطقة اليورو — يورو (EUR)", currency: "EUR" },
    { code: "GB", label: "🇬🇧 بريطانيا — جنيه إسترليني (GBP)", currency: "GBP" }
  ];

  const CRYPTO_ASSETS = [
    { code: "USDT", name: "تيثر (USDT)" },
    { code: "BTC",  name: "بيتكوين (BTC)" },
    { code: "ETH",  name: "إيثيريوم (ETH)" },
    { code: "SOL",  name: "سولانا (SOL)" },
    { code: "BNB",  name: "بينانس كوين (BNB)" },
    { code: "XRP",  name: "ريبل (XRP)" },
    { code: "DOGE", name: "دوجكوين (DOGE)" },
    { code: "TON",  name: "تونكوين (TON)" }
  ];

  let marketState = {
    usdPerUnit: {
      USDT: 1, BTC: 95000, ETH: 3200, SOL: 210, BNB: 650,
      XRP: 2.2, DOGE: 0.38, TON: 5.8,
      IQD: 1 / 1310, SAR: 1 / 3.75, AED: 1 / 3.6725, EGP: 1 / 50.5,
      KWD: 3.25, JOD: 1 / 0.709, TRY: 1 / 35.0, EUR: 1.08, GBP: 1.27
    },
    unitsPerUsd: {
      USDT: 1, IQD: 1310, SAR: 3.75, AED: 3.6725, EGP: 50.5,
      KWD: 0.3077, JOD: 0.709, TRY: 35.0, EUR: 0.9259, GBP: 0.7874
    },
    feeRate: 0.02,
    portfolio: {},
    avgBuyUsd: {}
  };

  function toast(msg) {
    if (typeof window.showToastMsg === "function") {
      window.showToastMsg(msg);
    } else {
      alert(msg);
    }
  }

  function populateCryptoSelects() {
    const selBuy = document.getElementById("selBuyAsset");
    const selFrom = document.getElementById("selFrom");

    if (selBuy) {
      const existing = new Set(Array.from(selBuy.options).map((o) => o.value));
      CRYPTO_ASSETS.forEach((a) => {
        if (!existing.has(a.code)) {
          const opt = document.createElement("option");
          opt.value = a.code;
          opt.textContent = `${a.code} — ${a.name}`;
          selBuy.appendChild(opt);
        }
      });
    }

    if (selFrom) {
      const existingFrom = new Set(Array.from(selFrom.options).map((o) => o.value));
      CRYPTO_ASSETS.forEach((a) => {
        if (!existingFrom.has(a.code)) {
          const opt = document.createElement("option");
          opt.value = a.code;
          opt.textContent = `${a.code} — ${a.name}`;
          selFrom.appendChild(opt);
        }
      });
    }
  }

  function syncRealAndPortfolio(realBalanceUsd, portfolio) {
    if (typeof realBalanceUsd === "number" && Number.isFinite(realBalanceUsd)) {
      const cleanReal = Number(realBalanceUsd);
      try {
        const ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
        ld.realBalanceUsd = cleanReal;
        ld.real = cleanReal;
        if (portfolio) ld.spotPortfolio = portfolio;
        localStorage.setItem("et3_state_v2", JSON.stringify(ld));
      } catch (_) {}
      if (window.state) {
        window.state.realBalanceUsd = cleanReal;
        if (portfolio) window.state.spotPortfolio = portfolio;
      }
      if (document.getElementById("wReal")) {
        document.getElementById("wReal").textContent = cleanReal.toFixed(2) + "$";
      }
      if (document.getElementById("hReal")) {
        document.getElementById("hReal").textContent = cleanReal.toFixed(2) + "$";
      }
    }
    if (portfolio) {
      marketState.portfolio = Object.assign({}, portfolio);
      renderPortfolioBox();
      renderLiveCryptoTicker();
    }
  }

  function renderLiveCryptoTicker() {
    const cryptoSec = document.getElementById("sec-crypto");
    if (!cryptoSec) return;

    let tickerBox = document.getElementById("liveCryptoTickerBox");
    if (!tickerBox) {
      tickerBox = document.createElement("div");
      tickerBox.id = "liveCryptoTickerBox";
      tickerBox.className = "card";
      tickerBox.style.marginTop = "14px";
      const firstRow = cryptoSec.querySelector(".g2");
      if (firstRow) {
        cryptoSec.insertBefore(tickerBox, firstRow);
      } else {
        cryptoSec.appendChild(tickerBox);
      }
    }

    const cardsHtml = CRYPTO_ASSETS.map((a) => {
      const price = Number(marketState.usdPerUnit[a.code] || 0);
      const qty = Number(marketState.portfolio[a.code] || 0);
      const valUsd = qty * price;
      const avgPrice = Number(marketState.avgBuyUsd[a.code] || 0);
      const pnlUsd = avgPrice > 0 && qty > 0 ? (price - avgPrice) * qty : 0;
      const pnlColor = pnlUsd >= 0 ? "#6ee7b7" : "#fca5a5";
      const pnlSign = pnlUsd >= 0 ? "+" : "";

      return `
        <div style="padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.03);min-width:140px;flex:1 1 150px;">
          <div style="font-weight:900;font-size:13px;">${a.code} <small style="opacity:0.75;">${a.name.split(" ")[0]}</small></div>
          <div style="font-family:Rajdhani,monospace;font-size:16px;font-weight:700;margin-top:4px;">$${price.toLocaleString("en-US", { maximumFractionDigits: 4 })}</div>
          <div style="font-size:11px;opacity:0.85;margin-top:2px;">رصيدك: ${qty.toLocaleString("en-US", { maximumFractionDigits: 6 })} (${valUsd.toFixed(2)}$)</div>
          ${avgPrice > 0 && qty > 0 ? `<div style="font-size:11px;color:${pnlColor};margin-top:2px;">ربح/خسارة: ${pnlSign}${pnlUsd.toFixed(2)}$</div>` : ""}
        </div>
      `;
    }).join("");

    tickerBox.innerHTML = `
      <div class="card-h">📊 أسعار السوق الرقمية المباشرة وأرباح مراكزك</div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;">${cardsHtml}</div>
    `;
  }

  function renderPortfolioBox() {
    const vaultEl = document.getElementById("lblVault");
    if (!vaultEl) return;
    const entries = Object.entries(marketState.portfolio || {}).filter(([, qty]) => Number(qty) > 0);
    if (!entries.length) {
      vaultEl.innerHTML = "لا توجد أرصدة عملات في محفظتك الفورية حالياً.";
      return;
    }
    vaultEl.innerHTML = entries.map(([code, qty]) => {
      const unitUsd = marketState.usdPerUnit[code] || 0;
      const estUsd = Number(qty) * unitUsd;
      return `<span style="display:inline-block;margin:2px 6px;padding:4px 10px;border-radius:8px;background:rgba(255,255,255,0.06);"><b>${code}</b>: ${Number(qty).toLocaleString("en-US", { maximumFractionDigits: 6 })} <small>(≈ ${estUsd.toFixed(2)}$)</small></span>`;
    }).join("");
  }

  function injectCountryConverterUi() {
    const cryptoSec = document.getElementById("sec-crypto");
    if (!cryptoSec || document.getElementById("countryConverterCard")) return;

    const card = document.createElement("div");
    card.id = "countryConverterCard";
    card.className = "card";
    card.style.marginTop = "14px";
    card.innerHTML = `
      <div class="card-h">🌍 محول العملات حسب الدولة وحقل أسعار التحويل</div>
      <div class="g3">
        <div>
          <label class="lbl">الدولة / العملة المحلية</label>
          <select id="selCountryCode">
            ${COUNTRY_PRESETS.map((c) => `<option value="${c.code}" data-cur="${c.currency}">${c.label}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="lbl">المبلغ بالدولار (USD)</label>
          <input id="inConvUsd" type="number" min="0.01" step="0.01" value="100"/>
        </div>
        <div>
          <label class="lbl">سعر التحويل المباشر (لكل 1 USD)</label>
          <input id="inConvRateDisplay" type="text" readonly style="font-family:Rajdhani,monospace;font-weight:700;"/>
        </div>
      </div>
      <div id="convResultBox" class="tmr idle" style="margin-top:10px">—</div>
    `;

    const vaultCard = cryptoSec.querySelector("#lblVault")?.closest(".card");
    if (vaultCard) {
      cryptoSec.insertBefore(card, vaultCard);
    } else {
      cryptoSec.appendChild(card);
    }

    const selCountry = document.getElementById("selCountryCode");
    const inUsd = document.getElementById("inConvUsd");
    const rateInp = document.getElementById("inConvRateDisplay");
    const outBox = document.getElementById("convResultBox");

    function updateConverter() {
      const opt = selCountry.options[selCountry.selectedIndex];
      const cur = opt ? opt.getAttribute("data-cur") : "IQD";
      const usdVal = Math.max(0, Number(inUsd.value) || 0);
      const rate = marketState.unitsPerUsd[cur] || (marketState.usdPerUnit[cur] ? 1 / marketState.usdPerUnit[cur] : 1);
      const converted = usdVal * rate;
      const decimals = cur === "IQD" ? 0 : 2;
      rateInp.value = `1 USD = ${rate.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${cur}`;
      outBox.textContent = `${usdVal.toFixed(2)} USD = ${converted.toLocaleString("en-US", { maximumFractionDigits: decimals })} ${cur}`;
    }

    selCountry.addEventListener("change", updateConverter);
    inUsd.addEventListener("input", updateConverter);
    updateConverter();
  }

  function updateBuySellPreviews() {
    const spendUsd = Math.max(0, Number(document.getElementById("inBuyUsd")?.value) || 0);
    const buyAsset = String(document.getElementById("selBuyAsset")?.value || "USDT").toUpperCase();
    const buyPrice = Number(marketState.usdPerUnit[buyAsset] || 1);
    const feeRate = Number(marketState.feeRate || 0.02);
    const netSpend = spendUsd * (1 - feeRate);
    const estQty = buyPrice > 0 ? netSpend / buyPrice : 0;

    const preBuy = document.getElementById("previewBuy");
    if (preBuy && spendUsd > 0) {
      preBuy.textContent = `تحصل تقريباً على ${estQty.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${buyAsset} (السعر $${buyPrice.toLocaleString("en-US")} • عمولة ${(feeRate * 100).toFixed(1)}%)`;
    }

    const sellQty = Math.max(0, Number(document.getElementById("inSellQty")?.value) || 0);
    const sellAsset = String(document.getElementById("selFrom")?.value || "USDT").toUpperCase();
    const sellPrice = Number(marketState.usdPerUnit[sellAsset] || 1);
    const grossUsd = sellQty * sellPrice;
    const netUsd = grossUsd * (1 - feeRate);

    const preSell = document.getElementById("previewSell");
    if (preSell && sellQty > 0) {
      preSell.textContent = `العائد الصافي المتوقع: ${netUsd.toFixed(2)}$ (الإجمالي ${grossUsd.toFixed(2)}$ بعد عمولة ${(feeRate * 100).toFixed(1)}%)`;
    }
  }

  async function refreshMarketRatesFromServer() {
    try {
      if (!window.firebase || !firebase.apps || !firebase.apps.length) return;
      const fn = firebase.app().functions("europe-west1").httpsCallable("getSpotRates");
      const res = await fn({});
      if (res && res.data) {
        if (res.data.usdPerUnit) marketState.usdPerUnit = Object.assign(marketState.usdPerUnit, res.data.usdPerUnit);
        if (res.data.unitsPerUsd) marketState.unitsPerUsd = Object.assign(marketState.unitsPerUsd, res.data.unitsPerUsd);
        if (typeof res.data.feeRate === "number") marketState.feeRate = res.data.feeRate;

        const lblRates = document.getElementById("lblRates");
        if (lblRates) {
          lblRates.textContent =
            `BTC: $${Number(marketState.usdPerUnit.BTC).toLocaleString("en-US")} • ` +
            `ETH: $${Number(marketState.usdPerUnit.ETH).toLocaleString("en-US")} • ` +
            `BNB: $${Number(marketState.usdPerUnit.BNB).toLocaleString("en-US")} • ` +
            `SOL: $${Number(marketState.usdPerUnit.SOL).toLocaleString("en-US")}`;
        }
        const badge = document.getElementById("badgeFeed");
        if (badge) {
          badge.textContent = "🟢 أسعار حية مؤمنة";
          badge.className = "badge live";
        }
        renderLiveCryptoTicker();
        updateBuySellPreviews();
        const selCountry = document.getElementById("selCountryCode");
        if (selCountry) selCountry.dispatchEvent(new Event("change"));
      }
    } catch (_) {}
  }

  function bindSpotBuyAndSell() {
    const btnBuy = document.getElementById("btnBuy");
    const btnSell = document.getElementById("btnSell");

    ["inBuyUsd", "selBuyAsset", "inSellQty", "selFrom"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", updateBuySellPreviews);
        el.addEventListener("change", updateBuySellPreviews);
      }
    });

    if (btnBuy && !btnBuy.dataset.proBound) {
      btnBuy.dataset.proBound = "1";
      btnBuy.addEventListener("click", async function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

        const spendUsd = Number(document.getElementById("inBuyUsd")?.value || 0);
        const asset = String(document.getElementById("selBuyAsset")?.value || "USDT").toUpperCase();
        if (!Number.isFinite(spendUsd) || spendUsd < 1) {
          return toast("الحد الأدنى للشراء هو 1$ من الرصيد الفعلي.");
        }
        try {
          const fn = firebase.app().functions("europe-west1").httpsCallable("executeSpotBuy");
          const res = await fn({ asset, spendUsd });
          if (res && res.data && res.data.ok) {
            if (res.data.unitPriceUsd && res.data.boughtQty) {
              marketState.avgBuyUsd[asset] = Number(res.data.unitPriceUsd);
            }
            syncRealAndPortfolio(Number(res.data.realBalanceUsd), res.data.spotPortfolio);
            toast(`✅ تم شراء ${res.data.boughtQty} ${asset} (العمولة: ${Number(res.data.feeUsd || 0).toFixed(2)}$)`);
          }
        } catch (err) {
          toast("❌ " + (err && err.message ? err.message : "تعذر تنفيذ الشراء"));
        }
      }, true);
    }

    if (btnSell && !btnSell.dataset.proBound) {
      btnSell.dataset.proBound = "1";
      btnSell.addEventListener("click", async function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();

        const sellQty = Number(document.getElementById("inSellQty")?.value || 0);
        const asset = String(document.getElementById("selFrom")?.value || "USDT").toUpperCase();
        if (!Number.isFinite(sellQty) || sellQty <= 0) {
          return toast("أدخل كمية صحيحة للبيع.");
        }
        try {
          const fn = firebase.app().functions("europe-west1").httpsCallable("executeSpotSell");
          const res = await fn({ asset, sellQty });
          if (res && res.data && res.data.ok) {
            syncRealAndPortfolio(Number(res.data.realBalanceUsd), res.data.spotPortfolio);
            toast(`✅ تم بيع ${res.data.soldQty} ${asset} وإضافة ${Number(res.data.creditedUsd || 0).toFixed(2)}$ للرصيد الفعلي`);
          }
        } catch (err) {
          toast("❌ " + (err && err.message ? err.message : "تعذر تنفيذ البيع"));
        }
      }, true);
    }
  }

  function bindUserPortfolioWatcher() {
    if (!window.firebase || !firebase.apps || !firebase.apps.length) return;
    firebase.auth().onAuthStateChanged(function (user) {
      if (!user) return;
      firebase.firestore().collection("users").doc(user.uid).onSnapshot(function (snap) {
        if (!snap || !snap.exists) return;
        const d = snap.data() || {};
        const realVal = typeof d.realBalanceUsd === "number" ? d.realBalanceUsd : (typeof d.real === "number" ? d.real : null);
        syncRealAndPortfolio(realVal, d.spotPortfolio);
      });
    });
  }

  function init() {
    populateCryptoSelects();
    injectCountryConverterUi();
    renderLiveCryptoTicker();
    updateBuySellPreviews();
    bindSpotBuyAndSell();
    bindUserPortfolioWatcher();
    refreshMarketRatesFromServer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
