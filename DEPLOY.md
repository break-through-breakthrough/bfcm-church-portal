# Deploying BIBLE FAITH COVENANT MINISTRIES Online

Deploying online gives your website a public **HTTPS** address so:
- Any church member can open it on their phone from anywhere using mobile data.
- Phones can install it via **Add to Home Screen** (PWA).
- **M-Pesa STK Push** callbacks from Safaricom Daraja work automatically.

---

## Option 1: Deploy to Render (Recommended)

1. Push this `church-portal` folder to a GitHub repository.
2. Log in to [Render](https://render.com) and choose **New → Blueprint** (it detects `render.yaml` automatically), **or** **New → Web Service**:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Node Version:** `24` (required for built-in `node:sqlite`)
   - **Environment Variable:** `DATA_DIR=/data`
   - **Persistent Disk:** Mount `/data` (1 GB+) so `church.db` is never lost on redeploys.
3. Once deployed, Render gives you a live HTTPS URL such as `https://bfcm-church-portal.onrender.com`.

## Option 2: Deploy Using Docker (Railway / Fly.io / VPS)

```bash
docker build -t bfcm-church-portal .
docker run -d -p 3000:3000 -v bfcm_data:/data --name bfcm bfcm-church-portal
```

---

## First-Time Production Checklist

1. Sign into **Manager Portal** using `admin` / `admin123` (or Quick PIN `1234`).
2. Go to **Settings**:
   - Change the **Quick Manager PIN** and update your `admin` password or create individual leader accounts (**Pastors, Treasurers, Secretaries, Youth Leaders, Branch Pastors**).
   - Update your real **Church Phone, Email, Address, and M-Pesa Paybill Info**.
   - Click **Clear All Demo Records Now** if you want a blank ledger before adding real records.
3. **Enable M-Pesa STK Push (Optional):**
   - Get your Consumer Key, Consumer Secret, Shortcode/Paybill, and Passkey from the [Safaricom Daraja Portal](https://developer.safaricom.co.ke).
   - Enter them in **Settings → M-Pesa STK Push** (along with your public HTTPS URL as the Callback Base URL) and click **Save All Settings**.
