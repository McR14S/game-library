# 03 — Modelo de datos

Se lee al empezar la **Fase 1**. La base es PostgreSQL 16.

---

## La idea en una frase

> Un juego es el dato objetivo (título, año, género); una **entrada** es lo que yo vivo con ese juego (estado, puntaje, horas, fechas, notas).

Separar `juegos` de `entradas` tiene un costo chico (dos tablas y un JOIN) y un beneficio grande:

- El título se escribe una sola vez aunque lo consultes muchas veces.
- "Mi biblioteca" son las entradas; el catálogo son los juegos.
- Eliminar una entrada **no** borra el juego del catálogo (sirve para volver a agregarlo sin reescribir todo).
- Cuando llegue el multiusuario, solo hay que agregar `usuario_id` a `entradas`.

---

## Diagrama entidad-relación

```mermaid
erDiagram
    JUEGOS ||--o| ENTRADAS : "tiene 0 o 1 entrada"
    JUEGOS {
        integer id PK
        text titulo UK
        smallint anio_lanzamiento
        text genero
        timestamptz creado_en
    }
    ENTRADAS {
        integer id PK
        integer juego_id FK "UNIQUE"
        text plataforma
        text estado
        smallint puntaje
        numeric horas_jugadas
        date fecha_inicio
        date fecha_fin
        text notas
        timestamptz creado_en
        timestamptz actualizado_en
    }
```

Por ahora la relación es **1 a 0..1**: un juego aparece como máximo una vez en la biblioteca. En Fase 6, con usuarios, pasa a ser 1 a N por usuario (`UNIQUE (usuario_id, juego_id)`).

---

## Tabla `juegos` (catálogo)

| Columna | Tipo | Restricciones | Por qué |
|---|---|---|---|
| `id` | `integer GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | Identificador. `IDENTITY` es el estándar SQL actual; `SERIAL` funciona igual pero es más viejo. |
| `titulo` | `text` | `NOT NULL`, `UNIQUE` | El título identifica al juego en el catálogo. Si viene vacío o con espacios, lo valida el DTO; en la base podés añadir `CHECK (length(trim(titulo)) > 0)`. |
| `anio_lanzamiento` | `smallint` | `NULL`, `CHECK (anio_lanzamiento BETWEEN 1950 AND 2100)` | Dato opcional. `smallint` alcanza y sobra. |
| `genero` | `text` | `NULL` | Texto libre por ahora (ej. `"Metroidvania"`). Normalizar en tablas `generos` + tabla intermedia queda para Fase 6. |
| `creado_en` | `timestamptz` | `NOT NULL DEFAULT now()` | Fecha con zona horaria: la única correcta para "cuándo pasó esto". `timestamp` sin zona es una trampa clásica. |

## Tabla `entradas` (mi biblioteca)

| Columna | Tipo | Restricciones | Por qué |
|---|---|---|---|
| `id` | `integer GENERATED ALWAYS AS IDENTITY` | `PRIMARY KEY` | |
| `juego_id` | `integer` | `NOT NULL`, `UNIQUE`, `REFERENCES juegos(id) ON DELETE CASCADE` | FK al catálogo. `UNIQUE` = un juego aparece una sola vez en la biblioteca. `ON DELETE CASCADE`: si algún día se borra un juego del catálogo, sus entradas se van con él (hoy no borramos juegos del catálogo). |
| `plataforma` | `text` | `NULL` | Dónde lo jugué (PC, PS5, Switch…). Texto libre por ahora. |
| `estado` | `text` | `NOT NULL DEFAULT 'pendiente'`, `CHECK (estado IN ('pendiente','jugando','completado','abandonado'))` | `CHECK` es simple y suficiente. Existe `CREATE TYPE ... AS ENUM` pero agregar valores después es más incómodo. |
| `puntaje` | `smallint` | `NULL`, `CHECK (puntaje BETWEEN 1 AND 10)` | Opcional. `CHECK` admite NULL (no falla si es NULL). |
| `horas_jugadas` | `numeric(6,1)` | `NULL`, `CHECK (horas_jugadas >= 0)` | Acepta decimales (40.5). `numeric` evita errores de redondeo de `float`. |
| `fecha_inicio` | `date` | `NULL` | Sin hora: "cuándo empecé" es un día, no un instante. |
| `fecha_fin` | `date` | `NULL`, `CHECK (fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio)` | Esta restricción es a nivel de tabla (mira dos columnas). |
| `notas` | `text` | `NULL` | Texto libre. |
| `creado_en` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `actualizado_en` | `timestamptz` | `NOT NULL DEFAULT now()` | Lo actualiza el repository en cada `UPDATE` (`SET actualizado_en = now()`). Un trigger también sirve; para el MVP, hacerlo en el `UPDATE` es más visible y entendible. |

### Índices

- `PRIMARY KEY` ya crea índice en `id`.
- `UNIQUE` en `juego_id` ya crea índice en `juego_id` (sirve para el JOIN y las búsquedas por juego).
- Agregar un índice explícito en `entradas(estado)`: el filtro por estado es la consulta más frecuente del listado.
- La búsqueda por título (`ILIKE '%texto%'`) no usa un índice B-tree común. Para 50 juegos no importa. En Fase 6 se puede usar `pg_trgm` + índice GIN. **No lo agregues ahora.**

---

## Reglas que cruzan tablas

| Regla | Dónde se hace cumplir |
|---|---|
| Título no vacío y ≤ 200 caracteres | DTO + (opcional) `CHECK` |
| `estado` en la lista de 4 | `CHECK` + DTO |
| `puntaje` entero 1..10 o NULL | `CHECK` + DTO |
| `puntaje` solo si `estado` es `completado` o `abandonado` | **Servicio**: si llega un puntaje con estado `pendiente`/`jugando`, responder 400 con mensaje claro. Si se cambia el estado a `pendiente` o `jugando` y había puntaje, decidir: rechazar o limpiar. Recomendado: rechazar con 400 (explícito). |
| `fecha_fin >= fecha_inicio` | `CHECK` + DTO/servicio (para dar mejor mensaje) |
| Un juego ya registrado en la biblioteca no se vuelve a registrar | Servicio (consulta o `ON CONFLICT`) + `UNIQUE` en `juego_id` (código Postgres `23505`) |

> **Error de Postgres `23505` (unique_violation) → HTTP 409 Conflict.** No es un error 500: es una regla de negocio violada.

---

## Migraciones

### Cómo funcionan

1. Cada cambio de esquema es un archivo SQL numerado en `apps/api/db/migrations/`:
   - `001-crear-tablas.sql`
   - `002-indice-estado.sql` (ejemplo)
2. Una tabla `schema_migrations (version text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())` registra lo aplicado.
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
  aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Restricción a nivel de tabla (mira dos columnas)
CONSTRAINT fecha_fin_valida CHECK (
  fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio
)

-- Upsert para el alta (evita carrera entre dos inserts)
INSERT INTO juegos (titulo) VALUES ($1)
ON CONFLICT (titulo) DO UPDATE SET titulo = EXCLUDED.titulo
RETURNING id;
```

> El `DO UPDATE SET titulo = EXCLUDED.titulo` no cambia nada útil; es un truco para que `RETURNING id` devuelva también el id cuando el juego ya existía (con `DO NOTHING` no devuelve fila).

### Reto de la Fase 1

Escribí **vos** el `001-crear-tablas.sql` con las dos tablas, todas las restricciones y el índice, y el runner de migraciones. Probá:

1. Levantar solo Postgres con Docker (`docker compose up -d db`).
2. Conectarte con `psql` (dentro del contenedor o desde tu máquina) y aplicar migraciones.
3. Insertar un par de filas a mano y verificar que las restricciones **rechazan** datos inválidos: estado inexistente, puntaje 11, `fecha_fin` anterior a `fecha_inicio`, juego duplicado en la biblioteca.
4. Correr las migraciones dos veces seguidas: la segunda no debe hacer nada.

---

## Seed (datos de ejemplo)

Archivo idempotente `apps/api/db/seeds/seed.sql` para cargar 5 juegos variados y que el listado no arranque vacío. Debe poder ejecutarse varias veces sin duplicar (`ON CONFLICT DO NOTHING`).

Datos sugeridos para probar todos los estados y filtros:

| Título | Año | Género | Plataforma | Estado | Puntaje | Horas |
|---|---|---|---|---|---|---|
| Hollow Knight | 2017 | Metroidvania | PC | completado | 9 | 40.5 |
| Hades | 2020 | Roguelike | Switch | jugando | NULL | 12 |
| Elden Ring | 2022 | Soulslike | PS5 | abandonado | 6 | 30 |
| Celeste | 2018 | Plataformas | PC | completado | 10 | 15 |
| Outer Wilds | 2019 | Aventura | PC | pendiente | NULL | NULL |

> Los juegos del seed que ya estén en `juegos` no deben duplicarse. Si combinás `ON CONFLICT DO NOTHING` en `juegos`, ojo con obtener el `id` para `entradas`: resolvelo con `INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING id` o con una subconsulta por título.

---

## Consultas para practicar (antes de la API)

Escribilas y corré en `psql`. Te van a servir para el repository:

1. Listado completo: título, estado, puntaje, ordenado por `actualizado_en DESC`.
2. Solo los `completado`, ordenados por puntaje de mayor a menor.
3. Búsqueda por título que contenga `"on"` sin distinguir mayúsculas (`ILIKE`).
4. Cuántas entradas hay por estado (`GROUP BY`).
5. Promedio de puntaje y total de horas de los juegos completados (`AVG`, `SUM`, cuidado con NULL).
6. Juegos del catálogo **sin** entrada en la biblioteca (`LEFT JOIN ... WHERE e.id IS NULL`).

---

## Autoevaluación

1. ¿Por qué `juego_id` tiene `UNIQUE` en `entradas`? ¿Qué cambiaría en Fase 6 con multiusuario?
2. ¿Qué diferencia hay entre `date` y `timestamptz`? ¿Por qué cada columna usa el tipo que usa?
3. ¿Por qué el índice en `estado` sirve y el `ILIKE '%texto%'` no lo aprovecha?
4. ¿Qué pasa si el `CHECK` de `estado` no existe y alguien manda `"terminado"` desde `curl`?
5. ¿Por qué una migración y su registro en `schema_migrations` van en la misma transacción?
6. ¿Qué hace `ON DELETE CASCADE` en `juego_id` y por qué hoy no borramos juegos del catálogo?
