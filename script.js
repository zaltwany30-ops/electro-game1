// إعدادات المشروع
const CONTRACT_ADDRESS = "0xd9145CCE52D386f254917e481eB44e9943F39138"; // عنوان عقدك الجديد
const USDT_ADDRESS = "0x55d398326f99059fF775485246999027B3197955"; // عنوان USDT على BSC

// واجهة التعامل مع العقد (ABI)
const ABI = [
    "function deposit(uint256 amount) external",
    "function withdraw(uint256 amount) external",
    "function playerBalances(address) external view returns (uint256)",
    "function approve(address spender, uint256 amount) external"
];

let provider, signer, contract;

// 1. ربط المحفظة بالموقع
async function connectWallet() {
    if (window.ethereum) {
        provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.send("eth_requestAccounts", []);
        signer = await provider.getSigner();
        
        // ربط العقد الذكي بالمحفظة
        contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
        
        alert("تم ربط المحفظة بنجاح!");
        updateBalanceDisplay(); // عرض الرصيد فور الربط
    } else {
        alert("يرجى تثبيت محفظة MetaMask!");
    }
}

// 2. دالة الإيداع الحقيقي
async function depositGame(amount) {
    try {
        const amountWei = ethers.parseUnits(amount.toString(), 18);
        
        // الخطوة أ: الموافقة (Approve) للعقد ليأخذ المبلغ من محفظتك
        const usdtContract = new ethers.Contract(USDT_ADDRESS, ["function approve(address,uint256)"], signer);
        const txApprove = await usdtContract.approve(CONTRACT_ADDRESS, amountWei);
        await txApprove.wait();
        
        // الخطوة ب: تنفيذ الإيداع في عقد اللعبة
        const txDeposit = await contract.deposit(amountWei);
        await txDeposit.wait();
        
        alert("✅ تم الإيداع بنجاح! رصيدك في اللعبة تم تحديثه.");
        updateBalanceDisplay();
    } catch (error) {
        console.error(error);
        alert("❌ فشل الإيداع: " + error.message);
    }
}

// 3. دالة السحب الحقيقي
async function withdrawGame(amount) {
    try {
        const amountWei = ethers.parseUnits(amount.toString(), 18);
        const tx = await contract.withdraw(amountWei);
        await tx.wait();
        
        alert("✅ تم سحب المبلغ إلى محفظتك الشخصية بنجاح!");
        updateBalanceDisplay();
    } catch (error) {
        alert("❌ فشل السحب: تأكد من وجود رصيد كافٍ في اللعبة.");
    }
}

// 4. تحديث وعرض الرصيد
async function updateBalanceDisplay() {
    if (!contract) return;
    const address = await signer.getAddress();
    const balanceWei = await contract.playerBalances(address);
    const balanceUSDT = ethers.formatUnits(balanceWei, 18);
    
    // افترض أن لديك عنصر في HTML يحمل id="player-balance"
    const balanceElement = document.getElementById("player-balance");
    if (balanceElement) {
        balanceElement.innerText = parseFloat(balanceUSDT).toFixed(2) + " $";
    }
}
