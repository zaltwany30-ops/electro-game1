(function () {
  "use strict";

  // 1. إعدادات مشروعك الصحيحة في Firebase
  var firebaseConfig = {
    apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
    authDomain: "https://firebaseapp.com",
    projectId: "electrotycoon-5a3ab"
  };

  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  var auth = firebase.auth();
  var db = firebase.firestore();
  var ADMIN_EMAIL = "zaltwany30@gmail.com";

  // 2. تعطيل رسائل خطأ الخادم القديم (CLOUD) وتوجيهها إلى Firebase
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
    window.CLOUD.linkWallet = function (addr, type) {
      var u = auth.currentUser;
      if (!u) return Promise.reject(new Error("سجّل الدخول بحساب Google أولاً"));
      return db.collection("users").doc(u.uid).set({
        wallet: addr,
        walletType: type || "Web3",
        updatedAt: Date.now()
      }, { merge: true });
    };
    window.CLOUD.verifyDeposit = function (txHash, amount) {
      var u = auth.currentUser;
      if (!u) return Promise.reject(new Error("سجّل الدخول بحساب Google أولاً"));
      return db.collection("requests").add({
        uid: u.uid,
        email: u.email || "",
        type: "deposit",
        method: "USDT BEP20",
        amount: Number(amount) || 10,
        ref: txHash,
        status: "pending",
        createdAt: Date.now()
      });
    };
    window.CLOUD.requestWithdraw = function (amount, address) {
      var u = auth.currentUser;
      if (!u) return Promise.reject(new Error("سجّل الدخول بحساب Google أولاً"));
      return db.collection("requests").add({
        uid: u.uid,
        email: u.email || "",
        type: "withdraw",
        method: "USDT BEP20",
        amount: Number(amount),
        ref: address,
        status: "pending",
        createdAt: Date.now()
      });
    };
  }

  // 3. تسجيل الدخول عبر Google
  function signInFirebaseGoogle() {
    var provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider).catch(function (err) {
      alert("خطأ في تسجيل الدخول: " + err.message);
    });
  }

  window.addEventListener("load", function () {
    var gBtn = document.getElementById("btnGoogleFallback");
    if (gBtn) {
      gBtn.onclick = function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        signInFirebaseGoogle();
      };
    }
    var outBtn = document.getElementById("btnGoogleOut");
    if (outBtn) {
      outBtn.onclick = function () {
        auth.signOut().then(function () { location.reload(); });
      };
    }
  });

  // 4. مزامنة بيانات اللاعب والرصيد الفعلي مع Firestore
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
        localData.realBalanceUsd = Number(d.real) || 0;
        if (typeof d.balance === "number") localData.chips = d.balance;
        localStorage.setItem("et3_state_v2", JSON.stringify(localData));
        if (document.getElementById("wReal")) document.getElementById("wReal").textContent = localData.realBalanceUsd.toFixed(2) + "$";
        if (document.getElementById("wChips")) document.getElementById("wChips").textContent = Number(localData.chips).toFixed(2) + "$";
      }
    });

    if (user.email === ADMIN_EMAIL) {
      loadAdminRequests();
    }
  });

  // 5. اعتراض أزرار قسم «الإيداع والسحب» لمنع رسالة الخادم القديم وحفظها في Firebase
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("#sec-bank button");
    if (!btn) return;

    var txt = btn.textContent || "";
    if (txt.indexOf("ربط") === -1 && txt.indexOf("إرسال الطلب") === -1) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    var user = auth.currentUser;
    if (!user) {
      alert("⚠️ يرجى تسجيل الدخول بحساب Google أولاً من تبويب «المحفظة الحقيقية».");
      return;
    }

    // في حال الضغط على زر "ربط" محفظة محلية أو رقمية
    if (txt.indexOf("ربط") > -1) {
      var wAddr = prompt("أدخل رقم محفظتك (مثل رقم زين كاش) أو عنوان محفظة USDT BEP20:");
      if (!wAddr || wAddr.trim().length < 5) return;
      db.collection("users").doc(user.uid).set({
        wallet: wAddr.trim(),
        updatedAt: Date.now()
      }, { merge: true }).then(function () {
        alert("✅ تم حفظ وربط محفظتك بنجاح: " + wAddr.trim());
      }).catch(function (err) {
        alert("❌ خطأ في الربط: " + err.message);
      });
      return;
    }

    // في حال الضغط على زر "إرسال الطلب" (إيداع أو سحب)
    var inputs = document.querySelectorAll("#sec-bank input");
    var selects = document.querySelectorAll("#sec-bank select");
    var typeVal = selects[0] ? selects[0].value : "deposit";
    var methodVal = selects[1] ? selects[1].value : "USDT BEP20";
    var amountVal = inputs[0] ? Number(inputs[0].value) : 0;
    var refOrWallet = inputs[1] ? inputs[1].value.trim() : "";

    if (!(amountVal > 0)) return alert("أدخل مبلغاً صحيحاً أكبر من 0");
    if (!refOrWallet) return alert("أدخل رقم المرجع (TxHash) للإيداع أو عنوان محفظتك للسحب");

    btn.disabled = true;
    db.collection("requests").add({
      uid: user.uid,
      email: user.email || "",
      type: typeVal,
      method: methodVal,
      amount: amountVal,
      ref: refOrWallet,
      status: "pending",
      createdAt: Date.now()
    }).then(function () {
      alert("✅ تم إرسال طلبك بنجاح إلى الإدارة للمراجعة!");
      if (inputs[0]) inputs[0].value = "";
      if (inputs[1]) inputs[1].value = "";
      btn.disabled = false;
    }).catch(function (err) {
      alert("❌ فشل إرسال الطلب: " + err.message);
      btn.disabled = false;
    });
  }, true);

  // 6. عرض الطلبات المعلقة للأدمن (zaltwany30@gmail.com)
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
          '<div style="font-size:12px;color:#94a3b8">اللاعب: ' + r.email + ' | المرجع/المحفظة: <code>' + r.ref + '</code></div>' +
          '<div style="margin-top:8px;display:flex;gap:8px">' +
          '<button class="btn btn-s btn-sm" onclick="window._admAct(\'' + doc.id + '\',\'' + r.uid + '\',' + r.amount + ',' + isWithdraw + ',\'approved\')">✅ موافقة</button>' +
          '<button class="btn btn-d btn-sm" onclick="window._admAct(\'' + doc.id + '\',\'' + r.uid + '\',0,false,\'rejected\')">❌ رفض</button>' +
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
      }
    });
  };
})();
