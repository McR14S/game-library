# 02 — Estructura del repositorio

## Árbol propuesto

Este es el estado **final** al que queremos llegar en la Fase 5. En la Fase 0 se crea solo el esqueleto; lo demás aparece cuando toca.

```text
game-library/
├── README.md                     # cómo levantar el proyecto (para humanos)
├── .gitignore
├── .env.example                  # variables de Compose, sin secretos reales
├── compose.yaml                  # PostgreSQL primero; después api, web y migrate
├── documentation/                # esta carpeta (la mantengo yo)
│   ├── README.md
│   ├── 00-vision-y-alcance.md
│   └── ...
├── apps/
│   ├── api/                      # backend NestJS
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── database/         # módulo con el Pool de pg + migrate.ts
│   │   │   ├── health/           # /api/health/live y /api/health/ready
│   │   │   └── entries/          # controller, service, repository, dto
│   │   ├── db/
│   │   │   ├── migrations/       # 001-create-tables.sql, 002-...
│   │   │   └── seeds/            # datos de ejemplo
│   │   ├── test/                 # e2e (opcional en MVP)
│   │   ├── Dockerfile            # aparece en Fase 4
│   │   ├── .dockerignore
│   │   ├── nest-cli.json
│   │   ├── tsconfig.json
│   │   ├── package.json
│   │   └── package-lock.json
│   └── web/                      # frontend React + Vite
│       ├── src/
│       │   ├── main.tsx
│       │   ├── App.tsx
│       │   ├── router.tsx
│       │   ├── lib/api.ts        # wrapper de fetch
│       │   ├── components/ui/    # botones, badge, spinner, etc.
│       │   ├── pages/NotFoundPage.tsx
│       │   └── features/
│       │       └── entries/
│       │           ├── api.ts
│       │           ├── types.ts
│       │           ├── components/   # EntryCard, StatusBadge, EntriesFilters
│       │           ├── hooks/        # useEntries
│       │           └── pages/        # EntriesListPage, EntryDetailPage, EntryFormPage
│       ├── public/
│       ├── Dockerfile            # aparece en Fase 4
│       ├── nginx.conf            # aparece en Fase 4
│       ├── .dockerignore
│       ├── vite.config.ts
│       ├── tsconfig.json
│       ├── index.html
│       ├── package.json
│       └── package-lock.json
└── infra/
    └── k8s/                      # manifiestos de Kubernetes (Fase 5)
        ├── namespace.yaml
        ├── db-secret.example.yaml
        ├── db-pvc.yaml
        ├── db-deployment.yaml
        ├── db-service.yaml
        ├── migrate-job.yaml
        ├── api-configmap.yaml
        ├── api-deployment.yaml
        ├── api-service.yaml
        ├── web-deployment.yaml
        ├── web-service.yaml
        └── ingress.yaml
```

### Por qué esta organización

- **`apps/api` y `apps/web` tienen su propio `package.json`.** No usamos workspaces de npm, Turborepo ni Nx: cada app se instala y se construye por separado. Menos configuración que aprender y menos cosas que se rompen.
- **Cada app es dueña de su `Dockerfile` y su `.dockerignore`.** El contexto de build es la carpeta de la app; no se mandan `node_modules` de la otra.
- **`infra/k8s` está separado del código.** Los manifiestos describen cómo se despliega lo que ya está construido.
- **`documentation` está en la raíz.** Es la fuente de verdad del proceso: decisiones, plan y guías.
- **Kustomize/Helm no aparecen todavía.** Cuando haya dos entornos (local y "producción"), se refactoriza. Primero YAML plano y entendible.

> **Ubicación confirmada:** el repo vive en `~/Dev/projects-mixtos/game-library/`, cumpliendo la regla de organizar los proyectos por lenguaje en `~/Dev`. Remoto: `https://github.com/McR14S/game-library.git` (`origin`).

---

## Convenciones

### Idioma: todo el código en inglés

| Qué | Idioma | Ejemplo |
|---|---|---|
| Carpetas, archivos, ramas, commits | **Inglés** | `features/entries/`, `feat/database`, `feat(api): add entries CRUD` |
| Tablas y columnas SQL | **Inglés**, `snake_case` | `games`, `entries`, `release_year`, `hours_played` |
| Rutas, campos JSON, clases, variables, funciones | **Inglés** | `/api/entries`, `releaseYear`, `EntriesService`, `createEntry()` |
| Esta documentación y nuestras explicaciones | **Español** | este archivo |

- Archivos en `kebab-case` (`entries.controller.ts`, `create-entry.dto.ts`).
- Clases y componentes React en `PascalCase` (`EntriesService`, `EntryCard.tsx`).
- Variables y funciones en `camelCase` (`createEntry`, `hoursPlayed`).
- Constantes en `UPPER_SNAKE_CASE` (`ENTRIES_REPOSITORY`, `STATUSES`).
- SQL en `snake_case` (`game_id`, `hours_played`, `created_at`); JSON/TS en `camelCase` (`gameId`, `hoursPlayed`, `createdAt`). El **repository** traduce entre los dos mundos.

### Nombres

| Cosa | Convención | Ejemplo |
|---|---|---|
| Tablas | sustantivo plural, minúsculas | `games`, `entries` |
| Rutas API | plural, sin verbos, minúsculas | `GET /api/entries`, `POST /api/entries` |
| Archivos Nest | `<resource>.<type>.ts` | `entries.controller.ts`, `entries.service.ts` |
| DTOs | verbo + recurso: `Create...Dto`, `Update...Dto`, `List...QueryDto` | `CreateEntryDto` |
| Componentes React | `PascalCase.tsx` | `EntryCard.tsx`, `StatusBadge.tsx` |
| Hooks | `useAlgo.ts` | `useEntries.ts` |
| Imágenes Docker | `game-library-api:<tag>`, `game-library-web:<tag>` | `game-library-api:0.1.0` |
| Recursos K8s | minúsculas con guiones | `api-deployment`, `db-service` |
| Ramas | `tipo/nombre-corto` en inglés | `feat/database`, `fix/entries-filter` |

### Estilo de código

- TypeScript **estricto** en las dos apps (`"strict": true`).
- Prettier y ESLint con la configuración que ya traen Nest y Vite. Correr `npm run lint` antes de commitear cuando exista.
- Nada de `any` salvo justificación; en el frontend, tipar las respuestas de la API.
- Sin credenciales, IPs ni URLs de entornos en el código: **siempre** variables de entorno.

---

## Variables de entorno

Regla: el código lee variables; nunca valores fijos. Lo que varía entre local, Compose y Kubernetes se configura afuera.

### Backend (`apps/api`)

| Variable | Ejemplo local | Ejemplo Compose / K8s | Notas |
|---|---|---|---|
| `PORT` | `3000` | `3000` | Puerto donde escucha Nest. |
| `NODE_ENV` | `development` | `production` | |
| `DATABASE_URL` | `postgresql://game_library:game_library@localhost:5432/game_library` | `postgresql://game_library:game_library@db:5432/game_library` | **Lo único que cambia es el host.** En Compose/K8s es `db`, nunca `localhost`. |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | los usa el contenedor de Postgres al crearse | igual | Si cambiás la contraseña después de crear el volumen, el usuario de la base **no** se actualiza solo. |

Opcional más adelante: `CORS_ORIGIN` (solo si el frontend y la API quedan en orígenes distintos).

### Frontend (`apps/web`)

| Variable | Valor por defecto | Notas |
|---|---|---|
| `VITE_API_URL` | `/api` | **Se incrusta en el build**, no se lee en tiempo de ejecución. Con el valor relativo `/api` funciona en todos los entornos sin recompilar distinto. |

### Compose (raíz)

- Compose lee automáticamente `.env` en la raíz para interpolar `${...}` en `compose.yaml`.
- `.env` **no se commitea**; `.env.example` sí, con valores de ejemplo.
- Ojo: Vite también lee archivos `.env`, pero solo los que empiezan con `VITE_`. No los mezcles: el `.env` de la raíz es de Compose; si el frontend necesita uno propio, va en `apps/web/.env.local` (ignorado por git).

### `.env.example` sugerido (raíz)

```dotenv
POSTGRES_USER=game_library
POSTGRES_PASSWORD=game_library
POSTGRES_DB=game_library
POSTGRES_PORT=5432
API_PORT=3000
WEB_PORT=8080
```

> Para aprender alcanza con contraseñas simples. En un proyecto real, esos valores no se escriben en ningún archivo versionado.

---

## Git

### Primeros pasos (Fase 0)

1. `git init` en la raíz del proyecto.
2. Crear `.gitignore` en la raíz.
3. Crear el primer commit (convención: en inglés).
4. Crear el repo remoto vacío en GitHub y pushear `main` (`git push -u origin main`). A partir de ahí, `git push` y `git pull` funcionan solos.
5. A partir de ahí, un commit por hito terminado.

### Repositorio local, identidad y remoto

- El **repositorio local** es la carpeta `~/Dev/projects-mixtos/game-library/` (ahí vive `.git/`). El commit se hace ahí; GitHub es una copia remota.
- Configurá tu identidad antes de commitear (si no, git la inventa con tu usuario y hostname):

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu-correo-de-github@ejemplo.com"
```

- Si el correo del autor no coincide con un correo verificado de tu cuenta de GitHub, los commits aparecen como de un autor no vinculado. En repos públicos, GitHub permite usar el correo `noreply` para no exponer el tuyo.
- El **repositorio remoto** ya está creado y vinculado como `origin`:

```bash
git remote -v        # origin https://github.com/McR14S/game-library.git
git push -u origin main
```

- Los commits ya subidos no se enmiendan sin force push. Si necesitás corregir el autor de un commit reciente y todavía no lo subiste: `git commit --amend --reset-author --no-edit`.
- Antes de subir cualquier cosa, `git status` no debe mostrar `.env`, `node_modules/`, `dist/` ni `.DS_Store`. Los secretos de verdad nunca se commitean (esta documentación y `.env.example` sí pueden ir).

### `.gitignore` mínimo

```gitignore
# Dependencias y builds
node_modules/
dist/
build/
coverage/
*.tsbuildinfo

# Entornos y secretos
.env
.env.*
!.env.example
*.pem
*.key

# Editor y sistema
.vscode/*
!.vscode/extensions.json
.idea/
.DS_Store

# Logs
*.log
npm-debug.log*
```

> `infra/k8s/db-secret.example.yaml` es un ejemplo sin valores reales; los secretos de verdad se crean con `kubectl create secret` y no se commitean.

### Ramas y flujo de trabajo

- **`main` siempre funciona.** Nada a medio hacer va directo a `main`.
- Una rama **corta** por fase o por feature. Al terminar, se fusiona a `main` y se borra.

| Fase | Rama sugerida |
|---|---|
| Fase 0 (setup inicial) | directo en `main` |
| Fase 1 — base de datos | `feat/database` |
| Fase 2 — API | `feat/api` |
| Fase 3 — frontend | `feat/frontend` |
| Fase 4 — Docker | `feat/docker` |
| Fase 5 — Kubernetes | `feat/kubernetes` |
| Fase 6 — mejoras | `feat/<mejora>` (ej. `feat/auth`) |

- Prefijos de rama: `feat/`, `fix/`, `docs/`, `chore/`, `refactor/`, `test/`. Todo en inglés, minúsculas y con guiones.
- No usamos git-flow (`develop`, `release`, `hotfix`): para un proyecto personal es demasiada ceremonia.

Flujo típico de una fase:

```bash
# 1. partir de main actualizada
git switch main
git pull

# 2. crear la rama de la fase
git switch -c feat/database

# 3. trabajar y commitear ahí (varios commits chicos)
git add .
git commit -m "feat(database): add schema, migrations and seed"

# 4. (opcional) subir la rama como respaldo; GitHub ofrece abrir un Pull Request
git push -u origin feat/database

# 5. al cumplir la definición de terminado, fusionar a main
git switch main
git pull
git merge --no-ff feat/database -m "merge: phase 1 database"
git push

# 6. borrar la rama ya fusionada
git branch -d feat/database
git push origin --delete feat/database   # si la habías subido
```

- `--no-ff` conserva un commit de merge y deja registrado que hubo una rama.
- Alternativa con Pull Request desde GitHub: creás el PR de `feat/database` → `main`, lo fusionás en la web y después en tu máquina hacés `git switch main && git pull && git branch -d feat/database`. Sirve para practicar un flujo real de equipo aunque trabajes solo.

### Commits

- Formato: `type(scope): imperative summary in English`, en minúsculas, sin punto final, ≤ 72 caracteres.
- Tipos: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `style`, `perf`.
- Ejemplos:
  - `chore: add env example and root README`
  - `feat(database): add schema, migrations and seed`
  - `feat(api): add entries CRUD and health checks`
  - `fix(web): fix status filter on list page`
  - `chore(docker): add production images and full compose setup`
  - `docs: update architecture notes`
- Un commit = un cambio con sentido. Si el mensaje necesita "y", probablemente sean dos commits.

### README de la raíz (lo escribe el proyecto, no yo)

Cuando llegues a la Fase 4, el `README.md` de la raíz tiene que permitir que otra persona levante la app sin leer el chat. Debe incluir:

- Qué es la app (2 líneas) y una captura si querés.
- Requisitos (Docker, Node, kubectl).
- Cómo levantarla en desarrollo (DB en Docker + `npm run start:dev` + `npm run dev`).
- Cómo levantarla completa con `docker compose up --build`.
- Cómo desplegarla en Kubernetes local (comandos en orden).
- Variables de entorno (referencia a `.env.example`).
- Estructura de carpetas en 5 líneas.

---

## Definición de terminado de una tarea

Antes de decir "listo":

- [ ] Compila y arranca (`npm run build`, sin errores de TypeScript).
- [ ] El endpoint o la pantalla responde lo esperado en el caso feliz **y** en el caso de error.
- [ ] Las reglas de negocio se cumplen llamando a la API directamente (probado con `curl` o REST client).
- [ ] Si cambió el esquema, hay migración nueva y se probó desde una base vacía.
- [ ] No hay secretos ni `node_modules` en `git status`.
- [ ] Si cambió una decisión de diseño, se anota en `documentation/` (decime y lo actualizo).
- [ ] Commit hecho (en la rama de la fase, no directo en `main`).
