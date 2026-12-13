import admin from "firebase-admin";
import { ethers } from "ethers";

const BSC_RPC_URL = "https://bsc-dataseed.binance.org/";
const USDT_BEP20_ADDRESS = "0x55d398326f99059fF775485246999027B3197955";
const ERC20_ABI = [
  "function transfer(address to, uint256 amount) external returns (bool)",
  "function decimals() external view returns (uint8)",
];

function initFirebase() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT");
    const serviceAccount = JSON.parse(raw);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }
  return admin.firestore();
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { walletAddress, toAddress, amountUsd } = req.body || {};
    const targetAddr = toAddress || walletAddress;
    const numericAmount = Number(amountUsd);

    if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      return res.status(400).json({ error: "Invalid sender wallet address" });
    }
    if (!targetAddr || !/^0x[a-fA-F0-9]{40}$/.test(targetAddr)) {
      return res.status(400).json({ error: "Invalid destination address" });
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 1 || numericAmount > 500) {
      return res.status(400).json({ error: "Amount must be between $1 and $500" });
    }

    const privateKey = process.env.TREASURY_PRIVATE_KEY;
    if (!privateKey) {
      return res.status(500).json({ error: "Missing TREASURY_PRIVATE_KEY" });
    }

    const db = initFirebase();
    const userRef = db.collection("users").doc(walletAddress.toLowerCase());

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) throw new Error("User record not found");
      const currentBalance = Number(snap.data().realBalanceUsd || 0);
      if (currentBalance < numericAmount) {
        throw new Error("Insufficient realBalanceUsd");
      }
      tx.update(userRef, {
        realBalanceUsd: Number((currentBalance - numericAmount).toFixed(6)),
        lastWithdrawAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    const provider = new ethers.JsonRpcProvider(BSC_RPC_URL, 56);
    const wallet = new ethers.Wallet(privateKey, provider);
    const usdtContract = new ethers.Contract(USDT_BEP20_ADDRESS, ERC20_ABI, wallet);
    const decimals = await usdtContract.decimals();
    const parsedAmount = ethers.parseUnits(numericAmount.toString(), decimals);

    const txResponse = await usdtContract.transfer(targetAddr, parsedAmount);
    const receipt = await txResponse.wait();

    return res.status(200).json({
      ok: true,
      txHash: receipt.hash,
      amountUsd: numericAmount,
      to: targetAddr,
    });
  } catch (err) {
    console.error("withdraw error:", err);
    return res.status(400).json({ error: err.message || "Withdrawal failed" });
  }
}
