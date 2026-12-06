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

  var userDocUnsub = null;
  var userWithdrawsUnsub = null;
  var adminReqsUnsub = null;
  var adminWithdrawsUnsub = null;

  function readRealFromDoc(d) {
    if (!d) return null;
    if (typeof d.realBalanceUsd === "number" && Number.isFinite(d.realBalanceUsd)) {
      return Number(d.realBalanceUsd);
    }
    if (typeof d.real === "number" && Number.isFinite(d.real)) {
      return Number(d.real);
    }
    return null;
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
      if (typeof chipsVal === "number" && Number.isFinite(chipsVal)) window.state.chips = chipsVal;
      if (typeof realVal === "number" && Number.isFinite(realVal)) window.state.realBalanceUsd = realVal;
    }

    if (document.getElementById("wReal") && typeof realVal === "number" && Number.isFinite(realVal)) {
      document.getElementById("wReal").textContent = realVal.toFixed(2) + "$";
    }
    if (document.getElementById("hReal") && typeof realVal === "number" && Number.isFinite(realVal)) {
      document.getElementById("hReal").textContent = realVal.toFixed(2) + "$";
    }
    if (document.getElementById("wChips") && typeof chipsVal === "number" && Number.isFinite(chipsVal)) {
      document.getElementById("wChips").textContent = chipsVal.toFixed(2) + "$";
    }
    if (document.getElementById("hChips") && typeof chipsVal === "number" && Number.isFinite(chipsVal)) {
      document.getElementById("hChips").textContent = chipsVal.toFixed(2) + "$";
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
      "موافق عليه": "موافق عليه",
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

  function renderGoogleUserCard(user) {
    var uBox = document.getElementById("googleUserBox");
    if (!user) {
      if (uBox) uBox.classList.add("hidden");
      return;
    }
    if (uBox) uBox.classList.remove("hidden");
    if (document.getElementById("gName")) {
      document.getElementById("gName").textContent = user.displayName || "لاعب";
    }
    if (document.getElementById("gEmail")) {
      document.getElementById("gEmail").textContent = user.email || "";
    }
    if (document.getElementById("gAvatar") && user.photoURL) {
      document.getElementById("gAvatar").src = user.photoURL;
    }
    if (document.getElementById("hUser")) {
      document.getElementById("hUser").textContent = user.displayName || user.email || "لاعب";
    }
  }

  function cleanupListeners() {
    if (typeof userDocUnsub === "function") { userDocUnsub(); userDocUnsub = null; }
    if (typeof userWithdrawsUnsub === "function") { userWithdrawsUnsub(); userWithdrawsUnsub = null; }
    if (typeof adminReqsUnsub === "function") { adminReqsUnsub(); adminReqsUnsub = null; }
    if (typeof adminWithdrawsUnsub === "function") { adminWithdrawsUnsub(); adminWithdrawsUnsub = null; }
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
      return db.collection("users").doc(u.uid).set({
        balance: chipsNum,
        updatedAt: Date.now()
      }, { merge: true }).catch(function () {});
    };
  }

  window._ET_LOGIN = function () {
    var p = new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(p).then(function (r) {
      renderGoogleUserCard(r.user);
      return r.user;
    }).catch(function (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) {
        return auth.signInWithRedirect(p);
      }
      throw e;
    });
  };

  auth.onAuthStateChanged(function (user) {
    cleanupListeners();
    if (window._ET_UI) window._ET_UI();

    if (!user) {
      renderGoogleUserCard(null);
      return;
    }

    renderGoogleUserCard(user);
    if (window._ET_HISTORY) window._ET_HISTORY(user.uid);

    var uRef = db.collection("users").doc(user.uid);
    uRef.get().then(function (doc) {
      var ld = {};
      try {
        ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      } catch (_) {}

      if (!doc.exists) {
        var initChips = Math.min(5000, Math.max(0, Number(ld.chips) || 10));
        uRef.set({
          email: user.email || "",
          name: user.displayName || "",
          balance: initChips,
          real: 0,
          realBalanceUsd: 0,
          wallet: ld.wallet || "",
          updatedAt: Date.now()
        }, { merge: true }).catch(function () {});
        applyBalancesToUi(initChips, 0);
      } else {
        var d = doc.data() || {};
        var syncedReal = readRealFromDoc(d);
        var syncedChips = typeof d.balance === "number" ? Number(d.balance) : (Number(ld.chips) || 0);
        applyBalancesToUi(syncedChips, syncedReal !== null ? syncedReal : 0);
      }
    }).catch(function () {});

    userDocUnsub = uRef.onSnapshot(function (doc) {
      if (!doc || !doc.exists) return;
      var d = doc.data() || {};
      var syncedReal = readRealFromDoc(d);
      var syncedChips = typeof d.balance === "number" ? Number(d.balance) : null;
      applyBalancesToUi(syncedChips, syncedReal);
      renderGoogleUserCard(auth.currentUser || user);
    }, function () {});

    userWithdrawsUnsub = db.collection("withdraw_requests")
      .where("uid", "==", user.uid)
      .limit(20)
      .onSnapshot(function (snap) {
        var list = [];
        snap.forEach(function (doc) { list.push(doc.data()); });
        window._ET_FB.withdraws = list;
        renderUserWithdrawHistory(list);
      }, function () {});

    if (String(user.email || "").toLowerCase() === ADM) {
      adminReqsUnsub = db.collection("requests").where("status", "==", "pending").onSnapshot(function (snap) {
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
      }, function () {});
    }
  });
})();
