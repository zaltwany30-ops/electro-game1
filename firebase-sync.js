(function () {
  "use strict";
  var firebaseConfig = {
    apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
    authDomain: "electrotycoon-5a3ab" + ".firebaseapp.com",
    projectId: "electrotycoon-5a3ab"
  };
  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  var auth = firebase.auth(), db = firebase.firestore(), ADMIN_EMAIL = "zaltwany30@gmail.com";
  var pendingReqs = [], lastCount = 0;

  function parseCleanNumber(val) {
    if (!val) return 0;
    var s = String(val).replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).replace(/[^0-9.]/g, "");
    return Number(s) || 0;
  }

  if (window.CLOUD) {
    window.CLOUD.enabled = function () { return true; };
    window.CLOUD.badge = function () {};
    window.CLOUD.me = function () { return Promise.resolve(); };
    window.CLOUD.syncChips = function () {
      var u = auth.currentUser;
      if (!u) return Promise.resolve();
      var st = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      return db.collection("users").doc(u.uid).set({ balance: Math.max(0, Number(st.chips) || 0), updatedAt: Date.now() }, { merge: true }).catch(function () {});
    };
  }

  function loginWithFirebase() {
    var provider = new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(provider).then(function (r) { return r.user; }).catch(function (err) {
      if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) return auth.signInWithRedirect(provider);
      throw err;
    });
  }

  function setupAuthButtons() {
    var slot = document.getElementById("googleSlot");
    if (slot) slot.style.display = "none";
    var gBtn = document.getElementById("btnGoogleFallback");
    if (gBtn) {
      gBtn.style.display = "flex";
      gBtn.onclick = function (e) { e.preventDefault(); e.stopImmediatePropagation(); loginWithFirebase().catch(function (err) { alert("خطأ: " + err.message); }); };
    }
    var outBtn = document.getElementById("btnGoogleOut");
    if (outBtn) outBtn.onclick = function () { auth.signOut().then(function () { localStorage.removeItem("et3_state_v2"); location.reload(); }); };
  }

  window.addEventListener("load", setupAuthButtons);
  setTimeout(setupAuthButtons, 1000);

  function renderAdminBox() {
    var admBtn = document.getElementById("btnAdmin");
    if (admBtn) admBtn.innerHTML = pendingReqs.length ? '🔐 <span style="background:#ef4444;color:#fff;border-radius:99px;padding:1px 6px;font-size:11px">' + pendingReqs.length + '</span>' : "🔐";
    var box = document.getElementById("boxAdmReqs");
    if (!box) return;
    if (!auth.currentUser || auth.currentUser.email !== ADMIN_EMAIL) {
      box.innerHTML = '<div class="empty">سجّل الدخول بحساب الإدارة (' + ADMIN_EMAIL + ') من تبويب المحفظة لعرض الطلبات السحابية.</div>';
      return;
    }
    if (!pendingReqs.length) {
      box.innerHTML = '<div class="empty">لا توجد طلبات معلقة حالياً.</div>';
      return;
    }
    var html = "";
    pendingReqs.forEach(function (item) {
      var r = item.data, isW = (r.type === "withdraw" || String(r.type).indexOf("سحب") > -1);
      html += '<div class="card" style="margin-bottom:8px;padding:10px;border:1px solid #38bdf8"><div><b>' + (isW ? "⚡ طلب سحب" : "📥 طلب إيداع") + '</b> | ' + r.method + ' | <b style="color:#34d399">' + r.amount + '$</b></div><div style="font-size:12px;color:#cbd5e1;margin-top:4px">اللاعب: ' + r.email + '</div><div style="font-size:12px;color:#fbbf24;margin-top:2px">المحفظة/المرجع: <code>' + r.ref + '</code></div><div style="margin-top:8px;display:flex;gap:8px"><button class="btn btn-s btn-sm" onclick="window._admAct(\'' + item.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isW + ',\'approved\')">✅ تم التحويل (موافقة)</button><button class="btn btn-d btn-sm" onclick="window._admAct(\'' + item.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isW + ',\'rejected\')">❌ رفض</button></div></div>';
    });
    if (box.innerHTML !== html) box.innerHTML = html;
  }

  setInterval(renderAdminBox, 1500);

  auth.onAuthStateChanged(function (user) {
    if (!user) return;
    var uBox = document.getElementById("googleUserBox");
    if (uBox) uBox.classList.remove("hidden");
    if (document.getElementById("gName")) document.getElementById("gName").textContent = user.displayName || "لاعب";
    if (document.getElementById("gEmail")) document.getElementById("gEmail").textContent = user.email || "";
    if (document.getElementById("gAvatar") && user.photoURL) document.getElementById("gAvatar").src = user.photoURL;

    var userRef = db.collection("users").doc(user.uid);
    userRef.get().then(function (doc) {
      var localData = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      if (!doc.exists) {
        userRef.set({ email: user.email || "", name: user.displayName || "", balance: Math.min(5000, Math.max(0, Number(localData.chips) || 10)), real: 0, wallet: localData.wallet || "", updatedAt: Date.now() });
      } else {
        var d = doc.data();
        if (typeof d.real === "number") localData.realBalanceUsd = d.real;
        if (typeof d.balance === "number") localData.chips = d.balance;
        localStorage.setItem("et3_state_v2", JSON.stringify(localData));
        if (document.getElementById("wReal")) document.getElementById("wReal").textContent = (Number(localData.realBalanceUsd) || 0).toFixed(2) + "$";
        if (document.getElementById("wChips")) document.getElementById("wChips").textContent = (Number(localData.chips) || 0).toFixed(2) + "$";
      }
    });

    if (user.email === ADMIN_EMAIL) {
      db.collection("requests").where("status", "==", "pending").onSnapshot(function (snap) {
        pendingReqs = [];
        snap.forEach(function (doc) { pendingReqs.push({ id: doc.id, data: doc.data() }); });
        if (pendingReqs.length > lastCount) {
          var t = document.getElementById("toast");
          if (t) { t.textContent = "🔔 وصل طلب سحب/إيداع جديد (" + pendingReqs.length + ")"; t.className = "show ok"; }
        }
        lastCount = pendingReqs.length;
        renderAdminBox();
      });
    }
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("#sec-bank button");
    if (!btn) return;
    var txt = btn.textContent || "";
    if (txt.indexOf("ربط") === -1 && txt.indexOf("إرسال الطلب") === -1) return;
    e.preventDefault(); e.stopImmediatePropagation();

    var readyUser = auth.currentUser ? Promise.resolve(auth.currentUser) : loginWithFirebase();
    readyUser.then(function (user) {
      if (!user) return;
      if (txt.indexOf("ربط") > -1) {
        var cardW = btn.closest(".card") || document.getElementById("sec-bank");
        var existingInp = cardW.querySelector("input");
        var wAddr = (existingInp && existingInp.value.trim()) ? existingInp.value.trim() : prompt("أدخل عنوان محفظتك (USDT BEP20) أو رقم محفظتك المحلية:");
        if (!wAddr || wAddr.trim().length < 5) return;
        return db.collection("users").doc(user.uid).set({ wallet: wAddr.trim(), updatedAt: Date.now() }, { merge: true }).then(function () { alert("✅ تم حفظ محفظتك: " + wAddr.trim()); });
      }

      var bankSec = document.getElementById("sec-bank"), card = btn.closest(".card") || bankSec;
      var cardInputs = Array.prototype.slice.call(card.querySelectorAll("input")), allBankInputs = Array.prototype.slice.call(bankSec.querySelectorAll("input"));
      var numInput = cardInputs.length >= 2 ? cardInputs[0] : allBankInputs[allBankInputs.length - 2];
      var refInput = cardInputs.length >= 2 ? cardInputs[1] : allBankInputs[allBankInputs.length - 1];
      var selects = card.querySelectorAll("select").length ? card.querySelectorAll("select") : bankSec.querySelectorAll("select");

      var typeVal = selects[0] ? selects[0].value : "deposit", methodVal = selects[1] ? selects[1].value : "USDT BEP20";
      var amountVal = numInput ? parseCleanNumber(numInput.value) : 0, refOrWallet = refInput ? refInput.value.trim() : "";

      if (!(amountVal > 0)) return alert("⚠️ أدخل مبلغاً صحيحاً (مثل 10) في خانة المبلغ ($).");
      if (!refOrWallet) return alert("⚠️ أدخل عنوان محفظتك أو رقم المرجع في الخانة الأخيرة.");

      var isWithdraw = (typeVal === "withdraw" || String(typeVal).indexOf("سحب") > -1);
      var localData = JSON.parse(localStorage.getItem("et3_state_v2") || "{}"), currentReal = Number(localData.realBalanceUsd) || 0;
      if (isWithdraw && currentReal < amountVal) return alert("⚠️ رصيدك الفعلي (" + currentReal.toFixed(2) + "$) غير كافٍ.");

      btn.disabled = true;
      return db.collection("requests").add({ uid: user.uid, email: user.email || "", type: isWithdraw ? "withdraw" : "deposit", method: methodVal, amount: amountVal, ref: refOrWallet, status: "pending", createdAt: Date.now() }).then(function () {
        if (isWithdraw) {
          localData.realBalanceUsd = Math.max(0, currentReal - amountVal);
          localStorage.setItem("et3_state_v2", JSON.stringify(localData));
          if (document.getElementById("wReal")) document.getElementById("wReal").textContent = localData.realBalanceUsd.toFixed(2) + "$";
        }
        alert("✅ تم إرسال طلبك بنجاح بقيمة " + amountVal + "$!");
        if (numInput) numInput.value = ""; if (refInput) refInput.value = "";
        btn.disabled = false;
      }).catch(function (err) { alert("❌ خطأ: " + err.message); btn.disabled = false; });
    }).catch(function (err) { alert("⚠️ تعذّر الدخول: " + err.message); btn.disabled = false; });
  }, true);

  window._admAct = function (reqId, uid, amount, isW, st) {
    db.collection("requests").doc(reqId).update({ status: st }).then(function () {
      if ((st === "approved" && !isW) || (st === "rejected" && isW)) db.collection("users").doc(uid).update({ real: firebase.firestore.FieldValue.increment(Number(amount)) });
    });
  };
})();
