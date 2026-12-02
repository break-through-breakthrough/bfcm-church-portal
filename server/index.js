import express from 'express';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import db, { initDb, hashPassword, verifyPassword } from './db.js';
import { getMpesaConfig, initiateStkPush } from './mpesa.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

initDb();

const app = express();
app.use(express.json({ limit: '2mb' }));

// Map<token, { id, username, full_name, role, branch_name }>
const activeSessions = new Map();

function normalizePhone(phone) {
  return String(phone || '').replace(/\s+/g, '').replace(/^\+/, '');
}

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const r of rows) {
    if (r.key === 'serviceTimes' || r.key === 'announcements') {
      try {
        map[r.key] = JSON.parse(r.value);
      } catch {
        map[r.key] = [];
      }
    } else {
      map[r.key] = r.value;
    }
  }
  return map;
}

function logAudit(user, action, details = '') {
  try {
    db.prepare(`
      INSERT INTO audit_logs (actor_name, actor_role, action, details)
      VALUES (?, ?, ?, ?)
    `).run(user?.full_name || 'System', user?.role || 'System', action, details);
  } catch {
    // ignore logging error
  }
}

function requireAuth(req, res, next) {
  const token = req.headers['x-admin-token'];
  const user = token ? activeSessions.get(token) : null;
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.user = user;
  next();
}

function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'Super Admin') {
    return res.status(403).json({ error: 'Super Admin permission required for this action.' });
  }
  next();
}

// Shared helper to verify a mobile/pledge payment and post it to Offerings/Projects & Transactions
function verifyAndPostPayment(paymentId, overrideRef = '') {
  const payment = db.prepare('SELECT * FROM pledge_payments WHERE id = ?').get(paymentId);
  if (!payment) return null;
  if (payment.status === 'Verified') return payment;

  const finalRef = overrideRef || payment.reference_no || '';
  const today = payment.created_at ? payment.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10);

  db.prepare(`
    UPDATE pledge_payments
    SET status = 'Verified', reference_no = ?, verified_at = datetime('now')
    WHERE id = ?
  `).run(finalRef, payment.id);

  if (payment.pledge_id) {
    const pledge = db.prepare('SELECT * FROM pledges WHERE id = ?').get(payment.pledge_id);
    if (pledge) {
      const newPaid = Number(pledge.paid_amount || 0) + Number(payment.amount);
      const newStatus = newPaid >= Number(pledge.pledged_amount) ? 'Completed' : 'Active';
      db.prepare('UPDATE pledges SET paid_amount = ?, status = ? WHERE id = ?').run(newPaid, newStatus, pledge.id);
    }
  }

  if (payment.project_id) {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(payment.project_id);
    const pe = db.prepare(`
      INSERT INTO project_entries (project_id, date, entry_type, party_name, amount, payment_method, reference_no, notes)
      VALUES (?, ?, 'Contribution', ?, ?, ?, ?, ?)
    `).run(payment.project_id, today, payment.payer_name, payment.amount, payment.payment_method, finalRef, `Mobile Pledge Payment (${payment.payer_phone})`);

    db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, 'Income', 'Project Fund', ?, ?, ?, ?, ?, ?, 'project_entry', ?)
    `).run(today, project ? project.title : payment.purpose, payment.payer_name, payment.branch_name, payment.amount, payment.payment_method, finalRef, Number(pe.lastInsertRowid));
  } else {
    const cat = payment.purpose.toLowerCase().includes('tithe')
      ? 'Tithe'
      : (payment.purpose.toLowerCase().includes('youth') ? 'Youth Offering' : 'Pledge / Support');
    const off = db.prepare(`
      INSERT INTO offerings (date, service_name, category, branch_name, member_name, amount, payment_method, reference_no, notes)
      VALUES (?, 'Mobile Portal', ?, ?, ?, ?, ?, ?, ?)
    `).run(today, cat, payment.branch_name, payment.payer_name, payment.amount, payment.payment_method, finalRef, `${payment.purpose} (${payment.payer_phone})`);

    db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, 'Income', ?, ?, ?, ?, ?, ?, ?, 'offering', ?)
    `).run(today, cat, `Phone Payment: ${payment.purpose}`, payment.payer_name, payment.branch_name, payment.amount, payment.payment_method, finalRef, Number(off.lastInsertRowid));
  }

  return db.prepare('SELECT * FROM pledge_payments WHERE id = ?').get(payment.id);
}

// ---------- AUTH ----------
app.post('/api/auth/login', (req, res) => {
  const { username, password, pin } = req.body || {};
  let sessionUser = null;

  if (username && password) {
    const userRow = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(String(username).trim());
    if (!userRow || !userRow.is_active || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }
    sessionUser = {
      id: userRow.id,
      username: userRow.username,
      full_name: userRow.full_name,
      role: userRow.role,
      branch_name: userRow.branch_name,
    };
  } else if (pin) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('adminPin');
    const expectedPin = row?.value || '1234';
    if (String(pin).trim() !== String(expectedPin).trim()) {
      return res.status(401).json({ error: 'Invalid Manager PIN' });
    }
    sessionUser = {
      id: 0,
      username: 'pin-manager',
      full_name: 'Manager (Quick PIN)',
      role: 'Super Admin',
      branch_name: 'All Branches',
    };
  } else {
    return res.status(400).json({ error: 'Enter username & password or Manager PIN' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  activeSessions.set(token, sessionUser);
  logAudit(sessionUser, 'Signed in', `Role: ${sessionUser.role}`);
  res.json({ token, user: sessionUser });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (token) activeSessions.delete(token);
  res.json({ ok: true });
});

app.get('/api/auth/check', (req, res) => {
  const token = req.headers['x-admin-token'];
  const user = token ? activeSessions.get(token) : null;
  res.json({ authenticated: Boolean(user), user: user || null });
});

// ---------- INDIVIDUAL LEADER ACCOUNTS & AUDIT LOGS ----------
app.get('/api/users', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT id, username, full_name, role, branch_name, is_active, created_at FROM users ORDER BY id ASC').all();
  res.json(rows);
});

app.post('/api/users', requireAuth, requireSuperAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.username?.trim() || !b.full_name?.trim() || !b.password || String(b.password).length < 4) {
    return res.status(400).json({ error: 'Username, full name, and password (min 4 chars) are required.' });
  }
  try {
    const info = db.prepare(`
      INSERT INTO users (username, full_name, role, branch_name, password_hash, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(b.username.trim().toLowerCase(), b.full_name.trim(), b.role || 'Pastor', b.branch_name || 'All Branches', hashPassword(b.password));
    logAudit(req.user, 'Created leader account', `${b.username} (${b.role || 'Pastor'})`);
    res.status(201).json(db.prepare('SELECT id, username, full_name, role, branch_name, is_active, created_at FROM users WHERE id = ?').get(Number(info.lastInsertRowid)));
  } catch (err) {
    res.status(400).json({ error: err.message.includes('UNIQUE') ? 'Username already exists' : err.message });
  }
});

app.put('/api/users/:id', requireAuth, requireSuperAdmin, (req, res) => {
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  db.prepare(`
    UPDATE users SET full_name=?, role=?, branch_name=?, is_active=? WHERE id = ?
  `).run(b.full_name || existing.full_name, b.role || existing.role, b.branch_name || existing.branch_name, b.is_active === false ? 0 : 1, req.params.id);

  if (b.password && String(b.password).length >= 4) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(b.password), req.params.id);
  }
  logAudit(req.user, 'Updated leader account', existing.username);
  res.json(db.prepare('SELECT id, username, full_name, role, branch_name, is_active, created_at FROM users WHERE id = ?').get(req.params.id));
});

app.delete('/api/users/:id', requireAuth, requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  if (existing.username === 'admin') return res.status(400).json({ error: 'Cannot delete the primary admin account.' });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  logAudit(req.user, 'Deleted leader account', existing.username);
  res.json({ ok: true });
});

app.get('/api/audit-logs', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all());
});

// ---------- PUBLIC & PARTICIPANT WEBSITE DATA ----------
app.get('/api/public', (req, res) => {
  const settings = getSettingsMap();
  const mpesaCfg = getMpesaConfig(settings);
  delete settings.adminPin;
  delete settings.mpesaConsumerKey;
  delete settings.mpesaConsumerSecret;
  delete settings.mpesaPasskey;

  const branches = db.prepare('SELECT * FROM branches ORDER BY is_headquarters DESC, id ASC').all();
  const projects = db.prepare(`
    SELECT p.*,
      COALESCE((SELECT SUM(CASE WHEN entry_type='Contribution' THEN amount ELSE 0 END) FROM project_entries WHERE project_id = p.id), 0) AS raised_amount,
      COALESCE((SELECT SUM(CASE WHEN entry_type='Expense' THEN amount ELSE 0 END) FROM project_entries WHERE project_id = p.id), 0) AS spent_amount
    FROM projects p
    WHERE p.is_public = 1
    ORDER BY p.status = 'Active' DESC, p.id DESC
  `).all();

  const programs = db.prepare(`
    SELECT * FROM yearly_programs
    WHERE is_public = 1
    ORDER BY is_urgent DESC, year DESC, month ASC, start_date ASC
  `).all();

  const youthActivities = db.prepare('SELECT * FROM youth_activities ORDER BY activity_date DESC LIMIT 6').all();
  const sundaySchoolClasses = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM sunday_school_children WHERE class_id = c.id) AS student_count
    FROM sunday_school_classes c ORDER BY c.id ASC
  `).all();

  const publicRecommendations = db.prepare(`
    SELECT id, sender_name, branch_name, category, message, status, leader_reply, created_at
    FROM recommendations
    WHERE status IN ('Reviewed', 'Adopted')
    ORDER BY id DESC LIMIT 6
  `).all();

  res.json({
    settings,
    mpesaConfigured: mpesaCfg.configured,
    mpesaEnv: mpesaCfg.env,
    branches,
    projects,
    programs,
    youthActivities,
    sundaySchoolClasses,
    publicRecommendations,
  });
});

// ---------- M-PESA STK PUSH (SAFARICOM DARAJA) ----------
app.post('/api/mpesa/stk-push', async (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!b.payer_name?.trim() || !b.payer_phone?.trim() || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Name, M-Pesa phone number, and valid amount are required.' });
  }

  const settings = getSettingsMap();
  const cfg = getMpesaConfig(settings);
  if (!cfg.configured) {
    return res.status(400).json({
      configured: false,
      error: 'M-Pesa STK Push is not configured yet. Leaders can enter Daraja API keys in Manager Portal → Settings, or you can enter your M-Pesa code manually.',
    });
  }

  try {
    const stkRes = await initiateStkPush(cfg, {
      phone: b.payer_phone,
      amount,
      accountRef: b.purpose || 'BFCM',
      description: `BFCM ${b.purpose || 'Support'}`,
    });

    const info = db.prepare(`
      INSERT INTO pledge_payments (pledge_id, payer_name, payer_phone, branch_name, purpose, project_id, amount, payment_method, reference_no, checkout_request_id, merchant_request_id, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'M-Pesa STK Push', '', ?, ?, 'Awaiting M-Pesa PIN', ?)
    `).run(
      b.pledge_id ? Number(b.pledge_id) : null,
      b.payer_name.trim(),
      b.payer_phone.trim(),
      b.branch_name || 'BFCM Headquarters Sanctuary',
      b.purpose || 'Pledge Payment',
      b.project_id ? Number(b.project_id) : null,
      amount,
      stkRes.CheckoutRequestID || '',
      stkRes.MerchantRequestID || '',
      b.notes || 'M-Pesa STK Push initiated from phone'
    );

    res.status(201).json({
      configured: true,
      paymentId: Number(info.lastInsertRowid),
      checkoutRequestId: stkRes.CheckoutRequestID,
      customerMessage: stkRes.CustomerMessage || 'Check your phone and enter your M-Pesa PIN.',
    });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post('/api/mpesa/callback', (req, res) => {
  try {
    const cb = req.body?.Body?.stkCallback;
    if (cb?.CheckoutRequestID) {
      const payment = db.prepare('SELECT * FROM pledge_payments WHERE checkout_request_id = ?').get(cb.CheckoutRequestID);
      if (payment) {
        if (Number(cb.ResultCode) === 0) {
          const items = cb.CallbackMetadata?.Item || [];
          const receipt = items.find((i) => i.Name === 'MpesaReceiptNumber')?.Value || cb.CheckoutRequestID;
          verifyAndPostPayment(payment.id, String(receipt));
          logAudit({ full_name: 'Safaricom M-Pesa', role: 'Automated' }, 'M-Pesa STK Confirmed', `${payment.payer_name} • ${receipt}`);
        } else {
          db.prepare("UPDATE pledge_payments SET status = 'M-Pesa Cancelled/Failed', notes = ? WHERE id = ?")
            .run(cb.ResultDesc || 'Cancelled by user', payment.id);
        }
      }
    }
  } catch (err) {
    console.error('M-Pesa callback error:', err);
  }
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

app.get('/api/mpesa/status/:checkoutRequestId', (req, res) => {
  const row = db.prepare('SELECT id, status, reference_no, amount, notes FROM pledge_payments WHERE checkout_request_id = ?').get(req.params.checkoutRequestId);
  if (!row) return res.status(404).json({ error: 'Payment not found' });
  res.json(row);
});

// ---------- PARTICIPANT PHONE PORTAL ENDPOINTS ----------
app.post('/api/participant/lookup', (req, res) => {
  const rawPhone = String(req.body?.phone || '').trim();
  if (!rawPhone || rawPhone.length < 4) {
    return res.status(400).json({ error: 'Enter your phone number to sign in.' });
  }
  const clean = normalizePhone(rawPhone);
  const tail = clean.slice(-8);

  const pledges = db.prepare(`
    SELECT p.*, pr.title AS project_title
    FROM pledges p LEFT JOIN projects pr ON p.project_id = pr.id
    WHERE REPLACE(REPLACE(p.phone, ' ', ''), '+', '') LIKE ?
    ORDER BY p.id DESC
  `).all(`%${tail}%`);

  const payments = db.prepare(`
    SELECT pp.*, pr.title AS project_title
    FROM pledge_payments pp LEFT JOIN projects pr ON pp.project_id = pr.id
    WHERE REPLACE(REPLACE(pp.payer_phone, ' ', ''), '+', '') LIKE ?
    ORDER BY pp.id DESC
  `).all(`%${tail}%`);

  const member = db.prepare(`
    SELECT full_name, phone, branch_name, department
    FROM members
    WHERE REPLACE(REPLACE(phone, ' ', ''), '+', '') LIKE ?
    LIMIT 1
  `).get(`%${tail}%`) || null;

  res.json({ member, pledges, payments });
});

app.post('/api/participant/pledges', (req, res) => {
  const b = req.body || {};
  const amount = Number(b.pledged_amount);
  if (!b.member_name?.trim() || !b.phone?.trim() || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Name, phone number, and valid pledge amount are required.' });
  }
  const info = db.prepare(`
    INSERT INTO pledges (member_name, phone, branch_name, purpose, project_id, pledged_amount, paid_amount, due_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'Active', ?)
  `).run(
    b.member_name.trim(), b.phone.trim(), b.branch_name || 'BFCM Headquarters Sanctuary',
    b.purpose || 'Church Support Pledge', b.project_id ? Number(b.project_id) : null,
    amount, b.due_date || '', b.notes || ''
  );
  res.status(201).json(db.prepare('SELECT * FROM pledges WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.post('/api/participant/pay', (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!b.payer_name?.trim() || !b.payer_phone?.trim() || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Name, phone number, and valid payment amount are required.' });
  }
  const info = db.prepare(`
    INSERT INTO pledge_payments (pledge_id, payer_name, payer_phone, branch_name, purpose, project_id, amount, payment_method, reference_no, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending Verification', ?)
  `).run(
    b.pledge_id ? Number(b.pledge_id) : null, b.payer_name.trim(), b.payer_phone.trim(),
    b.branch_name || 'BFCM Headquarters Sanctuary', b.purpose || 'Pledge Payment',
    b.project_id ? Number(b.project_id) : null, amount,
    b.payment_method || 'M-Pesa / Mobile Money', b.reference_no || '', b.notes || ''
  );
  res.status(201).json(db.prepare('SELECT * FROM pledge_payments WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.post('/api/participant/recommendations', (req, res) => {
  const b = req.body || {};
  if (!b.sender_name?.trim() || !b.message?.trim()) {
    return res.status(400).json({ error: 'Your name and recommendation message are required.' });
  }
  const info = db.prepare(`
    INSERT INTO recommendations (sender_name, sender_phone, branch_name, category, message, status)
    VALUES (?, ?, ?, ?, ?, 'New')
  `).run(b.sender_name.trim(), b.sender_phone || '', b.branch_name || 'BFCM Headquarters Sanctuary', b.category || 'Program Suggestion', b.message.trim());
  res.status(201).json(db.prepare('SELECT * FROM recommendations WHERE id = ?').get(Number(info.lastInsertRowid)));
});

// ---------- SETTINGS & CLEAR DEMO DATA (PROTECTED) ----------
app.get('/api/settings', requireAuth, (req, res) => {
  const settings = getSettingsMap();
  delete settings.adminPin;
  res.json(settings);
});

app.put('/api/settings', requireAuth, (req, res) => {
  const updates = req.body || {};
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  const allowed = [
    'churchName', 'tagline', 'pastorName', 'address', 'phone', 'email',
    'currency', 'paybillInfo', 'mpesaPhoneNumber', 'mpesaTillNumber', 'mpesaBusinessNumber', 'mpesaAccountNumber',
    'yearlyTheme', 'serviceTimes', 'announcements', 'newPin',
    'mpesaEnv', 'mpesaConsumerKey', 'mpesaConsumerSecret', 'mpesaShortcode', 'mpesaPasskey', 'mpesaCallbackUrl',
  ];
  for (const key of allowed) {
    if (updates[key] === undefined) continue;
    if (key === 'newPin') {
      const pinVal = String(updates.newPin).trim();
      if (pinVal.length >= 4) upsert.run('adminPin', pinVal);
      continue;
    }
    const val = (key === 'serviceTimes' || key === 'announcements')
      ? JSON.stringify(updates[key])
      : String(updates[key]);
    upsert.run(key, val);
  }
  logAudit(req.user, 'Updated church settings');
  const settings = getSettingsMap();
  delete settings.adminPin;
  res.json(settings);
});

app.post('/api/admin/clear-demo', requireAuth, requireSuperAdmin, (req, res) => {
  const { clearBranches } = req.body || {};
  const tables = [
    'offerings', 'project_entries', 'projects', 'transactions',
    'pledge_payments', 'pledges', 'recommendations',
    'attendance_records', 'members', 'youth_activities', 'youth_contributions',
    'sunday_school_sessions', 'sunday_school_children', 'sunday_school_classes',
    'yearly_programs', 'meetings',
  ];
  if (clearBranches) tables.push('branches');

  for (const t of tables) {
    db.exec(`DELETE FROM ${t};`);
  }
  db.prepare(`
    INSERT INTO settings (key, value) VALUES ('demoCleared', '1')
    ON CONFLICT(key) DO UPDATE SET value = '1'
  `).run();
  logAudit(req.user, 'Cleared demo/sample data', clearBranches ? 'Included branches' : 'Kept branches');
  res.json({ ok: true });
});

// ---------- DASHBOARD SUMMARY ----------
app.get('/api/dashboard', requireAuth, (req, res) => {
  const totalIncome = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM transactions WHERE tx_type = 'Income'`).get().v;
  const totalExpense = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM transactions WHERE tx_type = 'Expense'`).get().v;
  const totalOfferings = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM offerings WHERE category != 'Tithe'`).get().v;
  const totalTithes = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM offerings WHERE category = 'Tithe'`).get().v;
  const totalProjectRaised = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM project_entries WHERE entry_type = 'Contribution'`).get().v;
  const totalYouthContrib = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM youth_contributions`).get().v;
  const memberCount = db.prepare(`SELECT COUNT(*) AS v FROM members WHERE membership_status = 'Active'`).get().v;
  const childCount = db.prepare(`SELECT COUNT(*) AS v FROM sunday_school_children`).get().v;
  const branchesCount = db.prepare(`SELECT COUNT(*) AS v FROM branches`).get().v;
  const pendingPaymentsCount = db.prepare(`SELECT COUNT(*) AS v FROM pledge_payments WHERE status IN ('Pending Verification', 'Awaiting M-Pesa PIN')`).get().v;
  const pendingPaymentsTotal = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS v FROM pledge_payments WHERE status IN ('Pending Verification', 'Awaiting M-Pesa PIN')`).get().v;
  const newRecommendationsCount = db.prepare(`SELECT COUNT(*) AS v FROM recommendations WHERE status = 'New'`).get().v;

  const latestAttendance = db.prepare(`SELECT * FROM attendance_records ORDER BY service_date DESC, id DESC LIMIT 1`).get() || null;
  const recentTransactions = db.prepare(`SELECT * FROM transactions ORDER BY date DESC, id DESC LIMIT 8`).all();
  const upcomingPrograms = db.prepare(`SELECT * FROM yearly_programs WHERE status != 'Completed' ORDER BY is_urgent DESC, start_date ASC LIMIT 5`).all();
  const recentMeetings = db.prepare(`SELECT id, meeting_date, title, meeting_type, resolutions FROM meetings ORDER BY meeting_date DESC, id DESC LIMIT 4`).all();
  const recentMobilePayments = db.prepare(`SELECT * FROM pledge_payments ORDER BY id DESC LIMIT 5`).all();
  const offeringBreakdown = db.prepare(`
    SELECT category, SUM(amount) AS total, COUNT(*) AS entries
    FROM offerings GROUP BY category ORDER BY total DESC
  `).all();

  res.json({
    kpis: {
      totalIncome, totalExpense, netBalance: totalIncome - totalExpense,
      totalOfferings, totalTithes, totalProjectRaised, totalYouthContrib,
      memberCount, childCount, branchesCount,
      pendingPaymentsCount, pendingPaymentsTotal, newRecommendationsCount,
    },
    latestAttendance, recentTransactions, upcomingPrograms,
    recentMeetings, recentMobilePayments, offeringBreakdown,
  });
});

// ---------- CHURCH BRANCHES ----------
app.get('/api/branches', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM branches ORDER BY is_headquarters DESC, id ASC').all());
});

app.post('/api/branches', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.branch_name?.trim()) return res.status(400).json({ error: 'Branch name is required' });
  const info = db.prepare(`
    INSERT INTO branches (branch_name, location, pastor_in_charge, phone, service_times, is_headquarters, mpesa_phone, mpesa_till, mpesa_business_no, mpesa_account_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    b.branch_name.trim(), b.location || '', b.pastor_in_charge || '', b.phone || '',
    b.service_times || 'Sundays 9:00 AM', b.is_headquarters ? 1 : 0,
    b.mpesa_phone || '', b.mpesa_till || '', b.mpesa_business_no || '', b.mpesa_account_no || '',
    b.notes || ''
  );
  logAudit(req.user, 'Added branch', b.branch_name);
  res.status(201).json(db.prepare('SELECT * FROM branches WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/branches/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE branches SET branch_name=?, location=?, pastor_in_charge=?, phone=?, service_times=?, is_headquarters=?, mpesa_phone=?, mpesa_till=?, mpesa_business_no=?, mpesa_account_no=?, notes=?
    WHERE id = ?
  `).run(
    b.branch_name, b.location || '', b.pastor_in_charge || '', b.phone || '',
    b.service_times || '', b.is_headquarters ? 1 : 0,
    b.mpesa_phone || '', b.mpesa_till || '', b.mpesa_business_no || '', b.mpesa_account_no || '',
    b.notes || '', req.params.id
  );
  logAudit(req.user, 'Updated branch', b.branch_name);
  res.json(db.prepare('SELECT * FROM branches WHERE id = ?').get(req.params.id));
});

app.delete('/api/branches/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM branches WHERE id = ?').run(req.params.id);
  logAudit(req.user, 'Deleted branch', `#${req.params.id}`);
  res.json({ ok: true });
});

// ---------- PLEDGES & MOBILE PAYMENTS ----------
app.get('/api/pledges', requireAuth, (req, res) => {
  const pledges = db.prepare(`
    SELECT p.*, pr.title AS project_title
    FROM pledges p LEFT JOIN projects pr ON p.project_id = pr.id ORDER BY p.id DESC
  `).all();
  const payments = db.prepare(`
    SELECT pp.*, pr.title AS project_title
    FROM pledge_payments pp LEFT JOIN projects pr ON pp.project_id = pr.id
    ORDER BY pp.status = 'Pending Verification' DESC, pp.id DESC
  `).all();
  res.json({ pledges, payments });
});

app.post('/api/pledges', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.member_name?.trim() || !b.phone?.trim() || !Number(b.pledged_amount)) {
    return res.status(400).json({ error: 'Member name, phone, and pledged amount required' });
  }
  const info = db.prepare(`
    INSERT INTO pledges (member_name, phone, branch_name, purpose, project_id, pledged_amount, paid_amount, due_date, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(b.member_name.trim(), b.phone.trim(), b.branch_name || 'BFCM Headquarters Sanctuary', b.purpose || 'General Pledge', b.project_id ? Number(b.project_id) : null, Number(b.pledged_amount), Number(b.paid_amount || 0), b.due_date || '', b.status || 'Active', b.notes || '');
  res.status(201).json(db.prepare('SELECT * FROM pledges WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/pledges/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE pledges SET member_name=?, phone=?, branch_name=?, purpose=?, pledged_amount=?, paid_amount=?, due_date=?, status=?, notes=?
    WHERE id = ?
  `).run(b.member_name, b.phone, b.branch_name || 'BFCM Headquarters Sanctuary', b.purpose, Number(b.pledged_amount), Number(b.paid_amount || 0), b.due_date || '', b.status || 'Active', b.notes || '', req.params.id);
  res.json(db.prepare('SELECT * FROM pledges WHERE id = ?').get(req.params.id));
});

app.delete('/api/pledges/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM pledges WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/pledge-payments/:id/verify', requireAuth, (req, res) => {
  const verified = verifyAndPostPayment(req.params.id);
  if (!verified) return res.status(404).json({ error: 'Payment not found' });
  logAudit(req.user, 'Verified phone payment', `${verified.payer_name} • ${verified.amount}`);
  res.json(verified);
});

app.delete('/api/pledge-payments/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM pledge_payments WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- PARTICIPANT RECOMMENDATIONS ----------
app.get('/api/recommendations', requireAuth, (req, res) => {
  res.json(db.prepare("SELECT * FROM recommendations ORDER BY status = 'New' DESC, id DESC").all());
});

app.put('/api/recommendations/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare('UPDATE recommendations SET status = ?, leader_reply = ? WHERE id = ?')
    .run(b.status || 'Reviewed', b.leader_reply || '', req.params.id);
  logAudit(req.user, 'Reviewed recommendation', `#${req.params.id} -> ${b.status}`);
  res.json(db.prepare('SELECT * FROM recommendations WHERE id = ?').get(req.params.id));
});

app.delete('/api/recommendations/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM recommendations WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- MEMBERS & ATTENDANCE REGISTER ----------
app.get('/api/members', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM members ORDER BY full_name ASC').all());
});

app.post('/api/members', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.full_name?.trim()) return res.status(400).json({ error: 'Full name is required' });
  const info = db.prepare(`
    INSERT INTO members (full_name, phone, email, gender, age_group, department, branch_name, membership_status, baptized, residence, join_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(b.full_name.trim(), b.phone || '', b.email || '', b.gender || 'Female', b.age_group || 'Adult', b.department || 'General', b.branch_name || 'BFCM Headquarters Sanctuary', b.membership_status || 'Active', b.baptized || 'Yes', b.residence || '', b.join_date || new Date().toISOString().slice(0, 10), b.notes || '');
  res.status(201).json(db.prepare('SELECT * FROM members WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/members/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE members SET full_name=?, phone=?, email=?, gender=?, age_group=?, department=?, branch_name=?, membership_status=?, baptized=?, residence=?, join_date=?, notes=?
    WHERE id = ?
  `).run(b.full_name, b.phone || '', b.email || '', b.gender || 'Female', b.age_group || 'Adult', b.department || 'General', b.branch_name || 'BFCM Headquarters Sanctuary', b.membership_status || 'Active', b.baptized || 'Yes', b.residence || '', b.join_date || '', b.notes || '', req.params.id);
  res.json(db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id));
});

app.delete('/api/members/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM members WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/attendance', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM attendance_records ORDER BY service_date DESC, id DESC').all());
});

app.post('/api/attendance', requireAuth, (req, res) => {
  const b = req.body || {};
  const men = Number(b.men_count || 0), women = Number(b.women_count || 0), youth = Number(b.youth_count || 0), children = Number(b.children_count || 0), visitors = Number(b.visitors_count || 0);
  const total = Number(b.total_count) || (men + women + youth + children + visitors);
  const info = db.prepare(`
    INSERT INTO attendance_records (service_date, service_name, branch_name, men_count, women_count, youth_count, children_count, visitors_count, total_count, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(b.service_date || new Date().toISOString().slice(0, 10), b.service_name || 'Main Covenant Service', b.branch_name || 'BFCM Headquarters Sanctuary', men, women, youth, children, visitors, total, b.notes || '');
  res.status(201).json(db.prepare('SELECT * FROM attendance_records WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/attendance/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const men = Number(b.men_count || 0), women = Number(b.women_count || 0), youth = Number(b.youth_count || 0), children = Number(b.children_count || 0), visitors = Number(b.visitors_count || 0);
  const total = men + women + youth + children + visitors;
  db.prepare(`
    UPDATE attendance_records SET service_date=?, service_name=?, branch_name=?, men_count=?, women_count=?, youth_count=?, children_count=?, visitors_count=?, total_count=?, notes=?
    WHERE id = ?
  `).run(b.service_date, b.service_name, b.branch_name || 'BFCM Headquarters Sanctuary', men, women, youth, children, visitors, total, b.notes || '', req.params.id);
  res.json(db.prepare('SELECT * FROM attendance_records WHERE id = ?').get(req.params.id));
});

app.delete('/api/attendance/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM attendance_records WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- OFFERINGS & TITHES ----------
app.get('/api/offerings', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM offerings ORDER BY date DESC, id DESC').all());
});

app.post('/api/offerings', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid offering amount is required' });
  const date = b.date || new Date().toISOString().slice(0, 10);
  const serviceName = b.service_name || 'Main Covenant Service';
  const category = b.category || 'General Offering';
  const branchName = b.branch_name || 'BFCM Headquarters Sanctuary';
  const memberName = b.member_name?.trim() || 'Congregation';
  const method = b.payment_method || 'Cash';
  const ref = b.reference_no || '';
  const notes = b.notes || '';

  const info = db.prepare(`
    INSERT INTO offerings (date, service_name, category, branch_name, member_name, amount, payment_method, reference_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(date, serviceName, category, branchName, memberName, amount, method, ref, notes);
  const id = Number(info.lastInsertRowid);

  db.prepare(`
    INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
    VALUES (?, 'Income', ?, ?, ?, ?, ?, ?, ?, 'offering', ?)
  `).run(date, category, `${serviceName} - ${category}`, memberName, branchName, amount, method, ref, id);

  logAudit(req.user, 'Recorded offering', `${category} • ${amount}`);
  res.status(201).json(db.prepare('SELECT * FROM offerings WHERE id = ?').get(id));
});

app.put('/api/offerings/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid offering amount is required' });
  const memberName = b.member_name?.trim() || 'Congregation';
  db.prepare(`
    UPDATE offerings SET date=?, service_name=?, category=?, branch_name=?, member_name=?, amount=?, payment_method=?, reference_no=?, notes=?
    WHERE id = ?
  `).run(b.date, b.service_name, b.category, b.branch_name || 'BFCM Headquarters Sanctuary', memberName, amount, b.payment_method || 'Cash', b.reference_no || '', b.notes || '', req.params.id);

  db.prepare(`
    UPDATE transactions SET date=?, category=?, description=?, party_name=?, branch_name=?, amount=?, payment_method=?, reference_no=?
    WHERE source_type = 'offering' AND source_id = ?
  `).run(b.date, b.category, `${b.service_name} - ${b.category}`, memberName, b.branch_name || 'BFCM Headquarters Sanctuary', amount, b.payment_method || 'Cash', b.reference_no || '', req.params.id);

  logAudit(req.user, 'Edited offering', `#${req.params.id} • ${amount}`);
  res.json(db.prepare('SELECT * FROM offerings WHERE id = ?').get(req.params.id));
});

app.delete('/api/offerings/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM offerings WHERE id = ?').run(req.params.id);
  db.prepare(`DELETE FROM transactions WHERE source_type = 'offering' AND source_id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ---------- CHURCH PROJECTS & PROJECT MONEY ----------
app.get('/api/projects', requireAuth, (req, res) => {
  const projects = db.prepare(`
    SELECT p.*,
      COALESCE((SELECT SUM(CASE WHEN entry_type='Contribution' THEN amount ELSE 0 END) FROM project_entries WHERE project_id = p.id), 0) AS raised_amount,
      COALESCE((SELECT SUM(CASE WHEN entry_type='Expense' THEN amount ELSE 0 END) FROM project_entries WHERE project_id = p.id), 0) AS spent_amount
    FROM projects p ORDER BY p.status = 'Active' DESC, p.id DESC
  `).all();
  const entries = db.prepare('SELECT * FROM project_entries ORDER BY date DESC, id DESC').all();
  res.json({ projects, entries });
});

app.post('/api/projects', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) return res.status(400).json({ error: 'Project title is required' });
  const info = db.prepare(`
    INSERT INTO projects (title, description, branch_name, target_amount, start_date, target_date, status, is_public)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(b.title.trim(), b.description || '', b.branch_name || 'All Branches', Number(b.target_amount || 0), b.start_date || '', b.target_date || '', b.status || 'Active', b.is_public === false ? 0 : 1);
  res.status(201).json(db.prepare('SELECT * FROM projects WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/projects/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE projects SET title=?, description=?, branch_name=?, target_amount=?, start_date=?, target_date=?, status=?, is_public=?
    WHERE id = ?
  `).run(b.title, b.description || '', b.branch_name || 'All Branches', Number(b.target_amount || 0), b.start_date || '', b.target_date || '', b.status || 'Active', b.is_public ? 1 : 0, req.params.id);
  res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id));
});

app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const entries = db.prepare('SELECT id FROM project_entries WHERE project_id = ?').all(req.params.id);
  for (const e of entries) {
    db.prepare(`DELETE FROM transactions WHERE source_type = 'project_entry' AND source_id = ?`).run(e.id);
  }
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/projects/:id/entries', requireAuth, (req, res) => {
  const b = req.body || {};
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const amount = Number(b.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid amount required' });

  const date = b.date || new Date().toISOString().slice(0, 10);
  const entryType = b.entry_type === 'Expense' ? 'Expense' : 'Contribution';
  const party = b.party_name?.trim() || 'Well-wisher';
  const method = b.payment_method || 'Mobile Money';
  const ref = b.reference_no || '';

  const info = db.prepare(`
    INSERT INTO project_entries (project_id, date, entry_type, party_name, amount, payment_method, reference_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(project.id, date, entryType, party, amount, method, ref, b.notes || '');
  const entryId = Number(info.lastInsertRowid);

  db.prepare(`
    INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
    VALUES (?, ?, 'Project Fund', ?, ?, ?, ?, ?, ?, 'project_entry', ?)
  `).run(date, entryType === 'Expense' ? 'Expense' : 'Income', entryType === 'Expense' ? `${project.title} (Expense)` : project.title, party, project.branch_name || 'All Branches', amount, method, ref, entryId);

  res.status(201).json(db.prepare('SELECT * FROM project_entries WHERE id = ?').get(entryId));
});

app.put('/api/project-entries/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM project_entries WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(existing.project_id);
  const amount = Number(b.amount);
  const entryType = b.entry_type === 'Expense' ? 'Expense' : 'Contribution';

  db.prepare(`
    UPDATE project_entries SET date=?, entry_type=?, party_name=?, amount=?, payment_method=?, reference_no=?, notes=?
    WHERE id = ?
  `).run(b.date, entryType, b.party_name, amount, b.payment_method || 'Mobile Money', b.reference_no || '', b.notes || '', req.params.id);

  db.prepare(`
    UPDATE transactions SET date=?, tx_type=?, description=?, party_name=?, amount=?, payment_method=?, reference_no=?
    WHERE source_type = 'project_entry' AND source_id = ?
  `).run(b.date, entryType === 'Expense' ? 'Expense' : 'Income', project ? (entryType === 'Expense' ? `${project.title} (Expense)` : project.title) : 'Project Fund', b.party_name, amount, b.payment_method || 'Mobile Money', b.reference_no || '', req.params.id);

  res.json(db.prepare('SELECT * FROM project_entries WHERE id = ?').get(req.params.id));
});

app.delete('/api/project-entries/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM project_entries WHERE id = ?').run(req.params.id);
  db.prepare(`DELETE FROM transactions WHERE source_type = 'project_entry' AND source_id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ---------- MASTER TRANSACTIONS LEDGER ----------
app.get('/api/transactions', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM transactions ORDER BY date DESC, id DESC').all());
});

app.post('/api/transactions', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!amount || amount <= 0 || !b.description?.trim()) {
    return res.status(400).json({ error: 'Description and valid amount are required' });
  }
  const info = db.prepare(`
    INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', NULL)
  `).run(b.date || new Date().toISOString().slice(0, 10), b.tx_type === 'Income' ? 'Income' : 'Expense', b.category || 'Other', b.description.trim(), b.party_name || '', b.branch_name || 'BFCM Headquarters Sanctuary', amount, b.payment_method || 'Cash', b.reference_no || '');
  res.status(201).json(db.prepare('SELECT * FROM transactions WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/transactions/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid amount required' });
  db.prepare(`
    UPDATE transactions SET date=?, tx_type=?, category=?, description=?, party_name=?, branch_name=?, amount=?, payment_method=?, reference_no=?
    WHERE id = ?
  `).run(b.date, b.tx_type === 'Income' ? 'Income' : 'Expense', b.category, b.description, b.party_name || '', b.branch_name || 'BFCM Headquarters Sanctuary', amount, b.payment_method || 'Cash', b.reference_no || '', req.params.id);
  res.json(db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id));
});

app.delete('/api/transactions/:id', requireAuth, (req, res) => {
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!tx) return res.status(404).json({ error: 'Not found' });
  if (tx.source_type === 'offering' && tx.source_id) db.prepare('DELETE FROM offerings WHERE id = ?').run(tx.source_id);
  else if (tx.source_type === 'project_entry' && tx.source_id) db.prepare('DELETE FROM project_entries WHERE id = ?').run(tx.source_id);
  else if (tx.source_type === 'youth_contribution' && tx.source_id) db.prepare('DELETE FROM youth_contributions WHERE id = ?').run(tx.source_id);
  db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- YOUTH DEPARTMENT & CONTRIBUTIONS ----------
app.get('/api/youth', requireAuth, (req, res) => {
  const activities = db.prepare('SELECT * FROM youth_activities ORDER BY activity_date DESC, id DESC').all();
  const contributions = db.prepare('SELECT * FROM youth_contributions ORDER BY date DESC, id DESC').all();
  const youthMembers = db.prepare(`SELECT * FROM members WHERE department = 'Youth' OR age_group = 'Youth' ORDER BY full_name ASC`).all();
  res.json({ activities, contributions, youthMembers });
});

app.post('/api/youth/activities', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) return res.status(400).json({ error: 'Activity title required' });
  const info = db.prepare(`
    INSERT INTO youth_activities (title, activity_date, location, leader, description, budget, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(b.title.trim(), b.activity_date || new Date().toISOString().slice(0, 10), b.location || '', b.leader || '', b.description || '', Number(b.budget || 0), b.status || 'Upcoming');
  res.status(201).json(db.prepare('SELECT * FROM youth_activities WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/youth/activities/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE youth_activities SET title=?, activity_date=?, location=?, leader=?, description=?, budget=?, status=?
    WHERE id = ?
  `).run(b.title, b.activity_date, b.location || '', b.leader || '', b.description || '', Number(b.budget || 0), b.status || 'Upcoming', req.params.id);
  res.json(db.prepare('SELECT * FROM youth_activities WHERE id = ?').get(req.params.id));
});

app.delete('/api/youth/activities/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM youth_activities WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/youth/contributions', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  if (!amount || amount <= 0 || !b.member_name?.trim()) {
    return res.status(400).json({ error: 'Member name and valid amount required' });
  }
  const date = b.date || new Date().toISOString().slice(0, 10);
  const purpose = b.purpose || 'Monthly Dues';
  const method = b.payment_method || 'Mobile Money';
  const ref = b.reference_no || '';

  const info = db.prepare(`
    INSERT INTO youth_contributions (date, member_name, purpose, amount, payment_method, reference_no, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(date, b.member_name.trim(), purpose, amount, method, ref, b.notes || '');
  const id = Number(info.lastInsertRowid);

  db.prepare(`
    INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
    VALUES (?, 'Income', 'Youth Contribution', ?, ?, 'BFCM Headquarters Sanctuary', ?, ?, ?, 'youth_contribution', ?)
  `).run(date, `Youth: ${purpose}`, b.member_name.trim(), amount, method, ref, id);

  res.status(201).json(db.prepare('SELECT * FROM youth_contributions WHERE id = ?').get(id));
});

app.put('/api/youth/contributions/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const amount = Number(b.amount);
  db.prepare(`
    UPDATE youth_contributions SET date=?, member_name=?, purpose=?, amount=?, payment_method=?, reference_no=?, notes=?
    WHERE id = ?
  `).run(b.date, b.member_name, b.purpose, amount, b.payment_method || 'Mobile Money', b.reference_no || '', b.notes || '', req.params.id);

  db.prepare(`
    UPDATE transactions SET date=?, description=?, party_name=?, amount=?, payment_method=?, reference_no=?
    WHERE source_type = 'youth_contribution' AND source_id = ?
  `).run(b.date, `Youth: ${b.purpose}`, b.member_name, amount, b.payment_method || 'Mobile Money', b.reference_no || '', req.params.id);

  res.json(db.prepare('SELECT * FROM youth_contributions WHERE id = ?').get(req.params.id));
});

app.delete('/api/youth/contributions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM youth_contributions WHERE id = ?').run(req.params.id);
  db.prepare(`DELETE FROM transactions WHERE source_type = 'youth_contribution' AND source_id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ---------- SUNDAY SCHOOL DEPARTMENT ----------
app.get('/api/sunday-school', requireAuth, (req, res) => {
  const classes = db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM sunday_school_children WHERE class_id = c.id) AS student_count
    FROM sunday_school_classes c ORDER BY c.id ASC
  `).all();
  const children = db.prepare(`
    SELECT ch.*, c.class_name FROM sunday_school_children ch
    LEFT JOIN sunday_school_classes c ON ch.class_id = c.id ORDER BY ch.full_name ASC
  `).all();
  const sessions = db.prepare(`
    SELECT s.*, c.class_name FROM sunday_school_sessions s
    LEFT JOIN sunday_school_classes c ON s.class_id = c.id ORDER BY s.session_date DESC, s.id DESC
  `).all();
  res.json({ classes, children, sessions });
});

app.post('/api/sunday-school/classes', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.class_name?.trim()) return res.status(400).json({ error: 'Class name required' });
  const info = db.prepare(`
    INSERT INTO sunday_school_classes (class_name, age_range, teacher_name, teacher_phone, room, lesson_theme)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.class_name.trim(), b.age_range || '', b.teacher_name || '', b.teacher_phone || '', b.room || '', b.lesson_theme || '');
  res.status(201).json(db.prepare('SELECT * FROM sunday_school_classes WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/sunday-school/classes/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE sunday_school_classes SET class_name=?, age_range=?, teacher_name=?, teacher_phone=?, room=?, lesson_theme=?
    WHERE id = ?
  `).run(b.class_name, b.age_range || '', b.teacher_name || '', b.teacher_phone || '', b.room || '', b.lesson_theme || '', req.params.id);
  res.json(db.prepare('SELECT * FROM sunday_school_classes WHERE id = ?').get(req.params.id));
});

app.delete('/api/sunday-school/classes/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sunday_school_classes WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/sunday-school/children', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.full_name?.trim()) return res.status(400).json({ error: 'Child name required' });
  const info = db.prepare(`
    INSERT INTO sunday_school_children (full_name, age, class_id, parent_name, parent_phone, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(b.full_name.trim(), Number(b.age || 7), b.class_id ? Number(b.class_id) : null, b.parent_name || '', b.parent_phone || '', b.notes || '');
  res.status(201).json(db.prepare('SELECT * FROM sunday_school_children WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/sunday-school/children/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE sunday_school_children SET full_name=?, age=?, class_id=?, parent_name=?, parent_phone=?, notes=?
    WHERE id = ?
  `).run(b.full_name, Number(b.age || 7), b.class_id ? Number(b.class_id) : null, b.parent_name || '', b.parent_phone || '', b.notes || '', req.params.id);
  res.json(db.prepare('SELECT * FROM sunday_school_children WHERE id = ?').get(req.params.id));
});

app.delete('/api/sunday-school/children/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sunday_school_children WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/sunday-school/sessions', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.lesson_topic?.trim()) return res.status(400).json({ error: 'Lesson topic required' });
  const date = b.session_date || new Date().toISOString().slice(0, 10);
  const offeringAmt = Number(b.offering_amount || 0);
  const classId = b.class_id ? Number(b.class_id) : null;
  const info = db.prepare(`
    INSERT INTO sunday_school_sessions (session_date, class_id, lesson_topic, memory_verse, attendance_count, offering_amount, teacher_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(date, classId, b.lesson_topic.trim(), b.memory_verse || '', Number(b.attendance_count || 0), offeringAmt, b.teacher_notes || '');
  const id = Number(info.lastInsertRowid);

  if (offeringAmt > 0) {
    const cls = classId ? db.prepare('SELECT class_name FROM sunday_school_classes WHERE id = ?').get(classId) : null;
    const label = cls ? `Sunday School (${cls.class_name})` : 'Sunday School';
    db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, 'Income', 'Sunday School Offering', ?, 'Sunday School', 'BFCM Headquarters Sanctuary', ?, 'Cash', '', 'ss_session', ?)
    `).run(date, `${label} - ${b.lesson_topic.trim()}`, offeringAmt, id);
  }

  res.status(201).json(db.prepare('SELECT * FROM sunday_school_sessions WHERE id = ?').get(id));
});

app.put('/api/sunday-school/sessions/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const offeringAmt = Number(b.offering_amount || 0);
  const classId = b.class_id ? Number(b.class_id) : null;
  db.prepare(`
    UPDATE sunday_school_sessions SET session_date=?, class_id=?, lesson_topic=?, memory_verse=?, attendance_count=?, offering_amount=?, teacher_notes=?
    WHERE id = ?
  `).run(b.session_date, classId, b.lesson_topic, b.memory_verse || '', Number(b.attendance_count || 0), offeringAmt, b.teacher_notes || '', req.params.id);

  db.prepare(`DELETE FROM transactions WHERE source_type = 'ss_session' AND source_id = ?`).run(req.params.id);
  if (offeringAmt > 0) {
    const cls = classId ? db.prepare('SELECT class_name FROM sunday_school_classes WHERE id = ?').get(classId) : null;
    const label = cls ? `Sunday School (${cls.class_name})` : 'Sunday School';
    db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, 'Income', 'Sunday School Offering', ?, 'Sunday School', 'BFCM Headquarters Sanctuary', ?, 'Cash', '', 'ss_session', ?)
    `).run(b.session_date, `${label} - ${b.lesson_topic}`, offeringAmt, req.params.id);
  }

  res.json(db.prepare('SELECT * FROM sunday_school_sessions WHERE id = ?').get(req.params.id));
});

app.delete('/api/sunday-school/sessions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sunday_school_sessions WHERE id = ?').run(req.params.id);
  db.prepare(`DELETE FROM transactions WHERE source_type = 'ss_session' AND source_id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ---------- YEARLY & ERUPTING SPECIAL PROGRAMS ----------
app.get('/api/programs', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM yearly_programs ORDER BY is_urgent DESC, year DESC, month ASC, start_date ASC').all());
});

app.post('/api/programs', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim() || !b.start_date) return res.status(400).json({ error: 'Title and start date required' });
  const d = new Date(b.start_date);
  const year = Number(b.year) || d.getFullYear();
  const month = Number(b.month) || (d.getMonth() + 1);
  const info = db.prepare(`
    INSERT INTO yearly_programs (year, month, start_date, end_date, title, department, branch_name, location, lead_person, description, status, is_public, is_urgent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(year, month, b.start_date, b.end_date || b.start_date, b.title.trim(), b.department || 'All Church', b.branch_name || 'All Branches', b.location || 'Main Sanctuary', b.lead_person || '', b.description || '', b.status || 'Planned', b.is_public === false ? 0 : 1, b.is_urgent ? 1 : 0);
  res.status(201).json(db.prepare('SELECT * FROM yearly_programs WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/programs/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  const d = new Date(b.start_date);
  const year = Number(b.year) || d.getFullYear();
  const month = Number(b.month) || (d.getMonth() + 1);
  db.prepare(`
    UPDATE yearly_programs SET year=?, month=?, start_date=?, end_date=?, title=?, department=?, branch_name=?, location=?, lead_person=?, description=?, status=?, is_public=?, is_urgent=?
    WHERE id = ?
  `).run(year, month, b.start_date, b.end_date || b.start_date, b.title, b.department || 'All Church', b.branch_name || 'All Branches', b.location || '', b.lead_person || '', b.description || '', b.status || 'Planned', b.is_public ? 1 : 0, b.is_urgent ? 1 : 0, req.params.id);
  res.json(db.prepare('SELECT * FROM yearly_programs WHERE id = ?').get(req.params.id));
});

app.delete('/api/programs/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM yearly_programs WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ---------- DISCUSSED MEETINGS & MINUTES ----------
app.get('/api/meetings', requireAuth, (req, res) => {
  res.json(db.prepare('SELECT * FROM meetings ORDER BY meeting_date DESC, id DESC').all());
});

app.post('/api/meetings', requireAuth, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) return res.status(400).json({ error: 'Meeting title is required' });
  const info = db.prepare(`
    INSERT INTO meetings (meeting_date, title, meeting_type, branch_name, chairperson, secretary, attendees, agenda, discussions, resolutions, action_items, next_meeting_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(b.meeting_date || new Date().toISOString().slice(0, 10), b.title.trim(), b.meeting_type || 'Church Board', b.branch_name || 'BFCM Headquarters Sanctuary', b.chairperson || '', b.secretary || '', b.attendees || '', b.agenda || '', b.discussions || '', b.resolutions || '', b.action_items || '', b.next_meeting_date || '');
  res.status(201).json(db.prepare('SELECT * FROM meetings WHERE id = ?').get(Number(info.lastInsertRowid)));
});

app.put('/api/meetings/:id', requireAuth, (req, res) => {
  const b = req.body || {};
  db.prepare(`
    UPDATE meetings SET meeting_date=?, title=?, meeting_type=?, branch_name=?, chairperson=?, secretary=?, attendees=?, agenda=?, discussions=?, resolutions=?, action_items=?, next_meeting_date=?
    WHERE id = ?
  `).run(b.meeting_date, b.title, b.meeting_type || 'Church Board', b.branch_name || 'BFCM Headquarters Sanctuary', b.chairperson || '', b.secretary || '', b.attendees || '', b.agenda || '', b.discussions || '', b.resolutions || '', b.action_items || '', b.next_meeting_date || '', req.params.id);
  res.json(db.prepare('SELECT * FROM meetings WHERE id = ?').get(req.params.id));
});

app.delete('/api/meetings/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM meetings WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

const apiOnly = process.argv.includes('--api-only');
if (!apiOnly && fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\nBIBLE FAITH COVENANT MINISTRIES — Website & Records Server running on:`);
  console.log(`  Local:     http://localhost:${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  Phone/LAN: http://${net.address}:${PORT}`);
      }
    }
  }
  console.log('');
});
