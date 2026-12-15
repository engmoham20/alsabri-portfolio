# Mohammed Alsabri Portfolio — Implementation Plan

## Scope and implementation approach

Build a production-oriented personal portfolio in English and LTR for Mohammed Ahmed Alsabri. The first implementation establishes the public experience and a scalable foundation: React + TypeScript + Vite on the client, Express + TypeScript API routes, local persistence for visitor theme preferences, and a data layer shaped so it can move into the managed database without changing the UI contracts. Unconfirmed personal data stays clearly marked as demo content until the owner supplies it.

The public experience includes a sticky navigation bar, animated hero, about, skills, projects with filters and detail routes, timeline sections, certificates and achievements, stats, services, blog previews, contact form, footer, and a live theme customizer with presets and localStorage persistence. A first admin route provides the professional dashboard shell and content-management direction; CRUD-backed modules will be expanded after the owner supplies the real portfolio data and admin credentials.

## Project structure

- `src/App.tsx`: routed public portfolio, project detail page, admin preview, theme state, and data contracts.
- `src/styles.css`: design tokens, responsive layout, animation and component styling.
- `src/main.tsx`: React bootstrap and global styles.
- `server/index.ts`: Express health, profile and contact endpoints plus production static serving.
- `public/manus-routes.json`: route manifest for `/`, `/project/:id`, and `/admin`.
- `tailwind.config.ts`, `postcss.config.cjs`: Tailwind-compatible design tooling for future component extraction.

## Design direction

### Selected style: Midnight Editorial Systems

A low-probability premium editorial interface that combines a dark software-console atmosphere with magazine-like spacing and sharp typographic hierarchy.

- **Design Movement:** Midnight editorial meets modern product engineering.
- **Core Principles:** Calm contrast, intentional asymmetry, visible craft, and restrained motion.
- **Color Philosophy:** Ink navy creates focus; electric blue and cyan signal technical clarity; violet is used only as a rare depth accent so the interface feels authored rather than decorated.
- **Layout Paradigm:** Offset two-column compositions, long editorial bands, and anchored side labels replace repetitive centered grids.
- **Signature Elements:** Numbered section markers, a glowing monogram avatar, and thin orbital lines around key focus areas.
- **Interaction Philosophy:** Every interactive element should explain itself through movement, not noise: filters slide, panels lift, and theme changes are immediate.
- **Animation:** Short entrance reveals, typewriter rhythm in the hero, gentle hover lift, and reduced-motion fallbacks.
- **Typography System:** Inter for UI/body and Space Grotesk for display headings; tight display tracking with generous body line-height.
- **Brand Essence:** A focused engineering portfolio for teams who value thoughtful, useful software. Personality: precise, curious, dependable.
- **Brand Voice:** Direct, assured, and human. Example lines: “I build software that earns its place in the workflow.” / “Have a product problem worth solving?”
- **Wordmark & Logo:** An `MA` monogram inside a clipped orbital frame paired with a compact wordmark.
- **Signature Brand Color:** `#39d7ff`, a crisp cyan-blue that reads as technical, calm, and ownable against ink navy.

## Delivery sequence

1. Establish the Vite/TypeScript/Express foundation and theme tokens.
2. Implement the complete public landing experience and project detail route.
3. Add local theme customization, responsive states, accessible focus styles, and contact submission handling.
4. Add the admin dashboard shell and API seams.
5. Validate with TypeScript/build checks, HTTP health checks, and source inspection; then checkpoint the working change.

## Data policy

The application uses clearly labelled demo portfolio data for fields that were not supplied: project names, metrics, experience, education, social URLs, email, and CV. These values are intentionally easy to replace and are not presented as verified achievements.
