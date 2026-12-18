# 01 — Arquitectura

## Vista general

```mermaid
flowchart LR
    U["Usuario<br/>(navegador)"] -->|"HTTP :80 / :8080"| I["Puerta de entrada<br/>(nginx en Compose<br/>o Ingress en Kubernetes)"]
    I -->|"/"| W["web<br/>React compilado, servido por nginx"]
    I -->|"/api"| A["api<br/>NestJS"]
    A -->|"SQL :5432 (pg Pool)"| D[("PostgreSQL<br/>volumen persistente")]
```

Tres procesos y una regla de oro:

> **`web` y `api` no guardan estado propio. Todo lo que importa está en PostgreSQL.**

Eso permite tener dos réplicas de la API, reiniciar contenedores o mover pods sin perder datos.

---

## Responsabilidad de cada pieza

| Pieza | Qué hace | Qué NO hace |
|---|---|---|
| **web** | Compila React a HTML, CSS y JS estáticos. En Docker, nginx los sirve y hace de proxy de `/api`. | No habla SQL. No valida reglas de negocio. |
| **api** | Expone la API REST bajo `/api`. Valida entradas, aplica reglas de negocio, traduce errores de Postgres a códigos HTTP y ejecuta SQL parametrizado. | No sirve archivos estáticos ni HTML. |
| **PostgreSQL** | Guarda los datos en `games` y `entries`. Impone restricciones (`UNIQUE`, `CHECK`, `FOREIGN KEY`). | No contiene reglas de negocio complejas ni lógica de la app. |
| **nginx / Ingress** | Recibe el tráfico HTTP y lo reparte: `/` a la web, `/api` a la API. | No transforma datos. |
| **Docker** | Empaqueta cada app en una imagen reproducible. Compose levanta el trío en tu máquina de forma parecida a producción. | No es un orquestador de varios servidores. |
| **Kubernetes** | Declara el estado deseado: cuántas réplicas, qué variable de entorno, qué puerto, cómo saber si está sana. | No construye imágenes (eso lo hace Docker). |

---

## Flujo de una petición

Ejemplo: el navegador pide la biblioteca.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant B as Navegador (React)
    participant P as Puerta de entrada<br/>(nginx / Ingress)
    participant A as api (NestJS)
    participant D as PostgreSQL

    U->>B: abre la app
    B->>P: GET /  (índice, JS y CSS)
    P-->>B: index.html + assets
    B->>P: GET /api/entries?status=playing
    Note over P: Compose: nginx hace proxy a api:3000<br/>Kubernetes: el Ingress manda /api al Service api
    P->>A: GET /api/entries?status=playing
    A->>A: Controller → Service (reglas) → Repository
    A->>D: SELECT ...  (consulta parametrizada con $1)
    D-->>A: filas
    A-->>B: 200 application/json
    B-->>U: lista de tarjetas
```

Paso a paso en la API:

1. **Controller** (`EntriesController`): recibe la petición HTTP, extrae parámetros y delega. No sabe SQL.
2. **Service** (`EntriesService`): aplica reglas de negocio (por ejemplo, `score` solo si está terminado) y coordina.
3. **Repository** (`EntriesRepository`): es el único que escribe SQL. Usa `pg.Pool` con consultas parametrizadas (`$1`, `$2`).
4. **PostgreSQL**: ejecuta, devuelve filas o un error con código (`23505`, `23514`…).
5. El repositorio traduce el error a una excepción de Nest (`ConflictException`, `BadRequestException`) y el controller responde con el código HTTP correcto.

---

## Mismo sistema, tres formas de ejecutarlo

### A. Desarrollo diario (la más cómoda)

```mermaid
flowchart LR
    B["Navegador<br/>localhost:5173"] -->|"/api (proxy de Vite)"| A["api NestJS<br/>npm run start:dev<br/>localhost:3000"]
    B -->|"/ (Vite dev server)"| V["React con recarga en caliente"]
    A -->|"localhost:5432"| D[("PostgreSQL<br/>contenedor docker")]
```

- PostgreSQL corre en Docker (`docker compose up -d db`).
- API y web corren con `npm run dev` en tu máquina: recarga instantánea y debug más simple.
- El proxy de Vite evita problemas de CORS en desarrollo.

### B. Todo en Docker Compose

- Un solo comando: `docker compose up --build`.
- Servicios: `db`, `migrate` (corre y termina), `api`, `web`.
- El navegador habla con `web` (nginx); nginx sirve la SPA y hace proxy de `/api` a `api:3000`.
- Los servicios se encuentran por **nombre de servicio** (`db`, `api`), no por `localhost`.

### C. Kubernetes local

- Las **mismas imágenes** que construye Docker en la Fase 4.
- La base es un Deployment con un PVC; las migraciones son un Job; `api` y `web` son Deployments con Service.
- Un Ingress enruta `/api` y `/`.
- Probes de salud en la API: `/api/health/live` y `/api/health/ready`.

> La arquitectura lógica es la misma en los tres modos. Lo único que cambia es **quién hace de puerta de entrada y cómo se resuelven los nombres** (`localhost` vs `db` vs `api.default.svc.cluster.local`).

---

## Decisiones de arquitectura

| Decisión | Elegido | Alternativa | Por qué |
|---|---|---|---|
| Estructura del código | **Monorepo** (`apps/api`, `apps/web`, `infra`) | Dos repos | Cambios coordinados (DTO ↔ tipo de TS) en un solo commit. Más simple para aprender. |
| Idioma del código | **Inglés para todo el código** (tablas, columnas, rutas, JSON, archivos, clases, ramas, commits) | Dominio en español | Es el estándar de la industria y evita el spanglish (`EntradasService` con `puntaje`). La documentación y las explicaciones siguen en español. |
| Persistencia | **SQL directo con `pg`** | Prisma, TypeORM | Es lo que venís practicando y lo que más se entiende en entrevistas. Un ORM se agrega fácil después. |
| Backend | **NestJS modular** | Express plano, microservicios | Módulos, inyección de dependencias y separación controller/service/repository. Un solo proceso alcanza. |
| Frontend | **React SPA con Vite** | Next.js (SSR) | La app es una herramienta privada detrás de una pantalla; no necesita SEO ni SSR. Vite es más simple y directo. |
| Comunicación | **REST/JSON** | GraphQL, gRPC | Suficiente para 6 endpoints. Menos herramientas nuevas que aprender a la vez. |
| Autenticación | **Fuera del MVP** | JWT desde el día 1 | Primero lo esencial (CRUD completo + Docker + K8s). Agregar `users` después es una buena práctica de migración. |
| Entrada al sistema | **Mismo origen**: nginx (Compose) o Ingress (K8s) | API y web en orígenes distintos | Sin CORS en producción: el navegador solo ve un dominio. |
| Imágenes | **Multi-etapa** | Una etapa con todo | La imagen final lleva solo lo necesario: más chica, más segura, arranca más rápido. |
| Base de datos en K8s | **PostgreSQL dentro del clúster (aprendizaje)** | Servicio gestionado (RDS, Cloud SQL) | Para aprender los objetos de K8s está bien. En producción real se usa una base gestionada. |

---

## Principios que se repiten en todo el proyecto

1. **Separación de responsabilidades.** Cada capa sabe lo suyo y nada más: controller no escribe SQL, service no conoce HTTP, repository no decide reglas de negocio.
2. **Configuración por entorno.** Nada de credenciales ni URLs escritas en el código: todo por variables de entorno (12-factor). Un mismo artefacto sirve para Compose y Kubernetes.
3. **Migraciones explícitas.** La base no se cambia "a mano": cada cambio es un archivo versionado. La API no migra sola al arrancar (con réplicas puede haber carreras); las migraciones corren como un paso aparte (`migrate` en Compose, Job en Kubernetes).
4. **La base es la última línea de defensa.** Restricciones en Postgres aunque el servicio también valide.
5. **Fallar rápido y claro.** La API valida y devuelve 400/404/409 con mensajes entendibles. Los health checks dicen si está lista o no.
6. **Contenedores chicos y sin privilegios.** Imágenes multi-etapa, usuario no root, versiones fijas (`node:22-alpine`, `postgres:16-alpine`).
7. **Simple antes que completo.** Un backend, una base, un frontend. Si una pieza no resuelve un problema del MVP, no entra.

---

## Riesgos conocidos (y cómo se mitigan)

| Riesgo | Mitigación |
|---|---|
| La base "no tiene" las tablas recién creadas | Verificar que corrió el servicio `migrate` / Job antes de levantar la API. |
| La API no conecta a la base en Compose/K8s | El host **no** es `localhost`: es `db` (nombre del Service/servicio). `localhost` dentro de un contenedor es ese mismo contenedor. |
| Cambios de código no aparecen en Compose/K8s | Las imágenes de producción no recargan en caliente: hay que reconstruir la imagen (`docker compose up --build`) o recargarla en el clúster. |
| Secretos commiteados | `.env` y manifiestos con secretos reales van en `.gitignore`; se commitea solo `.env.example` y `secret.example.yaml`. |
| Datos perdidos por un `down -v` o borrar el namespace | Aviso explícito en los docs; el seed permite reconstruir los datos de prueba. |
| Sobreingeniería (meternos con Helm, HPA, service mesh antes de tiempo) | Lista de "fuera de alcance". Primero que funcione de punta a punta. |

---

## Preguntas de autoevaluación

1. ¿Por qué `web` necesita nginx en Docker y no alcanza con abrir el `index.html`?
2. ¿Qué ventaja concreta tiene que la API sea sin estado?
3. ¿Por qué las migraciones corren como un paso separado y no automáticamente al iniciar la API?
4. Si mañana hay 100 usuarios, ¿qué pieza escalás primero y cuál no? ¿Por qué?
