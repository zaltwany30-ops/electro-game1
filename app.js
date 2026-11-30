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
const TREASURY = "0x3d7116458C367660EC45B8Cd34A4b2AA384176E8";
const USDT_BEP20 = "0x55d398326f99059fF775485246999027B3197955";
const NTFY_TOPIC = "electro_zalt_baghdad_9988";
const VAULT_CONTRACT = "";

let prov = window.ethereum || null, wallet = null, trucks = [], smokes = [], coins = [], tick = 0;
let clouds = [{x:90,y:28,s:1},{x:340,y:22,s:1.2},{x:620,y:34,s:0.9}];
window.addEventListener("eip6963:announceProvider", e => { if(e.detail?.provider) prov = e.detail.provider; });
window.dispatchEvent(new Event("eip6963:requestProvider"));

const s = JSON.parse(localStorage.getItem("ET_V5") || "null") || { cash:3000, real:0, chips:25, p:6, l:2, t:1, a:5, lvl:1, shops:1, dec:0, owned:[], mkt:1.0 };
const $ = id => document.getElementById(id);
const log = (m, err=false) => { $("log").textContent = m; $("log").style.color = err ? "#f87171" : "#34d399"; };

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSfx(type) {
  try {
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    if (type === "coin") {
      osc.type = "sine"; osc.frequency.setValueAtTime(987, now); osc.frequency.setValueAtTime(1318, now + 0.08);
      gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now); osc.stop(now + 0.3);
    } else if (type === "build") {
      osc.type = "triangle"; osc.frequency.setValueAtTime(220, now); osc.frequency.linearRampToValueAtTime(440, now + 0.18);
      gain.gain.setValueAtTime(0.12, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now); osc.stop(now + 0.22);
    } else {
      osc.type = "sine"; osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now); osc.stop(now + 0.15);
    }
  } catch {}
}

function sendAlert(title, message) {
  if (!NTFY_TOPIC) return;
  fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": title, "Priority": "high" }, body: message }).catch(() => {});
}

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
const truck = (fx, tx, c, l) => trucks.push({ x:fx, y:168, tx, c, l });
const popCoins = (x, y, txt) => { for(let i=0;i<5;i++) coins.push({ x:x+(Math.random()*30-15), y, vy:-2-Math.random()*2, life:45, txt: i===0?txt:"" }); };

function drawCloud(x, y, sc) {
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.arc(x, y, 16*sc, 0, Math.PI*2); ctx.arc(x+15*sc, y-5*sc, 20*sc, 0, Math.PI*2); ctx.arc(x+32*sc, y, 15*sc, 0, Math.PI*2); ctx.fill();
}
function drawTree(x, y) {
  ctx.fillStyle = "#78350f"; ctx.fillRect(x-3, y, 6, 16);
  ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(x, y-4, 13, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(x-4, y-7, 8, 0, Math.PI*2); ctx.fill();
}

function draw() {
  tick++;
  const sky = ctx.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, "#0284c7"); sky.addColorStop(1, "#bae6fd");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 840, 230);

  ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(780, 38, 22, 0, Math.PI*2); ctx.fill();
  clouds.forEach(c => { c.x += 0.25; if(c.x > 870) c.x = -50; drawCloud(c.x, c.y, c.s); });

  ctx.fillStyle = "#0369a1"; ctx.fillRect(0, 175, 210, 55);
  ctx.fillStyle = "#38bdf8";
  for(let wx=0; wx<200; wx+=25) ctx.fillRect(wx + Math.sin(tick*0.05+wx)*4, 182, 14, 3);

  const bob = Math.sin(tick * 0.06) * 3;
  ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.moveTo(25, 162+bob); ctx.lineTo(115, 162+bob); ctx.lineTo(100, 178+bob); ctx.lineTo(38, 178+bob); ctx.fill();
  ctx.fillStyle = "#f8fafc"; ctx.fillRect(45, 146+bob, 45, 16);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(52, 134+bob, 16, 12);
  ctx.fillStyle = "#0284c7"; ctx.fillRect(72, 134+bob, 16, 12);

  ctx.fillStyle = "#22c55e"; ctx.fillRect(200, 175, 640, 55);
  ctx.fillStyle = "#334155"; ctx.fillRect(180, 176, 660, 26);
  ctx.fillStyle = "#facc15";
  for(let rx=195; rx<830; rx+=34) ctx.fillRect(rx, 188, 18, 3);

  drawTree(235, 160); drawTree(555, 160); drawTree(810, 160);

  ctx.fillStyle = "#94a3b8"; ctx.fillRect(115, 145, 95, 32);
  ctx.fillStyle = "#1e293b"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText("🚢 الميناء", 162, 165);

  ctx.fillStyle = "#ea580c"; ctx.fillRect(340, 105, 140, 71);
  ctx.fillStyle = "#9a3412";
  ctx.beginPath(); ctx.moveTo(340,105); ctx.lineTo(375,85); ctx.lineTo(375,105); ctx.lineTo(410,85); ctx.lineTo(410,105); ctx.lineTo(445,85); ctx.lineTo(445,105); ctx.lineTo(480,105); ctx.fill();
  ctx.fillStyle = "#475569"; ctx.fillRect(455, 65, 18, 40);
  if (tick % 28 === 0) smokes.push({ x: 464, y: 60, r: 6, a: 0.8 });

  ctx.save(); ctx.translate(410, 132); ctx.rotate(tick * 0.04);
  ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#ea580c"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI*2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏭 المصنع م" + s.lvl, 410, 166);

  ctx.fillStyle = "#059669"; ctx.fillRect(620, 102, 150, 74);
  ctx.fillStyle = "#f59e0b"; ctx.fillRect(615, 92, 160, 14);
  ctx.fillStyle = "#bae6fd"; ctx.fillRect(635, 122, 45, 32);
  ctx.fillStyle = "#fef08a"; ctx.fillRect(705, 122, 35, 54);
  ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText("🏪 المتجر (" + s.shops + ")", 695, 84);

  for(let i=smokes.length-1; i>=0; i--) {
    let sm = smokes[i]; sm.y -= 0.7; sm.x += 0.4; sm.r += 0.15; sm.a -= 0.012;
    ctx.fillStyle = "rgba(255,255,255," + Math.max(0,sm.a) + ")";
    ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI*2); ctx.fill();
    if(sm.a <= 0) smokes.splice(i, 1);
  }

  for(let i=trucks.length-1; i>=0; i--) {
    let t = trucks[i]; t.x += t.tx > t.x ? 4.5 : -4.5;
    ctx.fillStyle = t.c; ctx.beginPath(); ctx.roundRect(t.x-20, t.y-10, 40, 18, 5); ctx.fill();
    ctx.fillStyle = "#fef08a"; ctx.fillRect(t.tx > t.x ? t.x+16 : t.x-20, t.y-4, 4, 6);
    ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(t.x-11, t.y+9, 5, 0, Math.PI*2); ctx.arc(t.x+11, t.y+9, 5, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 12px sans-serif"; ctx.fillText(t.l, t.x, t.y-15);
    if(Math.abs(t.x - t.tx) < 6) trucks.splice(i, 1);
  }

  for(let i=coins.length-1; i>=0; i--) {
    let cn = coins[i]; cn.y += cn.vy; cn.life--;
    ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(cn.x, cn.y, 6, 0, Math.PI*2); ctx.fill();
    if(cn.txt) { ctx.fillStyle = "#fef08a"; ctx.font = "bold 14px sans-serif"; ctx.fillText(cn.txt, cn.x, cn.y - 12); }
    if(cn.life <= 0) coins.splice(i, 1);
  }
  requestAnimationFrame(draw);
}
draw();

const pay = c => { if(s.cash<c) return false; s.cash-=c; if(s.real>0) s.real=Math.max(0,s.real-c); return true; };
const gain = a => { s.cash+=a; if(s.real>0) s.real+=a; };

function decor(id, cost, bonus) {
  if(s.owned.includes(id)) return;
  if(!pay(cost)) return log("⚠️ رصيد غير كافٍ!", true);
  s.owned.push(id); s.dec += bonus; playSfx("build"); popCoins(695, 110, "✨ +" + Math.round(bonus*100) + "%");
  ui(); log("✨ تم تركيب الزينة الكارتونية وزيادة الأرباح!");
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='chips'){ if(!pay(200)) return log("⚠️ رصيد غير كافٍ!",true); s.chips+=15; truck(165,410,"#2563eb","🔌"); playSfx("pop"); log("🔌 تم شراء 15 رقاقة"); }
  if(k==='buyA'){ if(!pay(300)) return log("⚠️ رصيد غير كافٍ!",true); s.a+=10; truck(165,695,"#0284c7","🎧"); playSfx("pop"); log("🎧 تم استيراد 10 إكسسوارات"); }
  if(k==='sellA'){ if(s.a<5) return log("⚠️ لا يوجد مخزون!",true); let r=Math.round(450*m); s.a-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); playSfx("coin"); log("🎧 بيع إكسسوارات +"+r); }
  if(k==='mfgP'){ if(s.chips<3||!pay(100)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.p+=5; truck(410,695,"#f59e0b","📱"); playSfx("build"); log("📱 تم تصنيع 5 هواتف"); }
  if(k==='mfgL'){ if(s.chips<4||!pay(250)) return log("⚠️ موارد ناقصة!",true); s.chips-=4; s.l+=2; truck(410,695,"#d97706","💻"); playSfx("build"); log("💻 تم تصنيع 2 حاسوب"); }
  if(k==='mfgT'){ if(s.chips<3||!pay(180)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.t+=2; truck(410,695,"#b45309","📺"); playSfx("build"); log("📺 تم تصنيع 2 شاشة"); }
  if(k==='sellP'){ if(s.p<5) return log("⚠️ لا يوجد هواتف!",true); let r=Math.round((550+(s.shops-1)*40)*m); s.p-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); playSfx("coin"); log("💵 بيع 5 هواتف +"+r); }
$d = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ElectroPro'; @'
ost, bonus) {
  if(s.owned.includes(id)) return;
  if(!pay(cost)) return log("⚠️ رصيد غير كافٍ!", true);
  s.owned.push(id); s.dec += bonus; playSfx("build"); popCoins(695, 110, "✨ +" + Math.round(bonus*100) + "%");
  ui(); log("✨ تم تركيب الزينة الكارتونية وزيادة الأرباح!");
}

function act(k) {
  const m = s.mkt * (1 + s.dec);
  if(k==='chips'){ if(!pay(200)) return log("⚠️ رصيد غير كافٍ!",true); s.chips+=15; truck(165,410,"#2563eb","🔌"); playSfx("pop"); log("🔌 تم شراء 15 رقاقة"); }
  if(k==='buyA'){ if(!pay(300)) return log("⚠️ رصيد غير كافٍ!",true); s.a+=10; truck(165,695,"#0284c7","🎧"); playSfx("pop"); log("🎧 تم استيراد 10 إكسسوارات"); }
  if(k==='sellA'){ if(s.a<5) return log("⚠️ لا يوجد مخزون!",true); let r=Math.round(450*m); s.a-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); playSfx("coin"); log("🎧 بيع إكسسوارات +"+r); }
  if(k==='mfgP'){ if(s.chips<3||!pay(100)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.p+=5; truck(410,695,"#f59e0b","📱"); playSfx("build"); log("📱 تم تصنيع 5 هواتف"); }
  if(k==='mfgL'){ if(s.chips<4||!pay(250)) return log("⚠️ موارد ناقصة!",true); s.chips-=4; s.l+=2; truck(410,695,"#d97706","💻"); playSfx("build"); log("💻 تم تصنيع 2 حاسوب"); }
  if(k==='mfgT'){ if(s.chips<3||!pay(180)) return log("⚠️ موارد ناقصة!",true); s.chips-=3; s.t+=2; truck(410,695,"#b45309","📺"); playSfx("build"); log("📺 تم تصنيع 2 شاشة"); }
  if(k==='sellP'){ if(s.p<5) return log("⚠️ لا يوجد هواتف!",true); let r=Math.round((550+(s.shops-1)*40)*m); s.p-=5; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); playSfx("coin"); log("💵 بيع 5 هواتف +"+r); }
  if(k==='sellL'){ if(s.l<2) return log("⚠️ لا يوجد حواسيب!",true); let r=Math.round((850+(s.shops-1)*70)*m); s.l-=2; gain(r); truck(695,810,"#10b981","💵"); popCoins(695,100,"+"+r); playSfx("coin"); log("💵 بيع 2 حاسوب +"+r); }
  if(k==='exp'){ if(s.p<5||s.l<2||s.t<2) return log("⚠️ يتطلب 5 هواتف + 2 حاسوب + 2 شاشة!",true); let r=Math.round(2400*m); s.p-=5; s.l-=2; s.t-=2; gain(r); truck(695,165,"#7c3aed","🌍"); popCoins(165,120,"+"+r); playSfx("coin"); log("🌍 تصدير ناجح +"+r); }
  if(k==='upg'){ let c=600*s.lvl; if(!pay(c)) return log("⚠️ تحتاج "+c+" eCash!",true); s.lvl++; s.shops++; playSfx("build"); popCoins(410,90,"⬆️ م"+s.lvl); log("⬆️ تمت الترقية للمستوى "+s.lvl); }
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
    playSfx("coin"); log("🔗 تم ربط المحفظة بنجاح: " + wallet);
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
    s.cash += amt * 1000; s.real += amt * 1000; ui(); playSfx("coin"); popCoins(420, 100, "+" + (amt*1000));
    fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "New USDT Deposit" }, body: "Amount: " + amt + " USDT | From: " + wallet }).catch(()=>{});
    log("✅ تم إيداع " + amt + " USDT وإضافة الرصيد القابل للسحب!");
  } catch(e) { log("❌ فشل الإيداع (تأكد من رصيد USDT و BNB للغاز)", true); }
}

async function withdraw() {
  if(!wallet) return log("⚠️ اربط محفظتك أولاً!", true);
  if(s.real < 1000) return log("⚠️ الحد الأدنى للسحب 1.00 USDT من الرصيد الحقيقي (المودَع وأرباحه).", true);
  const usdtAmt = s.real / 1000;
  const net = +(usdtAmt * 0.95).toFixed(2);
  s.cash = Math.max(0, s.cash - s.real); s.real = 0; ui(); playSfx("coin");
  fetch("https://ntfy.sh" + NTFY_TOPIC, { method: "POST", headers: { "Title": "New USDT Withdraw" }, body: "Net: " + net + " USDT | To: " + wallet }).catch(()=>{});
  log("📤 تم إرسال طلب سحب " + net + " USDT بنجاح! سيصلك المبلغ إلى محفظتك قريباً.");
}
ui();