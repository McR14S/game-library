# 05 — Frontend con React

Se lee al empezar la **Fase 3**. La API de la Fase 2 ya funciona contra PostgreSQL local. Todo el código (carpetas, archivos, componentes, rutas, tipos y campos) va en inglés.

---

## La idea en una frase

> La SPA no guarda reglas: pide datos, los muestra, manda cambios y vuelve a pedir. Si la API dice que no, la SPA muestra por qué.

---

## Stack y creación

- **Vite + React + TypeScript**: `npm create vite@latest web -- --template react-ts` (dentro de `apps/`).
- **React Router** (`react-router-dom`) para las pantallas.
- **Material UI (MUI)** + Emotion para los componentes visuales: `npm install @mui/material @emotion/react @emotion/styled` (opcional: `@mui/icons-material` si querés íconos). Reemplaza a Bootstrap y al CSS plano para el MVP. Se usa **MUI v7** (o la última estable al momento de instalar).
- **Sin librería de estado global** (Redux/Zustand) en el MVP: el estado vive en cada página y en la URL.
- **Sin librería de datos (TanStack Query) en el MVP**: primero un wrapper de `fetch` y hooks propios; entender qué resuelve hace que después valga la pena. (Se puede incorporar después sin reescribir todo; está como decisión abierta.)

> Para crear el proyecto: `npm create vite@latest web -- --template react-ts` desde `apps/`. Recién después de que funcione con `npm run dev` se agregan React Router y MUI.

---

## Estructura de `apps/web/src`

```text
src/
├── main.tsx                        # mounts <App/> (and BrowserRouter)
├── App.tsx                         # general layout: header + routes
├── router.tsx                      # route definitions
├── lib/
│   └── api.ts                      # request<T>(): fetch + baseUrl + error handling
├── components/
│   └── ui/                         # Button, Badge, Spinner, ErrorMessage, ConfirmDelete
├── pages/
│   └── NotFoundPage.tsx
└── features/
    └── entries/
        ├── types.ts                # Status, Entry, Game, CreateEntryInput, ...
        ├── api.ts                  # listEntries(), getEntry(), createEntry(), ...
        ├── components/
        │   ├── EntryCard.tsx
        │   ├── StatusBadge.tsx
        │   └── EntriesFilters.tsx
        ├── hooks/
        │   └── useEntries.ts       # loading / error / data + reload
        └── pages/
            ├── EntriesListPage.tsx
            ├── EntryDetailPage.tsx
            └── EntryFormPage.tsx
```

Regla práctica: **por feature, no por tipo de archivo**. Todo lo de `entries` vive junto en `features/entries`; lo reutilizable genérico vive en `components/ui`.

---

## Rutas

| Ruta | Página | Descripción |
|---|---|---|
| `/` | `EntriesListPage` | Listado + filtros + botón "Add game". |
| `/entries/new` | `EntryFormPage` | Formulario en modo creación. |
| `/entries/:id` | `EntryDetailPage` | Detalle, botón editar y eliminar. |
| `/entries/:id/edit` | `EntryFormPage` | El mismo formulario en modo edición (carga los datos actuales). |
| `*` | `NotFoundPage` | 404 simple con link al inicio. |

Los filtros del listado van en la **URL** (`/?status=playing&q=zelda`) con `useSearchParams`. Ventaja: recargar la página o compartir el link conserva el filtro, y el botón "atrás" funciona.

---

## Tipos TypeScript (espejo del contrato de la API)

```ts
export const STATUSES = ['pending', 'playing', 'completed', 'dropped'] as const;
export type Status = (typeof STATUSES)[number];

export interface Game {
  id: number;
  title: string;
  releaseYear: number | null;
  genre: string | null;
}

export interface Entry {
  id: number;
  game: Game;
  platform: string | null;
  status: Status;
  score: number | null;
  hoursPlayed: number | null;
  startDate: string | null;   // "YYYY-MM-DD"
  endDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEntryInput {
  title: string;
  releaseYear?: number | null;
  genre?: string | null;
  platform?: string | null;
  status?: Status;
  score?: number | null;
  hoursPlayed?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
}

export type UpdateEntryInput = Partial<CreateEntryInput>;
```

> Los campos opcionales aceptan `null` porque el usuario puede **borrar** un `score` o una fecha en una edición. Definí en el `PATCH` de la API cómo se distingue "no mandé el campo" de "lo mando en null".

---

## Capa de API

`lib/api.ts` expone una función genérica:

- `const BASE = import.meta.env.VITE_API_URL ?? '/api'` (con el valor por defecto relativo funciona en todos los entornos).
- `request<T>(path, options)`:
  - agrega `Content-Type: application/json` si hay body,
  - hace `fetch(BASE + path, ...)`,
  - si `res.status === 204` devuelve `undefined`,
  - si `!res.ok` intenta leer el JSON de error de Nest (`message` puede ser string o array) y lanza un `ApiError` con `status` y `message`,
  - si todo va bien, devuelve el JSON tipado.
- Un error de red (servidor apagado) también se captura y se convierte en un `ApiError` con mensaje "Could not connect to the server".

`features/entries/api.ts` usa `request` y expone funciones con nombre de dominio:

| Función | Llama a |
|---|---|
| `listEntries(filters: { status?: Status; q?: string })` | `GET /entries?...` (armar `URLSearchParams` solo con los filtros presentes) |
| `getEntry(id)` | `GET /entries/:id` |
| `createEntry(input)` | `POST /entries` |
| `updateEntry(id, input)` | `PATCH /entries/:id` |
| `deleteEntry(id)` | `DELETE /entries/:id` |

---

## Manejo de estados en la UI

Toda pantalla que pide datos tiene **cuatro estados** y hay que diseñarlos todos:

| Estado | Qué muestra |
|---|---|
| Cargando | Un indicador (`Loading…` o skeleton). No un listado vacío. |
| Error | El mensaje de la API o de red, con botón "Retry". |
| Vacío | "You haven't added any games yet" + botón para agregar el primero. Si hay filtro activo: "No games match those filters" + botón para limpiarlos. |
| Con datos | El contenido. |

En formularios:

- El botón de guardar se deshabilita mientras se envía (`saving`), para evitar dobles altas.
- Errores de validación del cliente **y** de la API: mostrar los `message` que devuelve el 400 (pueden ser varios), y si es 409 mostrar el mensaje de conflicto.
- No usar `alert()` para errores. Un `alert` o `confirm` solo para confirmar borrado si querés ir rápido; mejor un componente `ConfirmDelete` reutilizable.

Hook propio para el listado (`useEntries(filters)`): mantiene `{ data, loading, error }`, vuelve a pedir cuando cambian los filtros y expone `reload()`. Cuidado con las carreras: si cambian los filtros rápido, ignorar respuestas viejas (por ejemplo con un `AbortController` o un contador de petición en el `useEffect`). Es un buen ejercicio de `useEffect` y limpieza.

> **¿Cuándo conviene TanStack Query?** Cuando te cansás de escribir a mano caché, invalidación después de mutar y reintentos. Si ya tenés el CRUD funcionando y querés dar el salto, se cambia `useEntries` por `useQuery` y las mutaciones por `useMutation` + `invalidateQueries`, sin tocar las pantallas. Decisión abierta en `09`.

---

## Pantallas en detalle

### Listado (`/` — `EntriesListPage`)

- Header con título "My library" y botón **Add game**.
- Filtros (`EntriesFilters`): selector de estado (All / Pending / Playing / Completed / Dropped) y campo de búsqueda por título. Sincronizados con la URL.
- Lista de `EntryCard`: título, año, género, plataforma, `StatusBadge` con color, puntaje si existe, horas si existen. Toda la tarjeta (o el título) es un link al detalle.
- Contador simple: "12 games".
- Estados vacío/cargando/error cubiertos.

### Detalle (`/entries/:id` — `EntryDetailPage`)

- Todos los campos con etiquetas legibles; guiones `—` para los vacíos.
- Botón **Edit** (link a `/entries/:id/edit`) y **Delete** (pide confirmación; al confirmar llama a la API y navega a `/`).
- Si la API responde 404, mostrar "This entry doesn't exist" con link al listado.
- Si se entra directo por URL a un id inexistente, funciona igual (no depende del estado del listado).

### Formulario (`/entries/new` y `/entries/:id/edit` — `EntryFormPage`)

Campos y controles (mapeados a MUI: `TextField`, `TextField select` + `MenuItem`, y `TextField` multiline para `notes`):

| Campo | Control | Notas |
|---|---|---|
| `title` | `<input type="text">` requerido | Autofocus. |
| `releaseYear` | `<input type="number">` | Opcional; vacío se envía como `null`. |
| `genre` | `<input type="text">` | Opcional, con `list` de sugerencias si querés. |
| `platform` | `<select>` con opciones comunes + "Other" o `<input>` | Para el MVP un `<input>` con sugerencias alcanza. |
| `status` | `<select>` con los 4 estados | Por defecto `pending`. |
| `score` | `<select>` vacío o 1..10, o `<input type="number" min=1 max=10>` | Deshabilitado o con ayuda si el estado es `pending`/`playing`. |
| `hoursPlayed` | `<input type="number" step="0.5" min="0">` | Opcional. |
| `startDate`, `endDate` | `<input type="date">` | Opcionales; `endDate` con `min={startDate}` si hay. |
| `notes` | `<textarea>` | Opcional. |

- Edición: al montar, pedir la entrada, llenar el formulario (mostrar estado de carga) y enviar solo lo que corresponde con `PATCH`. **No mandes strings vacíos**: convertí `""` a `null` para los opcionales (o no los mandes).
- Al guardar con éxito: navegar al detalle (`/entries/:id`) o al listado. Elegí uno y mantenelo.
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

Así el navegador pide `http://localhost:5173/api/entries`, Vite lo reenvía a `http://localhost:3000/api/entries` y **no hay CORS** porque para el navegador todo es el mismo origen. En Compose lo hará nginx y en Kubernetes el Ingress; el código de la SPA no cambia (`VITE_API_URL` sigue siendo `/api`).

---

## Estilos

- **Librería de componentes: Material UI (MUI).** Los componentes visuales salen de `@mui/material`; el estilo se ajusta con el prop `sx` y con el tema, no con archivos CSS sueltos. Nada de Bootstrap.
- **Tema y base:** en `main.tsx` (o `App.tsx`) envolver la app en `<ThemeProvider theme={theme}>` y `<CssBaseline />`. El tema puede vivir en `src/theme.ts` y definir colores/typography.
- **Equivalencias útiles:** `Button`, `IconButton`, `TextField` (input y textarea), `TextField select` + `MenuItem` (selects), `Card`/`CardContent`/`CardActionArea` (tarjeta de entrada), `Chip` (badges y filtros), `Stack` (layout en columna/fila), `Box`/`Grid` (responsive), `Alert` (errores), `Dialog` (confirmar borrado), `Snackbar` (avisos), `CircularProgress` (cargando), `Skeleton` (opcional).
- **`StatusBadge`:** puede ser un `Chip` con `color` según el estado: `pending` = `default` (gris), `playing` = `info` (azul), `completed` = `success` (verde), `dropped` = `error` (rojo). Si querés colores propios, definilos en el tema.
- **Responsive:** `Stack direction={{ xs: 'column', sm: 'row' }}` o `Box` con `display="grid"` y `gridTemplateColumns={{ xs: '1fr', md: 'repeat(2, 1fr)' }}` para una columna en móvil y 2–3 en escritorio.
- **Accesibilidad:** los `TextField` de MUI ya asocian `label` e `id` si les pasás `label` y `id`; los errores van con `error` + `helperText`. No quites el foco visible (MUI lo maneja con su `outline`).

---

## Pruebas del frontend

No son obligatorias para el MVP. Cuando quieras sumarlas (Fase 6): **Vitest + React Testing Library**, y elegí 2 o 3 tests que valgan la pena:

- `EntryCard` renderiza título y badge, y muestra guion cuando no hay puntaje.
- El formulario (`EntryFormPage`) muestra un mensaje de error de la API (simulando `createEntry` rechazada).
- `EntriesListPage` muestra el estado vacío cuando la API devuelve `[]`.

---

## Definición de terminado de la Fase 3

- [ ] `npm run dev` en `apps/web` con la API local corriendo: se puede usar toda la app desde el navegador.
- [ ] Listado con filtros por estado y búsqueda por título; los filtros quedan en la URL y sobreviven a recargar.
- [ ] Alta, detalle, edición y borrado funcionan contra la API real.
- [ ] Errores 400/404/409 de la API se muestran con mensaje; error de red también.
- [ ] Estados cargando, vacío y error implementados en listado y detalle.
- [ ] No hay `any` en los tipos de la API; los componentes no hacen `fetch` directo (todo pasa por `features/entries/api.ts`).
- [ ] `npm run build` compila sin errores de TypeScript.

## Autoevaluación (para explicar en voz alta)

1. ¿Por qué en desarrollo no hay problemas de CORS y qué hace exactamente el proxy de Vite?
2. ¿Por qué `VITE_API_URL` se define en tiempo de build y qué implica para la imagen Docker?
3. ¿Cómo evitás que una respuesta vieja pise a una nueva cuando el usuario cambia el filtro rápido?
4. ¿Por qué el filtro en la URL es mejor que guardarlo solo en `useState`?
5. ¿Qué problema resuelve TanStack Query que vos estás resolviendo a mano?
6. ¿Dónde vive la validación de reglas de negocio: en el formulario o en la API? ¿Por qué?
