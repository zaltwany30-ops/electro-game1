# ☁️ ElectroTycoon Cloud — خادم الحساب السحابي

خادم **Node.js بدون أي مكتبات خارجية** يمنح اللعبة حساباً حقيقياً:

| الميزة | التفاصيل |
|---|---|
| تسجيل دخول جوجل | يتحقّق من رمز Google ID على الخادم عبر `oauth2.googleapis.com/tokeninfo` (فحص `aud` و`iss` و`exp`) |
| جلسة آمنة | JWT موقّع بـ HMAC-SHA256، صالح 30 يوماً |
| ربط المحفظة | يمنع ربط عنوان BEP20 بأكثر من حساب |
| الإيداع | يتحقّق من تحويل USDT-BEP20 على شبكة BNB Smart Chain عبر `eth_getTransactionReceipt` ويمنع تكرار نفس TxHash |
| رصيد اللعبة | الخادم هو المصدر الرسمي؛ الواجهة ترسل فرق الرصيد فقط |
| السحب | طلب سحب بحد أدنى 5$ وأقصى 500$، يُخصم فوراً وينتظر موافقة الإدارة |
| السجل | سجل حركات كامل لكل مستخدم |
| التخزين | ملف JSON واحد بكتابة ذرّية (tmp + rename) — لا حاجة لقاعدة بيانات |

---

## 1) التشغيل محلياً

```bash
cd server
cp .env.example .env      # ثم عدّل القيم
node index.js             # أو: npm start
```

للتحقق:

```bash
curl http://localhost:8787/api/health
# {"ok":true,"service":"electrotycoon-cloud","version":"1.0.0","google":true,"deposit":true,"users":0}
```

ثم افتح اللعبة → ⚙️ الإعدادات → ضع في **API Base**: `http://localhost:8787` → حفظ.

> ⚠️ إذا كانت اللعبة منشورة على `https://` فلازم يكون الخادم على `https://` أيضاً (المتصفح يمنع الطلبات المختلطة).

---

## 2) متغيّرات البيئة

| المتغيّر | الوصف |
|---|---|
| `PORT` | منفذ الخادم (افتراضي 8787) |
| `GOOGLE_CLIENT_ID` | نفس المعرّف المستخدم في الواجهة |
| `JWT_SECRET` | سر توقيع الجلسات — **غيّره إلزامياً** |
| `DEPOSIT_ADDRESS` | محفظة استلام إيداعات USDT (BEP20) |
| `BSC_RPC` | عقدة BNB Smart Chain |
| `DATA_FILE` | مسار `data.json` |
| `ALLOW_ORIGIN` | نطاق الواجهة المسموح (CORS) — ضعه نطاق موقعك في الإنتاج |
| `ADMIN_KEY` | مفتاح لوحة إدارة السحوبات |

توليد سر قوي:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 3) واجهة الـ API

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/api/health` | حالة الخادم |
| POST | `/api/auth/google` | `{credential}` → `{token, user}` |
| GET | `/api/me` | بيانات الحساب (Bearer) |
| POST | `/api/wallet/link` | `{address}` |
| POST | `/api/game/result` | `{game, delta}` — يُحدّث الرصيد والسجل |
| POST | `/api/deposit/verify` | `{txHash}` — تحقّق على الشبكة + إضافة رصيد حقيقي |
| POST | `/api/withdraw/request` | `{amount, address}` |
| GET | `/api/ledger` | آخر الحركات وطلبات السحب |
| GET | `/api/admin/withdrawals?key=ADMIN_KEY` | كل طلبات السحب |
| POST | `/api/admin/withdrawals/decide?key=ADMIN_KEY` | `{id, approve}` |

كل المسارات المحمية تحتاج ترويسة: `Authorization: Bearer <token>`.

---

## 4) النشر على السحابة

### Render (الأسهل — مجاني)
1. ارفع المستودع إلى GitHub.
2. Render → **New → Web Service** → اختر المستودع.
3. Root Directory: `server` — Build: `npm install` — Start: `npm start`.
4. أضف متغيّرات البيئة من الجدول أعلاه.
5. انسخ الرابط (`https://xxx.onrender.com`) وضعه في **API Base** داخل اللعبة.

### Railway / Fly.io / VPS
- Railway: نفس الخطوات، يكتشف Node تلقائياً.
- Fly.io: `fly launch` داخل `server/` ثم `fly secrets set JWT_SECRET=... GOOGLE_CLIENT_ID=...`.
- VPS: `node index.js` خلف `nginx` + `certbot` (HTTPS إلزامي)، ويُفضّل `pm2 start index.js --name electrotycoon`.

### Docker
```bash
docker build -t electrotycoon-cloud .
docker run -d -p 8787:8787 --env-file .env -v $PWD/data:/data \
  -e DATA_FILE=/data/data.json electrotycoon-cloud
```

---

## 5) إدارة السحوبات

```bash
# عرض الطلبات
curl "https://YOUR-SERVER/api/admin/withdrawals?key=ADMIN_KEY"

# اعتماد
curl -X POST "https://YOUR-SERVER/api/admin/withdrawals/decide?key=ADMIN_KEY" \
  -H "Content-Type: application/json" -d '{"id":"abc123","approve":true}'

# رفض (يُعاد المبلغ للرصيد)
curl -X POST "https://YOUR-SERVER/api/admin/withdrawals/decide?key=ADMIN_KEY" \
  -H "Content-Type: application/json" -d '{"id":"abc123","approve":false}'
```

> الاعتماد هنا يعني **تسجيل الموافقة** فقط؛ التحويل الفعلي لـ USDT يجب أن يتم من محفظتك (يدوياً أو عبر سكربت دفع منفصل يملك المفتاح الخاص). لا تضع المفتاح الخاص على هذا الخادم.

---

## 6) ملاحظات أمنية

- الخادم لا يحفظ أي مفاتيح خاصة ولا يوقّع معاملات.
- `data.json` يحتوي بيانات المستخدمين — احتفظ بنسخ احتياطية واضبط صلاحيات الملف.
- للإنتاج الكبير استبدل ملف JSON بقاعدة بيانات (PostgreSQL/SQLite) وأضف Rate Limiting.
- `ALLOW_ORIGIN=*` مناسب للتجربة فقط؛ في الإنتاج ضع نطاق موقعك.
