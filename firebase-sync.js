(function () {
  "use strict";
  var cfg = {
    apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA",
    authDomain: "electrotycoon-5a3ab.firebaseapp.com",
    projectId: "electrotycoon-5a3ab"
  };

  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(cfg);

  var auth = firebase.auth();
  var db = firebase.firestore();
  var ADM = "zaltwany30@gmail.com";

  window._ET_FB = {
    auth: auth,
    db: db,
    ADM: ADM,
    pendingReqs: [],
    withdraws: [],
    lastCount: 0
  };

  function getRealBalanceFromDoc(d) {
    if (!d) return 0;
    if (typeof d.realBalanceUsd === "number" && Number.isFinite(d.realBalanceUsd)) {
      return Number(d.realBalanceUsd);
    }
    if (typeof d.real === "number" && Number.isFinite(d.real)) {
      return Number(d.real);
    }
    return 0;
  }

  function applyBalancesToUi(chipsVal, realVal) {
    var ld = {};
    try {
      ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
    } catch (_) {}

    if (typeof chipsVal === "number" && Number.isFinite(chipsVal)) {
      ld.chips = chipsVal;
    }
    if (typeof realVal === "number" && Number.isFinite(realVal)) {
      ld.realBalanceUsd = realVal;
      ld.real = realVal;
    }

    try {
      localStorage.setItem("et3_state_v2", JSON.stringify(ld));
    } catch (_) {}

    if (window.state) {
      if (typeof chipsVal === "number") window.state.chips = chipsVal;
      if (typeof realVal === "number") window.state.realBalanceUsd = realVal;
    }

    if (document.getElementById("wReal")) {
      document.getElementById("wReal").textContent = (Number(ld.realBalanceUsd) || 0).toFixed(2) + "$";
    }
    if (document.getElementById("hReal")) {
      document.getElementById("hReal").textContent = (Number(ld.realBalanceUsd) || 0).toFixed(2) + "$";
    }
    if (document.getElementById("wChips")) {
      document.getElementById("wChips").textContent = (Number(ld.chips) || 0).toFixed(2) + "$";
    }
    if (document.getElementById("hChips")) {
      document.getElementById("hChips").textContent = (Number(ld.chips) || 0).toFixed(2) + "$";
    }
  }

  function renderUserWithdrawHistory(items) {
    var box = document.getElementById("withdrawHistoryBox");
    if (!box) return;
    if (!items || !items.length) {
      box.innerHTML = "";
      return;
    }

    var statusMap = {
      PENDING_REVIEW: "قيد المراجعة",
      pending: "قيد المراجعة",
      APPROVED: "موافق عليه",
      موافق: "موافق عليه",
      REJECTED: "مرفوض (تم إرجاع الرصيد)",
      rejected: "مرفوض"
    };

    box.innerHTML = items.map(function (w) {
      var amt = Number(w.amountUsd != null ? w.amountUsd : (w["كمية"] || 0));
      var method = w.method || w["طريقة"] || "USDT_BEP20";
      var dest = w.destination || w["مرجع"] || "—";
      var rawStatus = String(w.status || w["الحالة"] || "PENDING_REVIEW");
      var stLabel = statusMap[rawStatus] || rawStatus;

      return (
        '<div style="padding:10px;margin-top:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.12);display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
          "<div>" +
            '<div style="font-weight:800;">سحب ' + amt.toFixed(2) + "$ (" + method + ")</div>" +
            '<div style="font-size:12px;opacity:0.85;">إلى: ' + dest + "</div>" +
          "</div>" +
          '<span style="padding:4px 10px;border-radius:6px;font-size:12px;background:rgba(255,255,255,0.08);">' + stLabel + "</span>" +
        "</div>"
      );
    }).join("");
  }

  if (window.CLOUD) {
    window.CLOUD.enabled = function () { return true; };
    window.CLOUD.badge = function () {};
    window.CLOUD.me = function () { return Promise.resolve(); };
    window.CLOUD.syncChips = function () {
      var u = auth.currentUser;
      if (!u) return Promise.resolve();
      var st = {};
      try {
        st = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      } catch (_) {}
      var chipsNum = Math.max(0, Number(st.chips) || 0);
      var realNum = Math.max(0, Number(st.realBalanceUsd != null ? st.realBalanceUsd : st.real) || 0);
      return db.collection("users").doc(u.uid).set({
        balance: chipsNum,
        real: realNum,
        realBalanceUsd: realNum,
        updatedAt: Date.now()
      }, { merge: true }).catch(function () {});
    };
  }

  window._ET_LOGIN = function () {
    var p = new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(p).then(function (r) { return r.user; }).catch(function (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
        return auth.signInWithRedirect(p);
      }
      throw e;
    });
  };

  auth.onAuthStateChanged(function (user) {
    if (window._ET_UI) window._ET_UI();
    if (!user) return;

    var uBox = document.getElementById("googleUserBox");
    if (uBox) uBox.classList.remove("hidden");
    if (document.getElementById("gName")) document.getElementById("gName").textContent = user.displayName || "لاعب";
    if (document.getElementById("gEmail")) document.getElementById("gEmail").textContent = user.email || "";
    if (document.getElementById("gAvatar") && user.photoURL) document.getElementById("gAvatar").src = user.photoURL;
    if (window._ET_HISTORY) window._ET_HISTORY(user.uid);

    var uRef = db.collection("users").doc(user.uid);
    uRef.onSnapshot(function (doc) {
      var ld = {};
      try {
        ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      } catch (_) {}

      if (!doc.exists) {
        var initChips = Math.min(5000, Math.max(0, Number(ld.chips) || 10));
        var initReal = Math.max(0, Number(ld.realBalanceUsd != null ? ld.realBalanceUsd : ld.real) || 0);
        uRef.set({
          email: user.email || "",
          name: user.displayName || "",
          balance: initChips,
          real: initReal,
          realBalanceUsd: initReal,
          wallet: ld.wallet || "",
          updatedAt: Date.now()
        }, { merge: true }).catch(function () {});
        applyBalancesToUi(initChips, initReal);
      } else {
        var d = doc.data() || {};
        var syncedReal = getRealBalanceFromDoc(d);
        var syncedChips = typeof d.balance === "number" ? Number(d.balance) : (Number(ld.chips) || 0);

        // توحيد الحقلين real و realBalanceUsd إذا كان أحدهما مفقوداً
        if (typeof d.realBalanceUsd !== "number" || typeof d.real !== "number") {
          uRef.set({
            real: syncedReal,
            realBalanceUsd: syncedReal
          }, { merge: true }).catch(function () {});
        }

        applyBalancesToUi(syncedChips, syncedReal);
      }
    });

    db.collection("withdraw_requests")
      .where("uid", "==", user.uid)
      .limit(20)
      .onSnapshot(function (snap) {
        var list = [];
        snap.forEach(function (doc) { list.push(doc.data()); });
        window._ET_FB.withdraws = list;
        renderUserWithdrawHistory(list);
      }, function () {});

    if (user.email === ADM) {
      db.collection("requests").where("status", "==", "pending").onSnapshot(function (snap) {
        var list = [];
        snap.forEach(function (doc) { list.push({ id: doc.id, data: doc.data() }); });
        window._ET_FB.pendingReqs = list;
        if (list.length > window._ET_FB.lastCount) {
          var t = document.getElementById("toast");
          if (t) {
            t.textContent = "🔔 وصل طلب جديد (" + list.length + ")";
            t.className = "show ok";
          }
        }
        window._ET_FB.lastCount = list.length;
        if (window._ET_ADM_RENDER) window._ET_ADM_RENDER();
      });
    }
  });
})();
