# 06 — Docker

Se usa en dos momentos:

- **Fase 1:** solo `db` (PostgreSQL) en Docker; API y web corren con `npm` en tu máquina.
- **Fase 4:** la app completa en Docker: `db`, `migrate`, `api` y `web`.

---

## La idea en una frase

> La **imagen** es la receta congelada (código, dependencias, instrucciones); el **contenedor** es un pastel hecho con esa receta. Compose es el horno que hornea todos los pasteles a la vez y los pone en la misma mesa.

---

## Conceptos que hay que tener claros

| Concepto | Qué es | Lo que hay que recordar |
|---|---|---|
| **Imagen** | Archivo inmutable hecho de **capas** de solo lectura. | Se construye con `docker build`. Cada instrucción del Dockerfile suele crear una capa. Las capas se reutilizan si no cambiaron: **el orden importa**. |
| **Contenedor** | Una imagen ejecutándose, con una capa escribible arriba y uno o más procesos. | Es efímero: si lo borrás, lo que se escribió adentro se pierde (salvo volúmenes). |
| **Dockerfile** | Receta de la imagen. | Copiar `package*.json` **antes** del resto del código cachea `npm ci` cuando solo cambió código fuente. |
| **Contexto de build** | Carpeta que se le manda al daemon de Docker. | `.dockerignore` evita mandar `node_modules`, `dist`, `.env`, `.git`: build más rápido y sin secretos adentro. |
| **Volumen** | Almacenamiento que vive fuera del ciclo de vida del contenedor. | Los datos de PostgreSQL van en un volumen con nombre (`pgdata`). `docker compose down` no lo borra; `docker compose down -v` **sí**. |
| **Red** | Red virtual privada donde los contenedores se ven por **nombre de servicio**. | Dentro de `api`, el host de la base es `db:5432`, no `localhost:5432`. `localhost` adentro de un contenedor es el contenedor mismo. |
| **`ports`** | Publica un puerto del contenedor en tu máquina (`8080:80` es host:contenedor). | Solo hace falta para lo que querés abrir desde tu navegador o `curl`. `api` y `db` no necesitan publicarse para que `web` las use. |
| **`depends_on` + `condition`** | Orden de arranque. | `service_healthy` espera el healthcheck; `service_completed_successfully` espera a que el servicio de migración termine bien. |

---

## Parte 1 — Solo PostgreSQL (Fase 1)

`compose.yaml` en la raíz, mínimo:

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports:
      - "${POSTGRES_PORT:-5432}:5432"   # solo para conectarse desde tu máquina en desarrollo
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  pgdata:
```

Puntos que enseñan algo:

- `${VARIABLE}` se interpola desde el archivo `.env` de la raíz.
- `$$POSTGRES_USER` (doble `$`) es un `$` literal para el shell de adentro del contenedor; si pusieras uno solo, Compose intentaría interpolar `POSTGRES_USER` de tu `.env` al construir el comando y el healthcheck podría fallar.
- `pg_isready` solo verifica que el servidor acepte conexiones; no exige que la base esté lista para consultas, pero para nuestro caso alcanza.
- Los datos quedan en `pgdata`. Si cambiás `POSTGRES_PASSWORD` en `.env` después de creado el volumen, **no** se actualiza el usuario que ya existe en la base (el script de inicialización solo corre con volumen vacío). Solución de desarrollo: `docker compose down -v` y volver a levantar (se pierden datos de prueba).

Comandos de la fase:

```bash
docker compose up -d db            # levantar en segundo plano
docker compose ps                  # ver estado (y si está healthy)
docker compose logs -f db          # ver logs
docker compose exec db psql -U game_library -d game_library   # entrar con psql
docker compose down                # apagar (conserva datos)
docker compose down -v             # apagar y BORRAR datos (¡cuidado!)
```

> `docker compose exec` usa el valor de usuario/base de tu `.env`. Si usás otros nombres, cambialos.

### Interfaz gráfica (opcional)

Para mirar las tablas de forma cómoda mientras trabajás, hay dos opciones:

- **App de escritorio** (DBeaver Community es gratis; TablePlus en macOS). Conectás con host `localhost`, puerto `5432`, base `game_library`, usuario `game_library` y la contraseña de tu `.env`. Desde tu máquina el host es `localhost`; `db` es solo el nombre interno entre contenedores.
- **pgAdmin dentro de Compose**, como servicio opcional con `profiles: ["tools"]` para que no arranque con `docker compose up`:

  ```yaml
    pgadmin:
      image: dpage/pgadmin4:latest
      profiles: ["tools"]
      environment:
        PGADMIN_DEFAULT_EMAIL: admin@example.com
        PGADMIN_DEFAULT_PASSWORD: admin
      ports:
        - "5050:80"
      depends_on:
        db:
          condition: service_healthy
  ```

  Se levanta con `docker compose --profile tools up -d pgadmin` y se abre en `http://localhost:5050`. Al registrar el servidor desde pgAdmin, el host es `db` (está en la misma red de Compose) y el puerto `5432`.

`psql` sigue siendo la herramienta principal de la fase: la interfaz gráfica es comodidad, no reemplaza practicar SQL.

---

## Parte 2 — Todo en Compose (Fase 4)

### Arquitectura de servicios

```mermaid
flowchart LR
    B["Navegador<br/>localhost:8080"] --> W["web (nginx)<br/>:80"]
    W -->|"/  (archivos estáticos)"| R["React build"]
    W -->|"/api  (proxy)"| A["api (NestJS)<br/>:3000"]
    A -->|"db:5432"| D[("db (PostgreSQL)<br/>volumen pgdata")]
    M["migrate (corre y termina)"] -->|"db:5432"| D
```

Servicios:

| Servicio | Imagen / build | Publica puerto | Depende de | Notas |
|---|---|---|---|---|
| `db` | `postgres:16-alpine` | `5432` solo para debug local (opcional) | — | Igual que en Fase 1 + healthcheck. |
| `migrate` | build `apps/api` | no | `db` (healthy) | Corre `node dist/database/migrate.js` (o `npm run migrate`) y **termina**. `restart: "no"`. |
| `api` | build `apps/api` | opcional `3000:3000` para `curl` | `db` healthy, `migrate` completed | `DATABASE_URL` con host `db`. Healthcheck contra `/api/health/ready`. |
| `web` | build `apps/web` | `${WEB_PORT:-8080}:80` | `api` | nginx sirve la SPA y hace proxy de `/api`. |

Esqueleto para completar:

```yaml
services:
  db:
    # ...igual que en Fase 1

  migrate:
    build:
      context: ./apps/api
    env_file: .env                     # o environment explícito
    environment:
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
    command: ["node", "dist/database/migrate.js"]
    depends_on:
      db:
        condition: service_healthy
    restart: "no"

  api:
    build:
      context: ./apps/api
    environment:
      PORT: 3000
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@db:5432/${POSTGRES_DB}
    ports:
      - "${API_PORT:-3000}:3000"       # opcional, para probar con curl
    depends_on:
      db:
        condition: service_healthy
      migrate:
        condition: service_completed_successfully
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:3000/api/health/ready > /dev/null || exit 1"]
      interval: 10s
      timeout: 3s
      retries: 5
      start_period: 10s

  web:
    build:
      context: ./apps/web
    ports:
      - "${WEB_PORT:-8080}:80"
    depends_on:
      api:
        condition: service_healthy

volumes:
  pgdata:
```

> Si tu imagen de la API no tiene `wget`, usá `node -e "fetch('http://localhost:3000/api/health/ready').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"`. `node:22-alpine` trae `wget` de BusyBox, pero el healthcheck debe usar algo que exista **en la imagen final**.

### `depends_on` no es magia

- Ordena el **arranque** en Compose, no espera a que la app esté lista por sí solo: por eso las condiciones (`service_healthy`, `service_completed_successfully`).
- Si `api` se reinicia más tarde, `migrate` no se vuelve a correr (ya terminó). Si agregás una migración nueva: `docker compose run --rm migrate` o `docker compose up --build` de nuevo (el servicio `migrate` se recrea).
- En Kubernetes esto se maneja distinto (Job + probes). No existe "depends_on" entre pods.

---

## Dockerfile de la API (multi-etapa)

Objetivo: la imagen final no lleva TypeScript, ni devDependencies, ni código fuente; solo `dist/`, dependencias de producción y los `.sql` de migración.

**Plan de etapas (escribilo vos):**

| Etapa | Base | Qué hace |
|---|---|---|
| `deps` | `node:22-alpine` | `WORKDIR /app`, copia `package.json` y `package-lock.json`, `npm ci`. |
| `build` | `node:22-alpine` | Copia `node_modules` de `deps` y el código; `npm run build` (genera `dist/`, incluido `dist/database/migrate.js`). |
| `runtime` | `node:22-alpine` | `ENV NODE_ENV=production`, copia `package*.json`, `npm ci --omit=dev`, copia `dist/` de `build`, copia `db/migrations` (los `.sql` no pasan por `tsc`), `USER node`, `EXPOSE 3000`, `CMD ["node", "dist/main.js"]`. |

Pistas:

- `COPY --from=build /app/dist ./dist` copia entre etapas.
- `npm ci` instala exactamente según `package-lock.json`; usalo en vez de `npm install` en Docker.
- `USER node` es un usuario sin privilegios que ya existe en las imágenes oficiales de Node. Los archivos copiados quedan legibles por todos; si tu app necesitara escribir en `/app`, ajustá permisos con `--chown=node:node`.
- El runner de migraciones debe encontrar los `.sql`: usá una ruta relativa al working directory (`/app/db/migrations`) o configurable por variable de entorno.
- `CMD` en forma **exec** (`["node", ...]`) para que el proceso Node sea PID 1 y reciba SIGTERM (y `enableShutdownHooks()` cierre el Pool).
- No pongas `npm run start:dev` en la imagen final: es para desarrollo local.

`.dockerignore` de `apps/api`:

```text
node_modules
dist
coverage
.env
.env.*
*.log
test
.DS_Store
```

### Dockerfile de la web (multi-etapa)

| Etapa | Base | Qué hace |
|---|---|---|
| `build` | `node:22-alpine` | `WORKDIR /app`, copia `package*.json`, `npm ci`, copia el código, `npm run build` (genera `dist/`). |
| `runtime` | `nginx:alpine` | Copia `dist/` a `/usr/share/nginx/html` y tu `nginx.conf` a `/etc/nginx/conf.d/default.conf`. `EXPOSE 80`. |

Conceptos clave:

- **Vite compila en tiempo de build.** El valor de `VITE_API_URL` queda incrustado en el JS. Con el valor por defecto `/api` no necesitás pasar nada especial: funciona detrás de nginx (Compose) y detrás del Ingress (Kubernetes). Si alguna vez necesitás otra URL, se pasa como `ARG`/`ENV` en la etapa de build.
- `nginx:alpine` escucha en el puerto 80 por defecto y el master corre como root. Alternativa más segura para Fase 6: imagen `nginxinc/nginx-unprivileged:alpine` (escucha en 8080, usuario no root). Para el MVP con `nginx:alpine` está bien.
- Alternativa: usar la imagen oficial de Node con `vite preview`. No conviene: nginx es más eficiente para estáticos y ya hace de proxy.

### `nginx.conf` (lo que tiene que hacer)

Tu `nginx.conf` reemplaza al `default.conf` de nginx y necesita un bloque `server`:

1. Escuchar en el puerto 80 (o 8080 si usás la imagen unprivileged; **ese** es el `EXPOSE` y el puerto del contenedor).
2. Servir `root /usr/share/nginx/html;` con `index index.html;`.
3. **Fallback de SPA**: para que `/entries/3` o `/entries/new` no den 404 al recargar, cualquier ruta que no sea un archivo tiene que devolver `/index.html`:
   `try_files $uri $uri/ /index.html;`
4. **Proxy de la API** para Compose:
   ```nginx
   location /api/ {
     proxy_pass http://api:3000;
     proxy_set_header Host $host;
     proxy_set_header X-Real-IP $remote_addr;
     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
     proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```
   **Cuidado con la barra final de `proxy_pass`:** `http://api:3000` (sin barra final) pasa la URI completa `/api/entries`; `http://api:3000/` (con barra) la reemplazaría por `/entries` y la API respondería 404. Usá **sin** barra porque tu API tiene el prefijo global `/api`.
5. `api` se resuelve por DNS interno de Compose (`api` es el nombre del servicio). `nginx` resuelve el nombre al arrancar; si `api` todavía no existe, falla el arranque → por eso `depends_on` con `service_healthy`.

> En Kubernetes, el Ingress se queda con `/api` **antes** de que la petición llegue a `web`. Por eso, el mismo `nginx.conf` que hace proxy en Compose no molesta en K8s: las peticiones `/api/...` nunca llegan a `web`. El fallback de SPA sigue siendo necesario en los dos lados.

---

## Comandos de la Fase 4

```bash
docker compose build                # construir imágenes
docker compose up -d --build        # construir (si hace falta) y levantar todo
docker compose ps                   # estado de los servicios
docker compose logs -f api web      # logs de api y web
docker compose run --rm migrate     # correr migraciones cuando ya está todo levantado
docker compose exec api sh          # entrar al contenedor de la API
docker compose exec db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
docker compose down                 # apagar (conserva el volumen)
docker compose config               # ver el compose final con variables ya resueltas (útil para depurar)
```

Prueba de fuego de la Fase 4:

```bash
docker compose down -v      # ¡BORRA datos! Solo en desarrollo
docker compose up -d --build
# esperar unos segundos
curl -s http://localhost:8080/api/entries    # o abrir http://localhost:8080 en el navegador
docker compose down -v
docker compose up -d --build                  # tiene que volver a quedar usable desde cero
```

Si la app funciona **después de un `down -v`**, las migraciones y el arranque están bien resueltos.

---

## Diagnóstico: problemas típicos

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `port is already allocated` | Otro proceso usa ese puerto (a veces un Postgres local en 5432). | Cambiá `POSTGRES_PORT`/`WEB_PORT`/`API_PORT` en `.env` o frená el otro proceso. |
| `ECONNREFUSED 127.0.0.1:5432` dentro de la API | `DATABASE_URL` con host `localhost`. | En Compose/K8s el host es `db`. |
| `password authentication failed` | El volumen se creó con otra contraseña. | `docker compose down -v` (desarrollo) o crear el rol a mano con `psql`. |
| `relation "entries" does not exist` | `migrate` no corrió o falló. | `docker compose logs migrate`, `docker compose run --rm migrate`. |
| `api` se reinicia en bucle | Error de arranque (variable faltante, ruta de import, conexión). | `docker compose logs api`; probar correr el contenedor sin `-d`. |
| La API no responde desde afuera del contenedor | Escucha en `127.0.0.1` en vez de `0.0.0.0`. | `app.listen(port, '0.0.0.0')`. |
| Recargar `/entries/3` da 404 en nginx | Falta el fallback de SPA. | `try_files $uri $uri/ /index.html;`. |
| `/api/entries` da 404 a través de nginx | `proxy_pass` con barra final o `location` mal escrito. | `proxy_pass http://api:3000;` sin barra. Ver `docker compose logs web api`. |
| Cambié código y no se refleja | La imagen no se reconstruyó. | `docker compose up -d --build <servicio>`. |
| `exec format error` o imagen rarísima | Imagen construida para otra arquitectura (Apple Silicon vs amd64). | Construir en la misma arquitectura del clúster; para publicar multi-arq, `docker buildx` (Fase 6). |
| `docker compose config` muestra variables vacías | Falta `.env` en la raíz o el nombre no coincide. | Copiar `.env.example` a `.env`. |

---

## Definición de terminado de la Fase 4

- [ ] `docker compose up -d --build` levanta `db`, `migrate`, `api` y `web`; `migrate` termina en `Exited (0)`.
- [ ] La app se usa completa en `http://localhost:8080` (o el `WEB_PORT` elegido).
- [ ] `http://localhost:8080/api/entries` responde a través de nginx.
- [ ] `docker compose down -v && docker compose up -d --build` deja la app usable desde cero (migraciones incluidas).
- [ ] La imagen de la API no tiene devDependencies ni código TypeScript: `docker compose exec api ls` muestra `dist/` y no `src/`; corre como usuario `node`.
- [ ] `docker images` muestra imágenes razonables (no 1 GB por app).
- [ ] `.dockerignore` en las dos apps; `.env` fuera de git.
- [ ] Existe `README.md` de la raíz con los comandos para levantar la app.

## Autoevaluación

1. ¿Por qué `COPY package*.json` va antes de `COPY . .`? ¿Qué pasa con la caché si cambiás una línea de código?
2. ¿Qué diferencia hace un Dockerfile multi-etapa en el tamaño y en la seguridad de la imagen final?
3. ¿Por qué `localhost` no sirve como host de la base dentro de `api`? ¿Cómo se resuelve `db`?
4. ¿Qué hace `try_files $uri $uri/ /index.html;` y por qué una SPA lo necesita?
5. ¿Por qué `depends_on` con `service_healthy` es más confiable que `depends_on` a secas?
6. ¿Qué implica que `VITE_API_URL` sea de tiempo de build a la hora de construir una imagen para dos entornos?
7. ¿Por qué `down -v` es peligroso y cuándo está bien usarlo?
