# 04 — Backend con NestJS

Se lee al empezar la **Fase 2**. Asume que ya tenés PostgreSQL corriendo y las migraciones aplicadas (Fase 1). Todo el código va en inglés: módulos, clases, archivos, rutas, campos JSON y mensajes de error.

---

## La idea en una frase

> El controller atiende el teléfono, el service decide qué se hace, el repository va a la despensa (la base) y trae los ingredientes. Cada uno hace solo su trabajo.

---

## Estructura de `apps/api/src`

```text
src/
├── main.ts                         # bootstrap: ValidationPipe global, /api prefix, port
├── app.module.ts                   # imports ConfigModule, DatabaseModule, HealthModule, EntriesModule
├── database/
│   ├── database.module.ts          # @Global(): provides the pg Pool
│   ├── database.constants.ts       # PG_POOL token
│   └── migrate.ts                  # migration runner (npm run migrate)
├── health/
│   ├── health.module.ts
│   └── health.controller.ts        # /api/health/live y /api/health/ready
└── entries/
    ├── entries.module.ts           # registers controller, service and repository provider
    ├── entries.controller.ts
    ├── entries.service.ts
    ├── entries.repository.ts       # interface + pg implementation
    ├── entries.constants.ts        # STATUSES, ENTRIES_REPOSITORY token
    └── dto/
        ├── create-entry.dto.ts
        ├── update-entry.dto.ts
        └── list-entries-query.dto.ts
```

### Módulos y responsabilidades

| Archivo / clase     | Responsabilidad                                                                                                                                                                            | NO hace                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `main.ts`           | Crear la app, `app.setGlobalPrefix('api')`, `app.useGlobalPipes(new ValidationPipe({...}))`, escuchar en `PORT`. Habilitar `enableShutdownHooks()` para cerrar el Pool al recibir SIGTERM. | No define rutas ni lógica.                                                |
| `DatabaseModule`    | Crear un `pg.Pool` con `DATABASE_URL` (o variables `PG*`) y exportarlo con un token (`PG_POOL`). Cerrarlo en `onModuleDestroy`.                                                            | No sabe de juegos ni de entradas.                                         |
| `HealthController`  | `live`: responde 200 si el proceso está vivo. `ready`: hace `SELECT 1` y responde 200 o 503.                                                                                               | No toca tablas de negocio.                                                |
| `EntriesController` | Parsear `:id`, query params y body; llamar al service; responder con el código HTTP correcto.                                                                                              | No escribe SQL ni decide reglas de negocio.                               |
| `EntriesService`    | Reglas de negocio: `score` solo si está terminado, no duplicar juego en la biblioteca, validar fechas, armar la respuesta.                                                                 | No conoce HTTP salvo las excepciones de Nest (`NotFoundException`, etc.). |
| `EntriesRepository` | Todo el SQL. Mapear filas `snake_case` → objeto `camelCase`. Traducir códigos de error de Postgres a excepciones entendibles.                                                              | No decide reglas de negocio.                                              |
| DTOs                | Forma y validación de la entrada HTTP con `class-validator`.                                                                                                                               | No acceden a la base.                                                     |

### Inyección de dependencias (lo que ya viste en tu estudio)

- El **service** no instancia el repository: lo recibe por constructor con un token:
  `@Inject(ENTRIES_REPOSITORY) private readonly repo: EntriesRepository`
  donde `ENTRIES_REPOSITORY` es un `Symbol` y el módulo provee `{ provide: ENTRIES_REPOSITORY, useClass: PgEntriesRepository }`.
- El **repository** no crea la conexión: recibe el `Pool` con `@Inject(PG_POOL)`.
- Beneficio concreto: en un test unitario del service le pasás un repositorio falso y no necesitás base de datos.
- El `Pool` de `pg` ya maneja su propio pool de conexiones: **no abras una conexión por petición**. Un solo provider global.

---

## Contrato de la API

Prefijo global: `/api`. Todas las respuestas en JSON. Errores con el formato estándar de Nest:

```json
{
  "statusCode": 400,
  "message": ["score must not be greater than 10"],
  "error": "Bad Request"
}
```

### Representación de una entrada (`Entry`)

```json
{
  "id": 1,
  "game": {
    "id": 1,
    "title": "Hollow Knight",
    "releaseYear": 2017,
    "genre": "Metroidvania"
  },
  "platform": "PC",
  "status": "completed",
  "score": 9,
  "hoursPlayed": 40.5,
  "startDate": "2026-01-10",
  "endDate": "2026-02-01",
  "notes": "Great game, the map is huge.",
  "createdAt": "2026-01-10T15:00:00.000Z",
  "updatedAt": "2026-02-01T20:30:00.000Z"
}
```

### Endpoints

| Método   | Ruta                | Qué hace                                                                                      | Códigos                                |
| -------- | ------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------- |
| `GET`    | `/api/health/live`  | Proceso vivo, sin tocar la base.                                                              | 200                                    |
| `GET`    | `/api/health/ready` | `SELECT 1` contra PostgreSQL.                                                                 | 200, 503                               |
| `GET`    | `/api/entries`      | Lista entradas. Query opcional: `status`, `q` (texto en el título). Orden: `updated_at DESC`. | 200, 400 (filtro inválido)             |
| `GET`    | `/api/entries/:id`  | Detalle de una entrada.                                                                       | 200, 404, 400 (id no numérico)         |
| `POST`   | `/api/entries`      | Crea juego (si no existe) y entrada.                                                          | 201, 400, 409 (juego ya en biblioteca) |
| `PATCH`  | `/api/entries/:id`  | Actualiza campos enviados (parcial).                                                          | 200, 400, 404, 409 (título duplicado)  |
| `DELETE` | `/api/entries/:id`  | Elimina la entrada (no el juego del catálogo).                                                | 204, 404                               |

### Body de `POST /api/entries`

```json
{
  "title": "Hollow Knight",
  "releaseYear": 2017,
  "genre": "Metroidvania",
  "platform": "PC",
  "status": "completed",
  "score": 9,
  "hoursPlayed": 40.5,
  "startDate": "2026-01-10",
  "endDate": "2026-02-01",
  "notes": "Great game."
}
```

- Obligatorio: `title` (string no vacío, ≤ 200).
- Opcionales: el resto. `status` por defecto `pending` si no viene.
- `PATCH` acepta los mismos campos, todos opcionales, y además los campos del juego (`title`, `releaseYear`, `genre`) actualizan la fila de `games`.

### Reglas de validación (DTOs)

| Campo                  | Validaciones                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `title`                | `@IsString()`, `@IsNotEmpty()`, `@MaxLength(200)`; recortar espacios en el service. |
| `releaseYear`          | `@IsOptional()`, `@IsInt()`, `@Min(1950)`, `@Max(2100)`.                            |
| `genre`                | `@IsOptional()`, `@IsString()`, `@MaxLength(80)`.                                   |
| `platform`             | `@IsOptional()`, `@IsString()`, `@MaxLength(50)`.                                   |
| `status`               | `@IsOptional()`, `@IsIn(['pending','playing','completed','dropped'])`.              |
| `score`                | `@IsOptional()`, `@IsInt()`, `@Min(1)`, `@Max(10)`.                                 |
| `hoursPlayed`          | `@IsOptional()`, `@IsNumber({ maxDecimalPlaces: 1 })`, `@Min(0)`, `@Max(99999)`.    |
| `startDate`, `endDate` | `@IsOptional()`, `@IsDateString()` (formato `YYYY-MM-DD`).                          |
| `notes`                | `@IsOptional()`, `@IsString()`, `@MaxLength(2000)`.                                 |

Configuración global recomendada del `ValidationPipe`:

```ts
new ValidationPipe({
  whitelist: true, // descarta campos no declarados en el DTO
  forbidNonWhitelisted: true, // ...y además responde 400 si mandan uno
  transform: true, // convierte query params al tipo del DTO
});
```

> Cuidado con `transform` y los números: el query param `?status=` llega como string. Para filtros alcanza con `status` (string) y `q` (string). No uses `enableImplicitConversion` a ciegas con fechas y números en el body: puede convertir `"9"` en `9` sin que quieras.

### Filtros (`GET /api/entries`)

- `status`: si viene, debe ser uno de los 4 válidos; si no, 400.
- `q`: búsqueda por título con `ILIKE '%' || $n || '%'`. Escapá `%` y `_` si querés ser prolijo (o aceptalo como comodín en el MVP).
- **Nunca** interpoles valores en el SQL: `WHERE g.title ILIKE $1`.
- Si más adelante agregás `sort`, validá contra una lista blanca (`title`, `score`, `updated_at`) y mapeá a una dirección fija. Nunca pongas el query param directo en `ORDER BY`.

### Consulta del listado (JOIN)

El listado necesita datos de las dos tablas. Una sola consulta con `JOIN` (no N+1):

```sql
SELECT e.id, e.platform, e.status, e.score, e.hours_played,
       e.start_date, e.end_date, e.notes, e.created_at, e.updated_at,
       g.id AS game_id, g.title, g.release_year, g.genre
FROM entries e
JOIN games g ON g.id = e.game_id
WHERE ($1::text IS NULL OR e.status = $1)
  AND ($2::text IS NULL OR g.title ILIKE '%' || $2 || '%')
ORDER BY e.updated_at DESC;
```

> Truco: `($1::text IS NULL OR columna = $1)` permite un solo SQL para "con filtro" y "sin filtro" sin armar strings dinámicamente. Pasá `null` cuando el filtro no viene.

### Alta (`POST`): dos inserts atómicos

Crear una entrada implica:

1. Obtener el id del juego: si el título ya existe en `games`, reutilizarlo; si no, insertarlo.
2. Insertar la entrada con ese `game_id`.

Si el paso 2 falla porque ese juego ya estaba en la biblioteca (`23505`), la transacción se revierte y no queda basura. Hacelo dentro de una **transacción** con un cliente dedicado del pool (`pool.connect()`, `BEGIN` / `COMMIT` / `ROLLBACK`, y `client.release()` en `finally`). No uses `pool.query` para las tres sentencias: podrían caer en conexiones distintas.

Para el juego:

```sql
INSERT INTO games (title, release_year, genre)
VALUES ($1, $2, $3)
ON CONFLICT (title) DO UPDATE SET title = EXCLUDED.title
RETURNING id;
```

- Si el juego ya existía y ahora mandan año o género, decidir: actualizarlos (`DO UPDATE SET release_year = COALESCE(EXCLUDED.release_year, games.release_year), ...`) o dejarlos como estaban. Recomendado: actualizar solo si el campo vino. Documentá la decisión.
- `23505` en el insert de `entries` → `ConflictException('Game is already in the library')`.

### Errores de PostgreSQL que hay que traducir

| Código  | Significado                                                | Respuesta HTTP                            |
| ------- | ---------------------------------------------------------- | ----------------------------------------- |
| `23505` | `unique_violation`                                         | `409 Conflict`                            |
| `23514` | `check_violation`                                          | `400 Bad Request` con mensaje de la regla |
| `23502` | `not_null_violation`                                       | `400 Bad Request`                         |
| `22P02` | `invalid_text_representation` (por ejemplo `id` = `"abc"`) | `400 Bad Request`                         |

Podés centralizarlo en un helper del repository o en un `ExceptionFilter` global. Para el MVP: helper en el repository que recibe el error de `pg` (tiene `.code`) y lanza la excepción de Nest correspondiente.

Mensajes de reglas de negocio (en inglés, como todo el código):

- `409`: `Game is already in the library`
- `400`: `Score is only allowed when status is completed or dropped`
- `400`: `End date cannot be before start date`
- `404`: `Entry not found`

### `PATCH`: armado seguro de la actualización

No armes el `SET` concatenando claves del body sin control. Opciones:

- En el service, extraé solo los campos permitidos del DTO y armá una lista fija de columnas a actualizar con sus valores; pasalos al repository.
- O en el repository recorré una lista blanca `columna → valor` y generá `SET columna1 = $1, columna2 = $2, updated_at = now()` con parámetros.
- Si no vino ningún campo, devolver la entrada tal cual (o 400). Decidilo y documentalo.

### Baja (`DELETE`)

`DELETE FROM entries WHERE id = $1 RETURNING id`. Si no devuelve fila → `404 Entry not found`. Responder `204 No Content` sin body. El juego del catálogo queda; es intencional.

---

## Configuración y arranque

- `@nestjs/config` con `isGlobal: true` para leer `PORT`, `NODE_ENV`, `DATABASE_URL`.
- Validá las variables al arrancar (por ejemplo con `Joi` o una función `validate` propia): si falta `DATABASE_URL`, la app debe fallar al inicio con un mensaje claro, no en la primera petición.
- `main.ts`: `await app.listen(process.env.PORT ?? 3000, '0.0.0.0')`. **Escuchar en `0.0.0.0` es obligatorio dentro de Docker/Kubernetes**; con `localhost` solo aceptaría conexiones de adentro del contenedor.
- `app.enableShutdownHooks()` para cerrar el Pool cuando Kubernetes manda SIGTERM.
- CORS: en desarrollo usamos el proxy de Vite (mismo origen) y en Compose/K8s el nginx/Ingress (mismo origen), así que **no hace falta habilitar CORS** en el MVP. Si probás el frontend contra la API directa, el proxy lo resuelve; si aun así lo necesitás, habilitá `app.enableCors({ origin: process.env.CORS_ORIGIN })`.

### Health checks (pensados para Kubernetes)

| Endpoint                | Qué verifica                                 | Para qué sirve                                          | Si falla                                                                    |
| ----------------------- | -------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| `GET /api/health/live`  | Nada externo: responde `{ "status": "ok" }`. | **Liveness probe**: ¿el proceso está vivo y no colgado? | Kubernetes reinicia el pod.                                                 |
| `GET /api/health/ready` | `SELECT 1` con timeout corto (2 s).          | **Readiness probe**: ¿puedo atender tráfico?            | Kubernetes lo saca del Service (no le manda tráfico) hasta que se recupere. |

Por qué separados: si la base está caída, reiniciar la API no arregla nada y solo empeora las cosas. Con `ready` en 503, el pod deja de recibir tráfico pero no entra en bucle de reinicios. El `ready` debe incluir la base; el `live` nunca.

---

## Pruebas

### Unitarias (service, sin base)

Con un repositorio falso (objeto con `jest.fn()` o similar), probar las reglas:

- crear con `score` y `status: 'playing'` → 400.
- crear con juego ya registrado → 409.
- `PATCH` cambiando `status` de `completed` a `pending` con `score` presente → 400.
- `PATCH` con `endDate` anterior a `startDate` → 400.

Se corren con `npm test`. No necesitan Docker.

### Integración / e2e (con base real)

- Usar una base de pruebas (mismo contenedor `db`, otra base: `game_library_test`) para no tocar la de desarrollo.
- Correr migraciones antes de los tests; limpiar tablas (`TRUNCATE entries, games RESTART IDENTITY CASCADE`) entre tests.
- Con `supertest` contra la app de Nest:
  - `GET /api/entries` vacío → 200 `[]`.
  - `POST` válido → 201; repetido → 409.
  - `POST` con `score` 11 → 400.
  - `GET /api/entries/99999` → 404.
  - `DELETE` → 204 y luego `GET` → 404.
- Para el MVP alcanza con 3–5 casos bien elegidos. No persigas cobertura.

---

## Probar la API a mano con `curl`

```bash
# health
curl -s http://localhost:3000/api/health/live
curl -s http://localhost:3000/api/health/ready

# create
curl -s -X POST http://localhost:3000/api/entries \
  -H 'Content-Type: application/json' \
  -d '{"title":"Hollow Knight","releaseYear":2017,"genre":"Metroidvania","platform":"PC","status":"completed","score":9,"hoursPlayed":40.5,"startDate":"2026-01-10","endDate":"2026-02-01"}'

# list and filter
curl -s 'http://localhost:3000/api/entries'
curl -s 'http://localhost:3000/api/entries?status=completed&q=hol'

# invalid case (must return 400)
curl -s -X POST http://localhost:3000/api/entries \
  -H 'Content-Type: application/json' -d '{"title":"X","score":11}'

# duplicate (must return 409)
# update and delete
curl -s -X PATCH http://localhost:3000/api/entries/1 -H 'Content-Type: application/json' -d '{"score":10}'
curl -s -i -X DELETE http://localhost:3000/api/entries/1
```

---

## Definición de terminado de la Fase 2

- [ ] `npm run start:dev` levanta la API y conecta a PostgreSQL local.
- [ ] `npm run migrate` aplica las migraciones pendientes y es idempotente.
- [ ] `GET /api/health/live` y `/api/health/ready` responden; si apagás la base, `ready` da 503 y `live` sigue en 200.
- [ ] CRUD completo funcionando con `curl` sobre `/api/entries`.
- [ ] Validaciones devuelven 400 con mensajes claros; duplicados 409; inexistentes 404.
- [ ] No hay SQL armado con strings ni valores interpolados.
- [ ] Al menos las pruebas unitarias de las reglas del service pasan.
- [ ] La API escucha en `0.0.0.0` y cierra el Pool con SIGTERM.

## Autoevaluación (para explicar en voz alta)

1. ¿Qué hace cada capa (controller, service, repository) y qué le pasaría al diseño si el controller escribiera SQL?
2. ¿Por qué `POST` necesita una transacción? ¿Qué queda mal si falla el segundo insert sin transacción?
3. ¿Por qué `ready` chequea la base y `live` no?
4. ¿Cómo evitás inyección SQL en el filtro `q` y en un futuro `sort`?
5. ¿Qué ventaja te da inyectar el repositorio con un token en vez de instanciarlo con `new`?
6. Si la base responde `23505`, ¿qué significa y por qué no debería ser un 500?
