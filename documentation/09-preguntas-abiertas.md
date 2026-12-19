# 09 — Decisiones tomadas

> Actualizado: 2026-12-18. El usuario confirmó todas las recomendaciones y, antes de arrancar la Fase 1, se pasó **todo el código a inglés** (la documentación sigue en español).

| # | Decisión | Elegido | Alternativas descartadas (por ahora) |
|---|---|---|---|
| 1 | **Ubicación del repo** | `/Users/rxxs_1/Dev/projects-mixtos/game-library/` (cumple la regla de organizar por lenguaje en `~/Dev`). Remoto: `https://github.com/McR14S/game-library.git` (`origin`) | Subcarpeta del workspace anterior; raíz del workspace |
| 2 | **Nombre del repo** | `game-library` | `biblioteca-juegos`, `mi-biblioteca` |
| 3 | **Idioma del código** | **Todo el código en inglés**: carpetas, archivos, clases, variables, funciones, tablas, columnas, rutas, JSON, ramas y commits. La documentación y las explicaciones, en español | Dominio en español (`juegos`, `entradas`, `puntaje`) |
| 4 | **Persistencia** | SQL directo con `pg` + migraciones SQL propias | Prisma, TypeORM |
| 5 | **Usuarios / autenticación** | MVP de una sola biblioteca, **sin login**. `users` + JWT quedan para Fase 6 | Auth desde el día 1 |
| 6 | **Clúster de Kubernetes local** | Kubernetes de **Docker Desktop** (habilitar en Settings → Kubernetes) | kind |
| 7 | **Datos en el frontend** | `fetch` + hooks propios en el MVP; TanStack Query en Fase 6 | TanStack Query desde el inicio |
| 8 | **Tests del backend** | Unitarios del service desde la Fase 2; e2e mínimos opcionales | Todos los tests al final |
| 9 | **Flujo de git** | `main` siempre funcional + ramas cortas por fase/feature (`feat/database`, `feat/api`, `feat/frontend`, `feat/docker`, `feat/kubernetes`) + commits en inglés con Conventional Commits | Trabajar siempre en `main`; git-flow con `develop`/`release`/`hotfix` |
| 10 | **Librería de UI del frontend** | **Material UI (MUI)** + Emotion (`@mui/material @emotion/react @emotion/styled`) | CSS plano/CSS Modules, Bootstrap, Tailwind |

La carpeta `documentation/` se movió al nuevo repo: `~/Dev/projects-mixtos/game-library/documentation/`. El workspace anterior (`~/Documents/Proyecto predeterminado/`) quedó como estaba, con `estudio-entrevista/` intacto.

---

## Por qué se eligió cada cosa (para poder defenderlo)

### 1. Ubicación y remoto

Los proyectos viven en `~/Dev`, ordenados por lenguaje. Al ser un proyecto mixto (React + NestJS), su lugar es `~/Dev/projects-mixtos/game-library`. El repositorio remoto está en GitHub (`McR14S/game-library`) y `main` ya está vinculada a `origin/main`.

### 2. Nombre e idioma del código

- `game-library`: corto, en inglés (convención común para nombres de repo), sin ambigüedad.
- Todo el código en inglés es el estándar de la industria y evita el spanglish (`EntradasService` con `puntaje`). Se decidió antes de empezar la Fase 1, cuando cambiarlo era gratis.
- Traducciones del dominio: juego → `game`, entrada → `entry`, estado → `status` (`pending`, `playing`, `completed`, `dropped`), puntaje → `score`, horas jugadas → `hours_played`, fechas → `start_date` / `end_date`, notas → `notes`, plataforma → `platform`, género → `genre`, año de lanzamiento → `release_year`.
- SQL en `snake_case`; JSON/TS en `camelCase`. El repository hace la traducción.
- La documentación sigue en español porque es material de estudio para vos.

### 3. Por qué SQL directo y no ORM

- Ya venís estudiando `pg`, consultas parametrizadas, transacciones y migraciones: seguir por ahí consolida lo aprendido.
- Los conceptos de ORM (mapeo de entidades, migraciones autogeneradas) se entienden mejor después de haber escrito el SQL a mano.
- El repository es una interfaz: si mañana querés cambiar a Prisma/TypeORM, solo se reemplaza la implementación.

### 4. Por qué una sola biblioteca en el MVP

- Auth agrega: tabla `users`, hash de contraseña, JWT o sesiones, guards, pantallas de login/registro, manejo de expiración y `user_id` en todas las consultas. Es un proyecto en sí mismo.
- El MVP con una sola biblioteca ya ejercita todo lo que pediste: Docker, Kubernetes, PostgreSQL, NestJS y React.
- En Fase 6, la migración a multiusuario es un ejercicio excelente: agregar tabla, agregar columna con valor por defecto para filas existentes, backfill y cambiar consultas.

### 5. Por qué Kubernetes de Docker Desktop

- Ya tenés Docker Desktop 29.10.2 y `kubectl` 1.36.1; `kubectl config get-contexts` está vacío y `kind`/`minikube` no están instalados.
- Docker Desktop: solo hay que habilitar Kubernetes en Settings → Kubernetes. Las imágenes locales se comparten con el clúster sin pasos extra.
- kind queda como alternativa si Docker Desktop consume demasiada RAM: `brew install kind`, `kind create cluster --name game-library`, `kind load docker-image ...` y reenvío de puerto del Ingress.

### 6. Por qué `fetch` + hooks propios en el MVP

- Con hooks propios vas a escribir a mano `loading`, `error`, cancelar peticiones y recargar tras mutar. Es más código, pero se entiende qué hace cada pieza.
- TanStack Query resuelve eso con `useQuery`/`useMutation` e `invalidateQueries`. Incorporarlo en Fase 6 es un refactor claro y acotado.

### 7. Por qué tests unitarios desde la Fase 2

- Los tests del service con un repositorio falso son baratos de escribir y obligan a que las reglas de negocio no dependan de la base.
- No se persigue cobertura alta: 3–5 casos bien elegidos por fase alcanzan.

### 8. Por qué ramas cortas y commits en inglés

- `main` siempre funcional: si una rama sale mal, se borra y `main` queda intacto.
- Una rama por fase o feature (`feat/database`, `feat/api`, `feat/frontend`, `feat/docker`, `feat/kubernetes`) es fácil de seguir y de mergear; se borra al fusionar.
- Commits en inglés con Conventional Commits (`feat(api): add entries CRUD and health checks`) porque es el estándar y describe el cambio sin abrir el diff.
- git-flow (`develop`, `release`, `hotfix`) es demasiada ceremonia para un proyecto personal.

---

## Decisiones firmes (asumidas en toda la documentación)

- Monorepo con `apps/api`, `apps/web`, `infra/k8s` y `documentation`.
- Todo el código en inglés; documentación y explicaciones en español.
- REST/JSON, un solo backend NestJS, PostgreSQL 16, Vite + React + TypeScript + Material UI (MUI).
- Docker Compose para desarrollo/validación local; Kubernetes de Docker Desktop para el despliegue local.
- La base de datos dentro de Kubernetes es solo para aprender; en producción real se usa una gestionada.
- Secretos fuera de git; `.env.example` y `db-secret.example.yaml` como plantillas.
- Sin ORM, sin login en el MVP, sin microservicios, sin subida de imágenes en el MVP.

---

## Si querés cambiar algo

Las decisiones se pueden revisar, pero cuanto más tarde, más caro sale. Avisame **antes de empezar la fase afectada**:

- Persistencia o tipo de usuarios → antes de la Fase 1.
- Frontend con TanStack Query desde el inicio → antes de la Fase 3.
- Cambiar de Docker Desktop a kind → antes de la Fase 5.

El idioma del código (inglés) y el flujo de ramas quedaron cerrados antes de la Fase 1.
