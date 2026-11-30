const TREASURY = "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8";
const USDT_BEP20 = "0x55d398326f99059fF775485246999027B3197955";
// ضع عنوان عقد ElectroVault هنا بعد نشره لتفعيل السحب الفوري الآلي، أو اتركه فارغاً للسحب اليدوي
const VAULT_CONTRACT = ""; 

let prov = window.ethereum || null, wallet = null, trucks = [];
window.addEventListener("eip6963:announceProvider", e => { if(e.detail?.provider) prov = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const s = JSON.parse(localStorage.getItem("ET_V5") || "null") || { cash:3000, real:0, chips:25, p:6, l:2, t:1, a:5, lvl:1, shops:1, dec:0, owned:[], mkt:1.0 };
const $ = id => document.getElementById(id);
const log = (m, err=false) => { $("log").textContent = m; $("log").style.color = err ? "#f87171" : "#34d399"; };

function tab(id, btn) {
  document.querySelectorAll(".panel").forEach(e => e.classList.remove("active"));
  document.querySelectorAll(".tbtn").forEach(e => e.classList.remove("active"));
  $("p-" + id).classList.add("active"); btn.classList.add("active");
}

function ui() {
  $("vCash").textContent = Math.round(s.cash).toLocaleString() + " eCash";
  $("vReal").textContent = (s.real / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips; $("vP").textContent = s.p; $("vL").textContent = s.l; $("vT").textContent = s.t; $("vA").textContent = s.a;
  $("vDecor").textContent = "+" + Math.round(s.dec * 100) + "%";
  $("vLvl").textContent = "م" + s.lvl + " / " + s.shops + " محل";
  $("cUpg").textContent = "-" + (600 * s.lvl) + " eCash";
  s.owned.forEach(i => { if($("d"+i)){ $("d"+i).textContent = "✅ مُركّب"; $("d"+i).disabled = true; } });
  localStorage.setItem("ET_V5", JSON.stringify(s));
}

setInterval(() => { s.mkt = +(0.85 + Math.random() * 0.45).toFixed(2); $("mkt").textContent = "📈 السوق: " + s.mkt + "x"; }, 10000);

const ctx = $("cvs").getContext("2d");
const truck = (fx, tx, c, l) => trucks.push({ x:fx, y:88, tx, c, l });
function draw() {
  ctx.clearRect(0,0,820,120); ctx.fillStyle="#1e293b"; ctx.fillRect(40,84,740,14);
  [{x:120,c:"#0284c7",t:"🚢 الميناء"},{x:410,c:"#d97706",t:"🏭 المصنع م"+s.lvl},{x:700,c:"#059669",t:"🏪 المحال "+s.shops}].forEach(n=>{
    ctx.fillStyle=n.c+"33"; ctx.strokeStyle=n.c; ctx.fillRect(n.x-80,10,160,60); ctx.strokeRect(n.x-80,10,160,60);
    ctx.fillStyle="#fff"; ctx.font="bold 13px sans-serif"; ctx.textAlign="center"; ctx.fillText(n.t,n.x,44);
  });
  for(let i=trucks.length-1;i>=0;i--){
    let t=trucks[i]; t.x += t.tx>t.x?5:-5; ctx.fillStyle=t.c; ctx.fillRect(t.x-14,t.y-4,28,12);
    ctx.fillStyle="#fff"; ctx.font="11px sans-serif"; ctx.fillText(t.l,t.x,t.y-8); if(Math.abs(t.x-t.tx)<6) trucks.splice(i,1);
  }
  requestAnimationFrame(draw);
}
draw();

const pay = c => { if(s.cash<c) return false; s.cash-=c; if(s.real>0) s.real=Math.max(0,s.real-c); return true; };
const gain = a => { s.cash+=a; if(s.real>0) s.real+=a; };

function decor(id, cost, bonus) {
  if(s.owned.includes(id)) return;
  if(!pay(cost)) return log("⚠️ رصيد غير كافٍ!", true);
  s.owned.push(id); s.dec += bonus; ui(); log("✨ تم تركيب الزينة وزيادة الأرباح!");
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='chips'){ if(!pay(200)) return log("⚠️ رصيد غير كافٍ!",true); s.chips+=15; truck(120,410,"#38bdf8","🔌"); log("🔌 تم شراء 15 رقاقة"); }
  if(k==='buyA'){ if(!pay(300)) return log("⚠️ رصيد غير كافٍ!",true); s.a+=10; truck(120,700,"#38bdf8","🎧"); log("🎧 تم استيراد 10 إكسسوارات"); }
  if(k==='sellA'){ if(s.a<5) return log("⚠️ لا يوجد مخزون!",true); let r=Math.round(450*m); s.a-=5; gain(r); truck(700,790,"#10b981","+"+r); log("🎧 بيع إكسسوارات +"+r); }
  if(k==='mfgP'){ if(s.chips<3||!pay(100)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.p+=5; truck(410,700,"#f59e0b","📱"); log("📱 تم تصنيع 5 هواتف"); }
  if(k==='mfgL'){ if(s.chips<4||!pay(250)) return log("⚠️ موارد ناقصة!",true); s.chips-=4; s.l+=2; truck(410,700,"#d97706","💻"); log("💻 تم تصنيع 2 حاسوب"); }
  if(k==='mfgT'){ if(s.chips<3||!pay(180)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.t+=2; truck(410,700,"#b45309","📺"); log("📺 تم تصنيع 2 شاشة"); }
  if(k==='sellP'){ if(s.p<5) return log("⚠️ لا يوجد هواتف!",true); let r=Math.round((550+(s.shops-1)*40)*m); s.p-=5; gain(r); truck(700,790,"#10b981","+"+r); log("💵 بيع 5 هواتف +"+r); }
  if(k==='sellL'){ if(s.l<2) return log("⚠️ لا يوجد حواسيب!",true); let r=Math.round((850+(s.shops-1)*70)*m); s.l-=2; gain(r); truck(700,790,"#10b981","+"+r); log("💵 بيع 2 حاسوب +"+r); }
  if(k==='exp'){ if(s.p<5||s.l<2||s.t<2) return log("⚠️ يتطلب 5 هواتف + 2 حاسوب + 2 شاشة!",true); let r=Math.round(2400*m); s.p-=5; s.l-=2; s.t-=2; gain(r); truck(700,120,"#a855f7","🌍 +"+r); log("🌍 تصدير ناجح +"+r); }
  if(k==='upg'){ let c=600*s.lvl; if(!pay(c)) return log("⚠️ تحتاج "+c+" eCash!",true); s.lvl++; s.shops++; log("⬆️ تمت الترقية للمستوى "+s.lvl); }
  ui();
}

function admin() { if(prompt("كلمة مرور المدير:")==="Admin2026" && confirm("هل تريد تصفير البيانات؟")){ localStorage.removeItem("ET_V5"); location.reload(); } }

async function connect() {
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise(r => setTimeout(r, 250));
  const p = prov || window.ethereum;
  if(!p) return log("⚠️ افتح الرابط في Chrome مع MetaMask أو متصفح Trust Wallet!", true);
  try {
    const acc = await p.request({ method: "eth_requestAccounts" });
    wallet = String(Array.isArray(acc) ? acc.at(0) : acc); prov = p;
    $("btnConn").textContent = "✅ " + wallet.slice(0,6) + "..." + wallet.slice(-4);
    log("🔗 تم ربط المحفظة بنجاح: " + wallet);
  } catch(e) { log("❌ تم إلغاء الربط", true); }
}

async function deposit() {
  if(!wallet || !prov) return log("⚠️ اربط محفظتك أولاً!", true);
  const amt = parseFloat($("amt").value);
  if(!amt || amt <= 0) return log("⚠️ أدخل مبلغاً صحيحاً", true);
  try {
    await prov.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] }).catch(()=>{});
    const wei = BigInt(Math.round(amt * 1000)) * (BigInt(10) ** BigInt(15));
    const target = VAULT_CONTRACT || TREASURY;
    const data = "0xa9059cbb" + target.replace("0x","").toLowerCase().padStart(64,"0") + wei.toString(16).padStart(64,"0");
    log("⏳ أكّد إرسال " + amt + " USDT في محفظتك...");
    const tx = await prov.request({ method: "eth_sendTransaction", params: [{ from: wallet, to: USDT_BEP20, data, gas: "0x15F90" }] });
    s.cash += amt * 1000; s.real += amt * 1000; ui();
    log("✅ تم إيداع " + amt + " USDT وإضافة الرصيد القابل للسحب! Tx: " + tx.slice(0,10));
  } catch(e) { log("❌ فشل الإيداع (تأكد من رصيد USDT و BNB للغاز)", true); }
}

async function withdraw() {
  if(!wallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if(s.real < 1000) return log("⚠️ الحد الأدنى للسحب 1.00 USDT من الرصيد الحقيقي (المودَع وأرباحه).", true);
  const usdtAmt = s.real / 1000;
  const net = +(usdtAmt * 0.95).toFixed(2);
  if(VAULT_CONTRACT && prov) {
    try {
      const wei = BigInt(Math.round(usdtAmt * 1000)) * (BigInt(10) ** BigInt(15));
      const data = "0x3ccfd60b" + wei.toString(16).padStart(64,"0");
      log("⏳ جاري تنفيذ السحب الفوري من العقد الذكي...");
      await prov.request({ method: "eth_sendTransaction", params: [{ from: wallet, to: VAULT_CONTRACT, data, gas: "0x186A0" }] });
      s.cash = Math.max(0, s.cash - s.real); s.real = 0; ui();
      return log("⚡ تم تحويل " + net + " USDT فوراً إلى محفظتك!");
    } catch(e) { return log("❌ تعذر السحب الفوري: " + e.message, true); }
  }
  s.cash = Math.max(0, s.cash - s.real); s.real = 0; ui();
  log("📤 تم تسجيل طلب سحب " + net + " USDT (ضَع عنوان عقد ElectroVault لتفعيل التحويل الآلي الفوري).");
}
ui();
