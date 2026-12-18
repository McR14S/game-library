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
│   │   │   ├── database/         # módulo con el Pool de pg
│   │   │   ├── health/           # /api/health/live y /api/health/ready
│   │   │   └── entradas/         # controller, service, repository, dto
│   │   ├── db/
│   │   │   ├── migrations/       # 001-crear-tablas.sql, 002-...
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
│       │   ├── components/ui/    # botones, badge, modal, etc.
│       │   └── features/
│       │       └── entradas/
│       │           ├── api.ts
│       │           ├── types.ts
│       │           ├── pages/
│       │           ├── components/
│       │           └── hooks/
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

> **Ubicación confirmada:** el repo vive en `~/Dev/projects-mixtos/game-library/`, cumpliendo la regla de organizar los proyectos por lenguaje en `~/Dev`. La carpeta `documentation/` ya está ahí y el código de `apps/` e `infra/` se crea dentro de ese mismo repo.

---

## Convenciones

### Idioma

- **Dominio, tablas, columnas, rutas y campos JSON: en español** (`juegos`, `entradas`, `estado`, `puntaje`, `/api/entradas`).
- **Infraestructura y framework: en inglés estándar** (`AppModule`, `main.ts`, `Dockerfile`, `package.json`).
- Nombres de archivo en `kebab-case`; clases en `PascalCase`; variables y funciones en `camelCase`; constantes en `UPPER_SNAKE_CASE`.
- En SQL: tablas y columnas en `snake_case` (`juego_id`, `horas_jugadas`, `creado_en`).
- En JSON/TS: `camelCase` (`juegoId`, `horasJugadas`, `creadoEn`). El **repository** traduce entre los dos mundos.

### Nombres

| Cosa              | Convención                                                       | Ejemplo                                         |
| ----------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| Tablas            | sustantivo plural, `snake_case`                                  | `juegos`, `entradas`                            |
| Rutas API         | plural, sin verbos, minúsculas                                   | `GET /api/entradas`, `POST /api/entradas`       |
| Archivos Nest     | `<recurso>.<tipo>.ts`                                            | `entradas.controller.ts`, `entradas.service.ts` |
| DTOs              | verbo + recurso: `Create...Dto`, `Update...Dto`, `Filtros...Dto` | `CreateEntradaDto`                              |
| Componentes React | `PascalCase.tsx`                                                 | `EntradaCard.tsx`, `EstadoBadge.tsx`            |
| Hooks             | `useAlgo.ts`                                                     | `useEntradas.ts`                                |
| Imágenes Docker   | `game-library-api:<tag>`, `game-library-web:<tag>`               | `game-library-api:0.1.0`                        |
| Recursos K8s      | minúsculas con guiones                                           | `api-deployment`, `db-service`                  |

### Estilo de código

- TypeScript **estricto** en las dos apps (`"strict": true`).
- Prettier y ESLint con la configuración que ya traen Nest y Vite. Correr `npm run lint` antes de commitear cuando exista.
- Nada de `any` salvo justificación; en el frontend, tipar las respuestas de la API.
- Sin credenciales, IPs ni URLs de entornos en el código: **siempre** variables de entorno.

---

## Variables de entorno

Regla: el código lee variables; nunca valores fijos. Lo que varía entre local, Compose y Kubernetes se configura afuera.

### Backend (`apps/api`)

| Variable                                              | Ejemplo local                                                        | Ejemplo Compose / K8s                                         | Notas                                                                                                 |
| ----------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `PORT`                                                | `3000`                                                               | `3000`                                                        | Puerto donde escucha Nest.                                                                            |
| `NODE_ENV`                                            | `development`                                                        | `production`                                                  |                                                                                                       |
| `DATABASE_URL`                                        | `postgresql://game_library:game_library@localhost:5432/game_library` | `postgresql://game_library:game_library@db:5432/game_library` | **Lo único que cambia es el host.** En Compose/K8s es `db`, nunca `localhost`.                        |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | los usa el contenedor de Postgres al crearse                         | igual                                                         | Si cambiás la contraseña después de crear el volumen, el usuario de la base **no** se actualiza solo. |

Opcional más adelante: `CORS_ORIGIN` (solo si el frontend y la API quedan en orígenes distintos).

### Frontend (`apps/web`)

| Variable       | Valor por defecto | Notas                                                                                                                                               |
| -------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | `/api`            | **Se incrusta en el build**, no se lee en tiempo de ejecución. Con el valor relativo `/api` funciona en todos los entornos sin recompilar distinto. |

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
3. Primer commit: documentación + esqueleto.
4. A partir de ahí, un commit por hito terminado.

### Repositorio local, identidad y remoto

- El **repositorio local** es la carpeta `~/Dev/projects-mixtos/game-library/` (ahí corre `git init`). El commit se hace ahí; no hace falta GitHub para la Fase 0.
- Antes del primer commit, configurá tu identidad si nunca la configuraste (si no, git falla con "Author identity unknown"):

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu@email.com"
```

- El **repositorio remoto** (GitHub/GitLab) es opcional al principio, pero recomendable como respaldo y portafolio. Si lo creás, que sea **vacío** (sin README, sin `.gitignore`, sin licencia) para no chocar con el repo local:

```bash
git remote add origin git@github.com:<usuario>/game-library.git
git push -u origin main
```

- Antes de subir cualquier cosa, `git status` no debe mostrar `.env`, `node_modules/`, `dist/` ni `.DS_Store`. Los secretos de verdad nunca se commitean (esta documentación y `.env.example` sí pueden ir).

### `.gitignore` mínimo

```gitignore
# Dependencias y builds
node_modules/
dist/
build/
coverage/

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

### Commits

- Formato sugerido: `tipo(alcance): resumen en imperativo`.
  - `docs: agrega guía de modelo de datos`
  - `feat(api): agrega CRUD de entradas`
  - `fix(web): corrige filtro de estado en el listado`
  - `chore(docker): agrega Dockerfile multi-etapa de la API`
- Un commit = un cambio con sentido. Si el mensaje necesita "y", probablemente sean dos commits.
- Ramas: para algo grande, `feat/entradas-crud`. Para el día a día, commitear directo a `main` está bien en un proyecto personal.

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
- [ ] Commit hecho.
