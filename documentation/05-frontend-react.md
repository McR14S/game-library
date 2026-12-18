# 05 — Frontend con React

Se lee al empezar la **Fase 3**. La API de la Fase 2 ya funciona contra PostgreSQL local.

---

## La idea en una frase

> La SPA no guarda reglas: pide datos, los muestra, manda cambios y vuelve a pedir. Si la API dice que no, la SPA muestra por qué.

---

## Stack y creación

- **Vite + React + TypeScript**: `npm create vite@latest web -- --template react-ts` (dentro de `apps/`).
- **React Router** (`react-router-dom`) para las tres pantallas.
- **Sin librería de estado global** (Redux/Zustand) en el MVP: el estado vive en cada página y en la URL. 
- **Sin librería de datos (TanStack Query) en el MVP**: primero un wrapper de `fetch` y hooks propios; entender qué resuelve hace que después valga la pena. (Se puede incorporar después sin reescribir todo; está como decisión abierta.)

> Para crear el proyecto: `npm create vite@latest web -- --template react-ts` desde `apps/`. Recién después de que funcione con `npm run dev` se agrega React Router.

---

## Estructura de `apps/web/src`

```text
src/
├── main.tsx                        # monta <App/> (y el BrowserRouter)
├── App.tsx                         # layout general: header + <Outlet/> o rutas
├── router.tsx                      # definición de rutas
├── lib/
│   └── api.ts                      # request<T>(): fetch + baseUrl + manejo de errores
├── components/
│   └── ui/                         # Boton, Badge, Cargando, MensajeError, ConfirmarBorrado
└── features/
    └── entradas/
        ├── types.ts                # Estado, Entrada, EntradaResumen, CrearEntradaInput, ...
        ├── api.ts                  # listarEntradas(), obtenerEntrada(), crearEntrada(), ...
        ├── components/
        │   ├── EntradaCard.tsx
        │   ├── EstadoBadge.tsx
        │   └── FiltrosEntradas.tsx
        ├── hooks/
        │   └── useEntradas.ts      # loading / error / data + recargar
        └── pages/
            ├── ListadoPage.tsx
            ├── DetallePage.tsx
            └── FormularioPage.tsx
```

Regla práctica: **por feature, no por tipo de archivo**. Todo lo de entradas vive junto en `features/entradas`; lo reutilizable genérico vive en `components/ui`.

---

## Rutas

| Ruta | Página | Descripción |
|---|---|---|
| `/` | `ListadoPage` | Listado + filtros + botón "Agregar juego". |
| `/entradas/nueva` | `FormularioPage` | Formulario en modo creación. |
| `/entradas/:id` | `DetallePage` | Detalle, botón editar y eliminar. |
| `/entradas/:id/editar` | `FormularioPage` | El mismo formulario en modo edición (carga los datos actuales). |
| `*` | `NoEncontradaPage` | 404 simple con link al inicio. |

Los filtros del listado van en la **URL** (`/?estado=jugando&q=zelda`) con `useSearchParams`. Ventaja: recargar la página o compartir el link conserva el filtro, y el botón "atrás" funciona.

---

## Tipos TypeScript (espejo del contrato de la API)

```ts
export const ESTADOS = ['pendiente', 'jugando', 'completado', 'abandonado'] as const;
export type Estado = (typeof ESTADOS)[number];

export interface Juego {
  id: number;
  titulo: string;
  anioLanzamiento: number | null;
  genero: string | null;
}

export interface Entrada {
  id: number;
  juego: Juego;
  plataforma: string | null;
  estado: Estado;
  puntaje: number | null;
  horasJugadas: number | null;
  fechaInicio: string | null;   // "YYYY-MM-DD"
  fechaFin: string | null;
  notas: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface CrearEntradaInput {
  titulo: string;
  anioLanzamiento?: number | null;
  genero?: string | null;
  plataforma?: string | null;
  estado?: Estado;
  puntaje?: number | null;
  horasJugadas?: number | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  notas?: string | null;
}

export type ActualizarEntradaInput = Partial<CrearEntradaInput>;
```

> Los campos opcionales aceptan `null` porque el usuario puede **borrar** un puntaje o una fecha en una edición. Definí en el `PATCH` de la API cómo se distingue "no mandé el campo" de "lo mando en null".

---

## Capa de API

`lib/api.ts` expone una función genérica:

- `const BASE = import.meta.env.VITE_API_URL ?? '/api'` (con el valor por defecto relativo funciona en todos los entornos).
- `request<T>(path, options)`:
  - agrega `Content-Type: application/json` si hay body,
  - hace `fetch(BASE + path, ...)`,
  - si `res.status === 204` devuelve `undefined`,
  - si `!res.ok` intenta leer el JSON de error de Nest (`message` puede ser string o array) y lanza un `ApiError` con `status` y `mensaje`,
  - si todo va bien, devuelve el JSON tipado.
- Un error de red (servidor apagado) también se captura y se convierte en un `ApiError` con mensaje "No se pudo conectar con el servidor".

`features/entradas/api.ts` usa `request` y expone funciones con nombre de dominio:

| Función | Llama a |
|---|---|
| `listarEntradas(filtros: { estado?: Estado; q?: string })` | `GET /entradas?...` (armar `URLSearchParams` solo con los filtros presentes) |
| `obtenerEntrada(id)` | `GET /entradas/:id` |
| `crearEntrada(input)` | `POST /entradas` |
| `actualizarEntrada(id, input)` | `PATCH /entradas/:id` |
| `eliminarEntrada(id)` | `DELETE /entradas/:id` |

---

## Manejo de estados en la UI

Toda pantalla que pide datos tiene **cuatro estados** y hay que diseñarlos todos:

| Estado | Qué muestra |
|---|---|
| Cargando | Un indicador (`Cargando…` o skeleton). No un listado vacío. |
| Error | El mensaje de la API o de red, con botón "Reintentar". |
| Vacío | "Todavía no registraste juegos" + botón para agregar el primero. Si hay filtro activo: "No hay juegos con ese filtro" + botón para limpiarlos. |
| Con datos | El contenido. |

En formularios:

- El botón de guardar se deshabilita mientras se envía (`enviando`), para evitar dobles altas.
- Errores de validación del cliente **y** de la API: mostrar los `message` que devuelve el 400 (pueden ser varios), y si es 409 mostrar el mensaje de conflicto.
- No usar `alert()` para errores. Un `alert` o `confirm` solo para confirmar borrado si querés ir rápido; mejor un componente `ConfirmarBorrado` reutilizable.

Hook propio para el listado (`useEntradas(filtros)`): mantiene `{ datos, cargando, error }`, vuelve a pedir cuando cambian los filtros y expone `recargar()`. Cuidado con las carreras: si cambian los filtros rápido, ignorar respuestas viejas (por ejemplo con un `AbortController` o un contador de petición en el `useEffect`). Es un buen ejercicio de `useEffect` y limpieza.

> **¿Cuándo conviene TanStack Query?** Cuando te cansás de escribir a mano caché, invalidación después de mutar y reintentos. Si ya tenés el CRUD funcionando y querés dar el salto, se cambia `useEntradas` por `useQuery` y las mutaciones por `useMutation` + `invalidateQueries`, sin tocar las pantallas. Decisión abierta en `09`.

---

## Pantallas en detalle

### Listado (`/`)

- Header con título "Mi biblioteca" y botón **Agregar juego**.
- Filtros: selector de estado (Todos / pendiente / jugando / completado / abandonado) y campo de búsqueda por título. Sincronizados con la URL.
- Lista de `EntradaCard`: título, año, género, plataforma, `EstadoBadge` con color, puntaje si existe, horas si existen. Toda la tarjeta (o el título) es un link al detalle.
- Contador simple: "12 juegos".
- Estados vacío/cargando/error cubiertos.

### Detalle (`/entradas/:id`)

- Todos los campos con etiquetas legibles; guiones `—` para los vacíos.
- Botón **Editar** (link a `/entradas/:id/editar`) y **Eliminar** (pide confirmación; al confirmar llama a la API y navega a `/`).
- Si la API responde 404, mostrar "Esta entrada no existe" con link al listado.
- Si se entra directo por URL a un id inexistente, funciona igual (no depende del estado del listado).

### Formulario (`/entradas/nueva` y `/entradas/:id/editar`)

Campos y controles:

| Campo | Control | Notas |
|---|---|---|
| `titulo` | `<input type="text">` requerido | Autofocus. |
| `anioLanzamiento` | `<input type="number">` | Opcional; vacío se envía como `null`. |
| `genero` | `<input type="text">` | Opcional, con `list` de sugerencias si querés. |
| `plataforma` | `<select>` con opciones comunes + "Otra" o `<input>` | Para el MVP un `<input>` con sugerencias alcanza. |
| `estado` | `<select>` con los 4 estados | Por defecto `pendiente`. |
| `puntaje` | `<select>` vacío o 1..10, o `<input type="number" min=1 max=10>` | Deshabilitado o con ayuda si el estado es `pendiente`/`jugando`. |
| `horasJugadas` | `<input type="number" step="0.5" min="0">` | Opcional. |
| `fechaInicio`, `fechaFin` | `<input type="date">` | Opcionales; `fechaFin` con `min={fechaInicio}` si hay. |
| `notas` | `<textarea>` | Opcional. |

- Edición: al montar, pedir la entrada, llenar el formulario (mostrar estado de carga) y enviar solo lo que corresponde con `PATCH`. **No mandes strings vacíos**: convertí `""` a `null` para los opcionales (o no los mandes).
- Al guardar con éxito: navegar al detalle (`/entradas/:id`) o al listado. Elegí uno y mantenelo.
- Etiquetas accesibles: cada input con `<label htmlFor>` y `id`; errores asociados con `aria-describedby` o al menos visibles junto al campo; botones con `type="button"` cuando no son submit.

---

## Proxy de desarrollo (Vite)

En `vite.config.ts`:

```ts
server: {
  proxy: {
    '/api': 'http://localhost:3000',
  },
}
```

Así el navegador pide `http://localhost:5173/api/entradas`, Vite lo reenvía a `http://localhost:3000/api/entradas` y **no hay CORS** porque para el navegador todo es el mismo origen. En Compose lo hará nginx y en Kubernetes el Ingress; el código de la SPA no cambia (`VITE_API_URL` sigue siendo `/api`).

---

## Estilos

- Lo mínimo: CSS plano con variables (`--color-fondo`, `--color-texto`, etc.) o CSS Modules. No hace falta Tailwind ni librería de componentes para el MVP.
- `EstadoBadge` con un color por estado (pendiente = gris, jugando = azul, completado = verde, abandonado = rojo/naranja).
- Diseño responsive simple: una columna en móvil, grilla de 2–3 columnas en escritorio.
- Foco visible en links y botones (no quitar `outline` sin reemplazo).

---

## Pruebas del frontend

No son obligatorias para el MVP. Cuando quieras sumarlas (Fase 6): **Vitest + React Testing Library**, y elegí 2 o 3 tests que valgan la pena:

- `EntradaCard` renderiza título y badge, y muestra guion cuando no hay puntaje.
- El formulario muestra un mensaje de error de la API (simulando `crearEntrada` rechazada).
- `ListadoPage` muestra el estado vacío cuando la API devuelve `[]`.

---

## Definición de terminado de la Fase 3

- [ ] `npm run dev` en `apps/web` con la API local corriendo: se puede usar toda la app desde el navegador.
- [ ] Listado con filtros por estado y búsqueda por título; los filtros quedan en la URL y sobreviven a recargar.
- [ ] Alta, detalle, edición y borrado funcionan contra la API real.
- [ ] Errores 400/404/409 de la API se muestran con mensaje; error de red también.
- [ ] Estados cargando, vacío y error implementados en listado y detalle.
- [ ] No hay `any` en los tipos de la API; los componentes no hacen `fetch` directo (todo pasa por `features/entradas/api.ts`).
- [ ] `npm run build` compila sin errores de TypeScript.

## Autoevaluación (para explicar en voz alta)

1. ¿Por qué en desarrollo no hay problemas de CORS y qué hace exactamente el proxy de Vite?
2. ¿Por qué `VITE_API_URL` se define en tiempo de build y qué implica para la imagen Docker?
3. ¿Cómo evitás que una respuesta vieja pise a una nueva cuando el usuario cambia el filtro rápido?
4. ¿Por qué el filtro en la URL es mejor que guardarlo solo en `useState`?
5. ¿Qué problema resuelve TanStack Query que vos estás resolviendo a mano?
6. ¿Dónde vive la validación de reglas de negocio: en el formulario o en la API? ¿Por qué?
