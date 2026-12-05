(function () {
  "use strict";

  var firebaseConfig = {
    apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
    authDomain: "electrotycoon-5a3ab" + ".firebaseapp.com",
    projectId: "electrotycoon-5a3ab"
  };

  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  var auth = firebase.auth();
  var db = firebase.firestore();
  var ADMIN_EMAIL = "zaltwany30@gmail.com";

  if (window.CLOUD) {
    window.CLOUD.enabled = function () { return true; };
    window.CLOUD.badge = function () {};
    window.CLOUD.me = function () { return Promise.resolve(); };
    window.CLOUD.syncChips = function () {
      var u = auth.currentUser;
      if (!u) return Promise.resolve();
      var st = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      return db.collection("users").doc(u.uid).set({
        balance: Math.max(0, Number(st.chips) || 0),
        updatedAt: Date.now()
      }, { merge: true }).catch(function () {});
    };
  }

  function loginWithFirebase() {
    var provider = new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(provider).then(function (res) {
      return res.user;
    }).catch(function (err) {
      if (err && (err.code === "auth/popup-blocked" || err.code === "auth/operation-not-supported-in-this-environment")) {
        return auth.signInWithRedirect(provider);
      }
      throw err;
    });
  }

  function setupAuthButtons() {
    var slot = document.getElementById("googleSlot");
    if (slot) slot.style.display = "none";

    var gBtn = document.getElementById("btnGoogleFallback");
    if (gBtn) {
      gBtn.style.display = "flex";
      gBtn.onclick = function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        loginWithFirebase().catch(function (err) {
          alert("خطأ في تسجيل الدخول: " + err.message);
        });
      };
    }

    var outBtn = document.getElementById("btnGoogleOut");
    if (outBtn) {
      outBtn.onclick = function () {
        auth.signOut().then(function () {
          localStorage.removeItem("et3_state_v2");
          location.reload();
        });
      };
    }
  }

  window.addEventListener("load", setupAuthButtons);
  setTimeout(setupAuthButtons, 1000);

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
        var initBal = Math.min(5000, Math.max(0, Number(localData.chips) || 10));
        userRef.set({
          email: user.email || "",
          name: user.displayName || "",
          balance: initBal,
          real: 0,
          wallet: localData.wallet || localData.linkedWallet || "",
          updatedAt: Date.now()
        });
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
      loadAdminRequests();
    }
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("#sec-bank button");
    if (!btn) return;

    var txt = btn.textContent || "";
    if (txt.indexOf("ربط") === -1 && txt.indexOf("إرسال الطلب") === -1) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    var card = btn.closest(".card") || document.getElementById("sec-bank");
    var readyUser = auth.currentUser ? Promise.resolve(auth.currentUser) : loginWithFirebase();

    readyUser.then(function (user) {
      if (!user) return;

      if (txt.indexOf("ربط") > -1) {
        var existingInp = card.querySelector("input");
        var wAddr = (existingInp && existingInp.value.trim()) ? existingInp.value.trim() : prompt("أدخل عنوان محفظتك (USDT BEP20) أو رقم محفظتك المحلية (زين كاش / سوبر كي):");
        if (!wAddr || wAddr.trim().length < 5) return;
        return db.collection("users").doc(user.uid).set({
          wallet: wAddr.trim(),
          updatedAt: Date.now()
        }, { merge: true }).then(function () {
          alert("✅ تم حفظ وربط محفظتك بنجاح: " + wAddr.trim());
        });
      }

      var numInput = card.querySelector('input[type="number"]') || document.querySelector('#sec-bank input[type="number"]');
      var allInputs = Array.prototype.slice.call(card.querySelectorAll("input"));
      var refInput = allInputs.filter(function (el) { return el !== numInput; })[0];
      var selects = card.querySelectorAll("select");

      var typeVal = selects[0] ? selects[0].value : "deposit";
      var methodVal = selects[1] ? selects[1].value : "USDT BEP20";
      var amountVal = numInput ? Number(numInput.value) : 0;
      var refOrWallet = refInput ? refInput.value.trim() : "";

      if (!(amountVal > 0)) return alert("⚠️ أدخل مبلغاً صحيحاً أكبر من 0 في خانة المبلغ ($)");
      if (!refOrWallet) return alert("⚠️ أدخل عنوان محفظتك للاستلام أو رقم المرجع للإيداع");

      var isWithdraw = (typeVal === "withdraw" || String(typeVal).indexOf("سحب") > -1);
      var localData = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      var currentReal = Number(localData.realBalanceUsd) || 0;

      if (isWithdraw && currentReal < amountVal) {
        return alert("⚠️ رصيدك الفعلي (" + currentReal.toFixed(2) + "$) غير كافٍ. حوّل أرباحك من «رصيد اللعبة» إلى «الرصيد الفعلي» في تبويب الأرصدة أولاً.");
      }

      btn.disabled = true;
      return db.collection("requests").add({
        uid: user.uid,
        email: user.email || "",
        type: isWithdraw ? "withdraw" : "deposit",
        method: methodVal,
        amount: amountVal,
        ref: refOrWallet,
        status: "pending",
        createdAt: Date.now()
      }).then(function () {
        if (isWithdraw) {
          localData.realBalanceUsd = Math.max(0, currentReal - amountVal);
          localStorage.setItem("et3_state_v2", JSON.stringify(localData));
          if (document.getElementById("wReal")) document.getElementById("wReal").textContent = localData.realBalanceUsd.toFixed(2) + "$";
        }
        alert("✅ تم إرسال طلبك بنجاح إلى قاعدة البيانات ولوحة الإدارة!");
        if (numInput) numInput.value = "";
        if (refInput) refInput.value = "";
        btn.disabled = false;
      }).catch(function (err) {
        alert("❌ خطأ أثناء الإرسال: " + err.message);
        btn.disabled = false;
      });
    }).catch(function (err) {
      alert("⚠️ تعذّر تسجيل الدخول: " + err.message);
      btn.disabled = false;
    });
  }, true);

  function loadAdminRequests() {
    var box = document.getElementById("boxAdmReqs");
    if (!box) return;
    db.collection("requests").where("status", "==", "pending").onSnapshot(function (snap) {
      if (snap.empty) {
        box.innerHTML = '<div class="empty">لا توجد طلبات معلقة.</div>';
        return;
      }
      var html = "";
      snap.forEach(function (doc) {
        var r = doc.data();
        var isWithdraw = (r.type === "withdraw" || String(r.type).indexOf("سحب") > -1);
        html += '<div class="card" style="margin-bottom:8px;padding:10px;border:1px solid #334155">' +
          '<div><b>' + (isWithdraw ? "⚡ سحب" : "📥 إيداع") + '</b> | ' + r.method + ' | <b>' + r.amount + '$</b></div>' +
          '<div style="font-size:12px;color:#94a3b8">اللاعب: ' + r.email + ' | العنوان/المرجع: <code>' + r.ref + '</code></div>' +
          '<div style="margin-top:8px;display:flex;gap:8px">' +
          '<button class="btn btn-s btn-sm" onclick="window._admAct(\'' + doc.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isWithdraw + ',\'approved\')">✅ موافقة</button>' +
          '<button class="btn btn-d btn-sm" onclick="window._admAct(\'' + doc.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isWithdraw + ',\'rejected\')">❌ رفض</button>' +
          '</div></div>';
      });
      box.innerHTML = html;
    });
  }

  window._admAct = function (reqId, uid, amount, isWithdraw, newStatus) {
    db.collection("requests").doc(reqId).update({ status: newStatus }).then(function () {
      if (newStatus === "approved" && !isWithdraw) {
        db.collection("users").doc(uid).update({
          real: firebase.firestore.FieldValue.increment(Number(amount))
        });
      } else if (newStatus === "rejected" && isWithdraw) {
        db.collection("users").doc(uid).update({
          real: firebase.firestore.FieldValue.increment(Number(amount))
        });
      }
    });
  };
})();
