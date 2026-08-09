# Test Credentials — Fenix Tactical System (Able Company)

Backend: Node.js + Express + TypeScript on port 8001 (SQLite `logros.db`).
Auth: JWT (Bearer token in `Authorization` header). Token stored in localStorage on frontend.

## Accounts (seeded on startup, idempotent from backend/.env)
| Rol     | Usuario  | Password             | Acceso |
|---------|----------|----------------------|--------|
| owner   | owner    | OwnerArma3_2026!     | Todo: La Forja (crear/borrar medallas y operadores), auditoria, condecorar, editar |
| oficial | oficial1 | OficialArma3_2026!   | Condecorar, editar operadores, editar/retirar motivos |

## Key endpoints (prefix /api)
- POST /api/login  { usuario, password, remember }  -> { token, rol, usuario }
- GET  /api/me  (auth)  -> { usuario, rol }
- GET  /api/miembros?q=&page=&limit=
- POST /api/miembros  (owner, multipart: nombre, rango, unidad, foto)
- PUT  /api/miembros/:id  (auth, json)
- DELETE /api/miembros/:id  (owner)
- GET  /api/medallas
- POST /api/medallas  (owner, multipart: nombre, categoria, marco, efecto, tier, imagen)
- DELETE /api/medallas/:id  (owner)
- POST /api/otorgar-medalla  (auth, json: miembro_id, medalla_id, motivo)
- GET  /api/miembros/:id/medallas
- PUT  /api/logros/:id/motivo  (auth, json: motivo)
- DELETE /api/logros/:id  (auth)
- GET  /api/auditoria  (owner)
- Static uploads served at /api/uploads/<file>

## Notes
- Uploads served under /api/uploads so Kubernetes ingress routes them to the backend.
- Login is rate limited (10 attempts / 10 min).
