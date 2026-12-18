# 08 — Fases prácticas

El plan de trabajo. Cada fase tiene:

- **Meta** y **lo que vas a aprender**.
- **Retos**: lo que hacés vos. Se marcan a medida que se completan.
- **Definición de terminado**: sin esto, no se pasa a la siguiente.
- **Autoevaluación**: preguntas para responder en voz alta.

Tamaño orientativo: **S** (unas horas), **M** (1–3 días), **L** (3–5 días). Depende de tu ritmo; las fechas no importan, el orden sí.

> Regla: si te trabás más de 45 minutos con lo mismo, pedime pista con el error exacto y lo que ya probaste.

---

## Fase 0 — Decisiones, repo y esqueleto · S

**Meta:** dejar el terreno listo. Repositorio, carpetas, git y las dos apps arrancando con el "hola mundo".

**Vas a aprender:** estructura de monorepo, git desde el día uno, variables de entorno, scaffolding de Nest y Vite.

### Retos

- [x] Decisiones confirmadas y documentación ubicada en `~/Dev/projects-mixtos/game-library/documentation/` (ver [`09-preguntas-abiertas.md`](./09-preguntas-abiertas.md)).
- [ ] `git init` en `~/Dev/projects-mixtos/game-library/` + `.gitignore` de [`02-estructura-del-repositorio.md`](./02-estructura-del-repositorio.md).
- [ ] Crear `.env.example` y tu `.env` local (sin commitear el `.env`).
- [ ] Crear `apps/api` con NestJS (por ejemplo `npx @nestjs/cli new api --package-manager npm --skip-git` dentro de `apps/`). Verificar que `npm run start:dev` levante y responda el "Hello World".
- [ ] Crear `apps/web` con Vite + React + TypeScript (`npm create vite@latest web -- --template react-ts` dentro de `apps/`). Verificar que `npm run dev` muestre la página de Vite.
- [ ] Crear `infra/k8s/` vacío (se llena en Fase 5; si git no lo trackea, un `.gitkeep`).
- [ ] README de la raíz con 5 líneas: qué es la app, stack y cómo se levanta cada app por ahora.
- [ ] Primer commit: `chore: estructura inicial del proyecto`.

### Definición de terminado

- [ ] `git status` limpio y `node_modules`/`.env` fuera de git (`git check-ignore -v .env`).
- [ ] API y web arrancan por separado con `npm run dev` / `start:dev`.
- [ ] `documentation/` está en el repo.

### Autoevaluación

1. ¿Por qué `.env.example` sí se commitea y `.env` no?
2. ¿Qué ventaja tiene que cada app tenga su propio `package.json` en este caso?

---

## Fase 1 — PostgreSQL en Docker, migraciones y seed · M

**Meta:** una base de datos real, creada y versionada por migraciones, con datos de ejemplo y consultas probadas en `psql`.

**Vas a aprender:** Docker Compose para un servicio, healthchecks, volúmenes, SQL DDL, `CHECK`/`UNIQUE`/FK, transacciones, runner de migraciones idempotente, seeds, `JOIN`/`GROUP BY`/`ILIKE`.

**Guía:** [`03-modelo-de-datos.md`](./03-modelo-de-datos.md) + [`06-docker.md`](./06-docker.md) Parte 1.

### Retos

- [ ] Crear `compose.yaml` con el servicio `db` (postgres:16-alpine, `.env`, volumen, puerto, healthcheck).
- [ ] `docker compose up -d db` y verificar `healthy` con `docker compose ps`.
- [ ] Conectarte con `psql` y comprobar que la base está vacía.
- [ ] Escribir `apps/api/db/migrations/001-crear-tablas.sql` con `juegos`, `entradas`, restricciones e índice.
- [ ] Implementar el runner de migraciones en `apps/api` (`schema_migrations`, transacción por migración, `npm run migrate`). **No lo hagas correr automáticamente al arrancar la API.**
- [ ] Correr migraciones dos veces: la segunda no hace nada. Verificar con `\dt` y `SELECT * FROM schema_migrations`.
- [ ] Escribir `seed.sql` idempotente con los 5 juegos de ejemplo y correrlo dos veces.
- [ ] Probar a mano que la base **rechaza**: estado inválido, puntaje 11, horas negativas, `fecha_fin` anterior a `fecha_inicio`, juego duplicado en biblioteca.
- [ ] Escribir y correr las 6 consultas de práctica del doc 03.
- [ ] Commit: `feat(db): agrega esquema, migraciones y seed`.

### Definición de terminado

- [ ] `docker compose down -v && docker compose up -d db` + migrar + seedear deja la base lista y repetible.
- [ ] Las 6 consultas dan resultados razonables con el seed.
- [ ] Todos los intentos inválidos fallan con error de constraint.
- [ ] El esquema real coincide con lo documentado en `03-modelo-de-datos.md` (si cambiaste algo, avisame).

### Autoevaluación

1. ¿Por qué los datos sobreviven a `docker compose down` pero no a `down -v`?
2. ¿Qué hace `ON DELETE CASCADE` y por qué `juego_id` es `UNIQUE`?
3. ¿Cómo garantiza el runner que una migración no se aplique dos veces? ¿Qué pasa si la migración falla a mitad de camino?
4. ¿Por qué `entradas.estado` es `CHECK` y no `ENUM`? ¿Qué trade-off hay?

---

## Fase 2 — API NestJS · L

**Meta:** API REST completa sobre la base de la Fase 1, con validación, errores correctos, health checks y pruebas básicas.

**Vas a aprender:** módulos, DI con tokens, `pg.Pool` como provider, repositories con SQL parametrizado, transacciones, DTOs con `class-validator`, `ValidationPipe` global, mapeo de errores de Postgres a HTTP, configuración con `@nestjs/config`, tests unitarios con fakes.

**Guía:** [`04-backend-nestjs.md`](./04-backend-nestjs.md).

### Retos

- [ ] `ConfigModule` global + validación de variables de entorno al arrancar (`PORT`, `DATABASE_URL`).
- [ ] `DatabaseModule` global con el `pg.Pool` y cierre en shutdown; `enableShutdownHooks()` y `listen(port, '0.0.0.0')` en `main.ts`.
- [ ] `HealthModule`: `/api/health/live` (sin base) y `/api/health/ready` (`SELECT 1`, 503 si falla).
- [ ] Prefijo global `/api` y `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`).
- [ ] DTOs de crear, actualizar y filtros con todas las validaciones del contrato.
- [ ] `EntradasRepository` (interfaz + implementación `pg`) con:
  - [ ] listado con `JOIN` y filtros opcionales parametrizados (`$1`, `$2`),
  - [ ] obtener por id,
  - [ ] alta en **transacción** (upsert del juego + insert de la entrada),
  - [ ] actualización parcial con lista blanca de columnas,
  - [ ] baja con `RETURNING id`.
- [ ] `EntradasService` con las reglas de negocio (puntaje solo si está terminado, fechas coherentes, duplicados → 409).
- [ ] Traducir errores de Postgres (`23505`, `23514`, `23502`, `22P02`) a 409/400/404 con mensajes claros.
- [ ] `EntradasController`: endpoints y códigos HTTP del contrato (201 al crear, 204 al borrar).
- [ ] Probar TODO el contrato con `curl`, incluidos los casos de error.
- [ ] Tests unitarios del service con un repositorio falso (mínimo 4 casos).
- [ ] (Deseable) 3–5 tests e2e con `supertest` contra una base de test.
- [ ] Commit: `feat(api): agrega CRUD de entradas y health checks`.

### Definición de terminado

La de [`04-backend-nestjs.md`](./04-backend-nestjs.md#definición-de-terminado-de-la-fase-2).

### Autoevaluación

Las 6 preguntas de [`04-backend-nestjs.md`](./04-backend-nestjs.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 3 — Frontend React · L

**Meta:** una SPA usable que consume la API real y cubre todo el CRUD con buenos estados de UI.

**Vas a aprender:** React Router, estado de servidor con hooks propios, `fetch` tipado, filtros en la URL, formularios controlados, validación y errores de API en la UI, proxy de Vite.

**Guía:** [`05-frontend-react.md`](./05-frontend-react.md).

### Retos

- [ ] Instalar `react-router-dom` y definir las rutas del doc 05 con un layout simple.
- [ ] Configurar el proxy `/api` → `http://localhost:3000` en `vite.config.ts`.
- [ ] `lib/api.ts`: `request<T>` con `ApiError` (status + mensaje), manejo de 204 y de error de red.
- [ ] `features/entradas/types.ts` y `api.ts` con las 5 funciones.
- [ ] `useEntradas(filtros)` con estados `cargando/error/datos`, recarga y protección contra respuestas viejas.
- [ ] `ListadoPage`: filtros sincronizados con la URL, tarjetas, contador, estados vacío/cargando/error.
- [ ] `DetallePage`: datos, 404 amigable, botón editar y eliminar con confirmación.
- [ ] `FormularioPage`: creación y edición con el mismo componente; validación básica en cliente; mostrar errores 400/409 de la API; deshabilitar mientras envía; navegar al guardar.
- [ ] `EstadoBadge` con colores por estado y estilos responsive mínimos.
- [ ] Probar a mano todos los flujos, incluidos: recargar `/entradas/1`, ir atrás después de filtrar, título repetido (409), API apagada (error de red).
- [ ] `npm run build` sin errores.
- [ ] Commit: `feat(web): agrega biblioteca con CRUD completo`.

### Definición de terminado

La de [`05-frontend-react.md`](./05-frontend-react.md#definición-de-terminado-de-la-fase-3).

### Autoevaluación

Las 6 preguntas de [`05-frontend-react.md`](./05-frontend-react.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 4 — Docker: todo el sistema en Compose · M

**Meta:** levantar la app completa con un comando, con imágenes de producción y migraciones automáticas como paso previo.

**Vas a aprender:** Dockerfiles multi-etapa, `.dockerignore`, caché de capas, nginx para SPA + proxy, redes y DNS interno de Compose, healthchecks y condiciones de `depends_on`.

**Guía:** [`06-docker.md`](./06-docker.md) Parte 2.

### Retos

- [ ] `Dockerfile` multi-etapa de `apps/api` (deps → build → runtime, `USER node`, incluye runner compilado y `.sql`).
- [ ] `Dockerfile` multi-etapa de `apps/web` + `nginx.conf` (fallback de SPA + proxy `/api` sin barra final en `proxy_pass`).
- [ ] `.dockerignore` en las dos apps.
- [ ] Completar `compose.yaml` con `migrate`, `api` y `web` (healthchecks, `depends_on` con condiciones, `DATABASE_URL` con host `db`).
- [ ] `docker compose up -d --build` y probar la app en `http://localhost:8080`.
- [ ] Probar `docker compose run --rm migrate` y re-ejecutarlo cuando agregues una migración de prueba.
- [ ] Prueba de fuego: `down -v` → `up -d --build` → app usable desde cero.
- [ ] Verificar la imagen de la API: `docker compose exec api ls` (sin `src`, sin devDependencies), `whoami` → `node`.
- [ ] Completar el `README.md` de la raíz con los comandos de desarrollo y de Compose.
- [ ] Commit: `chore(docker): agrega imágenes de producción y compose completo`.

### Definición de terminado

La de [`06-docker.md`](./06-docker.md#definición-de-terminado-de-la-fase-4).

### Autoevaluación

Las 7 preguntas de [`06-docker.md`](./06-docker.md#autoevaluación).

---

## Fase 5 — Kubernetes local · L

**Meta:** desplegar las mismas imágenes en un clúster local, con Postgres persistente, migraciones como Job, probes, ConfigMap/Secret e Ingress.

**Vas a aprender:** Deployments, Services, labels/selectors, PVC, ConfigMap, Secret, Job, probes, resources, Ingress y el ciclo `kubectl apply` → diagnóstico → corregir.

**Guía:** [`07-kubernetes.md`](./07-kubernetes.md).

### Retos

- [ ] Habilitar Kubernetes en Docker Desktop **o** crear un clúster kind. Verificar contexto y nodo Ready.
- [ ] Instalar ingress-nginx y verificar el controlador Running.
- [ ] `namespace.yaml` y crear el Secret `db-credentials` con `kubectl create secret` (sin commitear secretos).
- [ ] `db`: PVC, Deployment (`Recreate`, `replicas: 1`, healthcheck `pg_isready`, volumen) y Service `db`. Verificar `Ready` y endpoints.
- [ ] `migrate-job.yaml`: Job con la imagen de la API y el comando del runner; correrlo, ver logs y verificar `Complete`.
- [ ] `api`: ConfigMap, Deployment (envFrom, probes live/ready, resources) y Service.
- [ ] `web`: Deployment (probe `/`, resources) y Service.
- [ ] Probar con `port-forward` antes del Ingress: `svc/web` y `svc/api`.
- [ ] `ingress.yaml` con `/api` → api:3000 y `/` → web:80. Probar la app completa por `http://localhost` (o `:8080` en kind).
- [ ] Forzar errores a propósito y diagnosticarlos con `describe`/`logs`/`endpoints`: tag inexistente, selector cambiado, `DATABASE_URL` con `localhost`. Anotar qué viste en cada caso.
- [ ] Cambiar el tag de la imagen de la API a una versión nueva, reconstruir, aplicar y ver el rollout.
- [ ] Borrar el namespace y volver a desplegar todo desde cero siguiendo el README.
- [ ] Agregar la sección de Kubernetes al `README.md`.
- [ ] Commit: `chore(k8s): agrega manifiestos y despliegue local`.

### Definición de terminado

La de [`07-kubernetes.md`](./07-kubernetes.md#definición-de-terminado-de-la-fase-5).

### Autoevaluación

Las 7 preguntas de [`07-kubernetes.md`](./07-kubernetes.md#autoevaluación-para-explicar-en-voz-alta).

---

## Fase 6 — Mejoras (elegir 2 o 3) · variable

El MVP ya está. Estas son mejoras para seguir aprendiendo; **no se hacen todas**. Elegí las que más te sirvan para tu objetivo (por ejemplo, entrevistas o portafolio) y anotalas acá.

| Mejora | Qué aprendés | Tamaño |
|---|---|---|
| **Multiusuario + auth** (`usuarios`, `usuario_id` en `entradas`, registro/login con hash de contraseña + JWT, guard en Nest, pantallas de login en React) | migraciones que no rompen datos existentes, seguridad, guards, contexto de usuario | L |
| **Estadísticas** (`GET /api/estadisticas` + dashboard simple) | `GROUP BY`, `AVG`, `COUNT FILTER`, gráficos simples | S |
| **Paginación y orden** en el listado | `LIMIT/OFFSET`, orden seguro con lista blanca, UX de paginación | S |
| **TanStack Query** en el frontend | caché, invalidación, mutaciones, menos código manual | S |
| **Tests e2e del frontend** (Vitest + Testing Library) | testing de componentes y de flujos | M |
| **CI/CD con GitHub Actions** (lint + tests + build de imágenes + push a GHCR) | integración continua, registry de imágenes, tags por commit | M |
| **Kustomize** (`base/` + `overlays/local`) | configuración por entorno sin duplicar YAML | M |
| **Postgres gestionado / ingress con TLS / HPA / NetworkPolicies** | conceptos de producción real | L |
| **Integración con una API externa de juegos** (búsqueda por título que autocompleta año y género) | consumo de APIs de terceros desde el backend, manejo de claves, caché | M |
| **Portadas** (subida o URL de imagen) | almacenamiento de archivos o URLs, validación | M |

### Definición de terminado de la Fase 6

- [ ] Elegiste 2 o 3 mejoras y las anotaste (avisame para actualizar este doc).
- [ ] Cada una tiene su migración (si aplica), tests o verificación manual documentada, y está desplegada tanto en Compose como en Kubernetes.
- [ ] El README explica cómo usarlas.

---

## Cómo pedirme ayuda (plantilla)

```text
Fase: 2
Estoy en: endpoint POST /api/entradas
Intenté: crear el repository con transacción
Error: "error: duplicate key value violates unique constraint ..." y responde 500
Ya probé: ...
Pista por favor.
```

Con eso te respondo con la pista justa: sin darte la solución hecha si no la pediste, pero sin dejarte trabado.
