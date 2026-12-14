const admin = require("firebase-admin");

function initFirebase() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) {
      throw new Error("Missing FIREBASE_SERVICE_ACCOUNT");
    }
    const serviceAccount = JSON.parse(raw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }
  return admin.firestore();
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
    const { walletAddress } = req.body || {};
    if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      return res.status(400).json({ error: "Invalid wallet address" });
    }

    const db = initFirebase();
    const docId = walletAddress.toLowerCase();
    const ref = db.collection("users").doc(docId);
    const snap = await ref.get();

    if (!snap.exists) {
      const initialData = {
        walletAddress: docId,
        realBalanceUsd: 0,
        chips: 0,
        commissionUsd: 0,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      await ref.set(initialData);
      return res.status(200).json({ ok: true, user: initialData });
    }

    return res.status(200).json({ ok: true, user: snap.data() });
  } catch (err) {
    console.error("sync error:", err);
    return res.status(500).json({ error: err.message || "Internal server error" });
  }
};
