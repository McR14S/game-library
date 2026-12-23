# 08 — Fases prácticas

El plan de trabajo. Cada fase tiene:

- **Meta** y **lo que vas a aprender**.
- **Rama sugerida** (ver [`02-estructura-del-repositorio.md`](./02-estructura-del-repositorio.md#ramas-y-flujo-de-trabajo)): las ramas y los commits van en **inglés**.
- **Retos**: lo que hacés vos. Se marcan a medida que se completan.
- **Definición de terminado**: sin esto, no se pasa a la siguiente. Al cerrarla: merge de la rama a `main` y push.
- **Autoevaluación**: preguntas para responder en voz alta.

Tamaño orientativo: **S** (unas horas), **M** (1–3 días), **L** (3–5 días). Depende de tu ritmo; las fechas no importan, el orden sí.

> Regla: si te trabás más de 45 minutos con lo mismo, pedime pista con el error exacto y lo que ya probaste.

---

## Fase 0 — Decisiones, repo y esqueleto · S · directo en `main`

**Meta:** dejar el terreno listo. Repositorio, carpetas, git y las dos apps arrancando con el "hola mundo".

**Vas a aprender:** estructura de monorepo, git desde el día uno, repositorio remoto, variables de entorno, scaffolding de Nest y Vite.

### Retos

- [x] Decisiones confirmadas y documentación ubicada en `~/Dev/projects-mixtos/game-library/documentation/` (ver [`09-preguntas-abiertas.md`](./09-preguntas-abiertas.md)).
- [x] `git init` en `~/Dev/projects-mixtos/game-library/`, `.gitignore` en la raíz y primer commit con tu identidad configurada.
- [x] Crear `apps/api` con NestJS y verificar que `npm run start:dev` levante y responda el "Hello World".
- [x] Crear `apps/web` con Vite + React + TypeScript en `apps/web/` (sin carpeta anidada) y verificar que `npm run dev` funcione.
- [x] Crear el repositorio remoto vacío en GitHub (`McR14S/game-library`) y pushear `main` (`git push -u origin main`).
- [x] Crear `.env.example` con las variables del doc 02 y copiarlo a tu `.env` local (que no se commitea).
- [x] Crear el `README.md` de la raíz con 5 líneas: qué es la app, stack y cómo se levanta cada app por ahora.
- [x] Crear `infra/k8s/.gitkeep` (la carpeta se llena en Fase 5).
- [x] Commit y push: `chore: add env example and root README`.

### Definición de terminado

- [x] `git status` limpio y `node_modules`/`.env` fuera de git.
- [x] API y web arrancan por separado con `npm run dev` / `start:dev`.
- [x] `documentation/` está en el repo y en GitHub.
- [x] Existen `.env.example`, `README.md` de la raíz e `infra/k8s/`.

### Autoevaluación

1. ¿Por qué `.env.example` sí se commitea y `.env` no?
2. ¿Qué diferencia hay entre un commit y un push?
3. ¿Qué ventaja tiene que cada app tenga su propio `package.json` en este caso?

---

## Fase 1 — PostgreSQL en Docker, migraciones y seed · M · rama `feat/database`

**Meta:** una base de datos real, creada y versionada por migraciones, con datos de ejemplo y consultas probadas en `psql`.

**Vas a aprender:** Docker Compose para un servicio, healthchecks, volúmenes, SQL DDL, `CHECK`/`UNIQUE`/FK, transacciones, runner de migraciones idempotente, seeds, `JOIN`/`GROUP BY`/`ILIKE`.

**Guía:** [`03-modelo-de-datos.md`](./03-modelo-de-datos.md) + [`06-docker.md`](./06-docker.md) Parte 1.

### Retos

- [x] `git switch -c feat/database` desde `main` actualizada.
- [x] Crear `compose.yaml` con el servicio `db` (`postgres:16-alpine`, `.env`, volumen, puerto, healthcheck).
- [x] `docker compose up -d db` y verificar `healthy` con `docker compose ps`.
- [x] Conectarte con `psql` y comprobar que la base está vacía.
- [x] Escribir `apps/api/db/migrations/001-create-tables.sql` con `games`, `entries`, restricciones e índice.
- [x] Implementar el runner de migraciones en `apps/api` (`schema_migrations`, transacción por migración, `npm run migrate`). **No lo hagas correr automáticamente al arrancar la API.**
- [x] Correr migraciones dos veces: la segunda no hace nada. Verificar con `\dt` y `SELECT * FROM schema_migrations`.
- [x] Escribir `apps/api/db/seeds/seed.sql` idempotente con los 5 juegos de ejemplo y correrlo dos veces.
- [x] Probar a mano que la base **rechaza**: `status` inválido, `score` 11, `hours_played` negativo, `end_date` anterior a `start_date`, juego duplicado en la biblioteca.
- [x] Escribir y correr las 6 consultas de práctica del doc 03.
- [x] Commit: `feat(database): add schema, migrations and seed`. Cerrar la fase con merge a `main` y push.

### Definición de terminado

- [x] `docker compose down -v && docker compose up -d db` + migrar + seedear deja la base lista y repetible.
- [x] Las 6 consultas dan resultados razonables con el seed.
- [x] Todos los intentos inválidos fallan con error de constraint.
- [x] El esquema real coincide con lo documentado en `03-modelo-de-datos.md` (si cambiaste algo, avisame).
- [x] Rama `feat/database` fusionada en `main` y subida.

### Autoevaluación

1. ¿Por qué los datos sobreviven a `docker compose down` pero no a `down -v`?
2. ¿Qué hace `ON DELETE CASCADE` y por qué `game_id` es `UNIQUE`?
3. ¿Cómo garantiza el runner que una migración no se aplique dos veces? ¿Qué pasa si la migración falla a mitad de camino?
4. ¿Por qué `entries.status` es `CHECK` y no `ENUM`? ¿Qué trade-off hay?

---

## Fase 2 — API NestJS · L · rama `feat/api`

**Meta:** API REST completa sobre la base de la Fase 1, con validación, errores correctos, health checks y pruebas básicas.

**Vas a aprender:** módulos, DI con tokens, `pg.Pool` como provider, repositories con SQL parametrizado, transacciones, DTOs con `class-validator`, `ValidationPipe` global, mapeo de errores de Postgres a HTTP, configuración con `@nestjs/config`, tests unitarios con fakes.

**Guía:** [`04-backend-nestjs.md`](./04-backend-nestjs.md).

### Retos

- [x] `git switch -c feat/api` desde `main` actualizada.
- [x] `ConfigModule` global + validación de variables de entorno al arrancar (`PORT`, `DATABASE_URL`).
- [x] `DatabaseModule` global con el `pg.Pool` y cierre en shutdown; `enableShutdownHooks()` y `listen(port, '0.0.0.0')` en `main.ts`.
- [x] `HealthModule`: `/api/health/live` (sin base) y `/api/health/ready` (`SELECT 1`, 503 si falla).
- [x] Prefijo global `/api` y `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`).
- [x] DTOs de crear, actualizar y filtros con todas las validaciones del contrato (`CreateEntryDto`, `UpdateEntryDto`, `ListEntriesQueryDto`).
- [x] `EntriesRepository` (interfaz + implementación `pg`) con:
  - [x] listado con `JOIN` y filtros opcionales parametrizados (`$1`, `$2`),
  - [x] obtener por id,
  - [x] alta en **transacción** (upsert del juego + insert de la entrada),
  - [x] actualización parcial con lista blanca de columnas,
  - [x] baja con `RETURNING id`.
- [x] `EntriesService` con las reglas de negocio (`score` solo si está terminado, fechas coherentes, duplicados → 409).
- [x] Traducir errores de Postgres (`23505`, `23514`, `23502`, `22P02`) a 409/400/404 con mensajes claros (en inglés).
- [x] `EntriesController`: endpoints y códigos HTTP del contrato (201 al crear, 204 al borrar) sobre `/api/entries`.
- [x] Probar TODO el contrato con `curl`, incluidos los casos de error.
- [x] Tests unitarios del service con un repositorio falso (mínimo 4 casos).
- [x] (Deseable) 3–5 tests e2e con `supertest` contra una base de test.
- [x] Commit: `feat(api): add entries CRUD and health checks`. Cerrar la fase con merge a `main` y push.

### Definición de terminado

La de [`04-backend-nestjs.md`](./04-backend-nestjs.md#definición-de-terminado-de-la-fase-2), más la rama fusionada en `main`.

### Autoevaluación

Las 6 preguntas de [`04-backend-nestjs.md`](./04-backend-nestjs.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 3 — Frontend React · L · rama `feat/frontend`

**Meta:** una SPA usable que consume la API real y cubre todo el CRUD con buenos estados de UI.

**Vas a aprender:** React Router, Material UI (MUI), estado de servidor con hooks propios, `fetch` tipado, filtros en la URL, formularios controlados, validación y errores de API en la UI, proxy de Vite.

**Guía:** [`05-frontend-react.md`](./05-frontend-react.md).

### Retos

- [ ] `git switch -c feat/frontend` desde `main` actualizada.
- [ ] Instalar `react-router-dom` y definir las rutas del doc 05 con un layout simple.
- [ ] Instalar Material UI (`@mui/material @emotion/react @emotion/styled`) y configurar `ThemeProvider` + `CssBaseline`.
- [ ] Configurar el proxy `/api` → `http://localhost:3000` en `vite.config.ts`.
- [ ] `lib/api.ts`: `request<T>` con `ApiError` (status + message), manejo de 204 y de error de red.
- [ ] `features/entries/types.ts` y `api.ts` con las 5 funciones (`listEntries`, `getEntry`, `createEntry`, `updateEntry`, `deleteEntry`).
- [ ] `useEntries(filters)` con estados `loading/error/data`, recarga y protección contra respuestas viejas.
- [ ] `EntriesListPage`: filtros sincronizados con la URL, tarjetas, contador, estados vacío/cargando/error.
- [ ] `EntryDetailPage`: datos, 404 amigable, botón editar y eliminar con confirmación.
- [ ] `EntryFormPage`: creación y edición con el mismo componente; validación básica en cliente; mostrar errores 400/409 de la API; deshabilitar mientras envía; navegar al guardar.
- [ ] `StatusBadge` con `Chip` de MUI y colores por estado; layout responsive con `Stack`/`Box`.
- [ ] Probar a mano todos los flujos, incluidos: recargar `/entries/1`, ir atrás después de filtrar, título repetido (409), API apagada (error de red).
- [ ] `npm run build` sin errores.
- [ ] Commit: `feat(web): add game library with full CRUD`. Cerrar la fase con merge a `main` y push.

### Definición de terminado

La de [`05-frontend-react.md`](./05-frontend-react.md#definición-de-terminado-de-la-fase-3), más la rama fusionada en `main`.

### Autoevaluación

Las 6 preguntas de [`05-frontend-react.md`](./05-frontend-react.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 4 — Docker: todo el sistema en Compose · M · rama `feat/docker`

**Meta:** levantar la app completa con un comando, con imágenes de producción y migraciones automáticas como paso previo.

**Vas a aprender:** Dockerfiles multi-etapa, `.dockerignore`, caché de capas, nginx para SPA + proxy, redes y DNS interno de Compose, healthchecks y condiciones de `depends_on`.

**Guía:** [`06-docker.md`](./06-docker.md) Parte 2.

### Retos

- [ ] `git switch -c feat/docker` desde `main` actualizada.
- [ ] `Dockerfile` multi-etapa de `apps/api` (deps → build → runtime, `USER node`, incluye runner compilado y `.sql`).
- [ ] `Dockerfile` multi-etapa de `apps/web` + `nginx.conf` (fallback de SPA + proxy `/api` sin barra final en `proxy_pass`).
- [ ] `.dockerignore` en las dos apps.
- [ ] Completar `compose.yaml` con `migrate`, `api` y `web` (healthchecks, `depends_on` con condiciones, `DATABASE_URL` con host `db`).
- [ ] `docker compose up -d --build` y probar la app en `http://localhost:8080`.
- [ ] Probar `docker compose run --rm migrate` y re-ejecutarlo cuando agregues una migración de prueba.
- [ ] Prueba de fuego: `down -v` → `up -d --build` → app usable desde cero.
- [ ] Verificar la imagen de la API: `docker compose exec api ls` (sin `src`, sin devDependencies), `whoami` → `node`.
- [ ] Completar el `README.md` de la raíz con los comandos de desarrollo y de Compose.
- [ ] Commit: `chore(docker): add production images and full compose setup`. Cerrar la fase con merge a `main` y push.

### Definición de terminado

La de [`06-docker.md`](./06-docker.md#definición-de-terminado-de-la-fase-4), más la rama fusionada en `main`.

### Autoevaluación

Las 7 preguntas de [`06-docker.md`](./06-docker.md#autoevaluación).

---

## Fase 5 — Kubernetes local · L · rama `feat/kubernetes`

**Meta:** desplegar las mismas imágenes en un clúster local, con Postgres persistente, migraciones como Job, probes, ConfigMap/Secret e Ingress.

**Vas a aprender:** Deployments, Services, labels/selectors, PVC, ConfigMap, Secret, Job, probes, resources, Ingress y el ciclo `kubectl apply` → diagnóstico → corregir.

**Guía:** [`07-kubernetes.md`](./07-kubernetes.md).

### Retos

- [ ] `git switch -c feat/kubernetes` desde `main` actualizada.
- [ ] Habilitar Kubernetes en Docker Desktop. Verificar contexto (`docker-desktop`) y nodo Ready.
- [ ] Instalar ingress-nginx y verificar el controlador Running.
- [ ] `namespace.yaml` y crear el Secret `db-credentials` con `kubectl create secret` (sin commitear secretos).
- [ ] `db`: PVC, Deployment (`Recreate`, `replicas: 1`, healthcheck `pg_isready`, volumen) y Service `db`. Verificar `Ready` y endpoints.
- [ ] `migrate-job.yaml`: Job con la imagen de la API y el comando del runner; correrlo, ver logs y verificar `Complete`.
- [ ] `api`: ConfigMap, Deployment (envFrom, probes live/ready, resources) y Service.
- [ ] `web`: Deployment (probe `/`, resources) y Service.
- [ ] Probar con `port-forward` antes del Ingress: `svc/web` y `svc/api`.
- [ ] `ingress.yaml` con `/api` → api:3000 y `/` → web:80. Probar la app completa por `http://localhost`.
- [ ] Forzar errores a propósito y diagnosticarlos con `describe`/`logs`/`endpoints`: tag inexistente, selector cambiado, `DATABASE_URL` con `localhost`. Anotar qué viste en cada caso.
- [ ] Cambiar el tag de la imagen de la API a una versión nueva, reconstruir, aplicar y ver el rollout.
- [ ] Borrar el namespace y volver a desplegar todo desde cero siguiendo el README.
- [ ] Agregar la sección de Kubernetes al `README.md`.
- [ ] Commit: `chore(k8s): add manifests and local deployment`. Cerrar la fase con merge a `main` y push.

### Definición de terminado

La de [`07-kubernetes.md`](./07-kubernetes.md#definición-de-terminado-de-la-fase-5), más la rama fusionada en `main`.

### Autoevaluación

Las 7 preguntas de [`07-kubernetes.md`](./07-kubernetes.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 6 — Mejoras (elegir 2 o 3) · variable · rama `feat/<mejora>`

El MVP ya está. Estas son mejoras para seguir aprendiendo; **no se hacen todas**. Elegí las que más te sirvan para tu objetivo (por ejemplo, entrevistas o portafolio) y anotalas acá. Cada una va en su propia rama y con su propio commit/PR.

| Mejora                                                                                                                                             | Qué aprendés                                                                       | Tamaño |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------ |
| **Multiusuario + auth** (`users`, `user_id` en `entries`, registro/login con hash de contraseña + JWT, guard en Nest, pantallas de login en React) | migraciones que no rompen datos existentes, seguridad, guards, contexto de usuario | L      |
| **Estadísticas** (`GET /api/stats` + dashboard simple)                                                                                             | `GROUP BY`, `AVG`, `COUNT FILTER`, gráficos simples                                | S      |
| **Paginación y orden** en el listado                                                                                                               | `LIMIT/OFFSET`, orden seguro con lista blanca, UX de paginación                    | S      |
| **TanStack Query** en el frontend                                                                                                                  | caché, invalidación, mutaciones, menos código manual                               | S      |
| **Tests e2e del frontend** (Vitest + Testing Library)                                                                                              | testing de componentes y de flujos                                                 | M      |
| **CI/CD con GitHub Actions** (lint + tests + build de imágenes + push a GHCR)                                                                      | integración continua, registry de imágenes, tags por commit                        | M      |
| **Kustomize** (`base/` + `overlays/local`)                                                                                                         | configuración por entorno sin duplicar YAML                                        | M      |
| **Postgres gestionado / ingress con TLS / HPA / NetworkPolicies**                                                                                  | conceptos de producción real                                                       | L      |
| **Integración con una API externa de juegos** (búsqueda por título que autocompleta año y género)                                                  | consumo de APIs de terceros desde el backend, manejo de claves, caché              | M      |
| **Portadas** (subida o URL de imagen)                                                                                                              | almacenamiento de archivos o URLs, validación                                      | M      |

### Definición de terminado de la Fase 6

- [ ] Elegiste 2 o 3 mejoras y las anotaste (avisame para actualizar este doc).
- [ ] Cada una tiene su migración (si aplica), tests o verificación manual documentada, y está desplegada tanto en Compose como en Kubernetes.
- [ ] El README explica cómo usarlas.

---

## Cómo pedirme ayuda (plantilla)

```text
Fase: 2
Estoy en: POST /api/entries
Intenté: crear el repository con transacción
Error: "duplicate key value violates unique constraint ..." y responde 500
Ya probé: ...
Pista por favor.
```

Con eso te respondo con la pista justa: sin darte la solución hecha si no la pediste, pero sin dejarte trabado.
