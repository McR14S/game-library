# 00 — Visión y alcance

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
- **Más adelante (Fase 6):** multiusuario con autenticación. El modelo de datos ya se piensa para que agregar `usuarios` no duela.

---

## Cómo se ve (tres pantallas)

| Pantalla | Ruta | Qué hace |
|---|---|---|
| **Listado** | `/` | Muestra la biblioteca en tarjetas o filas. Tiene buscador por título y filtro por estado. Botón "Agregar juego". |
| **Detalle** | `/entradas/:id` | Muestra todos los datos de una entrada. Botones "Editar" y "Eliminar". |
| **Formulario** | `/entradas/nueva` y `/entradas/:id/editar` | Crea o edita una entrada. Valida en el cliente y muestra los errores que devuelva la API. |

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

| Regla | Dónde se hace cumplir |
|---|---|
| Un juego del catálogo aparece **una sola vez** en la biblioteca (por ahora, una sola biblioteca). | `UNIQUE` en `entradas.juego_id` |
| Estados válidos: `pendiente`, `jugando`, `completado`, `abandonado`. | `CHECK` en la base + DTO (`@IsIn`) |
| `puntaje` es opcional y, si existe, es entero de 1 a 10. | `CHECK` + DTO (`@IsInt`, `@Min`, `@Max`) |
| `puntaje` solo tiene sentido si el juego ya se jugó (estado `completado` o `abandonado`). | Servicio (regla de negocio) |
| `horas_jugadas` es opcional y no puede ser negativa. | `CHECK` + DTO |
| `fecha_fin` no puede ser anterior a `fecha_inicio`. | `CHECK` a nivel de tabla + DTO/servicio |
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

| Término | Significado en este proyecto |
|---|---|
| **Juego** | El dato objetivo: título, año de lanzamiento, género. Vive en la tabla `juegos`. |
| **Entrada** | Mi relación con un juego: estado, puntaje, horas, fechas, notas. Vive en la tabla `entradas`. Es "una fila de mi biblioteca". |
| **Biblioteca** | El conjunto de todas las entradas. No es una tabla: es lo que se ve en el listado. |
| **Catálogo** | El conjunto de todos los juegos registrados. |
| **Estado** | Uno de `pendiente`, `jugando`, `completado`, `abandonado`. |
| **Seed** | Datos de ejemplo que se cargan en una base vacía para poder probar. |
| **Migración** | Un cambio versionado del esquema de la base (crear tablas, agregar columnas, etc.). |
| **MVP** | La versión mínima que sirve de verdad, sin las comodidades de Fase 6. |
