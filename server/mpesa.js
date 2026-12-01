export function formatKenyanPhone(phone) {
  let p = String(phone || '').replace(/[\s\-()]/g, '');
  if (p.startsWith('+')) p = p.slice(1);
  if (p.startsWith('0')) p = '254' + p.slice(1);
  if (p.startsWith('7') || p.startsWith('1')) p = '254' + p;
  return p;
}

export function getMpesaConfig(settingsMap) {
  const env = (process.env.MPESA_ENV || settingsMap.mpesaEnv || 'sandbox').toLowerCase();
  const consumerKey = process.env.MPESA_CONSUMER_KEY || settingsMap.mpesaConsumerKey || '';
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET || settingsMap.mpesaConsumerSecret || '';
  const shortcode = process.env.MPESA_SHORTCODE || settingsMap.mpesaShortcode || '';
  const passkey = process.env.MPESA_PASSKEY || settingsMap.mpesaPasskey || '';
  const callbackUrl = process.env.MPESA_CALLBACK_URL || settingsMap.mpesaCallbackUrl || '';
  const baseUrl = env === 'live'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';

  const configured = Boolean(consumerKey && consumerSecret && shortcode && passkey && callbackUrl);
  return { env, consumerKey, consumerSecret, shortcode, passkey, callbackUrl, baseUrl, configured };
}

function getTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return (
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds())
  );
}

export async function initiateStkPush(cfg, { phone, amount, accountRef, description }) {
  const auth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
  const tokenRes = await fetch(`${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.errorMessage || 'Failed to authenticate with Safaricom Daraja API');
  }

  const timestamp = getTimestamp();
  const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString('base64');
  const formattedPhone = formatKenyanPhone(phone);

  const payload = {
    BusinessShortCode: cfg.shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.max(1, Math.round(Number(amount))),
    PartyA: formattedPhone,
    PartyB: cfg.shortcode,
    PhoneNumber: formattedPhone,
    CallBackURL: cfg.callbackUrl.replace(/\/$/, '') + '/api/mpesa/callback',
    AccountReference: String(accountRef || 'BFCM').slice(0, 12),
    TransactionDesc: String(description || 'BFCM Pledge Payment').slice(0, 13),
  };

  const stkRes = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const stkData = await stkRes.json();
  if (!stkRes.ok || stkData.ResponseCode !== '0') {
    throw new Error(stkData.errorMessage || stkData.ResponseDescription || 'M-Pesa STK Push rejected');
  }
  return stkData;
}
