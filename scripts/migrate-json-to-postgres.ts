import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool, type PoolClient } from 'pg';

type Project = { id: string; title: string; category: string; eyebrow: string; description: string; year: string; tags?: string[]; accent: string; featured?: boolean; detail: string; image?: string; githubUrl?: string; liveUrl?: string };
type Skill = { id: string; name: string; note: string; level: number; color: string; icon: string };
type Experience = { id: string; title: string; company: string; employmentType: string; startDate: string; endDate: string; description: string; achievements?: string[]; technologies?: string[]; current?: boolean };
type Education = { id: string; institution: string; degree: string; field: string; startDate: string; endDate: string; coursework: string; training: string };
type Certificate = { id: string; title: string; issuer: string; issueDate: string; description: string; verificationUrl: string; image?: string };
type Content = { profile: { name: string; roles?: string[]; bio: string; email: string; phone: string; github?: string; linkedin?: string; whatsapp?: string; cvUrl?: string; imageUrl?: string }; projects?: Project[]; skills?: Skill[]; experiences?: Experience[]; education?: Education[]; certificates?: Certificate[] };

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const sourceFile = path.resolve(process.env.CONTENT_JSON ?? path.join(projectRoot, 'data/content.json'));
const schemaFile = path.join(projectRoot, 'migrations/001_portfolio_schema.sql');
const dryRun = process.argv.includes('--dry-run');
const replace = process.argv.includes('--replace');

function json(value: unknown) { return JSON.stringify(value ?? []); }
function text(value: unknown) { return String(value ?? ''); }
function bool(value: unknown) { return Boolean(value); }
function int(value: unknown, fallback: number) { const n = Number(value); return Number.isFinite(n) ? Math.round(n) : fallback; }

async function migrate(client: PoolClient, content: Content) {
  await client.query(await fs.readFile(schemaFile, 'utf8'));

  if (replace) {
    await client.query('TRUNCATE TABLE projects, skills, experiences, education, certificates, profiles');
  }

  await client.query(`INSERT INTO profiles (id, name, roles, bio, email, phone, github_url, linkedin_url, whatsapp_url, cv_url, photo_url, updated_at)
    VALUES (1, $1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
    ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, roles=EXCLUDED.roles, bio=EXCLUDED.bio, email=EXCLUDED.email, phone=EXCLUDED.phone, github_url=EXCLUDED.github_url, linkedin_url=EXCLUDED.linkedin_url, whatsapp_url=EXCLUDED.whatsapp_url, cv_url=EXCLUDED.cv_url, photo_url=COALESCE(NULLIF(EXCLUDED.photo_url, ''), profiles.photo_url), updated_at=NOW()`, [
    text(content.profile?.name), json(content.profile?.roles), text(content.profile?.bio), text(content.profile?.email), text(content.profile?.phone), text(content.profile?.github), text(content.profile?.linkedin), text(content.profile?.whatsapp), text(content.profile?.cvUrl), text(content.profile?.imageUrl),
  ]);

  for (const [sortOrder, item] of (content.projects ?? []).entries()) {
    await client.query(`INSERT INTO projects (id, title, category, eyebrow, description, detail, year, tags, accent, featured, image_url, github_url, live_url, sort_order, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,NOW())
      ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, category=EXCLUDED.category, eyebrow=EXCLUDED.eyebrow, description=EXCLUDED.description, detail=EXCLUDED.detail, year=EXCLUDED.year, tags=EXCLUDED.tags, accent=EXCLUDED.accent, featured=EXCLUDED.featured, image_url=EXCLUDED.image_url, github_url=EXCLUDED.github_url, live_url=EXCLUDED.live_url, sort_order=EXCLUDED.sort_order, updated_at=NOW()`, [text(item.id), text(item.title), text(item.category), text(item.eyebrow), text(item.description), text(item.detail), text(item.year), json(item.tags), text(item.accent), bool(item.featured), text(item.image), text(item.githubUrl), text(item.liveUrl), sortOrder]);
  }

  for (const [sortOrder, item] of (content.skills ?? []).entries()) {
    await client.query(`INSERT INTO skills (id, name, note, level, color, icon, sort_order, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,NOW()) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, note=EXCLUDED.note, level=EXCLUDED.level, color=EXCLUDED.color, icon=EXCLUDED.icon, sort_order=EXCLUDED.sort_order, updated_at=NOW()`, [text(item.id), text(item.name), text(item.note), Math.max(0, Math.min(100, int(item.level, 50))), text(item.color), text(item.icon), sortOrder]);
  }

  for (const [sortOrder, item] of (content.experiences ?? []).entries()) {
    await client.query(`INSERT INTO experiences (id, title, company, employment_type, start_date, end_date, description, achievements, technologies, current, sort_order, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,NOW()) ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, company=EXCLUDED.company, employment_type=EXCLUDED.employment_type, start_date=EXCLUDED.start_date, end_date=EXCLUDED.end_date, description=EXCLUDED.description, achievements=EXCLUDED.achievements, technologies=EXCLUDED.technologies, current=EXCLUDED.current, sort_order=EXCLUDED.sort_order, updated_at=NOW()`, [text(item.id), text(item.title), text(item.company), text(item.employmentType), text(item.startDate), text(item.endDate), text(item.description), json(item.achievements), json(item.technologies), bool(item.current), sortOrder]);
  }

  for (const [sortOrder, item] of (content.education ?? []).entries()) {
    await client.query(`INSERT INTO education (id, institution, degree, field, start_date, end_date, coursework, training, sort_order, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) ON CONFLICT (id) DO UPDATE SET institution=EXCLUDED.institution, degree=EXCLUDED.degree, field=EXCLUDED.field, start_date=EXCLUDED.start_date, end_date=EXCLUDED.end_date, coursework=EXCLUDED.coursework, training=EXCLUDED.training, sort_order=EXCLUDED.sort_order, updated_at=NOW()`, [text(item.id), text(item.institution), text(item.degree), text(item.field), text(item.startDate), text(item.endDate), text(item.coursework), text(item.training), sortOrder]);
  }

  for (const [sortOrder, item] of (content.certificates ?? []).entries()) {
    await client.query(`INSERT INTO certificates (id, title, issuer, issue_date, description, verification_url, image_url, sort_order, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW()) ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, issuer=EXCLUDED.issuer, issue_date=EXCLUDED.issue_date, description=EXCLUDED.description, verification_url=EXCLUDED.verification_url, image_url=EXCLUDED.image_url, sort_order=EXCLUDED.sort_order, updated_at=NOW()`, [text(item.id), text(item.title), text(item.issuer), text(item.issueDate), text(item.description), text(item.verificationUrl), text(item.image), sortOrder]);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Example: postgresql://user:password@host:5432/database');
  const content = JSON.parse(await fs.readFile(sourceFile, 'utf8')) as Content;
  if (!content.profile?.name) throw new Error(`Invalid content file: ${sourceFile}`);
  if (dryRun) { console.log(`Dry run OK: ${sourceFile}`); console.log(`mode=${replace ? 'replace' : 'upsert'}`); console.log(`projects=${content.projects?.length ?? 0}, skills=${content.skills?.length ?? 0}, experiences=${content.experiences?.length ?? 0}, education=${content.education?.length ?? 0}, certificates=${content.certificates?.length ?? 0}`); return; }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false } });
  const client = await pool.connect();
  try { await client.query('BEGIN'); await migrate(client, content); await client.query('COMMIT'); console.log('Migration completed successfully.'); }
  catch (error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); await pool.end(); }
}

main().catch((error) => { console.error('Migration failed:', error instanceof Error ? error.message : error); process.exitCode = 1; });
