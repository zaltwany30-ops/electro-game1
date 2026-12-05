/* ══════════════════════════════════════════════════════════════
   إضافات النسخة الواحدة:
   1) تحقّق حقيقي من إيداع USDT-BEP20 على البلوكتشين (بدون خادم)
   2) لوحة إعدادات داخل الواجهة
   3) تحديث تلقائي لأرصدة السلسلة
   ══════════════════════════════════════════════════════════════ */

var TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
var RPC_HOSTS = (function () {
  var out = [], add = function (u) { if (u && out.indexOf(u) < 0) out.push(u); };
  add(CFG.RPC);
  add("https://bsc-dataseed.binance.org");
  add("https://bsc-dataseed1.defibit.io");
  add("https://bsc-dataseed1.ninicoin.io");
  add("https://rpc.ankr.com/bsc");
  return out;
})();

/* JSON-RPC مع تبديل تلقائي بين عدة عُقد عند الفشل */
function rpc(method, params) {
  var i = 0;
  return new Promise(function (resolve, reject) {
    (function next() {
      if (i >= RPC_HOSTS.length) return reject(new Error("تعذّر الوصول إلى شبكة BSC"));
      var host = RPC_HOSTS[i++];
      fetch(host, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params || [] })
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || j.error) throw new Error((j && j.error && j.error.message) || "rpc");
          resolve(j.result);
        })
        .catch(function () { next(); });
    })();
  });
}

function padAddr(a) { return a.toLowerCase().replace(/^0x/, "").padStart(64, "0"); }

/* يقرأ المعاملة ويتحقق من: النجاح + العقد الصحيح + المستلم الصحيح + المبلغ */
async function verifyDeposit(hash) {
  hash = (hash || "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("صيغة TxHash غير صحيحة (تبدأ بـ 0x وطولها 66 حرفاً)");

  var dep = (CFG.DEPOSIT_ADDRESS || "").toLowerCase();
  if (!/^0x[0-9a-f]{40}$/.test(dep) || /^0x0{40}$/.test(dep))
    throw new Error("لم يتم ضبط عنوان محفظة الاستلام — اضغط ⚙️ الإعدادات");

  S.usedTx = S.usedTx || [];
  if (S.usedTx.indexOf(hash.toLowerCase()) >= 0) throw new Error("هذه المعاملة تم اعتمادها مسبقاً ✔");

  var rc = await rpc("eth_getTransactionReceipt", [hash]);
  if (!rc) throw new Error("المعاملة غير مؤكدة بعد — انتظر 15 ثانية ثم أعد المحاولة");
  if (rc.status !== "0x1") throw new Error("المعاملة فشلت على الشبكة (status = 0)");

  var total = BigInt(0), hits = 0;
  (rc.logs || []).forEach(function (l) {
    if (!l.address || l.address.toLowerCase() !== String(CFG.USDT_BEP20).toLowerCase()) return;
    if (!l.topics || !l.topics[0] || l.topics[0].toLowerCase() !== TRANSFER_TOPIC) return;
    if (!l.topics[2] || l.topics[2].toLowerCase().slice(-40) !== dep.slice(2)) return;
    total += BigInt(l.data);
    hits++;
  });
  if (!hits) throw new Error("لا يوجد تحويل USDT إلى عنوان المنصة داخل هذه المعاملة");

  var usd = Number(total) / 1e18;
  if (!(usd > 0)) throw new Error("المبلغ المحوَّل صفر");

  return { usd: usd, from: rc.from, block: parseInt(rc.blockNumber, 16), logs: hits };
}

function creditDeposit(hash, info) {
  S.usedTx = S.usedTx || [];
  S.usedTx.unshift(hash.toLowerCase());
  if (S.usedTx.length > 300) S.usedTx.length = 300;
  S.realBalanceUsd = r2((S.realBalanceUsd || 0) + info.usd);
  S.requests.unshift({
    type: "deposit", method: "USDT_BEP20", amount: r2(info.usd), ref: hash,
    status: "verified", ts: Date.now(),
    who: S.user ? (S.user.email || S.user.name) : "زائر",
    from: info.from, block: info.block
  });
  save();
  renderAll();
}

/* ── واجهة التحقق ── */
var txBusy = false;
function setTxStatus(txt, color) {
  var el = $("txStatus");
  if (el) { el.innerHTML = txt; el.style.color = color || "var(--dim)"; }
}
if ($("btnVerifyTx")) {
  $("btnVerifyTx").onclick = async function () {
    if (txBusy) return;
    var hash = ($("inTx").value || "").trim();
    txBusy = true;
    this.disabled = true;
    setTxStatus("⏳ جارٍ التحقق من البلوكتشين...", "var(--cyan)");
    try {
      var info = await verifyDeposit(hash);
      creditDeposit(hash, info);
      setTxStatus(
        "✅ تم التحقق على السلسلة<br/>المبلغ: <b>" + num(info.usd, 4) + " USDT</b><br/>" +
        "البلوك: " + info.block + " • تحويلات: " + info.logs +
        '<br/><a href="' + CFG.EXPLORER + "/tx/" + hash + '" target="_blank" rel="noopener" style="color:var(--cyan)">عرض على BscScan ↗</a>',
        "var(--green)"
      );
      toast("💎 تم إيداع " + num(info.usd, 2) + "$ في رصيدك الحقيقي", "ok");
      confetti(110); sWin(); beep(1180, .2);
      $("inTx").value = "";
    } catch (e) {
      setTxStatus("❌ " + (e && e.message ? e.message : "فشل التحقق"), "var(--red)");
      beep(180, .18, "sawtooth");
    } finally {
      txBusy = false;
      this.disabled = false;
    }
  };
  $("inTx").addEventListener("keydown", function (e) {
    if (e.key === "Enter") $("btnVerifyTx").click();
  });
}

/* ── لوحة الإعدادات ── */
function openCfg() {
  $("cfgGoogle").value = CFG.GOOGLE_CLIENT_ID.indexOf("YOUR_") === 0 ? "" : CFG.GOOGLE_CLIENT_ID;
  $("cfgDeposit").value = /^0x0{40}$/.test(String(CFG.DEPOSIT_ADDRESS).toLowerCase()) ? "" : CFG.DEPOSIT_ADDRESS;
  $("cfgAdmin").value = CFG.ADMIN_PASS || "";
  $("cfgRpc").value = CFG.RPC || "";
  if ($("cfgApi")) $("cfgApi").value = CFG.API_BASE || "";
  $("cfgModal").classList.remove("hidden");
}
if ($("btnCfg")) $("btnCfg").onclick = openCfg;
if ($("btnCfgCancel")) $("btnCfgCancel").onclick = function () { $("cfgModal").classList.add("hidden"); };
if ($("btnCfgSave")) $("btnCfgSave").onclick = function () {
  var o = {};
  var g = $("cfgGoogle").value.trim(), d = $("cfgDeposit").value.trim();
  var a = $("cfgAdmin").value.trim(), r = $("cfgRpc").value.trim();
  if (g) {
    if (!/\.apps\.googleusercontent\.com$/.test(g)) return toast("Google Client ID غير صالح", "err");
    o.GOOGLE_CLIENT_ID = g;
  }
  if (d) {
    if (!/^0x[a-fA-F0-9]{40}$/.test(d)) return toast("عنوان المحفظة غير صالح", "err");
    o.DEPOSIT_ADDRESS = d;
  }
  if (a) o.ADMIN_PASS = a;
  if (r) o.RPC = r;
  if (api) {
    if (!/^https?:\/\/[^\s]+$/.test(api)) return toast("عنوان الخادم يجب أن يبدأ بـ https://", "err");
    o.API_BASE = api.replace(/\/+$/, "");
  } else {
    o.API_BASE = "";
  }
  try { localStorage.setItem("et3_cfg", JSON.stringify(o)); } catch (e) {}
  toast("💾 تم الحفظ — إعادة تحميل...", "ok");
  setTimeout(function () { location.reload(); }, 600);
};

/* ── تحديث تلقائي لأرصدة السلسلة كل 45 ثانية ── */
setInterval(function () {
  if (W && W.provider && W.address && W.chainId === 56) {
    try { readChainBalances(); } catch (e) {}
  }
}, 45000);

/* ── تنبيه أول مرة إذا لم يُضبط عنوان الإيداع ── */
if (/^0x0{40}$/.test(String(CFG.DEPOSIT_ADDRESS).toLowerCase())) {
  setTimeout(function () {
    toast("⚙️ اضبط عنوان محفظتك من زر الإعدادات لتفعيل الإيداع", "");
  }, 2200);
}
