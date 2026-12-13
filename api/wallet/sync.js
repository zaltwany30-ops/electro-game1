const admin = require("firebase-admin");

function getFirestore() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT is missing");
    }
    const serviceAccount = JSON.parse(raw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  }
  return admin.firestore();
}

function isValidAddress(addr) {
  return typeof addr === "string" && /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const walletAddress = (body.walletAddress || "").trim().toLowerCase();

    if (!isValidAddress(walletAddress)) {
      return res.status(400).json({ error: "Invalid walletAddress" });
    }

    const db = getFirestore();
    const userRef = db.collection("players").doc(walletAddress);
    const snap = await userRef.get();

    if (!snap.exists) {
      const initialData = {
        walletAddress,
        balance: Number(body.balance || 0),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      };
      await userRef.set(initialData);
      return res.status(200).json({
        ok: true,
        walletAddress,
        balance: initialData.balance
      });
    }

    const current = snap.data() || {};
    const updates = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    if (typeof body.balance === "number" && Number.isFinite(body.balance) && body.balance >= 0) {
      updates.balance = body.balance;
    }

    await userRef.set(updates, { merge: true });
    const latest = (await userRef.get()).data() || {};

    return res.status(200).json({
      ok: true,
      walletAddress,
      balance: Number(latest.balance || 0)
    });
  } catch (err) {
    console.error("wallet/sync error:", err);
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
