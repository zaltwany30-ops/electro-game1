(function () {
  "use strict";
  var cfg = { apiKey: "AIzaSyCE2pnAAepbRiqJ7nbwh17vEeh_W37cyFA", authDomain: "electrotycoon-5a3ab" + ".firebaseapp.com", projectId: "electrotycoon-5a3ab" };
  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(cfg);
  var auth = firebase.auth(), db = firebase.firestore(), ADM = "zaltwany30@gmail.com";
  window._ET_FB = { auth: auth, db: db, ADM: ADM, pendingReqs: [], lastCount: 0 };

  if (window.CLOUD) {
    window.CLOUD.enabled = function () { return true; }; window.CLOUD.badge = function () {}; window.CLOUD.me = function () { return Promise.resolve(); };
    window.CLOUD.syncChips = function () {
      var u = auth.currentUser; if (!u) return Promise.resolve();
      var st = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      return db.collection("users").doc(u.uid).set({ balance: Math.max(0, Number(st.chips) || 0), updatedAt: Date.now() }, { merge: true }).catch(function () {});
    };
  }

  window._ET_LOGIN = function () {
    var p = new firebase.auth.GoogleAuthProvider();
    return auth.signInWithPopup(p).then(function (r) { return r.user; }).catch(function (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) return auth.signInWithRedirect(p);
      throw e;
    });
  };

  auth.onAuthStateChanged(function (user) {
    if (window._ET_UI) window._ET_UI();
    if (!user) return;
    var uBox = document.getElementById("googleUserBox"); if (uBox) uBox.classList.remove("hidden");
    if (document.getElementById("gName")) document.getElementById("gName").textContent = user.displayName || "لاعب";
    if (document.getElementById("gEmail")) document.getElementById("gEmail").textContent = user.email || "";
    if (document.getElementById("gAvatar") && user.photoURL) document.getElementById("gAvatar").src = user.photoURL;
    if (window._ET_HISTORY) window._ET_HISTORY(user.uid);

    var uRef = db.collection("users").doc(user.uid);
    uRef.get().then(function (doc) {
      var ld = JSON.parse(localStorage.getItem("et3_state_v2") || "{}");
      if (!doc.exists) { uRef.set({ email: user.email || "", name: user.displayName || "", balance: Math.min(5000, Math.max(0, Number(ld.chips) || 10)), real: 0, wallet: ld.wallet || "", updatedAt: Date.now() }); }
      else {
        var d = doc.data();
        if (typeof d.real === "number") ld.realBalanceUsd = d.real;
        if (typeof d.balance === "number") ld.chips = d.balance;
        localStorage.setItem("et3_state_v2", JSON.stringify(ld));
        if (document.getElementById("wReal")) document.getElementById("wReal").textContent = (Number(ld.realBalanceUsd) || 0).toFixed(2) + "$";
        if (document.getElementById("wChips")) document.getElementById("wChips").textContent = (Number(ld.chips) || 0).toFixed(2) + "$";
      }
    });

    if (user.email === ADM) {
      db.collection("requests").where("status", "==", "pending").onSnapshot(function (snap) {
        var list = []; snap.forEach(function (doc) { list.push({ id: doc.id, data: doc.data() }); });
        window._ET_FB.pendingReqs = list;
        if (list.length > window._ET_FB.lastCount) { var t = document.getElementById("toast"); if (t) { t.textContent = "🔔 وصل طلب جديد (" + list.length + ")"; t.className = "show ok"; } }
        window._ET_FB.lastCount = list.length;
        if (window._ET_ADM_RENDER) window._ET_ADM_RENDER();
      });
    }
  });
})();
