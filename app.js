const TREASURY = "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8";
const USDT_BEP20 = "0x55d398326f99059fF775485246999027B3197955";
const NTFY_TOPIC = "electro_zalt_baghdad_9988";
let prov = window.ethereum || null, wallet = null, trucks = [], smokes = [], coins = [], tick = 0;
let clouds = [{x:80,y:32,s:1},{x:330,y:24,s:1.2},{x:610,y:36,s:0.9}];
let walkers = [{x:580,dir:1,c:"#f43f5e"},{x:790,dir:-1,c:"#3b82f6"}];
window.addEventListener("eip6963:announceProvider", e => { if(e.detail?.provider) prov = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const s = JSON.parse(localStorage.getItem("ET_BALANCED_V1") || "null") || {
  cash:3000, real:0, energy:100, chips:15, p:5, l:2, t:1, a:5, lvl:1, shops:1, dec:0, owned:[], mkt:1.0
};
const $ = id => document.getElementById(id);
const log = (m, err=false) => { $("log").textContent = m; $("log").style.color = err ? "#f87171" : "#34d399"; };

function sfx(type) {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.connect(g); g.connect(ac.destination); const t = ac.currentTime;
    o.type = type === "coin" ? "sine" : "triangle";
    o.frequency.setValueAtTime(type === "coin" ? 980 : 280, t);
    o.frequency.setValueAtTime(type === "coin" ? 1320 : 460, t + 0.08);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.start(t); o.stop(t + 0.25);
  } catch {}
}

function tab(id, btn) {
  document.querySelectorAll(".panel").forEach(e => e.classList.remove("active"));
  document.querySelectorAll(".tbtn").forEach(e => e.classList.remove("active"));
  $("p-" + id).classList.add("active"); btn.classList.add("active");
}

function ui() {
  $("vCash").textContent = Math.round(s.cash).toLocaleString() + " eCash";
  $("vReal").textContent = (s.real / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips + " (⚡" + s.energy + "%)";
  $("vP").textContent = s.p; $("vL").textContent = s.l; $("vT").textContent = s.t; $("vA").textContent = s.a;
  $("vDecor").textContent = "+" + Math.round(s.dec * 100) + "%";
  $("vLvl").textContent = "م" + s.lvl + " / " + s.shops + " محل";
  $("cUpg").textContent = "-" + (1000 * s.lvl) + " eCash";
  s.owned.forEach(i => { if($("d"+i)){ $("d"+i).textContent = "✅ مُركّب"; $("d"+i).disabled = true; } });
  localStorage.setItem("ET_BALANCED_V1", JSON.stringify(s));
}

// تجديد الطاقة تدريجياً (+2% كل 30 ثانية) وتحديث البورصة
setInterval(() => { if(s.energy < 100) { s.energy = Math.min(100, s.energy + 2); ui(); } }, 30000);
setInterval(() => { s.mkt = +(0.92 + Math.random() * 0.18).toFixed(2); $("mkt").textContent = "📈 السوق: " + s.mkt + "x"; }, 12000);
const ctx = $("cvs").getContext("2d");
const truck = (fx, tx, c, l) => trucks.push({ x:fx, y:176, tx, c, l });
const popCoins = (x, y, txt) => { for(let i=0;i<5;i++) coins.push({ x:x+(Math.random()*30-15), y, vy:-2-Math.random()*2, life:45, txt: i===0?txt:"" }); };

function draw() {
  tick++;
  const sky = ctx.createLinearGradient(0,0,0,185); sky.addColorStop(0,"#0284c7"); sky.addColorStop(1,"#bae6fd");
  ctx.fillStyle = sky; ctx.fillRect(0,0,840,240);
  ctx.save(); ctx.translate(780,40); ctx.rotate(tick*0.01);
  ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(0,0,22,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 3;
  for(let a=0;a<8;a++){ ctx.rotate(Math.PI/4); ctx.beginPath(); ctx.moveTo(26,0); ctx.lineTo(34,0); ctx.stroke(); }
  ctx.restore();
  clouds.forEach(c => {
    c.x += 0.25; if(c.x > 870) c.x = -50;
    ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath();
    ctx.arc(c.x,c.y,15*c.s,0,Math.PI*2); ctx.arc(c.x+14*c.s,c.y-5*c.s,19*c.s,0,Math.PI*2); ctx.arc(c.x+30*c.s,c.y,14*c.s,0,Math.PI*2); ctx.fill();
  });
  ctx.fillStyle = "#0369a1"; ctx.fillRect(0,182,210,58);
  ctx.fillStyle = "#38bdf8"; for(let wx=0;wx<200;wx+=24) ctx.fillRect(wx+Math.sin(tick*0.05+wx)*4,190,14,3);
  const bob = Math.sin(tick*0.06)*3;
  ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.moveTo(22,168+bob); ctx.lineTo(115,168+bob); ctx.lineTo(100,185+bob); ctx.lineTo(35,185+bob); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillRect(45,152+bob,45,16);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(50,140+bob,16,12); ctx.fillStyle = "#0284c7"; ctx.fillRect(70,140+bob,16,12);
  ctx.fillStyle = "#22c55e"; ctx.fillRect(200,182,640,58);
  ctx.fillStyle = "#334155"; ctx.fillRect(180,184,660,26);
  ctx.fillStyle = "#facc15"; for(let rx=195;rx<830;rx+=34) ctx.fillRect(rx,196,18,3);
  ctx.fillStyle = "#94a3b8"; ctx.fillRect(115,152,95,32);
  ctx.fillStyle = "#0f172a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🚢 الميناء",162,172);
  ctx.fillStyle = "#ea580c"; ctx.fillRect(340,110,140,74);
  ctx.fillStyle = "#475569"; ctx.fillRect(455,70,18,40);
  if(tick % 25 === 0) smokes.push({x:464,y:65,r:6,a:0.85});
  ctx.save(); ctx.translate(410,138); ctx.rotate(tick*0.05);
  ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(0,0,15,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = "#ea580c"; ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏭 المصنع م"+s.lvl,410,174);
  ctx.fillStyle = "#059669"; ctx.fillRect(620,108,150,76);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(615,96,160,14);
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏪 المتجر ("+s.shops+")",695,88);
  walkers.forEach(w => {
    w.x += w.dir * 0.6; if(w.x > 800 || w.x < 570) w.dir *= -1;
    ctx.fillStyle = w.c; ctx.fillRect(w.x-5,168,10,14);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(w.x,163,5,0,Math.PI*2); ctx.fill();
  });
  for(let i=smokes.length-1;i>=0;i--){
    let sm=smokes[i]; sm.y-=0.7; sm.x+=0.4; sm.r+=0.15; sm.a-=0.012;
    ctx.fillStyle="rgba(255,255,255,"+Math.max(0,sm.a)+")"; ctx.beginPath(); ctx.arc(sm.x,sm.y,sm.r,0,Math.PI*2); ctx.fill();
    if(sm.a<=0) smokes.splice(i,1);
  }
  for(let i=trucks.length-1;i>=0;i--){
    let t=trucks[i]; t.x += t.tx>t.x?4.5:-4.5;
    ctx.fillStyle=t.c; ctx.fillRect(t.x-20,t.y-10,40,18);
    ctx.fillStyle="#0f172a"; ctx.beginPath(); ctx.arc(t.x-11,t.y+9,5,0,Math.PI*2); ctx.arc(t.x+11,t.y+9,5,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#fff"; ctx.font="bold 12px sans-serif"; ctx.fillText(t.l,t.x,t.y-15);
    if(Math.abs(t.x-t.tx)<6) trucks.splice(i,1);
  }
  for(let i=coins.length-1;i>=0;i--){
    let cn=coins[i]; cn.y+=cn.vy; cn.life--;
    ctx.fillStyle="#facc15"; ctx.beginPath(); ctx.arc(cn.x,cn.y,6,0,Math.PI*2); ctx.fill();
    if(cn.txt){ ctx.fillStyle="#fef08a"; ctx.font="bold 14px sans-serif"; ctx.fillText(cn.txt,cn.x,cn.y-12); }
    if(cn.life<=0) coins.splice(i,1);
  }
  requestAnimationFrame(draw);
}
draw();

const pay = c => { if(s.cash<c) return false; s.cash-=c; if(s.real>0) s.real=Math.max(0,s.real-c); return true; };
const gain = a => { s.cash+=a; if(s.real>0) s.real+=a; };
const useEnergy = e => { if(s.energy<e) return false; s.energy-=e; return true; };

function decor(id, cost, bonus) {
  if(s.owned.includes(id)) return;
  if(!pay(cost)) return log("⚠️ رصيد غير كافٍ لشراء الزينة!", true);
  s.owned.push(id); s.dec += bonus; sfx("build"); popCoins(695,110,"✨ +"+Math.round(bonus*100)+"%"); ui(); log("✨ تم تركيب الزينة وزيادة هامش أرباحك الدائمة!");
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='chips'){ if(!pay(300)) return log("⚠️ تحتاج 300 eCash!",true); s.chips+=15; truck(165,410,"#2563eb","🔌"); sfx("pop"); log("🔌 تم شراء 15 رقاقة خام (-300 eCash)"); }
  if(k==='buyA'){ if(!pay(400)) return log("⚠️ تحتاج 400 eCash!",true); s.a+=10; truck(165,695,"#0284c7","🎧"); sfx("pop"); log("🎧 تم استيراد 10 إكسسوارات (-400 eCash)"); }
  if(k==='sellA'){ if(s.a<5) return log("⚠️ لا يوجد مخزون كافٍ!",true); if(!useEnergy(8)) return log("⚡ الطاقة منخفضة! انتظر تجدد الطاقة.",true); let r=Math.round(240*m); s.a-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("🎧 بيع 5 إكسسوارات بربح متوازن (+"+r+")"); }
  if(k==='mfgP'){ if(s.chips<3||!pay(140)) return log("⚠️ يتطلب 3 رقائق + 140 eCash!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); s.chips-=3; s.p+=5; truck(410,695,"#f59e0b","📱"); sfx("build"); log("📱 تم تصنيع 5 هواتف"); }
  if(k==='mfgL'){ if(s.chips<4||!pay(270)) return log("⚠️ يتطلب 4 رقائق + 270 eCash!",true); if(!useEnergy(12)) return log("⚡ الطاقة منخفضة!",true); s.chips-=4; s.l+=2; truck(410,695,"#d97706","💻"); sfx("build"); log("💻 تم تصنيع 2 حاسوب"); }
  if(k==='mfgT'){ if(s.chips<3||!pay(180)) return log("⚠️ يتطلب 3 رقائق + 180 eCash!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); s.chips-=3; s.t+=2; truck(410,695,"#b45309","📺"); sfx("build"); log("📺 تم تصنيع 2 شاشة"); }
  if(k==='sellP'){ if(s.p<5) return log("⚠️ لا يوجد هواتف كافية!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); let r=Math.round((240+(s.shops-1)*15)*m); s.p-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("💵 بيع 5 هواتف (+"+r+" eCash)"); }
  if(k==='sellL'){ if(s.l<2) return log("⚠️ لا يوجد حواسيب كافية!",true); if(!useEnergy(12)) return log("⚡ الطاقة منخفضة!",true); let r=Math.round((430+(s.shops-1)*25)*m); s.l-=2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("💵 بيع 2 حاسوب (+"+r+" eCash)"); }
  if(k==='exp'){ if(s.p<5||s.l<2||s.t<2) return log("⚠️ التصدير يتطلب 5 هواتف + 2 حاسوب + 2 شاشة!",true); if(!useEnergy(20)) return log("⚡ يتطلب 20% طاقة!",true); let r=Math.round(1050*m); s.p-=5; s.l-=2; s.t-=2; gain(r); truck(695,165,"#7c3aed","🌍"); popCoins(165,120,"+"+r); sfx("coin"); log("🌍 تصدير دولي ناجح (+"+r+" eCash)"); }
  if(k==='upg'){ let c=1000*s.lvl; if(!pay(c)) return log("⚠️ الترقية تتطلب "+c+" eCash!",true); s.lvl++; s.shops++; s.energy=100; sfx("build"); popCoins(410,90,"⬆️ م"+s.lvl); log("⬆️ تمت الترقية للمستوى "+s.lvl+" وشحن الطاقة 100%!"); }
  ui();
}

function admin() { if(prompt("كلمة مرور المدير:")==="Admin2026" && confirm("تصفير البيانات؟")){ localStorage.removeItem("ET_BALANCED_V1"); location.reload(); } }

async function connect() {
  window.dispatchEvent(new Event("eip6963:requestProvider")); await new Promise(r => setTimeout(r, 250));
  const p = prov || window.ethereum;
  if(!p) return log("⚠️ افتح الرابط في Chrome مع MetaMask!", true);
  try {
    const acc = await p.request({ method: "eth_requestAccounts" });
    wallet = String(Array.isArray(acc) ? acc.at(0) : acc); prov = p;
    $("btnConn").textContent = "✅ " + wallet.slice(0,6) + "..." + wallet.slice(-4);
    sfx("coin"); log("🔗 تم ربط المحفظة بنجاح: " + wallet);
  } catch { log("❌ تم إلغاء الربط", true); }
}

async function deposit() {
  if(!wallet || !prov) return log("⚠️ اربط محفظتك أولاً!", true);
  const amt = parseFloat($("amt").value);
  if(!amt || amt < 1) return log("⚠️ الحد الأدنى للإيداع 1 USDT", true);
  try {
    await prov.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] }).catch(()=>{});
    const wei = BigInt(Math.round(amt * 1000)) * (BigInt(10) ** BigInt(15));
    const data = "0xa9059cbb" + TREASURY.replace("0x","").toLowerCase().padStart(64,"0") + wei.toString(16).padStart(64,"0");
    log("⏳ أكّد إرسال " + amt + " USDT في محفظتك...");
    await prov.request({ method: "eth_sendTransaction", params: [{ from: wallet, to: USDT_BEP20, data, gas: "0x15F90" }] });
    s.cash += amt * 1000; s.real += amt * 1000; ui(); sfx("coin"); popCoins(420,100,"+"+(amt*1000));
    fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "New Deposit" }, body: amt + " USDT from " + wallet }).catch(()=>{});
    log("✅ تم إيداع " + amt + " USDT بنجاح!");
  } catch { log("❌ فشل الإيداع (تأكد من رصيد USDT و BNB للغاز)", true); }
}

async function withdraw() {
  if(!wallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if(s.real < 5000) return log("⚠️ الحد الأدنى للسحب 5.00 USDT من الرصيد الحقيقي (المودَع وأرباحه).", true);
  const net = +((s.real / 1000) * 0.95).toFixed(2);
  s.cash = Math.max(0, s.cash - s.real); s.real = 0; ui(); sfx("coin");
  fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "Withdraw Request" }, body: net + " USDT to " + wallet }).catch(()=>{});
  log("📤 تم إرسال طلب سحب " + net + " USDT للإدارة!");
}
ui();
const TREASURY = "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8";
const USDT_BEP20 = "0x55d398326f99059fF775485246999027B3197955";
const NTFY_TOPIC = "electro_zalt_baghdad_9988";
let prov = window.ethereum || null, wallet = null, trucks = [], smokes = [], coins = [], tick = 0;
let clouds = [{x:80,y:32,s:1},{x:330,y:24,s:1.2},{x:610,y:36,s:0.9}];
let walkers = [{x:580,dir:1,c:"#f43f5e"},{x:790,dir:-1,c:"#3b82f6"}];
window.addEventListener("eip6963:announceProvider", e => { if(e.detail?.provider) prov = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const s = JSON.parse(localStorage.getItem("ET_PRO_TECH_V1") || "null") || {
  cash:3000, real:0, energy:100, chips:15, p:5, l:2, t:1, a:5, proP:0, proL:0, proH:0,
  lvl:1, shops:1, dec:0, owned:[], mkt:1.0
};
const $ = id => document.getElementById(id);
const log = (m, err=false) => { $("log").textContent = m; $("log").style.color = err ? "#f87171" : "#34d399"; };

function sfx(type) {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.connect(g); g.connect(ac.destination); const t = ac.currentTime;
    o.type = type === "coin" ? "sine" : "triangle";
    o.frequency.setValueAtTime(type === "coin" ? 980 : 280, t);
    o.frequency.setValueAtTime(type === "coin" ? 1320 : 460, t + 0.08);
    g.gain.setValueAtTime(0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.start(t); o.stop(t + 0.25);
  } catch {}
}

function tab(id, btn) {
  document.querySelectorAll(".panel").forEach(e => e.classList.remove("active"));
  document.querySelectorAll(".tbtn").forEach(e => e.classList.remove("active"));
  $("p-" + id).classList.add("active"); btn.classList.add("active");
}

function ui() {
  $("vCash").textContent = Math.round(s.cash).toLocaleString() + " eCash";
  $("vReal").textContent = (s.real / 1000).toFixed(2) + " USDT";
  $("vChips").textContent = s.chips + " (⚡" + s.energy + "%)";
  $("vP").textContent = s.p; $("vL").textContent = s.l; $("vT").textContent = s.t; $("vA").textContent = s.a;
  $("vProP").textContent = s.proP; $("vProL").textContent = s.proL; $("vProH").textContent = s.proH;
  $("vDecor").textContent = "+" + Math.round(s.dec * 100) + "%";
  $("vLvl").textContent = "م" + s.lvl + " / " + s.shops + " محل";
  $("cUpg").textContent = "-" + (1000 * s.lvl).toLocaleString() + " eCash";
  s.owned.forEach(i => { if($("d"+i)){ $("d"+i).textContent = "✅ مُركّب"; $("d"+i).disabled = true; } });
  localStorage.setItem("ET_PRO_TECH_V1", JSON.stringify(s));
}

setInterval(() => { if(s.energy < 100) { s.energy = Math.min(100, s.energy + 2); ui(); } }, 30000);
setInterval(() => { s.mkt = +(0.92 + Math.random() * 0.18).toFixed(2); $("mkt").textContent = "📈 السوق: " + s.mkt + "x"; }, 12000);

const ctx = $("cvs").getContext("2d");
const truck = (fx, tx, c, l) => trucks.push({ x:fx, y:176, tx, c, l });
const popCoins = (x, y, txt) => { for(let i=0;i<5;i++) coins.push({ x:x+(Math.random()*30-15), y, vy:-2-Math.random()*2, life:45, txt: i===0?txt:"" }); };

function draw() {
  tick++;
  const sky = ctx.createLinearGradient(0,0,0,185); sky.addColorStop(0,"#0284c7"); sky.addColorStop(1,"#bae6fd");
  ctx.fillStyle = sky; ctx.fillRect(0,0,840,240);
  ctx.save(); ctx.translate(780,40); ctx.rotate(tick*0.01);
  ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(0,0,22,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 3;
  for(let a=0;a<8;a++){ ctx.rotate(Math.PI/4); ctx.beginPath(); ctx.moveTo(26,0); ctx.lineTo(34,0); ctx.stroke(); }
  ctx.restore();
  clouds.forEach(c => {
    c.x += 0.25; if(c.x > 870) c.x = -50;
    ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath();
    ctx.arc(c.x,c.y,15*c.s,0,Math.PI*2); ctx.arc(c.x+14*c.s,c.y-5*c.s,19*c.s,0,Math.PI*2); ctx.arc(c.x+30*c.s,c.y,14*c.s,0,Math.PI*2); ctx.fill();
  });
  ctx.fillStyle = "#0369a1"; ctx.fillRect(0,182,210,58);
  ctx.fillStyle = "#38bdf8"; for(let wx=0;wx<200;wx+=24) ctx.fillRect(wx+Math.sin(tick*0.05+wx)*4,190,14,3);
  const bob = Math.sin(tick*0.06)*3;
  ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.moveTo(22,168+bob); ctx.lineTo(115,168+bob); ctx.lineTo(100,185+bob); ctx.lineTo(35,185+bob); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.fillRect(45,152+bob,45,16);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(50,140+bob,16,12); ctx.fillStyle = "#0284c7"; ctx.fillRect(70,140+bob,16,12);
  ctx.fillStyle = "#22c55e"; ctx.fillRect(200,182,640,58);
  ctx.fillStyle = "#334155"; ctx.fillRect(180,184,660,26);
  ctx.fillStyle = "#facc15"; for(let rx=195;rx<830;rx+=34) ctx.fillRect(rx,196,18,3);
  ctx.fillStyle = "#94a3b8"; ctx.fillRect(115,152,95,32);
  ctx.fillStyle = "#0f172a"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🚢 الميناء",162,172);
  ctx.fillStyle = "#ea580c"; ctx.fillRect(340,110,140,74);
  ctx.fillStyle = "#475569"; ctx.fillRect(455,70,18,40);
  if(tick % 25 === 0) smokes.push({x:464,y:65,r:6,a:0.85});
  ctx.save(); ctx.translate(410,138); ctx.rotate(tick*0.05);
  ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(0,0,15,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = "#ea580c"; ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏭 المصنع م"+s.lvl,410,174);
  ctx.fillStyle = "#059669"; ctx.fillRect(620,108,150,76);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(615,96,160,14);
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏪 المتجر ("+s.shops+")",695,88);
  walkers.forEach(w => {
    w.x += w.dir * 0.6; if(w.x > 800 || w.x < 570) w.dir *= -1;
    ctx.fillStyle = w.c; ctx.fillRect(w.x-5,168,10,14);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.arc(w.x,163,5,0,Math.PI*2); ctx.fill();
  });
  for(let i=smokes.length-1;i>=0;i--){
    let sm=smokes[i]; sm.y-=0.7; sm.x+=0.4; sm.r+=0.15; sm.a-=0.012;
    ctx.fillStyle="rgba(255,255,255,"+Math.max(0,sm.a)+")"; ctx.beginPath(); ctx.arc(sm.x,sm.y,sm.r,0,Math.PI*2); ctx.fill();
    if(sm.a<=0) smokes.splice(i,1);
  }
  for(let i=trucks.length-1;i>=0;i--){
    let t=trucks[i]; t.x += t.tx>t.x?4.5:-4.5;
    ctx.fillStyle=t.c; ctx.fillRect(t.x-20,t.y-10,40,18);
    ctx.fillStyle="#0f172a"; ctx.beginPath(); ctx.arc(t.x-11,t.y+9,5,0,Math.PI*2); ctx.arc(t.x+11,t.y+9,5,0,Math.PI*2); ctx.fill();
    ctx.fillStyle="#fff"; ctx.font="bold 12px sans-serif"; ctx.fillText(t.l,t.x,t.y-15);
    if(Math.abs(t.x-t.tx)<6) trucks.splice(i,1);
  }
  for(let i=coins.length-1;i>=0;i--){
    let cn=coins[i]; cn.y+=cn.vy; cn.life--;
    ctx.fillStyle="#facc15"; ctx.beginPath(); ctx.arc(cn.x,cn.y,6,0,Math.PI*2); ctx.fill();
    if(cn.txt){ ctx.fillStyle="#fef08a"; ctx.font="bold 14px sans-serif"; ctx.fillText(cn.txt,cn.x,cn.y-12); }
    if(cn.life<=0) coins.splice(i,1);
  }
  requestAnimationFrame(draw);
}
draw();

const pay = c => { if(s.cash<c) return false; s.cash-=c; if(s.real>0) s.real=Math.max(0,s.real-c); return true; };
const gain = a => { s.cash+=a; if(s.real>0) s.real+=a; };
const useEnergy = e => { if(s.energy<e) return false; s.energy-=e; return true; };

function decor(id, cost, bonus) {
  if(s.owned.includes(id)) return;
  if(!pay(cost)) return log("⚠️ رصيد غير كافٍ لشراء الزينة!", true);
  s.owned.push(id); s.dec += bonus; sfx("build"); popCoins(695,110,"✨ +"+Math.round(bonus*100)+"%"); ui(); log("✨ تم تركيب الزينة وزيادة هامش أرباحك الدائمة!");
}

// تجارة الأجهزة الحديثة والمتطورة (ارتقاء ربحي حسب المستوى)
function proAct(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='buyP'){
    if(s.lvl < 2) return log("🔒 يتطلب ترقية المصنع إلى المستوى 2 (م2) لفتح هواتف الفلاجشيب!", true);
    if(!pay(600)) return log("⚠️ تحتاج 600 eCash لاستيراد هواتف الفلاجشيب!", true);
    s.proP += 3; truck(165,695,"#2563eb","📲"); sfx("pop"); log("📲 تم استيراد 3 هواتف فلاجشيب قابلة للطي (-600 eCash)");
  }
  if(k==='sellP'){
    if(s.proP < 3) return log("⚠️ لا يوجد هواتف فلاجشيب كافية في المتجر!", true);
    if(!useEnergy(12)) return log("⚡ الطاقة منخفضة! انتظر تجددها.", true);
    let r = Math.round(760 * m); s.proP -= 3; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("📲 تم بيع 3 هواتف فلاجشيب للنخبة بعائد +" + r + " eCash!");
  }
  if(k==='buyL'){
    if(s.lvl < 3) return log("🔒 يتطلب ترقية المصنع إلى المستوى 3 (م3) لفتح محطات الذكاء الاصطناعي!", true);
    if(!pay(1200)) return log("⚠️ تحتاج 1,200 eCash لاستيراد محطات AI!", true);
    s.proL += 2; truck(165,695,"#7c3aed","🖥️"); sfx("pop"); log("🖥️ تم استيراد 2 محطة عمل للذكاء الاصطناعي (-1,200 eCash)");
  }
  if(k==='sellL'){
    if(s.proL < 2) return log("⚠️ لا يوجد محطات AI كافية في المتجر!", true);
    if(!useEnergy(15)) return log("⚡ الطاقة منخفضة!", true);
    let r = Math.round(1560 * m); s.proL -= 2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("🖥️ تم بيع 2 محطة ذكاء اصطناعي للشركات بعائد +" + r + " eCash!");
  }
  if(k==='buyH'){
    if(s.lvl < 4) return log("🔒 يتطلب ترقية المصنع إلى المستوى 4 (م4) لفتح أنظمة المنزل الذكي!", true);
    if(!pay(2500)) return log("⚠️ تحتاج 2,500 eCash لتجهيز أنظمة المنزل الذكي!", true);
    s.proH += 2; truck(165,695,"#f59e0b","🏠"); sfx("pop"); log("🏠 تم استيراد 2 منظومة منزل ذكي وشاشات 8K (-2,500 eCash)");
  }
  if(k==='sellH'){
    if(s.proH < 2) return log("⚠️ لا يوجد أنظمة منزل ذكي كافية!", true);
    if(!useEnergy(18)) return log("⚡ الطاقة منخفضة!", true);
    let r = Math.round(3375 * m); s.proH -= 2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("🏠 صفقة كبرى! بيع 2 منظومة منزل ذكي بعائد +" + r + " eCash!");
  }
  ui();
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
$d = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ElectroCartoon'; @'
10,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("📲 تم بيع 3 هواتف فلاجشيب للنخبة بعائد +" + r + " eCash!");
  }
  if(k==='buyL'){
    if(s.lvl < 3) return log("🔒 يتطلب ترقية المصنع إلى المستوى 3 (م3) لفتح محطات الذكاء الاصطناعي!", true);
    if(!pay(1200)) return log("⚠️ تحتاج 1,200 eCash لاستيراد محطات AI!", true);
    s.proL += 2; truck(165,695,"#7c3aed","🖥️"); sfx("pop"); log("🖥️ تم استيراد 2 محطة عمل للذكاء الاصطناعي (-1,200 eCash)");
  }
  if(k==='sellL'){
    if(s.proL < 2) return log("⚠️ لا يوجد محطات AI كافية في المتجر!", true);
    if(!useEnergy(15)) return log("⚡ الطاقة منخفضة!", true);
    let r = Math.round(1560 * m); s.proL -= 2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("🖥️ تم بيع 2 محطة ذكاء اصطناعي للشركات بعائد +" + r + " eCash!");
  }
  if(k==='buyH'){
    if(s.lvl < 4) return log("🔒 يتطلب ترقية المصنع إلى المستوى 4 (م4) لفتح أنظمة المنزل الذكي!", true);
    if(!pay(2500)) return log("⚠️ تحتاج 2,500 eCash لتجهيز أنظمة المنزل الذكي!", true);
    s.proH += 2; truck(165,695,"#f59e0b","🏠"); sfx("pop"); log("🏠 تم استيراد 2 منظومة منزل ذكي وشاشات 8K (-2,500 eCash)");
  }
  if(k==='sellH'){
    if(s.proH < 2) return log("⚠️ لا يوجد أنظمة منزل ذكي كافية!", true);
    if(!useEnergy(18)) return log("⚡ الطاقة منخفضة!", true);
    let r = Math.round(3375 * m); s.proH -= 2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin");
    log("🏠 صفقة كبرى! بيع 2 منظومة منزل ذكي بعائد +" + r + " eCash!");
  }
  ui();
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='chips'){ if(!pay(300)) return log("⚠️ تحتاج 300 eCash!",true); s.chips+=15; truck(165,410,"#2563eb","🔌"); sfx("pop"); log("🔌 تم شراء 15 رقاقة خام (-300 eCash)"); }
  if(k==='buyA'){ if(!pay(400)) return log("⚠️ تحتاج 400 eCash!",true); s.a+=10; truck(165,695,"#0284c7","🎧"); sfx("pop"); log("🎧 تم استيراد 10 إكسسوارات (-400 eCash)"); }
  if(k==='sellA'){ if(s.a<5) return log("⚠️ لا يوجد مخزون كافٍ!",true); if(!useEnergy(8)) return log("⚡ الطاقة منخفضة!",true); let r=Math.round(240*m); s.a-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("🎧 بيع 5 إكسسوارات (+"+r+")"); }
  if(k==='mfgP'){ if(s.chips<3||!pay(140)) return log("⚠️ يتطلب 3 رقائق + 140 eCash!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); s.chips-=3; s.p+=5; truck(410,695,"#f59e0b","📱"); sfx("build"); log("📱 تم تصنيع 5 هواتف"); }
  if(k==='mfgL'){ if(s.chips<4||!pay(270)) return log("⚠️ يتطلب 4 رقائق + 270 eCash!",true); if(!useEnergy(12)) return log("⚡ الطاقة منخفضة!",true); s.chips-=4; s.l+=2; truck(410,695,"#d97706","💻"); sfx("build"); log("💻 تم تصنيع 2 حاسوب"); }
  if(k==='mfgT'){ if(s.chips<3||!pay(180)) return log("⚠️ يتطلب 3 رقائق + 180 eCash!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); s.chips-=3; s.t+=2; truck(410,695,"#b45309","📺"); sfx("build"); log("📺 تم تصنيع 2 شاشة"); }
  if(k==='sellP'){ if(s.p<5) return log("⚠️ لا يوجد هواتف كافية!",true); if(!useEnergy(10)) return log("⚡ الطاقة منخفضة!",true); let r=Math.round((240+(s.shops-1)*15)*m); s.p-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("💵 بيع 5 هواتف (+"+r+" eCash)"); }
  if(k==='sellL'){ if(s.l<2) return log("⚠️ لا يوجد حواسيب كافية!",true); if(!useEnergy(12)) return log("⚡ الطاقة منخفضة!",true); let r=Math.round((430+(s.shops-1)*25)*m); s.l-=2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); sfx("coin"); log("💵 بيع 2 حاسوب (+"+r+" eCash)"); }
  if(k==='exp'){ if(s.p<5||s.l<2||s.t<2) return log("⚠️ التصدير يتطلب 5 هواتف + 2 حاسوب + 2 شاشة!",true); if(!useEnergy(20)) return log("⚡ يتطلب 20% طاقة!",true); let r=Math.round(1050*m); s.p-=5; s.l-=2; s.t-=2; gain(r); truck(695,165,"#7c3aed","🌍"); popCoins(165,120,"+"+r); sfx("coin"); log("🌍 تصدير دولي ناجح (+"+r+" eCash)"); }
  if(k==='upg'){ let c=1000*s.lvl; if(!pay(c)) return log("⚠️ الترقية تتطلب "+c+" eCash!",true); s.lvl++; s.shops++; s.energy=100; sfx("build"); popCoins(410,90,"⬆️ م"+s.lvl); log("⬆️ تمت الترقية للمستوى "+s.lvl+" وانفتحت فئات أجهزة أحدث!"); }
  ui();
}

function admin() { if(prompt("كلمة مرور المدير:")==="Admin2026" && confirm("تصفير البيانات؟")){ localStorage.removeItem("ET_PRO_TECH_V1"); location.reload(); } }

async function connect() {
  window.dispatchEvent(new Event("eip6963:requestProvider")); await new Promise(r => setTimeout(r, 250));
  const p = prov || window.ethereum;
  if(!p) return log("⚠️ افتح الرابط في Chrome مع MetaMask!", true);
  try {
    const acc = await p.request({ method: "eth_requestAccounts" });
    wallet = String(Array.isArray(acc) ? acc.at(0) : acc); prov = p;
    $("btnConn").textContent = "✅ " + wallet.slice(0,6) + "..." + wallet.slice(-4);
    sfx("coin"); log("🔗 تم ربط المحفظة بنجاح: " + wallet);
  } catch { log("❌ تم إلغاء الربط", true); }
}

async function deposit() {
  if(!wallet || !prov) return log("⚠️ اربط محفظتك أولاً!", true);
  const amt = parseFloat($("amt").value);
  if(!amt || amt < 1) return log("⚠️ الحد الأدنى للإيداع 1 USDT", true);
  try {
    await prov.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x38" }] }).catch(()=>{});
    const wei = BigInt(Math.round(amt * 1000)) * (BigInt(10) ** BigInt(15));
    const data = "0xa9059cbb" + TREASURY.replace("0x","").toLowerCase().padStart(64,"0") + wei.toString(16).padStart(64,"0");
    log("⏳ أكّد إرسال " + amt + " USDT في محفظتك...");
    await prov.request({ method: "eth_sendTransaction", params: [{ from: wallet, to: USDT_BEP20, data, gas: "0x15F90" }] });
    s.cash += amt * 1000; s.real += amt * 1000; ui(); sfx("coin"); popCoins(420,100,"+"+(amt*1000));
    fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "New Deposit" }, body: amt + " USDT from " + wallet }).catch(()=>{});
    log("✅ تم إيداع " + amt + " USDT بنجاح!");
  } catch { log("❌ فشل الإيداع (تأكد من رصيد USDT و BNB للغاز)", true); }
}

async function withdraw() {
  if(!wallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if(s.real < 5000) return log("⚠️ الحد الأدنى للسحب 5.00 USDT من الرصيد الحقيقي (المودَع وأرباحه).", true);
  const net = +((s.real / 1000) * 0.95).toFixed(2);
  s.cash = Math.max(0, s.cash - s.real); s.real = 0; ui(); sfx("coin");
  fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "Withdraw Request" }, body: net + " USDT to " + wallet }).catch(()=>{});
  log("📤 تم إرسال طلب سحب " + net + " USDT للإدارة!");
}
ui();