(function () {
  "use strict";
  function fb() { return window._ET_FB; }
  function isAdmin() { var f = fb(); return f && f.auth.currentUser && f.auth.currentUser.email === f.ADM; }
  function cleanNum(v) {
    if (!v) return 0;
    return Number(String(v).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[^0-9.]/g, "")) || 0;
  }

  window._ET_UI = function () {
    var b = document.getElementById("btnAdmin"), m = document.getElementById("adminModal"), s = document.getElementById("sec-admin");
    if (b) b.style.display = isAdmin() ? "inline-flex" : "none";
    if (m) m.style.display = "none";
    if (!isAdmin() && s) s.classList.add("hidden");

    var bank = document.getElementById("sec-bank");
    if (bank) {
      var sel = bank.querySelectorAll("select").item(1);
      if (sel && !sel.dataset.iq) {
        sel.dataset.iq = "1";
        ["ماستر كارد الرافدين / كي كارد (QiCard)", "مصرف العراق الأول (FIB)", "فاست باي (FastPay)"].forEach(function (w) {
          var o = document.createElement("option"); o.value = w; o.textContent = "🇮🇶 " + w; sel.appendChild(o);
        });
      }
      if (!document.getElementById("playerReqHistory")) {
        var box = document.createElement("div"); box.id = "playerReqHistory"; box.className = "card"; box.style.marginTop = "14px";
        box.innerHTML = '<div class="card-h">🧾 سجل طلباتك السابقة</div><div id="playerReqList"><div class="empty">سجّل الدخول لعرض طلباتك.</div></div>';
        bank.appendChild(box);
      }
    }

    var slot = document.getElementById("googleSlot"); if (slot) slot.style.display = "none";
    var gBtn = document.getElementById("btnGoogleFallback");
    if (gBtn) { gBtn.style.display = "flex"; gBtn.onclick = function (e) { e.preventDefault(); e.stopImmediatePropagation(); window._ET_LOGIN().catch(function (err) { alert("خطأ: " + err.message); }); }; }
    var outBtn = document.getElementById("btnGoogleOut");
    if (outBtn) outBtn.onclick = function () { fb().auth.signOut().then(function () { localStorage.removeItem("et3_state_v2"); location.reload(); }); };
    if (b) {
      b.onclick = function (e) {
        e.preventDefault(); e.stopImmediatePropagation(); if (!isAdmin()) return;
        document.querySelectorAll(".sec").forEach(function (sec) { sec.classList.add("hidden"); });
        if (s) s.classList.remove("hidden"); window._ET_ADM_RENDER();
      };
    }
  };

  window._ET_ADM_RENDER = function () {
    var f = fb(); if (!f) return;
    var b = document.getElementById("btnAdmin"), reqs = f.pendingReqs;
    if (b && isAdmin()) { b.style.display = "inline-flex"; b.innerHTML = reqs.length ? '🔐 <span style="background:#ef4444;color:#fff;border-radius:99px;padding:1px 6px;font-size:11px">' + reqs.length + '</span>' : "🔐"; }
    var box = document.getElementById("boxAdmReqs"); if (!box || !isAdmin()) return;
    if (!reqs.length) { box.innerHTML = '<div class="empty">لا توجد طلبات معلقة.</div>'; return; }
    var html = "";
    reqs.forEach(function (it) {
      var r = it.data, isW = (r.type === "withdraw" || String(r.type).indexOf("سحب") > -1);
      html += '<div class="card" style="margin-bottom:8px;padding:10px;border:1px solid #38bdf8"><div><b>' + (isW ? "⚡ سحب" : "📥 إيداع") + '</b> | ' + r.method + ' | <b style="color:#34d399">' + r.amount + '$</b></div><div style="font-size:12px;color:#cbd5e1">اللاعب: ' + r.email + '</div><div style="font-size:12px;color:#fbbf24">المرجع/المحفظة: <code>' + r.ref + '</code></div><div style="margin-top:8px;display:flex;gap:8px"><button class="btn btn-s btn-sm" onclick="window._admAct(\'' + it.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isW + ',\'approved\')">✅ موافقة</button><button class="btn btn-d btn-sm" onclick="window._admAct(\'' + it.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isW + ',\'rejected\')">❌ رفض</button></div></div>';
    });
    if (box.innerHTML !== html) box.innerHTML = html;
  };

  window._ET_HISTORY = function (uid) {
    window._ET_UI(); var list = document.getElementById("playerReqList"); if (!list) return;
    fb().db.collection("requests").where("uid", "==", uid).onSnapshot(function (snap) {
      if (snap.empty) { list.innerHTML = '<div class="empty">لا توجد طلبات سابقة.</div>'; return; }
      var arr = []; snap.forEach(function (d) { arr.push(d.data()); }); arr.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      var html = "";
      arr.forEach(function (r) {
        var isW = (r.type === "withdraw" || String(r.type).indexOf("سحب") > -1);
        var st = r.status === "approved" ? '<span style="color:#34d399">✅ تم التحويل</span>' : (r.status === "rejected" ? '<span style="color:#f87171">❌ مرفوض</span>' : '<span style="color:#fbbf24">⏳ قيد المراجعة</span>');
        html += '<div style="padding:8px 0;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;font-size:12.5px"><div><b>' + (isW ? "⚡ سحب" : "📥 إيداع") + ' (' + r.amount + '$)</b> — ' + r.method + '<div style="font-size:11px;color:#94a3b8">' + r.ref + '</div></div><div>' + st + '</div></div>';
      });
      list.innerHTML = html;
    });
  };

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("#sec-bank button"); if (!btn) return;
    var txt = btn.textContent || ""; if (txt.indexOf("ربط") === -1 && txt.indexOf("إرسال الطلب") === -1) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var f = fb(), ready = f.auth.currentUser ? Promise.resolve(f.auth.currentUser) : window._ET_LOGIN();
    ready.then(function (user) {
      if (!user) return;
      if (txt.indexOf("ربط") > -1) {
        var w = prompt("أدخل عنوان محفظتك (USDT BEP20) أو رقم محفظتك العراقية:");
        if (!w || w.trim().length < 5) return;
        return f.db.collection("users").doc(user.uid).set({ wallet: w.trim(), updatedAt: Date.now() }, { merge: true }).then(function () { alert("✅ تم حفظ محفظتك: " + w.trim()); });
      }
      var bank = document.getElementById("sec-bank"), card = btn.closest(".card") || bank;
      var inps = card.querySelectorAll("input").length >= 2 ? card.querySelectorAll("input") : bank.querySelectorAll("input");
      var sels = card.querySelectorAll("select").length >= 2 ? card.querySelectorAll("select") : bank.querySelectorAll("select");
      var numInp = inps.item(inps.length - 2), refInp = inps.item(inps.length - 1);
      var typeVal = sels.item(0) ? sels.item(0).value : "deposit", methodVal = sels.item(1) ? sels.item(1).value : "USDT BEP20";
      var amt = numInp ? cleanNum(numInp.value) : 0, ref = refInp ? refInp.value.trim() : "";
      if (!(amt > 0)) return alert("⚠️ أدخل مبلغاً صحيحاً (مثل 10) في خانة المبلغ ($).");
      if (!ref) return alert("⚠️ أدخل عنوان محفظتك أو رقم المرجع.");
      var isW = (typeVal === "withdraw" || String(typeVal).indexOf("سحب") > -1);
      var ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}"), curReal = Number(ld.realBalanceUsd) || 0;
      if (isW && curReal < amt) return alert("⚠️ رصيدك الفعلي (" + curReal.toFixed(2) + "$) غير كافٍ.");
      btn.disabled = true;
      return f.db.collection("requests").add({ uid: user.uid, email: user.email || "", type: isW ? "withdraw" : "deposit", method: methodVal, amount: amt, ref: ref, status: "pending", createdAt: Date.now() }).then(function () {
        if (isW) { ld.realBalanceUsd = Math.max(0, curReal - amt); localStorage.setItem("et3_state_v2", JSON.stringify(ld)); if (document.getElementById("wReal")) document.getElementById("wReal").textContent = ld.realBalanceUsd.toFixed(2) + "$"; }
        alert("✅ تم إرسال طلبك بنجاح بقيمة " + amt + "$!");
        if (numInp) numInp.value = ""; if (refInp) refInp.value = ""; btn.disabled = false;
      }).catch(function (err) { alert("❌ خطأ: " + err.message); btn.disabled = false; });
    }).catch(function (err) { alert("⚠️ تعذّر الدخول: " + err.message); btn.disabled = false; });
  }, true);

  window._admAct = function (id, uid, amt, isW, st) {
    var f = fb();
    f.db.collection("requests").doc(id).update({ status: st }).then(function () {
      if ((st === "approved" && !isW) || (st === "rejected" && isW)) f.db.collection("users").doc(uid).update({ real: firebase.firestore.FieldValue.increment(Number(amt)) });
    });
  };

  window.addEventListener("load", window._ET_UI);
  setInterval(function () { window._ET_UI(); window._ET_ADM_RENDER(); }, 1500);
})();
