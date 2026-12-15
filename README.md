# Mohammed Alsabri — Premium Developer Portfolio

A premium English/LTR portfolio foundation for Mohammed Ahmed Alsabri. The current version is deliberately honest about unknown personal data: project entries, metrics, links, contact details, and timeline entries are clearly presented as editable demo content until verified source material is supplied.

## Stack

The client uses React, TypeScript, Vite, React Router, Framer Motion, Lucide React, React Hook Form, Zod, and Tailwind-compatible PostCSS tooling. The server uses Express and TypeScript with Helmet, CORS, and rate limiting. The managed database capability is enabled in the Webdev project and is ready for the next persistence phase; the current UI uses local demo data and LocalStorage for theme preferences.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

The Vite preview listens on `http://localhost:3000`. The development API listens on `http://localhost:4000`; Vite proxies `/api` requests to it. Useful endpoints are `GET /api/health`, `GET /api/profile`, and `POST /api/contact`.

The local PHP runtime must provide the `pdo_pgsql` extension. The development API start command enables it when the extension is installed. Set `DATABASE_URL` (and, for local PostgreSQL only, `DATABASE_SSL=false`) in `.env`, then run `npm run migrate:json` once to create the Neon schema and import the current `data/content.json` content.

## Validate and build

```bash
npm run check
npm run build
npm run start
```

`npm run build` compiles the Express server into `dist-server/` and the client into `dist/`. In production, Express serves the compiled client and honors the hosting runtime `PORT` when `NODE_ENV=production`.

## Current routes

- `/` — public portfolio landing page
- `/project/:id` — project case study detail route
- `/admin` — English/LTR admin dashboard foundation
- `/manus-routes.json` — Webdev route manifest

## Admin Studio

Open `/admin` to access the protected Admin Studio. The default development credentials are `admin` and `Admin@2026!`; change `ADMIN_USERNAME` and `ADMIN_PASSWORD` in the project environment before production use. Passwords are read server-side only and are never bundled into the frontend. The session uses an HTTP-only cookie with `SameSite=None; Secure` for the embedded HTTPS Preview.

The current Admin Studio includes profile and contact editing, a profile photo URL, skills CRUD, projects CRUD, experience CRUD, education CRUD, and certificates CRUD. The profile photo URL is saved in Neon PostgreSQL (`profiles.photo_url`) and displayed in the public logo and profile card. Projects support GitHub repository URLs, live demo URLs, tags, descriptions, accents, featured state, and project cover image URL or file upload. Experience, education, and certificate entries are served through `/api/content` and rendered in the public journey section. Content is served through `/api/content`, so public sections update after a successful save. Portfolio content is persisted in Neon PostgreSQL by the PHP API; the Express server remains a legacy development reference.

Never commit real credentials. Add production values through the project secret/configuration flow.


## PostgreSQL migration

The project includes an idempotent migration from `data/content.json` to PostgreSQL. It creates the content tables and stores image values as URLs; the image files themselves are not copied into the database.

1. Create a PostgreSQL database and set `DATABASE_URL` in the environment. For a local database without TLS, set `DATABASE_SSL=false`.
2. Preview the source data without connecting: `npm run migrate:json:dry-run`.
3. Run the migration using upserts: `npm run migrate:json`.
4. To make the database an exact replacement of the JSON collections, use `npm run migrate:json -- --replace`. This truncates the portfolio content tables inside the transaction before importing.

The migration is implemented in `scripts/migrate-json-to-postgres.ts`, with the schema in `migrations/001_portfolio_schema.sql`. It is intentionally separate from the current JSON-backed API; the next persistence step is to switch the Express content and admin endpoints to these PostgreSQL tables.


## Admin Projects and Skills API

When `DATABASE_URL` is configured and `migrations/001_portfolio_schema.sql` has been applied, the protected Admin API uses PostgreSQL for projects and skills:

- `GET /api/admin/projects`
- `POST /api/admin/projects`
- `PUT /api/admin/projects/:id`
- `DELETE /api/admin/projects/:id`
- `GET /api/admin/skills`
- `POST /api/admin/skills`
- `PUT /api/admin/skills/:id`
- `DELETE /api/admin/skills/:id`

All routes require the existing `alsabri_admin` HTTP-only session cookie. Create and update requests validate the required project title or skill name, use parameterized SQL queries, and return consistent JSON responses. If PostgreSQL is not configured, these new database-backed routes return HTTP `503` with a setup message rather than silently writing to an unexpected store.


## PHP Backend + Neon PostgreSQL

The production backend is now PHP 8.3 with PDO PostgreSQL. The React frontend keeps the same `/api/*` contract, so the Admin Studio can add, edit, delete, and save projects, skills, experiences, education, certificates, profile data, and URL-based images. Image files are not uploaded by the application: paste the hosted image URL into the relevant field.

Set these server environment variables in the deployment environment:

```env
DATABASE_URL=postgresql://user:password@ep-example.region.aws.neon.tech/alsabri?sslmode=require
DATABASE_SSL=true
ADMIN_USERNAME=admin
ADMIN_PASSWORD=replace-with-a-strong-password
```

Run the schema/migration before opening Admin Studio. Locally, `npm run dev` starts Vite and the PHP API on port 4000. The Docker production image builds the React app with Node and serves it through Apache/PHP with the `pdo_pgsql` extension. The old Express server remains in `server/index.ts` only as a legacy development reference; production routing is handled by `php-api/index.php`.
