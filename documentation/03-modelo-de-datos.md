# 03 — Modelo de datos

Se lee al empezar la **Fase 1**. La base es PostgreSQL 16. Todos los nombres de tablas, columnas y estados van en inglés (convención del proyecto).

---

## La idea en una frase

> Un juego (`games`) es el dato objetivo (título, año, género); una **entrada** (`entries`) es lo que yo vivo con ese juego (estado, puntaje, horas, fechas, notas).

Separar `games` de `entries` tiene un costo chico (dos tablas y un JOIN) y un beneficio grande:

- El título se escribe una sola vez aunque lo consultes muchas veces.
- "Mi biblioteca" son las `entries`; el catálogo son los `games`.
- Eliminar una entrada **no** borra el juego del catálogo (sirve para volver a agregarlo sin reescribir todo).
- Cuando llegue el multiusuario, solo hay que agregar `user_id` a `entries`.

### Estados posibles (`status`)

| Valor en código | En español |
|---|---|
| `pending` | pendiente (lo quiero jugar) |
| `playing` | jugando |
| `completed` | completado |
| `dropped` | abandonado |

---

## Diagrama entidad-relación

```mermaid
erDiagram
    GAMES ||--o| ENTRIES : "has 0 or 1 entry"
    GAMES {
        integer id PK
        text title UK
        smallint release_year
        text genre
        timestamptz created_at
    }
    ENTRIES {
        integer id PK
        integer game_id FK "UNIQUE"
        text platform
        text status
        smallint score
        numeric hours_played
        date start_date
        date end_date
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
```

Por ahora la relación es **1 a 0..1**: un juego aparece como máximo una vez en la biblioteca. En Fase 6, con usuarios, pasa a ser 1 a N por usuario (`UNIQUE (user_id, game_id)`).

---

## Tabla `games` (catálogo)

| Columna | Tipo | Restricciones | Por qué |
|---|---|---|---|
| `id` | `integer GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Identificador. `IDENTITY` es el estándar SQL actual; `SERIAL` funciona igual pero es más viejo. |
| `title` | `text` | `NOT NULL`, `UNIQUE` | El título identifica al juego en el catálogo. Si viene vacío o con espacios, lo valida el DTO; en la base podés añadir `CHECK (length(trim(title)) > 0)`. |
| `release_year` | `smallint` | `NULL`, `CHECK (release_year BETWEEN 1950 AND 2100)` | Dato opcional. `smallint` alcanza y sobra. |
| `genre` | `text` | `NULL` | Texto libre por ahora (ej. `"Metroidvania"`). Normalizar en tablas `genres` + tabla intermedia queda para Fase 6. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha con zona horaria: la única correcta para "cuándo pasó esto". `timestamp` sin zona es una trampa clásica. |

## Tabla `entries` (mi biblioteca)

| Columna | Tipo | Restricciones | Por qué |
|---|---|---|---|
| `id` | `integer GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | |
| `game_id` | `integer` | `NOT NULL`, `UNIQUE`, `REFERENCES games(id) ON DELETE CASCADE` | FK al catálogo. `UNIQUE` = un juego aparece una sola vez en la biblioteca. `ON DELETE CASCADE`: si algún día se borra un juego del catálogo, sus entradas se van con él (hoy no borramos juegos del catálogo). |
| `platform` | `text` | `NULL` | Dónde lo jugué (PC, PS5, Switch…). Texto libre por ahora. |
| `status` | `text` | `NOT NULL DEFAULT 'pending'`, `CHECK (status IN ('pending','playing','completed','dropped'))` | `CHECK` es simple y suficiente. Existe `CREATE TYPE ... AS ENUM` pero agregar valores después es más incómodo. |
| `score` | `smallint` | `NULL`, `CHECK (score BETWEEN 1 AND 10)` | Opcional. `CHECK` admite NULL (no falla si es NULL). |
| `hours_played` | `numeric(6,1)` | `NULL`, `CHECK (hours_played >= 0)` | Acepta decimales (40.5). `numeric` evita errores de redondeo de `float`. |
| `start_date` | `date` | `NULL` | Sin hora: "cuándo empecé" es un día, no un instante. |
| `end_date` | `date` | `NULL`, `CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)` | Esta restricción es a nivel de tabla (mira dos columnas). |
| `notes` | `text` | `NULL` | Texto libre. |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Lo actualiza el repository en cada `UPDATE` (`SET updated_at = now()`). Un trigger también sirve; para el MVP, hacerlo en el `UPDATE` es más visible y entendible. |

### Índices

- `PRIMARY KEY` ya crea índice en `id`.
- `UNIQUE` en `game_id` ya crea índice en `game_id` (sirve para el JOIN y las búsquedas por juego).
- Agregar un índice explícito en `entries(status)`: el filtro por estado es la consulta más frecuente del listado.
- La búsqueda por título (`ILIKE '%texto%'`) no usa un índice B-tree común. Para 50 juegos no importa. En Fase 6 se puede usar `pg_trgm` + índice GIN. **No lo agregues ahora.**

---

## Reglas que cruzan tablas

| Regla | Dónde se hace cumplir |
|---|---|
| `title` no vacío y ≤ 200 caracteres | DTO + (opcional) `CHECK` |
| `status` en la lista de 4 | `CHECK` + DTO |
| `score` entero 1..10 o NULL | `CHECK` + DTO |
| `score` solo si `status` es `completed` o `dropped` | **Servicio**: si llega un `score` con estado `pending`/`playing`, responder 400 con mensaje claro. Si se cambia el estado a `pending`/`playing` y había `score`, se rechaza con 400 (explícito). |
| `end_date >= start_date` | `CHECK` + DTO/servicio (para dar mejor mensaje) |
| Un juego ya registrado en la biblioteca no se vuelve a registrar | Servicio (consulta o `ON CONFLICT`) + `UNIQUE` en `game_id` (código Postgres `23505`) |

> **Error de Postgres `23505` (unique_violation) → HTTP 409 Conflict.** No es un error 500: es una regla de negocio violada.

---

## Migraciones

### Cómo funcionan

1. Cada cambio de esquema es un archivo SQL numerado en `apps/api/db/migrations/`:
   - `001-create-tables.sql`
   - `002-add-status-index.sql` (ejemplo)
2. Una tabla `schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())` registra lo aplicado.
3. El runner lee los `.sql` ordenados, y por cada uno que **no** esté en `schema_migrations`:
   - abre una transacción (`BEGIN`),
   - ejecuta el SQL,
   - inserta la versión en `schema_migrations`,
   - hace `COMMIT` (o `ROLLBACK` si falla).
4. Si dos procesos corren migraciones a la vez, puede haber carreras. Para el MVP no pasa; si querés ser prolijo, usá `pg_advisory_lock` al inicio (Fase 6).

### Dónde vive

- Los `.sql` en `apps/api/db/migrations/`.
- El runner en el código de la API (por ejemplo `src/database/migrate.ts`), compilado junto con `nest build` y ejecutable con `npm run migrate`.
- En Docker, la imagen de la API incluye el runner compilado y los `.sql`; se ejecuta con `docker compose run --rm migrate` o como Job en Kubernetes.

**La API no migra sola al arrancar.** Con réplicas, dos pods intentarían migrar a la vez y además un error de migración dejaría la API en un estado raro.

### Pistas de sintaxis

```sql
-- Tabla de control de migraciones
CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Restricción a nivel de tabla (mira dos columnas)
CONSTRAINT valid_end_date CHECK (
  end_date IS NULL OR start_date IS NULL OR end_date >= start_date
);

-- Upsert para el alta (evita carrera entre dos inserts)
INSERT INTO games (title) VALUES ($1)
ON CONFLICT (title) DO UPDATE SET title = EXCLUDED.title
RETURNING id;
```

> El `DO UPDATE SET title = EXCLUDED.title` no cambia nada útil; es un truco para que `RETURNING id` devuelva también el id cuando el juego ya existía (con `DO NOTHING` no devuelve fila).

### Reto de la Fase 1

Escribí **vos** el `001-create-tables.sql` con las dos tablas, todas las restricciones y el índice, y el runner de migraciones. Probá:

1. Levantar solo Postgres con Docker (`docker compose up -d db`).
2. Conectarte con `psql` (dentro del contenedor o desde tu máquina) y aplicar migraciones.
3. Insertar un par de filas a mano y verificar que las restricciones **rechazan** datos inválidos: `status` inexistente, `score` 11, `end_date` anterior a `start_date`, juego duplicado en la biblioteca.
4. Correr las migraciones dos veces seguidas: la segunda no debe hacer nada.

---

## Seed (datos de ejemplo)

Archivo idempotente `apps/api/db/seeds/seed.sql` para cargar 5 juegos variados y que el listado no arranque vacío. Debe poder ejecutarse varias veces sin duplicar (`ON CONFLICT DO NOTHING`).

Datos sugeridos para probar todos los estados y filtros:

| Title | Year | Genre | Platform | Status | Score | Hours |
|---|---|---|---|---|---|---|
| Hollow Knight | 2017 | Metroidvania | PC | `completed` | 9 | 40.5 |
| Hades | 2020 | Roguelike | Switch | `playing` | NULL | 12 |
| Elden Ring | 2022 | Soulslike | PS5 | `dropped` | 6 | 30 |
| Celeste | 2018 | Platformer | PC | `completed` | 10 | 15 |
| Outer Wilds | 2019 | Adventure | PC | `pending` | NULL | NULL |

> Los juegos del seed que ya estén en `games` no deben duplicarse. Si combinás `ON CONFLICT DO NOTHING` en `games`, ojo con obtener el `id` para `entries`: resolvelo con `INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING id` o con una subconsulta por título.

---

## Consultas para practicar (antes de la API)

Escribilas y corré en `psql`. Te van a servir para el repository:

1. Listado completo: `title`, `status`, `score`, ordenado por `updated_at DESC`.
2. Solo los `completed`, ordenados por `score` de mayor a menor.
3. Búsqueda por título que contenga `"on"` sin distinguir mayúsculas (`ILIKE`).
4. Cuántas entradas hay por estado (`GROUP BY status`).
5. Promedio de `score` y total de `hours_played` de los juegos completados (`AVG`, `SUM`, cuidado con NULL).
6. Juegos del catálogo **sin** entrada en la biblioteca (`LEFT JOIN ... WHERE e.id IS NULL`).

---

## Autoevaluación

1. ¿Por qué `game_id` tiene `UNIQUE` en `entries`? ¿Qué cambiaría en Fase 6 con multiusuario?
2. ¿Qué diferencia hay entre `date` y `timestamptz`? ¿Por qué cada columna usa el tipo que usa?
3. ¿Por qué el índice en `status` sirve y el `ILIKE '%texto%'` no lo aprovecha?
4. ¿Qué pasa si el `CHECK` de `status` no existe y alguien manda `"finished"` desde `curl`?
5. ¿Por qué una migración y su registro en `schema_migrations` van en la misma transacción?
6. ¿Qué hace `ON DELETE CASCADE` en `game_id` y por qué hoy no borramos juegos del catálogo?
