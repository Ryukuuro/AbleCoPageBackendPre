# PRD — Fenix Tactical System · Able Company (Arma 3 Milsim)

## Implemented (2026-06 / session 2)
- **Object storage** (`backend/src/storage.ts`): uploads now go to Emergent object storage
  (via `EMERGENT_LLM_KEY` + `INTEGRATION_PROXY_URL`) so photos persist across deploys;
  falls back to local disk if storage is unavailable. New `GET /api/uploads/:name` fallback
  streams object-stored files; seeded demo images still served from local static.
- **Edit photo**: `PUT /api/miembros/:id/foto` (staff, 404 if member missing) + camera button in drawer.
- **Orbital upgrades**: up to 10 procedurally-random satellites per load, nucleus is now smaller
  than satellites, flip-card back shows "Miembro del Mes", hyperspace-jump (~1.5s spin + boost) on click.
- **Drawer**: added Combat Stats + Mission History (derived from awards).
- **Tactical search** moved to fixed top-left with a live results dropdown that opens the drawer.
- **Role views**: Guest = orbital read-only; NCO (oficial) = red "PERFIL DE NCO" banner + drawer controls;
  Owner = orbital hidden, terminal-style `OwnerDashboard` (forge/register/lists/audit).
- **Service layer**: `config.js` (AppConfig) + `services/dataService.js` centralize assets, animation
  params and all HTTP calls.
- Intro video now only gates the home route ("/").
- Verified: backend 24/24, all new frontend flows pass (iteration_2.json).
- **Medal lore**: added `descripcion` column to `medallas` (idempotent ALTER migration + backfill of
  demo medals). Owner medal form has a lore textarea; the medal detail view shows a "Lore" block.
- **Intro sound**: intro video autoplays muted with an "Activar sonido" toggle (unmutes + unlocks audio).
- **Edit medal**: `PUT /api/medallas/:id` (owner, 404 if missing) updates nombre/categoria/marco/efecto/tier/lore;
  owner dashboard catalog has an edit button opening a glass modal to edit an already-forged medal.
- **Replace medal image**: `PUT /api/medallas/:id/imagen` (owner, multipart) re-processes and stores new
  thumb/full in object storage; the edit modal has an optional "Reemplazar imagen" file input.
- **Miembro del Mes manual**: `ajustes` key-value table; `GET /api/miembro-del-mes` (public, owner-chosen
  else most decorated) + `PUT /api/miembro-del-mes` (owner). Owner dashboard has a selector; the nucleus
  back reflects the chosen operative for all visitors.

## Backlog / next
- P2: `JWT_SECRET` fail-fast in production (currently has a dev fallback).
- P2: drag-to-rotate the orbital camera; unit filter chips (Alpha/Bravo/Recon).
- P2: medal description field; unmute control for the intro video.

## Problem statement
User imported a Node.js/Express backend from GitHub for an Arma 3 Milsim unit ("Able Company",
1st Ranger Bn) that manages members and their medals/condecorations. Requirements:
1. Rebuild backend with Node + Express + TypeScript (was plain JS).
2. Color palette from the brand logo (black/gold/orange/red) — adapt the "Fenix Esmeralda"
   tactical design guide but swap emerald for GOLD.
3. Integrate the Fenix design (glassmorphism, 3D orbital system, phoenix nucleus emblem,
   flip cards, side drawer, search pill) + synthetic tactical audio (Web Audio API).
4. Video intro on first page load.
5. React frontend connected to the Node/Express/TS backend (the main engine).
6. JWT auth with owner vs oficial roles.

## Architecture
- **Backend** `/app/backend` — Node + Express + TypeScript (tsx), SQLite (`logros.db`),
  runs on port 8001 via supervisor (`yarn dev`). Endpoints prefixed `/api`. Uploads served
  at `/api/uploads`. bcryptjs + jsonwebtoken + express-rate-limit + multer + sharp + axios.
- **Frontend** `/app/frontend` — React (CRA), port 3000. Framer-motion + lucide-react.
  Uses `REACT_APP_BACKEND_URL`.
- Supervisor `backend` program was repointed from uvicorn to the Node server.

## User personas
- **Owner**: full control (La Forja — forge medals, enroll/remove members, audit log).
- **Oficial (NCO)**: award/remove condecorations, edit member records + medal reasons.
- **Public**: browse the orbital Salon de la Fama and member profiles.

## Implemented (2026-06 / session 1)
- TypeScript Express backend on 8001, all original endpoints ported + added missing
  `PUT /api/logros/:id/motivo`, `GET /api/me`, `GET /api/auditoria`, `GET /api/health`.
- Idempotent user seeding from env; demo roster + medals seeded when DB empty.
- Uploads migrated to `/api/uploads` (ingress-safe) with a startup path migration.
- React frontend: gold-adapted Fenix design, 3D orbital scene (computePos math + preserve-3d),
  phoenix nucleus flip card, glass side drawer (profile + medals + staff actions),
  tactical audio engine (click/hover/flip/boost/award/error), search pill, muted video intro,
  JWT login, owner "La Forja" panel (create/delete + audit).

## Backlog / next
- P1: profile photo edit for existing members (currently only on create).
- P1: real object storage for uploads (local disk is ephemeral on deploy).
- P2: medal description field; drag-to-rotate the orbital camera; unit filter.
- P2: unmute control / audio for the intro video.

## Credentials
See `/app/memory/test_credentials.md`.
