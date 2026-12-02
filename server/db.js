import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'church.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Pastor',
      branch_name TEXT DEFAULT 'All Branches',
      password_hash TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_name TEXT NOT NULL,
      location TEXT DEFAULT '',
      pastor_in_charge TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      service_times TEXT DEFAULT 'Sundays 9:00 AM',
      is_headquarters INTEGER DEFAULT 0,
      mpesa_phone TEXT DEFAULT '',
      mpesa_till TEXT DEFAULT '',
      mpesa_business_no TEXT DEFAULT '',
      mpesa_account_no TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      gender TEXT DEFAULT 'Female',
      age_group TEXT DEFAULT 'Adult',
      department TEXT DEFAULT 'General',
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      membership_status TEXT DEFAULT 'Active',
      baptized TEXT DEFAULT 'Yes',
      residence TEXT DEFAULT '',
      join_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_date TEXT NOT NULL,
      service_name TEXT NOT NULL,
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      men_count INTEGER DEFAULT 0,
      women_count INTEGER DEFAULT 0,
      youth_count INTEGER DEFAULT 0,
      children_count INTEGER DEFAULT 0,
      visitors_count INTEGER DEFAULT 0,
      total_count INTEGER DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS offerings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      service_name TEXT NOT NULL,
      category TEXT NOT NULL,
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      member_name TEXT DEFAULT 'Congregation',
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'Cash',
      reference_no TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      branch_name TEXT DEFAULT 'All Branches',
      target_amount REAL NOT NULL DEFAULT 0,
      start_date TEXT DEFAULT '',
      target_date TEXT DEFAULT '',
      status TEXT DEFAULT 'Active',
      is_public INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      entry_type TEXT NOT NULL DEFAULT 'Contribution',
      party_name TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'Mobile Money',
      reference_no TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      tx_type TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      party_name TEXT DEFAULT '',
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'Cash',
      reference_no TEXT DEFAULT '',
      source_type TEXT DEFAULT 'manual',
      source_id INTEGER DEFAULT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pledges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      purpose TEXT NOT NULL,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      pledged_amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      due_date TEXT DEFAULT '',
      status TEXT DEFAULT 'Active',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pledge_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pledge_id INTEGER REFERENCES pledges(id) ON DELETE SET NULL,
      payer_name TEXT NOT NULL,
      payer_phone TEXT NOT NULL,
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      purpose TEXT NOT NULL,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'M-Pesa / Mobile Money',
      reference_no TEXT DEFAULT '',
      checkout_request_id TEXT DEFAULT '',
      merchant_request_id TEXT DEFAULT '',
      status TEXT DEFAULT 'Pending Verification',
      verified_at TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_name TEXT NOT NULL,
      sender_phone TEXT DEFAULT '',
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      category TEXT DEFAULT 'Program Suggestion',
      message TEXT NOT NULL,
      status TEXT DEFAULT 'New',
      leader_reply TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS youth_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      location TEXT DEFAULT '',
      leader TEXT DEFAULT '',
      description TEXT DEFAULT '',
      budget REAL DEFAULT 0,
      status TEXT DEFAULT 'Upcoming',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS youth_contributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      member_name TEXT NOT NULL,
      purpose TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_method TEXT DEFAULT 'Mobile Money',
      reference_no TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sunday_school_classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_name TEXT NOT NULL,
      age_range TEXT DEFAULT '',
      teacher_name TEXT DEFAULT '',
      teacher_phone TEXT DEFAULT '',
      room TEXT DEFAULT '',
      lesson_theme TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sunday_school_children (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      age INTEGER DEFAULT 7,
      class_id INTEGER REFERENCES sunday_school_classes(id) ON DELETE SET NULL,
      parent_name TEXT DEFAULT '',
      parent_phone TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sunday_school_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_date TEXT NOT NULL,
      class_id INTEGER REFERENCES sunday_school_classes(id) ON DELETE SET NULL,
      lesson_topic TEXT NOT NULL,
      memory_verse TEXT DEFAULT '',
      attendance_count INTEGER DEFAULT 0,
      offering_amount REAL DEFAULT 0,
      teacher_notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS yearly_programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT DEFAULT '',
      title TEXT NOT NULL,
      department TEXT DEFAULT 'All Church',
      branch_name TEXT DEFAULT 'All Branches',
      location TEXT DEFAULT 'Main Sanctuary',
      lead_person TEXT DEFAULT '',
      description TEXT DEFAULT '',
      status TEXT DEFAULT 'Planned',
      is_public INTEGER DEFAULT 1,
      is_urgent INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_date TEXT NOT NULL,
      title TEXT NOT NULL,
      meeting_type TEXT DEFAULT 'Church Board',
      branch_name TEXT DEFAULT 'BFCM Headquarters Sanctuary',
      chairperson TEXT DEFAULT '',
      secretary TEXT DEFAULT '',
      attendees TEXT DEFAULT '',
      agenda TEXT DEFAULT '',
      discussions TEXT DEFAULT '',
      resolutions TEXT DEFAULT '',
      action_items TEXT DEFAULT '',
      next_meeting_date TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  ensureColumn('branches', 'mpesa_phone', "TEXT DEFAULT ''");
  ensureColumn('branches', 'mpesa_till', "TEXT DEFAULT ''");
  ensureColumn('branches', 'mpesa_business_no', "TEXT DEFAULT ''");
  ensureColumn('branches', 'mpesa_account_no', "TEXT DEFAULT ''");
  ensureColumn('members', 'branch_name', "TEXT DEFAULT 'BFCM Headquarters Sanctuary'");
  ensureColumn('attendance_records', 'branch_name', "TEXT DEFAULT 'BFCM Headquarters Sanctuary'");
  ensureColumn('offerings', 'branch_name', "TEXT DEFAULT 'BFCM Headquarters Sanctuary'");
  ensureColumn('projects', 'branch_name', "TEXT DEFAULT 'All Branches'");
  ensureColumn('transactions', 'branch_name', "TEXT DEFAULT 'BFCM Headquarters Sanctuary'");
  ensureColumn('yearly_programs', 'branch_name', "TEXT DEFAULT 'All Branches'");
  ensureColumn('yearly_programs', 'is_urgent', 'INTEGER DEFAULT 0');
  ensureColumn('meetings', 'branch_name', "TEXT DEFAULT 'BFCM Headquarters Sanctuary'");
  ensureColumn('pledge_payments', 'checkout_request_id', "TEXT DEFAULT ''");
  ensureColumn('pledge_payments', 'merchant_request_id', "TEXT DEFAULT ''");

  seedInitialData();
}

function seedInitialData() {
  const existingSetting = db.prepare('SELECT COUNT(*) as c FROM settings').get();
  if (existingSetting.c === 0) {
    const defaults = {
      churchName: 'BIBLE FAITH COVENANT MINISTRIES',
      tagline: 'Preaching the Uncompromised Word, Raising Covenant Disciples Across All Branches',
      pastorName: 'Apostle / Senior Pastor & Ministry Leadership',
      address: 'Main Covenant Sanctuary, Headquarters',
      phone: '+254 712 345 678',
      email: 'info@bfcmministries.org',
      currency: 'KES',
      paybillInfo: 'M-Pesa Paybill: 247247 • Account: BFCM PLEDGE / TITHE',
      mpesaPhoneNumber: '',
      mpesaTillNumber: '',
      mpesaBusinessNumber: '',
      mpesaAccountNumber: 'BFCM',
      yearlyTheme: '2026: Year of Covenant Grace & Expansion',
      adminPin: '1234',
      mpesaEnv: 'sandbox',
      mpesaConsumerKey: '',
      mpesaConsumerSecret: '',
      mpesaShortcode: '',
      mpesaPasskey: '',
      mpesaCallbackUrl: '',
      demoCleared: '0',
      serviceTimes: JSON.stringify([
        { day: 'Sunday', name: 'Morning Intercession', time: '7:30 AM - 8:30 AM', location: 'Main Sanctuary' },
        { day: 'Sunday', name: 'Main Covenant Worship Service', time: '9:00 AM - 12:00 PM', location: 'All BFCM Branches' },
        { day: 'Sunday', name: 'Sunday School Classes', time: '9:30 AM - 11:30 AM', location: 'Children Wing' },
        { day: 'Sunday', name: 'Youth Fellowship', time: '2:00 PM - 4:00 PM', location: 'Youth Hall' },
        { day: 'Wednesday', name: 'Midweek Word & Prayer', time: '5:30 PM - 7:00 PM', location: 'All BFCM Branches' },
      ]),
      announcements: JSON.stringify([
        { id: 1, title: 'Combined Branches Thanksgiving Sunday', date: 'This Sunday • 9:00 AM', text: 'All Bible Faith Covenant Ministries branches unite for worship, word, and covenant thanksgiving.' },
        { id: 2, title: 'Youth Empowerment & Missions Camp', date: 'Dec 18 - Dec 20', text: 'Youth members can submit contributions and pay pledges directly through this phone portal.' },
        { id: 3, title: 'Pay Pledges & Support Online', date: '24/7 Mobile Portal', text: 'Sign in with your phone number in the Participant Portal to pay pledges, support projects, or send recommendations.' },
      ]),
    };
    const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(defaults)) {
      insertSetting.run(k, v);
    }
  } else {
    // Ensure newer keys exist for upgraded DBs
    const ensureKey = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    ensureKey.run('mpesaEnv', 'sandbox');
    ensureKey.run('mpesaConsumerKey', '');
    ensureKey.run('mpesaConsumerSecret', '');
    ensureKey.run('mpesaShortcode', '');
    ensureKey.run('mpesaPasskey', '');
    ensureKey.run('mpesaCallbackUrl', '');
    ensureKey.run('mpesaPhoneNumber', '');
    ensureKey.run('mpesaTillNumber', '');
    ensureKey.run('mpesaBusinessNumber', '');
    ensureKey.run('mpesaAccountNumber', 'BFCM');
    ensureKey.run('demoCleared', '0');
  }

  // Always ensure at least one Super Admin account exists
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (username, full_name, role, branch_name, password_hash, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);
    insertUser.run('admin', 'Senior Pastor / Super Admin', 'Super Admin', 'All Branches', hashPassword('admin123'));
    insertUser.run('treasurer', 'Church Treasurer', 'Treasurer', 'All Branches', hashPassword('treasurer123'));
  }

  // Respect demoCleared flag so cleared demo data never reappears on restart
  const clearedRow = db.prepare("SELECT value FROM settings WHERE key = 'demoCleared'").get();
  if (clearedRow?.value === '1') return;

  const branchCount = db.prepare('SELECT COUNT(*) as c FROM branches').get().c;
  if (branchCount === 0) {
    const insertBranch = db.prepare(`
      INSERT INTO branches (branch_name, location, pastor_in_charge, phone, service_times, is_headquarters, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertBranch.run('BFCM Headquarters Sanctuary', 'Central Town Sanctuary', 'Senior Pastor David Kamau', '+254 712 345 678', 'Sundays 9:00 AM & Wed 5:30 PM', 1, 'Ministry Headquarters');
    insertBranch.run('BFCM Eastgate Branch', 'Eastgate Estate', 'Pastor Peter Mwangi', '+254 722 444 555', 'Sundays 9:30 AM & Thu 5:30 PM', 0, 'Growing community branch');
    insertBranch.run('BFCM Riverside Branch', 'Riverside Junction', 'Pastor Esther Njeri', '+254 733 666 777', 'Sundays 9:00 AM & Wed 6:00 PM', 0, 'Youth & family outreach center');
  }

  const memberCount = db.prepare('SELECT COUNT(*) as c FROM members').get().c;
  if (memberCount === 0) {
    const insertMember = db.prepare(`
      INSERT INTO members (full_name, phone, email, gender, age_group, department, branch_name, membership_status, baptized, residence, join_date, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertMember.run('Grace Wanjiku', '0712111222', 'grace.w@example.com', 'Female', 'Adult', 'Choir & Worship', 'BFCM Headquarters Sanctuary', 'Active', 'Yes', 'Westside Estate', '2021-03-14', 'Worship team lead');
    insertMember.run('Daniel Ochieng', '0722333444', 'daniel.o@example.com', 'Male', 'Youth', 'Youth', 'BFCM Headquarters Sanctuary', 'Active', 'Yes', 'Central Ward', '2022-06-10', 'Youth Chairman');
    insertMember.run('Faith Mutua', '0733555666', 'faith.m@example.com', 'Female', 'Youth', 'Youth', 'BFCM Eastgate Branch', 'Active', 'Yes', 'Sunrise Court', '2023-01-22', 'Youth Treasurer');
    insertMember.run('Samuel Kiprop', '0744777888', '', 'Male', 'Adult', 'Ushering', 'BFCM Headquarters Sanctuary', 'Active', 'Yes', 'Hilltop', '2020-09-05', 'Head Usher');
    insertMember.run('Mary Achieng', '0755999000', '', 'Female', 'Adult', 'Sunday School', 'BFCM Riverside Branch', 'Active', 'Yes', 'Greenview', '2019-11-18', 'Sunday School Coordinator');

    const insertAtt = db.prepare(`
      INSERT INTO attendance_records (service_date, service_name, branch_name, men_count, women_count, youth_count, children_count, visitors_count, total_count, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertAtt.run('2026-11-22', 'Main Covenant Service', 'BFCM Headquarters Sanctuary', 42, 68, 35, 29, 7, 181, 'Strong visitor turnout');
    insertAtt.run('2026-11-29', 'Main Covenant Service', 'BFCM Eastgate Branch', 28, 44, 25, 21, 5, 123, 'First Advent Sunday');
  }

  const offeringCount = db.prepare('SELECT COUNT(*) as c FROM offerings').get().c;
  if (offeringCount === 0) {
    const insertOff = db.prepare(`
      INSERT INTO offerings (date, service_name, category, branch_name, member_name, amount, payment_method, reference_no, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTx = db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedOfferings = [
      ['2026-11-22', 'Main Covenant Service', 'General Offering', 'BFCM Headquarters Sanctuary', 'Congregation', 24500, 'Cash', 'OFF-1122', 'Sunday plate offering'],
      ['2026-11-22', 'Main Covenant Service', 'Tithe', 'BFCM Headquarters Sanctuary', 'Grace Wanjiku', 8500, 'Mobile Money', 'MPESA-8821', 'Monthly tithe'],
      ['2026-11-29', 'Main Covenant Service', 'General Offering', 'BFCM Eastgate Branch', 'Congregation', 18400, 'Cash', 'OFF-1129', 'Branch worship offering'],
      ['2026-11-29', 'Main Covenant Service', 'Thanksgiving', 'BFCM Headquarters Sanctuary', 'Samuel Kiprop', 5000, 'Mobile Money', 'MPESA-9014', 'Family thanksgiving'],
    ];
    for (const o of seedOfferings) {
      const info = insertOff.run(...o);
      insertTx.run(o[0], 'Income', o[2], `${o[1]} - ${o[2]}`, o[4], o[3], o[5], o[6], o[7], 'offering', Number(info.lastInsertRowid));
    }

    insertTx.run('2026-11-25', 'Expense', 'Utilities', 'Electricity & Water Bills (November)', 'Power & Water Co.', 'BFCM Headquarters Sanctuary', 6200, 'Mobile Money', 'UTIL-1125', 'manual', null);
    insertTx.run('2026-11-28', 'Expense', 'Ministry Supplies', 'Communion & Sunday School Books', 'Christian Bookshop', 'BFCM Headquarters Sanctuary', 4800, 'Cash', 'EXP-1128', 'manual', null);
  }

  const projectCount = db.prepare('SELECT COUNT(*) as c FROM projects').get().c;
  if (projectCount === 0) {
    const p1 = db.prepare(`
      INSERT INTO projects (title, description, branch_name, target_amount, start_date, target_date, status, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('Headquarters Sanctuary Roof & Sound Project', 'Upgrading sanctuary acoustics, speakers, and extending the side canopy.', 'BFCM Headquarters Sanctuary', 350000, '2026-02-01', '2027-03-31', 'Active', 1);

    const p2 = db.prepare(`
      INSERT INTO projects (title, description, branch_name, target_amount, start_date, target_date, status, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run('Sunday School Classroom Renovation', 'New desks, painting, and teaching charts for all children classrooms.', 'All Branches', 120000, '2026-06-01', '2026-12-31', 'Active', 1);

    const insertPE = db.prepare(`
      INSERT INTO project_entries (project_id, date, entry_type, party_name, amount, payment_method, reference_no, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTx = db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const pe1 = insertPE.run(Number(p1.lastInsertRowid), '2026-11-15', 'Contribution', 'Covenant Builders Pledge Group', 95000, 'Bank Transfer', 'BNK-4410', 'November phase pledge');
    insertTx.run('2026-11-15', 'Income', 'Project Fund', 'Headquarters Sanctuary Roof & Sound Project', 'Covenant Builders Pledge Group', 'BFCM Headquarters Sanctuary', 95000, 'Bank Transfer', 'BNK-4410', 'project_entry', Number(pe1.lastInsertRowid));

    const pe2 = insertPE.run(Number(p1.lastInsertRowid), '2026-11-20', 'Expense', 'Acoustic Panels Supplier', 32000, 'Bank Transfer', 'INV-772', 'Wall acoustic panels deposit');
    insertTx.run('2026-11-20', 'Expense', 'Project Fund', 'Headquarters Sanctuary Roof & Sound Project (Expense)', 'Acoustic Panels Supplier', 'BFCM Headquarters Sanctuary', 32000, 'Bank Transfer', 'INV-772', 'project_entry', Number(pe2.lastInsertRowid));

    const pe3 = insertPE.run(Number(p2.lastInsertRowid), '2026-11-24', 'Contribution', 'Parents & Teachers Drive', 48500, 'Mobile Money', 'MPESA-5512', 'Classroom renovation drive');
    insertTx.run('2026-11-24', 'Income', 'Project Fund', 'Sunday School Classroom Renovation', 'Parents & Teachers Drive', 'All Branches', 48500, 'Mobile Money', 'MPESA-5512', 'project_entry', Number(pe3.lastInsertRowid));
  }

  const pledgeCount = db.prepare('SELECT COUNT(*) as c FROM pledges').get().c;
  if (pledgeCount === 0) {
    const firstProj = db.prepare('SELECT id FROM projects ORDER BY id ASC LIMIT 1').get();
    const insertPledge = db.prepare(`
      INSERT INTO pledges (member_name, phone, branch_name, purpose, project_id, pledged_amount, paid_amount, due_date, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const pl1 = insertPledge.run('Grace Wanjiku', '0712111222', 'BFCM Headquarters Sanctuary', 'Sanctuary Roof & Sound Pledge', firstProj?.id || null, 15000, 5000, '2026-12-31', 'Active', 'Paying in 3 installments');
    insertPledge.run('Daniel Ochieng', '0722333444', 'BFCM Headquarters Sanctuary', 'Youth Camp Sponsorship Pledge', null, 6000, 3000, '2026-12-15', 'Active', 'Youth camp support');

    db.prepare(`
      INSERT INTO pledge_payments (pledge_id, payer_name, payer_phone, branch_name, purpose, project_id, amount, payment_method, reference_no, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(Number(pl1.lastInsertRowid), 'Grace Wanjiku', '0712111222', 'BFCM Headquarters Sanctuary', 'Sanctuary Roof & Sound Pledge', firstProj?.id || null, 5000, 'M-Pesa / Mobile Money', 'UK92MPESA1', 'Pending Verification', 'Sent via phone portal');
  }

  const recCount = db.prepare('SELECT COUNT(*) as c FROM recommendations').get().c;
  if (recCount === 0) {
    const insertRec = db.prepare(`
      INSERT INTO recommendations (sender_name, sender_phone, branch_name, category, message, status, leader_reply)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertRec.run('Faith Mutua', '0733555666', 'BFCM Eastgate Branch', 'Program Suggestion', 'We recommend adding a combined branches Youth Praise Night before Christmas.', 'Reviewed', 'Great idea! Added to December special programs.');
    insertRec.run('Samuel Kiprop', '0744777888', 'BFCM Headquarters Sanctuary', 'Church Improvement', 'Let us install an extra outdoor speaker for overflow seating on Thanksgiving Sundays.', 'New', '');
  }

  const youthActCount = db.prepare('SELECT COUNT(*) as c FROM youth_activities').get().c;
  if (youthActCount === 0) {
    const insertYA = db.prepare(`
      INSERT INTO youth_activities (title, activity_date, location, leader, description, budget, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertYA.run('End-of-Year Youth Empowerment Camp', '2026-12-18', 'Oloolua Retreat Grounds', 'Daniel Ochieng', '3-day worship, mentorship, career talks, and fellowship camp.', 45000, 'Upcoming');
    insertYA.run('Community Clean-up & Hospital Visit', '2026-11-14', 'District Hospital', 'Faith Mutua', 'Youth outreach sharing care packages and praying with patients.', 12000, 'Completed');

    const insertYC = db.prepare(`
      INSERT INTO youth_contributions (date, member_name, purpose, amount, payment_method, reference_no, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTx = db.prepare(`
      INSERT INTO transactions (date, tx_type, category, description, party_name, branch_name, amount, payment_method, reference_no, source_type, source_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const yc1 = insertYC.run('2026-11-16', 'Daniel Ochieng', 'Youth Camp / Retreat', 3000, 'Mobile Money', 'YC-101', 'Camp deposit + support');
    insertTx.run('2026-11-16', 'Income', 'Youth Contribution', 'Youth: Youth Camp / Retreat', 'Daniel Ochieng', 'BFCM Headquarters Sanctuary', 3000, 'Mobile Money', 'YC-101', 'youth_contribution', Number(yc1.lastInsertRowid));

    const yc2 = insertYC.run('2026-11-23', 'Faith Mutua', 'Monthly Dues', 1500, 'Mobile Money', 'YC-102', 'Q4 youth dues');
    insertTx.run('2026-11-23', 'Income', 'Youth Contribution', 'Youth: Monthly Dues', 'Faith Mutua', 'BFCM Eastgate Branch', 1500, 'Mobile Money', 'YC-102', 'youth_contribution', Number(yc2.lastInsertRowid));
  }

  const ssClassCount = db.prepare('SELECT COUNT(*) as c FROM sunday_school_classes').get().c;
  if (ssClassCount === 0) {
    const insertClass = db.prepare(`
      INSERT INTO sunday_school_classes (class_name, age_range, teacher_name, teacher_phone, room, lesson_theme)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const c1 = insertClass.run('Little Lambs', '3 - 5 Years', 'Teacher Mary Achieng', '0755 999 000', 'Room A1', 'God Made Everything Good');
    const c2 = insertClass.run('Joyful Stars', '6 - 9 Years', 'Teacher Esther Njeri', '0711 222 333', 'Room A2', 'Heroes of Faith in the Bible');
    const c3 = insertClass.run('Young Ambassadors', '10 - 12 Years', 'Teacher Peter Mwangi', '0720 444 555', 'Room B1', 'Walking Like Jesus Every Day');

    const insertChild = db.prepare(`
      INSERT INTO sunday_school_children (full_name, age, class_id, parent_name, parent_phone, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertChild.run('Joy Wambui', 4, Number(c1.lastInsertRowid), 'Grace Wanjiku', '0712 111 222', 'Loves singing');
    insertChild.run('Caleb Kiprop', 8, Number(c2.lastInsertRowid), 'Samuel Kiprop', '0744 777 888', 'Memory verse champion');
    insertChild.run('Mercy Auma', 11, Number(c3.lastInsertRowid), 'Ruth Auma', '0729 888 111', 'Plays tambourine');

    const insertSess = db.prepare(`
      INSERT INTO sunday_school_sessions (session_date, class_id, lesson_topic, memory_verse, attendance_count, offering_amount, teacher_notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertSess.run('2026-11-29', Number(c1.lastInsertRowid), 'Noah Builds the Ark', 'Genesis 6:22', 11, 650, 'Children enjoyed coloring the ark');
    insertSess.run('2026-11-29', Number(c2.lastInsertRowid), 'David and Goliath', '1 Samuel 17:45', 14, 1100, 'Great discussion on courage');
  }

  const progCount = db.prepare('SELECT COUNT(*) as c FROM yearly_programs').get().c;
  if (progCount === 0) {
    const insertProg = db.prepare(`
      INSERT INTO yearly_programs (year, month, start_date, end_date, title, department, branch_name, location, lead_person, description, status, is_public, is_urgent)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertProg.run(2026, 1, '2026-01-11', '2026-01-18', '21-Day Prayer & Fasting Consecration', 'All Church', 'All Branches', 'All BFCM Sanctuaries', 'Senior Pastor', 'Opening the year in prayer, fasting, and vision casting.', 'Completed', 1, 0);
    insertProg.run(2026, 4, '2026-04-03', '2026-04-05', 'Easter Covenant Revival Conference', 'All Church', 'All Branches', 'BFCM Headquarters Sanctuary', 'Worship & Pastoral Team', 'Good Friday communion and Resurrection Sunday celebration.', 'Completed', 1, 0);
    insertProg.run(2026, 12, '2026-12-05', '2026-12-07', 'URGENT: 3-Day Mid-Month Prayer & Miracle Convocation', 'All Church', 'All Branches', 'BFCM Headquarters Sanctuary', 'Ministry Leadership', 'Special emergent prayer & healing nights called by leadership for all branches.', 'In Progress', 1, 1);
    insertProg.run(2026, 12, '2026-12-18', '2026-12-20', 'Youth Empowerment & Worship Camp', 'Youth', 'All Branches', 'Oloolua Retreat Grounds', 'Daniel Ochieng', 'Annual youth retreat and leadership commissioning.', 'In Progress', 1, 0);
    insertProg.run(2026, 12, '2026-12-25', '2026-12-25', 'Christmas Celebration & Love Feast', 'All Church', 'All Branches', 'Each BFCM Branch', 'Branch Pastors', 'Christmas carols, Sunday School nativity play, and community lunch.', 'Planned', 1, 0);
  }

  const meetingCount = db.prepare('SELECT COUNT(*) as c FROM meetings').get().c;
  if (meetingCount === 0) {
    const insertMeeting = db.prepare(`
      INSERT INTO meetings (meeting_date, title, meeting_type, branch_name, chairperson, secretary, attendees, agenda, discussions, resolutions, action_items, next_meeting_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertMeeting.run(
      '2026-11-15',
      'Q4 BFCM Branches & Finance Review',
      'Church Board',
      'BFCM Headquarters Sanctuary',
      'Senior Pastor David Kamau',
      'Grace Wanjiku',
      'Senior Pastor, Branch Pastors, Treasurer, Youth Chair, Sunday School Coord',
      '1. Review Q4 offerings & tithes across branches\n2. Sanctuary roof & sound project update\n3. December special convocation & Youth Camp',
      'Steady growth across Headquarters, Eastgate, and Riverside branches. Agreed to launch mobile pledge payments so members can pay from their phones.',
      'Approved KES 45,000 support budget for Youth Camp. Approved emergent December Prayer Convocation across all branches.',
      '1. Branch leaders to verify mobile pledge payments weekly.\n2. Samuel Kiprop to oversee acoustic panel installation.',
      '2026-12-13'
    );
  }
}

export default db;
