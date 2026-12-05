#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني نسخة الملف الواحد (index.html) من electrotycoon/{index.html,styles.css,app.js}"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
OUT = ROOT

html = io.open(os.path.join(SRC, "index.html"), encoding="utf-8").read()
css = io.open(os.path.join(SRC, "styles.css"), encoding="utf-8").read()
js = io.open(os.path.join(SRC, "app.js"), encoding="utf-8").read()

# ── 1) دمج CSS ────────────────────────────────────────────────
html = html.replace(
    '<link rel="stylesheet" href="styles.css"/>',
    "<style>\n" + css + "\n</style>"
)

# ── 2) تحميل إعدادات المستخدم من localStorage بعد CFG ────────
CFG_ANCHOR = '  API_BASE: ""\n};'
assert CFG_ANCHOR in js, "CFG anchor not found"
CFG_PATCH = CFG_ANCHOR + """

/* ── إعدادات يضبطها المستخدم من الواجهة (تُخزَّن في المتصفح) ── */
try {
  var __ov = JSON.parse(localStorage.getItem("et3_cfg") || "{}");
  Object.keys(__ov).forEach(function (k) { if (__ov[k]) CFG[k] = __ov[k]; });
  if (CFG.CHAIN_ID) CFG.CHAIN_HEX = "0x" + Number(CFG.CHAIN_ID).toString(16);
} catch (e) {}"""
js = js.replace(CFG_ANCHOR, CFG_PATCH, 1)

# ── 3) واجهة التحقق من الإيداع داخل بطاقة الإيداع ─────────────
DEP_ANCHOR = '<button id="btnCopyDep" class="btn btn-s btn-block btn-sm" style="margin-top:8px">📋 نسخ العنوان</button>'
assert DEP_ANCHOR in html, "deposit anchor not found"
DEP_UI = DEP_ANCHOR + """
            <div style="margin-top:12px;border-top:1px solid var(--line);padding-top:11px">
              <div class="p-sub" style="margin:0 0 7px">🔎 تحقّق تلقائي من التحويل عبر البلوكتشين</div>
              <input id="inTx" class="in" placeholder="0x... TxHash" autocomplete="off" spellcheck="false"/>
              <button id="btnVerifyTx" class="btn btn-g btn-block btn-sm" style="margin-top:8px">✅ تحقّق وأضف الرصيد</button>
              <div id="txStatus" class="p-sub" style="margin-top:8px;font-size:11px;line-height:1.7"></div>
            </div>"""
html = html.replace(DEP_ANCHOR, DEP_UI, 1)

# ── 4) زر الإعدادات في الهيدر ─────────────────────────────────
HDR_ANCHOR = '<button id="btnAdmin" class="btn btn-k btn-sm">🔐</button>'
assert HDR_ANCHOR in html, "header anchor not found"
html = html.replace(HDR_ANCHOR, HDR_ANCHOR + '\n      <button id="btnCfg" class="btn btn-k btn-sm" title="الإعدادات">⚙️</button>', 1)

# ── 5) نافذة الإعدادات ────────────────────────────────────────
TOAST_ANCHOR = '<div id="toast"></div>'
assert TOAST_ANCHOR in html, "toast anchor not found"
CFG_MODAL = """<div id="cfgModal" class="backdrop hidden">
  <div class="modal" style="max-width:520px">
    <div class="modal-h">⚙️ إعدادات الاتصال الحقيقي</div>
    <div class="modal-b">
      <div class="p-sub" style="margin:0 0 10px;font-size:11px;line-height:1.8">
        تُحفظ هذه القيم في متصفحك (localStorage). عنوان الخادم وحده يُستخدم للاتصال بالحساب السحابي.
      </div>
      <label class="p-sub" style="display:block;margin:0 0 4px">Google Client ID (لتفعيل دخول جوجل)</label>
      <input id="cfgGoogle" class="in" placeholder="xxxx.apps.googleusercontent.com" autocomplete="off"/>
      <label class="p-sub" style="display:block;margin:10px 0 4px">عنوان محفظة استلام USDT (BEP20)</label>
      <input id="cfgDeposit" class="in" placeholder="0x..." autocomplete="off"/>
      <label class="p-sub" style="display:block;margin:10px 0 4px">كلمة مرور الإدارة</label>
      <input id="cfgAdmin" class="in" placeholder="admin2026" autocomplete="off"/>
      <label class="p-sub" style="display:block;margin:10px 0 4px">RPC للشبكة (اختياري)</label>
      <input id="cfgRpc" class="in" placeholder="https://bsc-dataseed.binance.org" autocomplete="off"/>
      <label class="p-sub" style="display:block;margin:10px 0 4px">عنوان خادم الحساب السحابي (API Base)</label>
      <input id="cfgApi" class="in" placeholder="https://electrotycoon-cloud.onrender.com" autocomplete="off"/>
      <div class="p-sub" style="margin:6px 0 0;font-size:10.5px;line-height:1.7;color:#94a3b8">
        اتركه فارغاً للعمل محلياً. عند ضبطه يتم إنشاء حساب حقيقي على الخادم ومزامنة الرصيد والسحوبات.
      </div>
    </div>
    <div class="modal-f">
      <button id="btnCfgSave" class="btn btn-g">💾 حفظ وإعادة التحميل</button>
      <button id="btnCfgCancel" class="btn btn-k">إلغاء</button>
    </div>
  </div>
</div>
""" + TOAST_ANCHOR
html = html.replace(TOAST_ANCHOR, CFG_MODAL, 1)

# ── 6) كود الميزات الجديدة قبل نهاية IIFE ────────────────────
TAIL = "\n})();"
assert js.rstrip().endswith("})();")
idx = js.rstrip().rfind(TAIL)
extras = io.open(os.path.join(ROOT, "build", "extras.js"), encoding="utf-8").read()
js = js[:idx] + "\n" + extras + js[idx:]

# ── 7) دمج JS ────────────────────────────────────────────────
html = html.replace('<script src="app.js"></script>', "<script>\n" + js + "\n</script>")

os.makedirs(OUT, exist_ok=True)
io.open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(html)
print("built:", os.path.join(OUT, "index.html"), len(html), "bytes")
