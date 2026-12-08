// ═══════════════════════════════════════════════════════════════
// 🔗 ElectroTycoon 3D - الربط الحقيقي بالعقد الذكي
// ═══════════════════════════════════════════════════════════════

(function() {
    'use strict';

    const CONTRACT_ADDR = "0xd9145CCE52D386f254917e481eB44e9943F39138";
    const USDT_ADDR = "0x55d398326f99059fF775485246999027B3197955";
    const BSC_CHAIN_ID = "0x38";

    const ABI = [
        "function deposit(uint256 amount) external",
        "function withdraw(uint256 amount) external",
        "function playerBalances(address) external view returns (uint256)",
        "function approve(address spender, uint256 amount) external",
        "function addBalance(address player, uint256 amount) external",
        "function balanceOf(address account) external view returns (uint256)"
    ];

    let provider, signer, contract, usdtContract;

    // تحميل مكتبة Ethers.js
    function loadEthers() {
        return new Promise((resolve) => {
            if (window.ethers) return resolve();
            const s = document.createElement("script");
            s.src = "https://cdnjs.cloudflare.com/ajax/libs/ethers/6.7.0/ethers.umd.min.js";
            s.onload = resolve;
            document.head.appendChild(s);
        });
    }

    // التبديل إلى شبكة BSC
    async function switchToBSC() {
        try {
            await window.ethereum.request({
                method: "wallet_switchEthereumChain",
                params: [{ chainId: BSC_CHAIN_ID }]
            });
        } catch (e) {
            if (e.code === 4902) {
                await window.ethereum.request({
                    method: "wallet_addEthereumChain",
                    params: [{
                        chainId: BSC_CHAIN_ID,
                        chainName: "BNB Smart Chain",
                        nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
                        rpcUrls: ["https://bsc-dataseed.binance.org/"],
                        blockExplorerUrls: ["https://bscscan.com/"]
                    }]
                });
            }
        }
    }

    // ربط المحفظة
    window.connectElectroWallet = async function() {
        if (!window.ethereum) {
            alert("⚠️ لم يتم اكتشاف محفظة Web3!\n\nيرجى تثبيت واحدة من:\n• MetaMask\n• Binance Wallet\n• Trust Wallet");
            return false;
        }

        try {
            await loadEthers();
            await switchToBSC();

            provider = new ethers.BrowserProvider(window.ethereum);
            signer = await provider.getSigner();
            contract = new ethers.Contract(CONTRACT_ADDR, ABI, signer);
            usdtContract = new ethers.Contract(USDT_ADDR, ABI, signer);

            const addr = await signer.getAddress();
            console.log("✅ متصل بالعقد الذكي:", addr);

            // تحديث الواجهة
            updateUI(addr);
            
            // إظهار رسالة نجاح
            if (typeof window.showToastMsg === "function") {
                window.showToastMsg("✅ تم ربط المحفظة بالعقد الذكي");
            }

            return true;
        } catch (err) {
            console.error("فشل الربط:", err);
            alert("❌ فشل الربط: " + err.message);
            return false;
        }
    };

    // تحديث واجهة المستخدم
    async function updateUI(addr) {
        try {
            // تحديث عنوان المحفظة
            const shortAddr = addr.slice(0, 6) + "..." + addr.slice(-4);
            const elements = {
                "cAddrShort": shortAddr,
                "cAddrFull": addr,
                "hChain": "متصل"
            };

            for (const [id, value] of Object.entries(elements)) {
                const el = document.getElementById(id);
                if (el) el.innerText = value;
            }

            // تحديث الأرصدة
            const usdtBal = await usdtContract.balanceOf(addr);
            const usdtFormatted = parseFloat(ethers.formatUnits(usdtBal, 18)).toFixed(2);
            
            const bnbBal = await provider.getBalance(addr);
            const bnbFormatted = parseFloat(ethers.formatUnits(bnbBal, 18)).toFixed(4);

            const gameBal = await contract.playerBalances(addr);
            const gameFormatted = parseFloat(ethers.formatUnits(gameBal, 18)).toFixed(2);

            // تحديث عناصر الأرصدة
            const balanceElements = {
                "cUsdt": usdtFormatted,
                "cBnb": bnbFormatted,
                "wReal": gameFormatted + "$",
                "hReal": gameFormatted + "$",
                "game-balance": gameFormatted + " $"
            };

            for (const [id, value] of Object.entries(balanceElements)) {
                const el = document.getElementById(id);
                if (el) el.innerText = value;
            }

            // إظهار بطاقة الاتصال
            const chainCard = document.getElementById("chainCard");
            if (chainCard) chainCard.classList.remove("hidden");

            // تحديث حالة الاتصال
            const w3Status = document.getElementById("w3Status");
            if (w3Status) {
                w3Status.innerHTML = `<span style="color:#10b981">✅ متصل: ${shortAddr}</span>`;
                w3Status.className = "tmr live";
            }

        } catch (err) {
            console.error("خطأ في تحديث الواجهة:", err);
        }
    }

    // إيداع حقيقي
    window.depositElectroReal = async function() {
        const input = document.getElementById("inpWeb3DepositAmount");
        const amt = input ? input.value : null;
        
        if (!amt || amt <= 0) {
            alert("⚠️ أدخل مبلغاً صحيحاً");
            return;
        }

        if (!contract) {
            alert("⚠️ يرجى ربط المحفظة أولاً");
            return;
        }

        try {
            const wei = ethers.parseUnits(amt.toString(), 18);

            // 1. الموافقة (Approve)
            if (typeof window.showToastMsg === "function") {
                window.showToastMsg("⏳ جاري طلب الموافقة (Approve)...");
            }
            const txApprove = await usdtContract.approve(CONTRACT_ADDR, wei);
            await txApprove.wait();

            // 2. الإيداع
            if (typeof window.showToastMsg === "function") {
                window.showToastMsg("⏳ جاري الإيداع في العقد الذكي...");
            }
            const txDeposit = await contract.deposit(wei);
            await txDeposit.wait();

            alert("✅ تم الإيداع بنجاح!");
            
            const addr = await signer.getAddress();
            await updateUI(addr);

        } catch (err) {
            alert("❌ خطأ في الإيداع: " + (err.reason || err.message));
        }
    };

    // سحب حقيقي
    window.withdrawElectroReal = async function() {
        const input = document.getElementById("inWdAmt");
        const amt = input ? input.value : null;
        
        if (!amt || amt <= 0) {
            alert("⚠️ أدخل مبلغاً صحيحاً");
            return;
        }

        if (!contract) {
            alert("⚠️ يرجى ربط المحفظة أولاً");
            return;
        }

        try {
            const wei = ethers.parseUnits(amt.toString(), 18);

            if (typeof window.showToastMsg === "function") {
                window.showToastMsg("⏳ جاري السحب من العقد الذكي...");
            }

            const tx = await contract.withdraw(wei);
            await tx.wait();

            alert("✅ تم السحب لمحفظتك بنجاح!");
            
            const addr = await signer.getAddress();
            await updateUI(addr);

        } catch (err) {
            alert("❌ فشل السحب: " + (err.reason || err.message));
        }
    };

    // شحن رصيد للاعب (للإدارة)
    window.adminAddBalanceElectro = async function() {
        const addrInput = document.getElementById("admin-addr");
        const amtInput = document.getElementById("admin-amt");
        
        const addr = addrInput ? addrInput.value : null;
        const amt = amtInput ? amtInput.value : null;
        
        if (!addr || !amt) {
            alert("⚠️ أدخل العنوان والمبلغ");
            return;
        }

        if (!contract) {
            alert("⚠️ يرجى ربط المحفظة أولاً");
            return;
        }

        try {
            const wei = ethers.parseUnits(amt.toString(), 18);
            const tx = await contract.addBalance(addr, wei);
            await tx.wait();

            alert(`✅ تم شحن ${amt}$ للاعب بنجاح!`);
        } catch (err) {
            alert("❌ فشل الشحن: " + err.message);
        }
    };

    // ربط الأزرار تلقائياً عند تحميل الصفحة
    document.addEventListener("DOMContentLoaded", function() {
        // زر ربط المحفظة
        const btnConnect = document.getElementById("btnConnectTop");
        if (btnConnect) {
            btnConnect.addEventListener("click", async function() {
                const success = await window.connectElectroWallet();
                if (success) {
                    this.innerText = "🟢 متصل";
                    this.classList.remove("btn-s");
                    this.style.background = "#10b981";
                }
            });
        }

        // زر الإيداع
        const btnDeposit = document.getElementById("btnDirectWeb3Deposit");
        if (btnDeposit) {
            btnDeposit.addEventListener("click", window.depositElectroReal);
        }

        // زر السحب
        const btnWithdraw = document.getElementById("btnWithdrawChain");
        if (btnWithdraw) {
            btnWithdraw.addEventListener("click", window.withdrawElectroReal);
        }

        console.log("✅ تم تحميل نظام الربط الحقيقي بالعقد الذكي");
    });

})();
