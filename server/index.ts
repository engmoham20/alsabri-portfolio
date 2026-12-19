import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

type Project = { id: string; title: string; category: string; eyebrow: string; description: string; year: string; tags: string[]; accent: string; featured?: boolean; detail: string; image?: string; githubUrl?: string; liveUrl?: string };
type Skill = { id: string; name: string; note: string; level: number; color: string; icon: string };
type Experience = { id: string; title: string; company: string; employmentType: string; startDate: string; endDate: string; description: string; achievements: string[]; technologies: string[]; current: boolean };
type Education = { id: string; institution: string; degree: string; field: string; startDate: string; endDate: string; coursework: string; training: string };
type Certificate = { id: string; title: string; issuer: string; issueDate: string; description: string; verificationUrl: string; image?: string };
type Content = { profile: { name: string; roles: string[]; bio: string; email: string; phone: string; github: string; linkedin: string; whatsapp: string; cvUrl: string; imageUrl: string }; projects: Project[]; skills: Skill[]; experiences: Experience[]; education: Education[]; certificates: Certificate[] };
const app = express();
const port = Number(process.env.API_PORT ?? (process.env.NODE_ENV === 'production' ? process.env.PORT : undefined) ?? 4000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');
const dataFile = path.join(dataDir, 'content.json');
const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@2026!';
const db = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false } }) : null;

const fallbackContent: Content = {
  profile: { name: 'Mohammed Ahmed Alsabri', roles: ['IT Engineer', 'Flutter Developer', 'Web Developer', 'Software Developer'], bio: 'I design and build software that earns its place in the workflow — from thoughtful mobile products to dependable web systems.', email: 'eng.moham.20@gmail.com', phone: '+000 000 0000', github: 'https://github.com/', linkedin: 'https://linkedin.com/', whatsapp: 'https://wa.me/0000000000', cvUrl: '', imageUrl: '' },
  projects: [
    { id: 'pulseboard', title: 'Pulseboard', eyebrow: 'Demo case study · 01', category: 'Web applications', description: 'A calm operational dashboard concept for teams that need signal, not noise.', detail: 'Pulseboard explores how a complex data surface can feel legible in a few seconds.', year: '2025', tags: ['React', 'TypeScript', 'Data UX'], accent: '#39d7ff', featured: true, image: '', githubUrl: 'https://github.com/', liveUrl: '' },
    { id: 'fieldnote', title: 'Fieldnote', eyebrow: 'Demo case study · 02', category: 'Mobile applications', description: 'A mobile workflow for capturing on-site notes, photos, and follow-up tasks.', detail: 'Fieldnote translates a messy field workflow into a focused sequence.', year: '2024', tags: ['Flutter', 'Mobile UX', 'Offline-first'], accent: '#a78bfa', image: '', githubUrl: 'https://github.com/', liveUrl: '' },
    { id: 'atlasops', title: 'Atlas Ops', eyebrow: 'Demo case study · 03', category: 'Systems', description: 'A management system concept connecting people, processes, and measurable progress.', detail: 'Atlas Ops demonstrates a modular system architecture with clear information boundaries.', year: '2024', tags: ['Node.js', 'MySQL', 'Systems'], accent: '#34d399', image: '', githubUrl: 'https://github.com/', liveUrl: '' },
    { id: 'luma-commerce', title: 'Luma Commerce', eyebrow: 'Demo case study · 04', category: 'Web applications', description: 'A storefront interface shaped around editorial product discovery and speed.', detail: 'Luma Commerce shows how a portfolio can present design systems and performance decisions.', year: '2023', tags: ['Vite', 'UI systems', 'Responsive'], accent: '#fbbf24', image: '', githubUrl: 'https://github.com/', liveUrl: '' },
  ],
  skills: [
    { id: 'flutter', name: 'Flutter & Dart', note: 'Mobile product foundations', level: 86, color: '#39d7ff', icon: 'mobile' },
    { id: 'react', name: 'React & TypeScript', note: 'Interfaces with clear intent', level: 82, color: '#60a5fa', icon: 'code' },
    { id: 'node', name: 'Node.js APIs', note: 'Reliable application services', level: 74, color: '#34d399', icon: 'terminal' },
    { id: 'uiux', name: 'Product UI / UX', note: 'From flow to final detail', level: 78, color: '#c4b5fd', icon: 'design' },
    { id: 'database', name: 'Database Management', note: 'Structured data thinking', level: 68, color: '#fbbf24', icon: 'layers' },
    { id: 'git', name: 'Git & Delivery', note: 'Small steps, shipped well', level: 77, color: '#fb7185', icon: 'zap' },
  ],
  experiences: [],
  education: [],
  certificates: [],
};

function readContent(): Content {
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as Partial<Content>;
    return { ...fallbackContent, ...saved, experiences: saved.experiences ?? [], education: saved.education ?? [], certificates: saved.certificates ?? [] };
  } catch { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(dataFile, JSON.stringify(fallbackContent, null, 2)); return fallbackContent; }
}
function writeContent(content: Content) { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(dataFile, JSON.stringify(content, null, 2)); }
function token(): string {
  const payload = Buffer.from(JSON.stringify({ username: adminUsername, expiresAt: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', adminPassword).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
function auth(req: Request, res: Response, next: NextFunction) {
  const value = req.headers.cookie?.match(/alsabri_admin=([^;]+)/)?.[1];
  if (!value || !value.includes('.')) {
    res.status(401).json({ ok: false, message: 'Authentication required.' });
    return;
  }
  const [payload, signature] = value.split('.', 2);
  const expected = crypto.createHmac('sha256', adminPassword).update(payload).digest('base64url');
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    res.status(401).json({ ok: false, message: 'Authentication required.' });
    return;
  }
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { username?: string; expiresAt?: number };
    if (!session.username || !session.expiresAt || session.expiresAt < Date.now() || session.username !== adminUsername) throw new Error('Invalid session');
    (req as Request & { admin?: string }).admin = session.username;
    next();
  } catch {
    res.status(401).json({ ok: false, message: 'Authentication required.' });
  }
}
function cleanProject(input: Partial<Project>): Project { return { id: String(input.id ?? crypto.randomUUID()), title: String(input.title ?? 'Untitled project').slice(0, 120), category: String(input.category ?? 'Other'), eyebrow: String(input.eyebrow ?? 'Portfolio project'), description: String(input.description ?? ''), detail: String(input.detail ?? input.description ?? ''), year: String(input.year ?? new Date().getFullYear()), tags: Array.isArray(input.tags) ? input.tags.map(String).slice(0, 12) : [], accent: String(input.accent ?? '#39d7ff'), featured: Boolean(input.featured), image: String(input.image ?? ''), githubUrl: String(input.githubUrl ?? ''), liveUrl: String(input.liveUrl ?? '') }; }
function cleanSkill(input: Partial<Skill>): Skill { return { id: String(input.id ?? crypto.randomUUID()), name: String(input.name ?? 'New skill').slice(0, 80), note: String(input.note ?? ''), level: Math.max(0, Math.min(100, Number(input.level ?? 50))), color: String(input.color ?? '#39d7ff'), icon: String(input.icon ?? 'code') }; }
function cleanExperience(input: Partial<Experience>): Experience { return { id: String(input.id ?? crypto.randomUUID()), title: String(input.title ?? 'New position'), company: String(input.company ?? ''), employmentType: String(input.employmentType ?? 'Full-time'), startDate: String(input.startDate ?? ''), endDate: String(input.endDate ?? ''), description: String(input.description ?? ''), achievements: Array.isArray(input.achievements) ? input.achievements.map(String).slice(0, 12) : [], technologies: Array.isArray(input.technologies) ? input.technologies.map(String).slice(0, 20) : [], current: Boolean(input.current) }; }
function cleanEducation(input: Partial<Education>): Education { return { id: String(input.id ?? crypto.randomUUID()), institution: String(input.institution ?? ''), degree: String(input.degree ?? ''), field: String(input.field ?? ''), startDate: String(input.startDate ?? ''), endDate: String(input.endDate ?? ''), coursework: String(input.coursework ?? ''), training: String(input.training ?? '') }; }
function cleanCertificate(input: Partial<Certificate>): Certificate { return { id: String(input.id ?? crypto.randomUUID()), title: String(input.title ?? 'New certificate'), issuer: String(input.issuer ?? ''), issueDate: String(input.issueDate ?? ''), description: String(input.description ?? ''), verificationUrl: String(input.verificationUrl ?? ''), image: String(input.image ?? '') }; }
function projectFromRow(row: Record<string, unknown>): Project { return { id: String(row.id), title: String(row.title), category: String(row.category), eyebrow: String(row.eyebrow), description: String(row.description), detail: String(row.detail), year: String(row.year), tags: Array.isArray(row.tags) ? row.tags.map(String) : [], accent: String(row.accent), featured: Boolean(row.featured), image: String(row.image_url ?? ''), githubUrl: String(row.github_url ?? ''), liveUrl: String(row.live_url ?? '') }; }
function skillFromRow(row: Record<string, unknown>): Skill { return { id: String(row.id), name: String(row.name), note: String(row.note), level: Number(row.level), color: String(row.color), icon: String(row.icon) }; }
function experienceFromRow(row: Record<string, unknown>): Experience {
  return { id: String(row.id), title: String(row.title), company: String(row.company), employmentType: String(row.employment_type), startDate: String(row.start_date), endDate: String(row.end_date), description: String(row.description), achievements: Array.isArray(row.achievements) ? row.achievements.map(String) : [], technologies: Array.isArray(row.technologies) ? row.technologies.map(String) : [], current: Boolean(row.current) };
}
function educationFromRow(row: Record<string, unknown>): Education {
  return { id: String(row.id), institution: String(row.institution), degree: String(row.degree), field: String(row.field), startDate: String(row.start_date), endDate: String(row.end_date), coursework: String(row.coursework), training: String(row.training) };
}
function certificateFromRow(row: Record<string, unknown>): Certificate {
  return { id: String(row.id), title: String(row.title), issuer: String(row.issuer), issueDate: String(row.issue_date), description: String(row.description), verificationUrl: String(row.verification_url), image: String(row.image_url ?? '') };
}
async function requireDb(res: Response): Promise<Pool | null> { if (!db) { res.status(503).json({ ok: false, message: 'PostgreSQL is not configured. Set DATABASE_URL first.' }); return null; } return db; }
function validUrl(value: unknown): boolean {
  const text = String(value ?? '').trim();
  if (!text) return true;
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '8mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'alsabri-api', timestamp: new Date().toISOString() }));
app.get('/api/content', async (_req, res) => {
  const content = readContent();
  if (!db) { res.json(content); return; }
  try {
    const [profile, projects, skills, experiences, education, certificates] = await Promise.all([
      db.query('SELECT * FROM profiles WHERE id = 1'),
      db.query('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC'),
      db.query('SELECT * FROM skills ORDER BY sort_order ASC, created_at DESC'),
      db.query('SELECT * FROM experiences ORDER BY sort_order ASC, created_at DESC'),
      db.query('SELECT * FROM education ORDER BY sort_order ASC, created_at DESC'),
      db.query('SELECT * FROM certificates ORDER BY sort_order ASC, created_at DESC'),
    ]);
    const row = profile.rows[0];
    const dbProfile = row ? {
      name: String(row.name ?? content.profile.name),
      roles: Array.isArray(row.roles) ? row.roles.map(String) : content.profile.roles,
      bio: String(row.bio ?? content.profile.bio),
      email: String(row.email ?? content.profile.email),
      phone: String(row.phone ?? content.profile.phone),
      github: String(row.github_url ?? content.profile.github),
      linkedin: String(row.linkedin_url ?? content.profile.linkedin),
      whatsapp: String(row.whatsapp_url ?? content.profile.whatsapp),
      cvUrl: String(row.cv_url ?? content.profile.cvUrl),
      imageUrl: String(row.photo_url ?? content.profile.imageUrl ?? ''),
    } : content.profile;
    res.json({
      profile: dbProfile,
      projects: projects.rows.map(projectFromRow),
      skills: skills.rows.map(skillFromRow),
      experiences: experiences.rows.map(experienceFromRow),
      education: education.rows.map(educationFromRow),
      certificates: certificates.rows.map(certificateFromRow),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not load database content.' });
  }
});
app.get('/api/profile', async (_req, res) => {
  if (!db) { res.json(readContent().profile); return; }
  try {
    const result = await db.query('SELECT * FROM profiles WHERE id = 1');
    res.json(result.rows[0] ?? readContent().profile);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not load profile.' });
  }
});
app.post('/api/contact', async (req, res) => {
  const { fullName, email, subject, message } = req.body as Record<string, unknown>;
  const values = [fullName, email, subject, message];
  if (!values.every((value) => typeof value === 'string' && String(value).trim().length > 0)) {
    res.status(400).json({ ok: false, message: 'Please complete every field.' });
    return;
  }
  const emailText = String(email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailText)) {
    res.status(400).json({ ok: false, message: 'Please enter a valid email address.' });
    return;
  }
  if (!db) {
    res.status(503).json({ ok: false, message: 'Contact storage is not configured.' });
    return;
  }
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const id = crypto.randomUUID();
    await db.query(
      'INSERT INTO contact_messages (id, full_name, email, subject, message) VALUES ($1,$2,$3,$4,$5)',
      [id, String(fullName).trim(), emailText, String(subject).trim(), String(message).trim()],
    );
    res.status(202).json({ ok: true, message: 'Message received and saved.', id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not save the message.' });
  }
});

app.post('/api/admin/login', (req, res) => { const { username, password } = req.body as Record<string, unknown>; if (username !== adminUsername || password !== adminPassword) { res.status(401).json({ ok: false, message: 'Invalid username or password.' }); return; } const sessionToken = token(); res.cookie('alsabri_admin', sessionToken, { httpOnly: true, sameSite: 'none', secure: true, maxAge: 8 * 60 * 60 * 1000 }); res.json({ ok: true, username: adminUsername }); });
app.post('/api/admin/logout', auth, (_req, res) => { res.clearCookie('alsabri_admin', { httpOnly: true, sameSite: 'none', secure: true }); res.json({ ok: true }); });
app.get('/api/admin/me', auth, (req, res) => res.json({ ok: true, username: (req as Request & { admin?: string }).admin }));
app.get('/api/admin/messages', auth, async (_req, res) => {
  if (!db) { res.status(503).json({ ok: false, message: 'PostgreSQL is not configured.' }); return; }
  try {
    const result = await db.query('SELECT id,full_name,email,subject,message,read_at,created_at FROM contact_messages ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not load messages.' });
  }
});
app.get('/api/admin/gmail/status', auth, async (_req, res) => {
  if (!db) { res.status(503).json({ ok: false, message: 'PostgreSQL is not configured.' }); return; }
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS gmail_settings (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      refresh_token TEXT NOT NULL DEFAULT '',
      account_email TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const result = await db.query('SELECT account_email,refresh_token FROM gmail_settings WHERE id = 1');
    const row = result.rows[0];
    res.json({ connected: Boolean(row?.refresh_token), accountEmail: String(row?.account_email ?? '') });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not check Gmail connection.' });
  }
});
function gmailOAuthState(): string {
  const payload = Buffer.from(JSON.stringify({ expiresAt: Date.now() + 10 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', adminPassword).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
app.get('/api/admin/gmail/auth', auth, (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) { res.status(503).json({ ok: false, message: 'GOOGLE_CLIENT_ID is not configured.' }); return; }
  const redirectUri = `${(req.headers['x-forwarded-proto'] ?? 'https')}://${req.headers.host}/api/admin/gmail/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/userinfo.email',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: gmailOAuthState(),
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});
app.get('/api/admin/gmail/callback', auth, async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !db) {
    res.status(503).json({ ok: false, message: 'Gmail OAuth is not configured.' });
    return;
  }
  const code = String(req.query.code ?? '');
  const state = String(req.query.state ?? '');
  if (!code || !state) { res.status(400).json({ ok: false, message: 'Invalid Gmail OAuth callback.' }); return; }
  const [payload, signature] = state.split('.');
  if (!payload || !signature) { res.status(400).json({ ok: false, message: 'Invalid OAuth state.' }); return; }
  const expected = crypto.createHmac('sha256', adminPassword).update(payload).digest('base64url');
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    res.status(400).json({ ok: false, message: 'Invalid OAuth state.' });
    return;
  }
  try {
    const stateValue = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { expiresAt?: number };
    if (!stateValue.expiresAt || stateValue.expiresAt < Date.now()) { res.status(400).json({ ok: false, message: 'OAuth state expired.' }); return; }
    const redirectUri = `${(req.headers['x-forwarded-proto'] ?? 'https')}://${req.headers.host}/api/admin/gmail/callback`;
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    const tokenBody = await tokenResponse.json() as { refresh_token?: string; access_token?: string; error_description?: string };
    if (!tokenResponse.ok || !tokenBody.refresh_token) {
      res.status(400).send(`Gmail connection failed: ${tokenBody.error_description ?? 'No refresh token returned.'}`);
      return;
    }
    const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenBody.access_token}` },
    });
    const profileBody = await profileResponse.json() as { email?: string };
    await db.query(`INSERT INTO gmail_settings (id,refresh_token,account_email,updated_at)
      VALUES (1,$1,$2,NOW()) ON CONFLICT (id) DO UPDATE SET refresh_token=EXCLUDED.refresh_token,account_email=EXCLUDED.account_email,updated_at=NOW()`,
      [tokenBody.refresh_token, String(profileBody.email ?? process.env.GMAIL_FROM_EMAIL ?? '')]);
    res.redirect('/admin');
  } catch (error) {
    console.error(error);
    res.status(500).send('Could not complete Gmail connection.');
  }
});
app.post('/api/admin/messages/:id/reply', auth, async (req, res) => {
  if (!db) { res.status(503).json({ ok: false, message: 'PostgreSQL is not configured.' }); return; }
  const body = req.body as { text?: unknown };
  const replyText = String(body.text ?? '').trim();
  if (!replyText) { res.status(400).json({ ok: false, message: 'Reply text is required.' }); return; }
  try {
    const messageResult = await db.query('SELECT id,full_name,email,subject FROM contact_messages WHERE id = $1', [req.params.id]);
    if (!messageResult.rows[0]) { res.status(404).json({ ok: false, message: 'Contact message not found.' }); return; }
    const original = messageResult.rows[0];
    const gmailResult = await db.query('SELECT refresh_token,account_email FROM gmail_settings WHERE id = 1');
    const gmail = gmailResult.rows[0];
    const refreshToken = String(gmail?.refresh_token ?? process.env.GMAIL_REFRESH_TOKEN ?? '').trim();
    const fromEmail = String(gmail?.account_email ?? process.env.GMAIL_FROM_EMAIL ?? 'eng.moham.20@gmail.com').trim();
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!refreshToken || !clientId || !clientSecret) { res.status(503).json({ ok: false, message: 'Gmail is not connected. Connect Gmail from the inbox.' }); return; }
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }),
    });
    const tokenBody = await tokenResponse.json() as { access_token?: string; error_description?: string };
    if (!tokenResponse.ok || !tokenBody.access_token) { res.status(502).json({ ok: false, message: tokenBody.error_description ?? 'Could not authorize Gmail.' }); return; }
    const subject = String(original.subject).startsWith('Re:') ? String(original.subject) : `Re: ${String(original.subject)}`;
    const mime = [
      `From: ${fromEmail}`,
      `To: ${String(original.email)}`,
      `Subject: ${subject}`,
      'Content-Type: text/plain; charset=UTF-8',
      'MIME-Version: 1.0',
      '',
      replyText,
    ].join('\r\n');
    const encoded = Buffer.from(mime).toString('base64url');
    const sendResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenBody.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: encoded }),
    });
    const sendBody = await sendResponse.json() as { id?: string; error?: { message?: string } };
    if (!sendResponse.ok) { res.status(502).json({ ok: false, message: sendBody.error?.message ?? 'Gmail rejected the reply.' }); return; }
    await db.query(`CREATE TABLE IF NOT EXISTS contact_replies (
      id TEXT PRIMARY KEY,message_id TEXT NOT NULL,to_email TEXT NOT NULL,subject TEXT NOT NULL,body TEXT NOT NULL,gmail_message_id TEXT NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await db.query('INSERT INTO contact_replies (id,message_id,to_email,subject,body,gmail_message_id) VALUES ($1,$2,$3,$4,$5,$6)',
      [crypto.randomUUID(), String(original.id), String(original.email), subject, replyText, String(sendBody.id ?? '')]);
    res.json({ ok: true, gmailMessageId: sendBody.id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not send the Gmail reply.' });
  }
});
app.delete('/api/admin/messages/:id', auth, async (req, res) => {
  if (!db) { res.status(503).json({ ok: false, message: 'PostgreSQL is not configured.' }); return; }
  try {
    await db.query('DELETE FROM contact_messages WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not delete the message.' });
  }
});
app.put('/api/admin/profile', auth, async (req, res) => {
  const pool = await requireDb(res);
  if (!pool) return;
  const body = req.body as Partial<{ name: string; roles: string[]; bio: string; email: string; phone: string; github: string; linkedin: string; whatsapp: string; cvUrl: string; imageUrl: string }>;
  const current = await pool.query('SELECT * FROM profiles WHERE id = 1');
  const existing = current.rows[0];
  const profile = {
    name: String(body.name ?? existing?.name ?? '').trim(),
    roles: Array.isArray(body.roles) ? body.roles.map(String) : (Array.isArray(existing?.roles) ? existing.roles : []),
    bio: String(body.bio ?? existing?.bio ?? '').trim(),
    email: String(body.email ?? existing?.email ?? '').trim(),
    phone: String(body.phone ?? existing?.phone ?? '').trim(),
    github: String(body.github ?? existing?.github_url ?? '').trim(),
    linkedin: String(body.linkedin ?? existing?.linkedin_url ?? '').trim(),
    whatsapp: String(body.whatsapp ?? existing?.whatsapp_url ?? '').trim(),
    cvUrl: String(body.cvUrl ?? existing?.cv_url ?? '').trim(),
    imageUrl: String(body.imageUrl ?? existing?.photo_url ?? '').trim(),
  };
  if (!profile.name) { res.status(400).json({ ok: false, message: 'Full name is required.' }); return; }
  for (const [label, value] of [['Profile photo', profile.imageUrl], ['CV', profile.cvUrl], ['GitHub', profile.github], ['LinkedIn', profile.linkedin], ['WhatsApp', profile.whatsapp]] as const) {
    if (!validUrl(value)) { res.status(400).json({ ok: false, message: `${label} must be a valid HTTP or HTTPS URL.` }); return; }
  }
  try {
    await pool.query(`INSERT INTO profiles (id,name,roles,bio,email,phone,github_url,linkedin_url,whatsapp_url,cv_url,photo_url,updated_at)
      VALUES (1,$1,$2::jsonb,$3,$4,$5,$6,$7,$8,$9,$10,NOW())
      ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,roles=EXCLUDED.roles,bio=EXCLUDED.bio,email=EXCLUDED.email,phone=EXCLUDED.phone,github_url=EXCLUDED.github_url,linkedin_url=EXCLUDED.linkedin_url,whatsapp_url=EXCLUDED.whatsapp_url,cv_url=EXCLUDED.cv_url,photo_url=EXCLUDED.photo_url,updated_at=NOW()`,
      [profile.name, JSON.stringify(profile.roles), profile.bio, profile.email, profile.phone, profile.github, profile.linkedin, profile.whatsapp, profile.cvUrl, profile.imageUrl]);
    res.json(profile);
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, message: 'Could not save profile to Neon PostgreSQL.' });
  }
});
app.get('/api/admin/projects', auth, async (_req, res) => { const pool = await requireDb(res); if (!pool) return; try { const result = await pool.query('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC'); res.json(result.rows.map(projectFromRow)); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not load projects.' }); } });
app.post('/api/admin/projects', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; if (!req.body?.title || typeof req.body.title !== 'string') { res.status(400).json({ ok: false, message: 'Project title is required.' }); return; } const project = cleanProject(req.body); try { const result = await pool.query(`INSERT INTO projects (id,title,category,eyebrow,description,detail,year,tags,accent,featured,image_url,github_url,live_url,sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,(SELECT COALESCE(MIN(sort_order),0)-1 FROM projects)) RETURNING *`, [project.id, project.title, project.category, project.eyebrow, project.description, project.detail, project.year, JSON.stringify(project.tags), project.accent, project.featured, project.image, project.githubUrl, project.liveUrl]); res.status(201).json(projectFromRow(result.rows[0])); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not create project.' }); } });
app.put('/api/admin/projects/:id', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; try { const current = await pool.query('SELECT * FROM projects WHERE id = $1', [req.params.id]); if (!current.rowCount) { res.status(404).json({ ok: false, message: 'Project not found.' }); return; } const project = cleanProject({ ...projectFromRow(current.rows[0]), ...req.body, id: req.params.id }); const result = await pool.query(`UPDATE projects SET title=$2,category=$3,eyebrow=$4,description=$5,detail=$6,year=$7,tags=$8::jsonb,accent=$9,featured=$10,image_url=$11,github_url=$12,live_url=$13,updated_at=NOW() WHERE id=$1 RETURNING *`, [project.id, project.title, project.category, project.eyebrow, project.description, project.detail, project.year, JSON.stringify(project.tags), project.accent, project.featured, project.image, project.githubUrl, project.liveUrl]); res.json(projectFromRow(result.rows[0])); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not update project.' }); } });
app.delete('/api/admin/projects/:id', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; try { const result = await pool.query('DELETE FROM projects WHERE id = $1', [req.params.id]); if (!result.rowCount) { res.status(404).json({ ok: false, message: 'Project not found.' }); return; } res.json({ ok: true }); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not delete project.' }); } });
app.get('/api/admin/skills', auth, async (_req, res) => { const pool = await requireDb(res); if (!pool) return; try { const result = await pool.query('SELECT * FROM skills ORDER BY sort_order ASC, created_at DESC'); res.json(result.rows.map(skillFromRow)); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not load skills.' }); } });
app.post('/api/admin/skills', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; if (!req.body?.name || typeof req.body.name !== 'string') { res.status(400).json({ ok: false, message: 'Skill name is required.' }); return; } const skill = cleanSkill(req.body); try { const result = await pool.query(`INSERT INTO skills (id,name,note,level,color,icon,sort_order) VALUES ($1,$2,$3,$4,$5,$6,(SELECT COALESCE(MIN(sort_order),0)-1 FROM skills)) RETURNING *`, [skill.id, skill.name, skill.note, skill.level, skill.color, skill.icon]); res.status(201).json(skillFromRow(result.rows[0])); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not create skill.' }); } });
app.put('/api/admin/skills/:id', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; try { const current = await pool.query('SELECT * FROM skills WHERE id = $1', [req.params.id]); if (!current.rowCount) { res.status(404).json({ ok: false, message: 'Skill not found.' }); return; } const skill = cleanSkill({ ...skillFromRow(current.rows[0]), ...req.body, id: req.params.id }); const result = await pool.query(`UPDATE skills SET name=$2,note=$3,level=$4,color=$5,icon=$6,updated_at=NOW() WHERE id=$1 RETURNING *`, [skill.id, skill.name, skill.note, skill.level, skill.color, skill.icon]); res.json(skillFromRow(result.rows[0])); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not update skill.' }); } });
app.delete('/api/admin/skills/:id', auth, async (req, res) => { const pool = await requireDb(res); if (!pool) return; try { const result = await pool.query('DELETE FROM skills WHERE id = $1', [req.params.id]); if (!result.rowCount) { res.status(404).json({ ok: false, message: 'Skill not found.' }); return; } res.json({ ok: true }); } catch (error) { console.error(error); res.status(500).json({ ok: false, message: 'Could not delete skill.' }); } });
app.post('/api/admin/experiences', auth, (req, res) => { const content = readContent(); const item = cleanExperience(req.body); content.experiences.unshift(item); writeContent(content); res.status(201).json(item); });
app.put('/api/admin/experiences/:id', auth, (req, res) => { const content = readContent(); const index = content.experiences.findIndex((item) => item.id === req.params.id); if (index < 0) { res.status(404).json({ message: 'Experience not found.' }); return; } content.experiences[index] = cleanExperience({ ...content.experiences[index], ...req.body, id: req.params.id }); writeContent(content); res.json(content.experiences[index]); });
app.delete('/api/admin/experiences/:id', auth, (req, res) => { const content = readContent(); content.experiences = content.experiences.filter((item) => item.id !== req.params.id); writeContent(content); res.json({ ok: true }); });
app.post('/api/admin/education', auth, (req, res) => { const content = readContent(); const item = cleanEducation(req.body); content.education.unshift(item); writeContent(content); res.status(201).json(item); });
app.put('/api/admin/education/:id', auth, (req, res) => { const content = readContent(); const index = content.education.findIndex((item) => item.id === req.params.id); if (index < 0) { res.status(404).json({ message: 'Education entry not found.' }); return; } content.education[index] = cleanEducation({ ...content.education[index], ...req.body, id: req.params.id }); writeContent(content); res.json(content.education[index]); });
app.delete('/api/admin/education/:id', auth, (req, res) => { const content = readContent(); content.education = content.education.filter((item) => item.id !== req.params.id); writeContent(content); res.json({ ok: true }); });
app.post('/api/admin/certificates', auth, (req, res) => { const content = readContent(); const item = cleanCertificate(req.body); content.certificates.unshift(item); writeContent(content); res.status(201).json(item); });
app.put('/api/admin/certificates/:id', auth, (req, res) => { const content = readContent(); const index = content.certificates.findIndex((item) => item.id === req.params.id); if (index < 0) { res.status(404).json({ message: 'Certificate not found.' }); return; } content.certificates[index] = cleanCertificate({ ...content.certificates[index], ...req.body, id: req.params.id }); writeContent(content); res.json(content.certificates[index]); });
app.delete('/api/admin/certificates/:id', auth, (req, res) => { const content = readContent(); content.certificates = content.certificates.filter((item) => item.id !== req.params.id); writeContent(content); res.json({ ok: true }); });

const publicDir = path.resolve(__dirname, '../dist');
if (!process.env.VERCEL) {
  app.use(express.static(publicDir));
  app.get('*', (_req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  app.listen(port, '0.0.0.0', () => console.log(`Alsabri API listening on http://0.0.0.0:${port}`));
}

export { app };
