# Biblioteca de Juegos — documentación del proyecto

Aplicación para anotar los juegos que jugué: en qué estado estoy, qué puntaje les pongo y cuáles quiero jugar después.

Es un proyecto fullstack para **aprender construyéndolo**:

| Pieza | Tecnología |
|---|---|
| Frontend | React + TypeScript (Vite) |
| Backend | NestJS + TypeScript |
| Base de datos | PostgreSQL (SQL directo con `pg`, sin ORM) |
| Empaquetado | Docker + Docker Compose |
| Despliegue local | Kubernetes (Docker Desktop) |

> Nombre del repo: `game-library`. **Todo el código va en inglés** (carpetas, archivos, tablas, rutas, JSON, ramas, commits); esta documentación y las explicaciones van en **español**.
> Repo local: `~/Dev/projects-mixtos/game-library/` · Remoto: `https://github.com/McR14S/game-library.git`
> Última actualización: 2026-12-18.

---

## Cómo trabajamos

| Rol | Se encarga de |
|---|---|
| **Vos** | Decidir, escribir el código de la app, ejecutar comandos y preguntar cuando te trabás. |
| **Yo** | Mantener esta carpeta `documentation/`, explicar conceptos, revisar lo que escribís y darte pistas. **No escribo el código de la aplicación** salvo que me lo pidas explícitamente. |

Cuando termines un paso o te trabes, contame:

1. En qué fase estás.
2. Qué intentaste.
3. Qué error o comportamiento viste (texto del error, no captura borrosa).

Con eso actualizo la documentación, marco el progreso y te doy la siguiente pista.

---

## Por dónde empezar

1. [`00-vision-y-alcance.md`](./00-vision-y-alcance.md) — qué construimos y qué dejamos fuera.
2. [`01-arquitectura.md`](./01-arquitectura.md) — cómo se conectan las piezas.
3. [`02-estructura-del-repositorio.md`](./02-estructura-del-repositorio.md) — carpetas, convenciones, git, ramas y variables de entorno.
4. [`09-preguntas-abiertas.md`](./09-preguntas-abiertas.md) — decisiones tomadas y su porqué.
5. [`08-fases-practicas.md`](./08-fases-practicas.md) — el plan de trabajo, fase por fase.

Las guías técnicas (`03` a `07`) se leen **cuando llegás a su fase**, no todas de una.

### Convenciones de git (resumen)

- `main` siempre funcional; cada fase va en su rama corta: `feat/database`, `feat/api`, `feat/frontend`, `feat/docker`, `feat/kubernetes`. Al terminar, merge a `main` y se borra.
- Commits en inglés con Conventional Commits: `feat(database): add schema, migrations and seed`.
- Detalle y comandos en [`02-estructura-del-repositorio.md`](./02-estructura-del-repositorio.md#ramas-y-flujo-de-trabajo).

---

## Índice

| Archivo | Qué contiene | Cuándo leerlo |
|---|---|---|
| `00-vision-y-alcance.md` | Problema, historias de usuario, reglas de negocio, alcance del MVP y glosario. | Antes de empezar. |
| `01-arquitectura.md` | Diagrama general, responsabilidad de cada pieza, flujo de una petición y entornos. | Antes de empezar. |
| `02-estructura-del-repositorio.md` | Árbol de carpetas, convenciones, git, ramas, commits y variables de entorno. | Fase 0. |
| `03-modelo-de-datos.md` | Tablas `games` y `entries`, relaciones, restricciones, migraciones y seeds. | Fase 1. |
| `04-backend-nestjs.md` | Módulos, capas, contrato de `/api/entries`, validación, errores y pruebas. | Fase 2. |
| `05-frontend-react.md` | Estructura de la SPA, rutas, capa de API, estados de UI y formularios. | Fase 3. |
| `06-docker.md` | Imágenes, Compose, Dockerfiles multi-etapa, nginx y diagnóstico. | Fase 4. |
| `07-kubernetes.md` | Objetos de Kubernetes, manifiestos, probes, Ingress y diagnóstico. | Fase 5. |
| `08-fases-practicas.md` | Plan de trabajo con retos, rama sugerida, definición de terminado y autoevaluación. | Siempre. |
| `09-preguntas-abiertas.md` | Decisiones tomadas, alternativas descartadas y su porqué. | Antes de la Fase 0. |

---

## Estado del proyecto

Se marca acá a medida que cerramos cada fase.

- [ ] **Fase 0** — Decisiones, repo, git y esqueleto de carpetas *(casi: faltan `.env.example`, `README.md` de la raíz e `infra/k8s/.gitkeep`)*
- [ ] **Fase 1** — PostgreSQL en Docker, migraciones y seed
- [ ] **Fase 2** — API NestJS con CRUD de `/api/entries` y health checks
- [ ] **Fase 3** — Frontend React usable (listar, filtrar, crear, editar, borrar)
- [ ] **Fase 4** — Docker: imágenes de producción y Compose completo
- [ ] **Fase 5** — Kubernetes local: base, API, web, migración e Ingress
- [ ] **Fase 6** — Mejoras (elegir 2 o 3)

---

## Reglas del juego

- **No pasar de fase sin cumplir su definición de terminado.** Es mejor una fase chica que funciona que tres a medias.
- **Un commit al final de cada hito.** Si algo se rompe, tenés a dónde volver.
- **Si te trabás más de 45 minutos con lo mismo, pedí pista.** Pegá el error y contá qué probaste.
- **Explicar en voz alta.** Al final de cada fase hay preguntas de autoevaluación; si no podés responderlas en 60 segundos, todavía no está cerrada.
- **Nada de sobreingeniería.** La lista de "fuera de alcance" del MVP es parte del diseño.
