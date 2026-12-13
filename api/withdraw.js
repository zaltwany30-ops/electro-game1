const admin = require("firebase-admin");
const { ethers } = require("ethers");

const BSC_RPC_URL = process.env.BSC_RPC_URL || "https://bsc-dataseed.binance.org/";
const USDT_BEP20_ADDRESS = "0x55d398326f99059fF775485246999027B3197955";
const ERC20_ABI = [
  "function transfer(address to, uint256 amount) public returns (bool)",
  "function decimals() public view returns (uint8)"
];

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
    const privateKey = process.env.TREASURY_PRIVATE_KEY;
    if (!privateKey) {
      return res.status(500).json({ error: "TREASURY_PRIVATE_KEY is missing" });
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const walletAddress = (body.walletAddress || "").trim().toLowerCase();
    const amount = Number(body.amount);

    if (!isValidAddress(walletAddress)) {
      return res.status(400).json({ error: "Invalid sender wallet address" });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Invalid withdrawal amount" });
    }

    const db = getFirestore();
    const userRef = db.collection("players").doc(walletAddress);

    await db.runTransaction(async (tx) => {
      const doc = await tx.get(userRef);
      if (!doc.exists) {
        throw new Error("Player wallet not found");
      }
      const currentBalance = Number(doc.data().balance || 0);
      if (currentBalance < amount) {
        throw new Error("Insufficient balance");
      }
      tx.update(userRef, {
        balance: Number((currentBalance - amount).toFixed(6)),
        lastWithdrawAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });

    const provider = new ethers.JsonRpcProvider(BSC_RPC_URL);
    const signer = new ethers.Wallet(privateKey, provider);
    const usdtContract = new ethers.Contract(USDT_BEP20_ADDRESS, ERC20_ABI, signer);
    const decimals = await usdtContract.decimals();
    const parsedAmount = ethers.parseUnits(amount.toString(), decimals);

    const txResponse = await usdtContract.transfer(walletAddress, parsedAmount);
    const receipt = await txResponse.wait(1);

    return res.status(200).json({
      ok: true,
      txHash: receipt.hash,
      to: walletAddress,
      amount
    });
  } catch (err) {
    console.error("withdraw error:", err);
    return res.status(500).json({ error: err.message || "Withdrawal failed" });
  }
};
