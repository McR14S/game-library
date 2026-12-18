# 00 — Visión y alcance

> **Idioma:** todo el código (tablas, columnas, rutas, JSON, archivos, clases, ramas y commits) va en **inglés**. Esta documentación y las explicaciones van en **español**. Cuando aparece algo como `entries`, `score` o `/api/entries`, es el nombre real que vas a usar en el código.

## En una frase

> Una biblioteca personal para anotar qué juegos jugué, en qué estado estoy y cuánto los disfruté.

---

## El problema

Los juegos que jugué (y los que quiero jugar) están repartidos entre tiendas, consolas y la memoria. No tengo un lugar donde anotar:

- qué estoy jugando ahora,
- qué terminé y con qué puntaje,
- qué abandoné,
- qué quiero jugar más adelante.

La aplicación resuelve solo eso. Es una agenda de juegos, no una tienda ni una red social.

---

## Para quién

- **MVP:** una sola persona (vos). Una sola biblioteca, sin login.
- **Más adelante (Fase 6):** multiusuario con autenticación. El modelo de datos ya se piensa para que agregar `users` no duela.

---

## Cómo se ve (tres pantallas)

| Pantalla | Ruta | Componente | Qué hace |
|---|---|---|---|
| **Listado** | `/` | `EntriesListPage` | Muestra la biblioteca en tarjetas o filas. Buscador por título y filtro por estado. Botón "Agregar juego". |
| **Detalle** | `/entries/:id` | `EntryDetailPage` | Muestra todos los datos de una entrada. Botones "Editar" y "Eliminar". |
| **Formulario** | `/entries/new` y `/entries/:id/edit` | `EntryFormPage` | Crea o edita una entrada. Valida en el cliente y muestra los errores que devuelva la API. |

---

## Historias de usuario del MVP

| # | Como usuario quiero… | Para… | Prioridad |
|---|---|---|---|
| 1 | agregar un juego con título, estado y datos opcionales | registrar algo que jugué o quiero jugar | Must |
| 2 | ver mi biblioteca | saber qué tengo registrado de un vistazo | Must |
| 3 | filtrar por estado y buscar por título | encontrar un juego rápido | Must |
| 4 | ver el detalle de una entrada | leer mis notas y fechas completas | Must |
| 5 | editar una entrada | cambiar el estado, poner puntaje al terminarlo, corregir datos | Must |
| 6 | eliminar una entrada | borrar registros que ya no quiero | Must |
| 7 | ver estadísticas simples (cuántos terminé, promedio de puntaje) | ver un resumen | Could (Fase 6) |
| 8 | iniciar sesión con mi usuario | tener mi propia biblioteca | Could (Fase 6) |

---

## Reglas de negocio

Las reglas viven en dos lugares: **la base de datos** (restricciones que nunca se pueden violar) y **el servicio de NestJS** (reglas que dependen del contexto). Los DTOs validan la forma de entrada.

En SQL los nombres van en `snake_case` (`release_year`, `hours_played`, `start_date`); en la API y en TypeScript van en `camelCase` (`releaseYear`, `hoursPlayed`, `startDate`). El **repository** traduce entre los dos.

| Regla | Dónde se hace cumplir |
|---|---|
| Un juego del catálogo aparece **una sola vez** en la biblioteca (por ahora, una sola biblioteca). | `UNIQUE` en `entries.game_id` |
| Estados válidos: `pending`, `playing`, `completed`, `dropped` (pendiente, jugando, completado, abandonado). | `CHECK` en la base + DTO (`@IsIn`) |
| `score` es opcional y, si existe, es entero de 1 a 10. | `CHECK` + DTO (`@IsInt`, `@Min`, `@Max`) |
| `score` solo tiene sentido si el juego ya se jugó (`status` = `completed` o `dropped`). | Servicio (regla de negocio) |
| `hours_played` es opcional y no puede ser negativo. | `CHECK` + DTO |
| `end_date` no puede ser anterior a `start_date`. | `CHECK` a nivel de tabla + DTO/servicio |
| No se puede crear una entrada para un juego que ya está en la biblioteca. | Servicio + `UNIQUE` (código `23505` → HTTP 409) |
| Título obligatorio, no vacío, máximo razonable (por ejemplo 200 caracteres). | `NOT NULL` + DTO |

> Cuando decimos "el servicio hace cumplir", significa que el DTO también lo valida para responder rápido con 400, pero la regla de negocio se verifica igual en el servicio. La base es la última línea de defensa.

---

## Qué queda **fuera** del MVP

| No hacemos ahora | Cuándo |
|---|---|
| Login, registro, contraseñas, sesiones, JWT | Fase 6 (opcional) |
| Sincronización con Steam, IGDB, RAWG u otras APIs de juegos | Fase 6, si aparece la necesidad |
| Subida de imágenes o portadas | Fase 6 |
| Reseñas largas con formato, puntuaciones por categoría | No está planeado |
| Notificaciones, recordatorios, correos | No está planeado |
| App móvil | No está planeado (la web se adapta a pantalla chica) |
| Red social, seguir a otros usuarios, compartir listas | No está planeado |
| Microservicios, mensajería, colas, caché con Redis | No está planeado. Un solo backend modular alcanza. |
| Búsqueda difusa, recomendaciones con IA | No está planeado |

Si algo de esta lista aparece a mitad de camino, se anota como idea para Fase 6; no se mete en el MVP.

---

## Qué significa "MVP terminado"

Cuando se cumplen **todas** estas condiciones:

- [ ] Se pueden crear, listar, filtrar, buscar, ver, editar y eliminar entradas desde el navegador.
- [ ] Los datos quedan en PostgreSQL y sobreviven a un reinicio de los contenedores.
- [ ] Las reglas de negocio se respetan aunque alguien llame a la API directamente (probado con `curl`).
- [ ] La aplicación completa se levanta con un comando de Docker Compose y funciona desde el navegador.
- [ ] La aplicación completa corre en un clúster de Kubernetes local y es accesible por Ingress.
- [ ] Hay al menos un seed con 5 juegos de ejemplo y se puede volver a levantar todo desde cero siguiendo el README.

---

## Glosario

| En español | En el código | Significado |
|---|---|---|
| **Juego** | `game` (tabla `games`) | El dato objetivo: `title`, `release_year`, `genre`. |
| **Entrada** | `entry` (tabla `entries`) | Mi relación con un juego: `status`, `score`, `hours_played`, `start_date`, `end_date`, `notes`. Es "una fila de mi biblioteca". |
| **Biblioteca** | library | El conjunto de todas las `entries`. No es una tabla: es lo que se ve en el listado. |
| **Catálogo** | catalog | El conjunto de todos los `games`. |
| **Estado** | `status` | Uno de `pending`, `playing`, `completed`, `dropped`. |
| **Puntaje** | `score` | Entero de 1 a 10 o `NULL`. |
| **Seed** | seed | Datos de ejemplo que se cargan en una base vacía para poder probar. |
| **Migración** | migration | Un cambio versionado del esquema de la base (crear tablas, agregar columnas, etc.). |
| **MVP** | MVP | La versión mínima que sirve de verdad, sin las comodidades de Fase 6. |
