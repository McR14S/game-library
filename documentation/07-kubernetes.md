# 07 — Kubernetes local

Se lee al empezar la **Fase 5**. Requiere las imágenes de la Fase 4 funcionando en Compose.

---

## La idea en una frase

> Vos **declarás** cómo querés que esté el sistema ("quiero que siempre haya una API escuchando y que se reinicie si se cuelga"); Kubernetes compara eso con la realidad y **hace lo necesario para que coincida**, todo el tiempo.

Docker Compose ejecuta servicios en una máquina. Kubernetes administra pods en un clúster (aunque el clúster sea tu propia máquina). En local lo usamos para aprender los mismos objetos que vas a encontrar en un clúster real.

---

## Objetos que vamos a usar

| Objeto | Para qué sirve | Analogía | En este proyecto |
|---|---|---|---|
| **Namespace** | Carpeta lógica para agrupar recursos y aislarlos. | Un edificio con varios pisos. | `game-library` |
| **Pod** | Unidad mínima: uno o más contenedores que comparten red y almacenamiento. Tiene IP efímera. | Un empleado con su escritorio; si se enferma lo reemplazan por otro con la misma tarea. | Lo crea el Deployment; no se escribe YAML de Pod salvo casos especiales. |
| **Deployment** | Le dice a Kubernetes cuántas réplicas de un Pod querer y cómo actualizarlas (rolling update, auto-reparación). | El gerente: "siempre 2 vendedores". | `db`, `api`, `web` |
| **Service** | Dirección estable (nombre DNS y IP virtual) que reparte tráfico entre los Pods que matchean un selector. | El número de teléfono de la empresa: no cambia aunque cambie quién atiende. | `db` (ClusterIP :5432), `api` (ClusterIP :3000), `web` (ClusterIP :80) |
| **Ingress** | Reglas HTTP: qué ruta/host va a qué Service. Necesita un **controlador** (ingress-nginx) que lo haga cumplir. | El portero del edificio: mira la dirección y te manda al piso correcto. | `/api` → api, `/` → web |
| **ConfigMap** | Configuración no secreta en pares clave/valor, inyectable como variables de entorno. | Un cartel de instrucciones. | `PORT`, `NODE_ENV` |
| **Secret** | Igual que ConfigMap pero para datos sensibles (se guarda en base64; **no** está encriptado por defecto). | Una caja fuerte (básica). | credenciales de Postgres y `DATABASE_URL` |
| **PersistentVolumeClaim (PVC)** | Pedido de almacenamiento persistente que sobrevive a los Pods. | Un armario que queda cuando el empleado se va. | `pgdata` para PostgreSQL |
| **Job** | Un Pod que se ejecuta hasta terminar bien. | Un trámite: se hace una vez y se archiva. | `migrate` (migraciones) |
| **Probes** | Chequeos que hace Kubernetes al contenedor. | El gerente pregunta "¿estás bien?" y "¿podés atender?". | `live` y `ready` en la API |

### Cómo se conectan las etiquetas (`labels`)

Este es el mecanismo más importante de Kubernetes y el que más errores causa:

```text
Deployment web
  └── template.metadata.labels: { app: web }      ← etiquetas que llevan los Pods
  └── spec.selector.matchLabels: { app: web }     ← el Deployment controla los Pods con estas etiquetas

Service web
  └── spec.selector: { app: web }                 ← el Service manda tráfico a los Pods con estas etiquetas
```

Si el selector del Service no coincide con las etiquetas de los Pods, el Service existe pero **no tiene endpoints**: `kubectl get endpoints` aparece sin IPs y todo da timeout. No es error de la app; es desalineación de etiquetas.

### Vista de lo que vamos a desplegar

```mermaid
flowchart LR
    C["Navegador<br/>http://localhost"] --> IN["Ingress nginx"]
    IN -->|"/api"| SA["Service api<br/>:3000"]
    IN -->|"/"| SW["Service web<br/>:80"]
    SW --> PW["Pod web (nginx)<br/>React estático"]
    SA --> PA["Pod api (NestJS)<br/>réplicas: 1 o 2"]
    PA -->|"Service db :5432"| PD[("Pod db (PostgreSQL)<br/>PVC pgdata")]
    MJ["Job migrate<br/>(corre y termina)"] --> PD
```

---

## Parte 1 — Tener un clúster local

En tu máquina ya hay `docker` (Docker Desktop) y `kubectl`, pero **todavía no hay ningún contexto de Kubernetes configurado** (`kubectl config get-contexts` sale vacío) y `kind`/`minikube` no están instalados.

**Decisión confirmada:** usamos Kubernetes de **Docker Desktop** (Opción A). `kind` (Opción B) queda documentado como alternativa por si Docker Desktop te queda chico de recursos.

### Opción A — Kubernetes de Docker Desktop (recomendada)

1. Docker Desktop → Settings → Kubernetes → **Enable Kubernetes** → Apply & Restart.
2. Esperar a que el ícono quede verde.
3. Verificar:

```bash
kubectl config get-contexts          # debe aparecer docker-desktop
kubectl cluster-info
kubectl get nodes                    # el nodo debe estar Ready
```

- Ventaja: las imágenes que construís con `docker build` ya están disponibles para el clúster. No hay que cargarlas.
- Costo: Docker Desktop consume más RAM/CPU (reservale 4 GB o más en Settings → Resources).

### Opción B — kind (Kubernetes dentro de Docker)

```bash
brew install kind
kind create cluster --name game-library
kubectl config get-contexts          # contexto kind-game-library
```

- Ventaja: liviano y aislado; borrar el clúster es `kind delete cluster --name game-library`.
- Costo: las imágenes locales **no** se ven desde el clúster; hay que cargarlas:

```bash
kind load docker-image game-library-api:0.2.0 game-library-web:0.2.0
```

Con kind, además, para tener un Ingress accesible se usa el manifiesto de ingress-nginx para kind y se reenvía el puerto (más abajo).

> En los dos casos, verificá que `kubectl` apunte al clúster correcto con `kubectl config get-contexts`. Si tenés Docker Desktop y kind a la vez, pueden convivir contextos: `kubectl config use-context docker-desktop` o `kubectl config use-context kind-game-library`.

### Controlador de Ingress

El objeto `Ingress` por sí solo no hace nada: necesita un controlador. Usamos **ingress-nginx** (el más común para aprender). Instalación según el clúster (seguí la guía oficial de ingress-nginx → "Installation" → "Quick start" y elegí el manifiesto de tu proveedor):

- **Docker Desktop**: manifiesto de proveedor **cloud** (`provider/cloud/deploy.yaml`). El Service del controlador queda como LoadBalancer y Docker Desktop lo expone en `localhost`.
- **kind**: manifiesto de proveedor **kind** (`provider/kind/deploy.yaml`). Para no pelear con LoadBalancer, reenviás el puerto:

```bash
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 8080:80
# y accedés por http://localhost:8080
```

Verificar que esté listo:

```bash
kubectl -n ingress-nginx get pods
# el pod ingress-nginx-controller debe estar Running y Ready
```

> No memorices URLs de manifiestos: cambian con las versiones. Buscá "ingress-nginx installation" y usá el de tu tipo de clúster.

---

## Parte 2 — Orden de despliegue y manifiestos

Todo vive en `infra/k8s/`. Los archivos se aplican **en orden**; los nombres están prefijados para que se lea el orden.

```text
infra/k8s/
├── namespace.yaml
├── db-secret.example.yaml     # ejemplo SIN secretos reales (el real no se commitea)
├── db-pvc.yaml
├── db-deployment.yaml
├── db-service.yaml
├── migrate-job.yaml
├── api-configmap.yaml
├── api-deployment.yaml
├── api-service.yaml
├── web-deployment.yaml
├── web-service.yaml
└── ingress.yaml
```

Orden real de aplicación:

1. Namespace.
2. Secret de la base (se crea con `kubectl create secret`, ver abajo).
3. PVC, Deployment y Service de `db`. Esperar a que `db` esté Ready.
4. Job `migrate`. Esperar a que complete.
5. ConfigMap, Deployment y Service de `api`.
6. Deployment y Service de `web`.
7. Ingress.

### 1. Namespace

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: game-library
```

Todos los recursos van a llevar `namespace: game-library` en `metadata`. Aplicar siempre con `-n game-library` (o incluir el namespace en cada manifiesto; elegí una y mantenela: en estos docs los manifiestos lo incluyen).

### 2. Secret de PostgreSQL

El archivo real **no se commitea**. Se crea directo en el clúster:

```bash
kubectl create namespace game-library
kubectl -n game-library create secret generic db-credentials \
  --from-literal=POSTGRES_USER=game_library \
  --from-literal=POSTGRES_PASSWORD=game_library \
  --from-literal=POSTGRES_DB=game_library \
  --from-literal=DATABASE_URL='postgresql://game_library:game_library@db:5432/game_library'
```

- Claves: las tres `POSTGRES_*` las usa el contenedor de PostgreSQL al inicializarse; `DATABASE_URL` la usan `api` y `migrate`.
- En `infra/k8s/db-secret.example.yaml` dejá un ejemplo con valores de juguete para documentar las claves.
- Un Secret es base64, no encriptación: cualquiera con permisos de lectura en el namespace puede leerlo. Para un clúster local de aprendizaje está bien. En producción se usan soluciones como External Secrets, Sealed Secrets o el gestor de secretos del cloud (Fase 6).
- Si cambiás la contraseña después, hay que actualizar el Secret y recrear el Pod de la base **y** el volumen (el script de init solo corre con PVC vacío). En desarrollo: borrar el PVC y volver a empezar.

### 3. PostgreSQL: PVC, Deployment y Service

**PVC** (`db-pvc.yaml`): pedir almacenamiento. Alcanza con `accessModes: [ReadWriteOnce]`, `resources.requests.storage: 1Gi` y el `storageClassName` por defecto del clúster (Docker Desktop y kind traen uno; si lo omitís se usa el default).

**Deployment de `db`** — particularidades:

- `replicas: 1` y `strategy: type: Recreate`. **Importante:** con un PVC `ReadWriteOnce` y una base de datos, no querés dos pods de Postgres corriendo a la vez contra el mismo volumen. `Recreate` para el pod viejo antes de crear el nuevo.
- Imagen: `postgres:16-alpine`.
- `envFrom: [{ secretRef: { name: db-credentials } }]` — así toma `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (la clave `DATABASE_URL` sobra acá y Postgres la ignora).
- `containerPort: 5432`.
- `volumeMounts` en `/var/lib/postgresql/data` apuntando al PVC.
- **Probe de readiness**: `exec` con `pg_isready -U $POSTGRES_USER -d $POSTGRES_DB` (o `pg_isready -U game_library`). Con `initialDelaySeconds` corto y `periodSeconds: 5`.
- Una **liveness** `exec` con `pg_isready` también es útil, con más tolerancia (`failureThreshold: 5`), para que no reinicie por una consulta lenta.
- Recursos: `requests: { cpu: 100m, memory: 128Mi }`, `limits: { cpu: 500m, memory: 512Mi }` (ajustables).

> **Deployment vs StatefulSet:** para una base de datos "de verdad" se usa un StatefulSet (identidad estable por pod, volumen por réplica). Acá hay una sola réplica y es un clúster de aprendizaje: Deployment + PVC alcanza y es más simple. En producción real no administrarías Postgres vos mismo: usarías un servicio gestionado (RDS, Cloud SQL, etc.).

**Service de `db`** (`db-service.yaml`):

- `type: ClusterIP` (default; solo accesible dentro del clúster).
- `selector: { app: db }` — debe coincidir con `template.metadata.labels` del Deployment.
- `ports: [{ name: postgres, port: 5432, targetPort: 5432 }]`.
- El **nombre del Service** (`db`) es el host DNS que usan `api` y `migrate`: `db:5432`. Dentro del mismo namespace alcanza con `db`; el nombre completo es `db.game-library.svc.cluster.local`.

> **No** le pongas NodePort ni LoadBalancer: la base no se expone afuera. Para inspeccionarla desde tu máquina, `kubectl port-forward` (más abajo).

### 4. Job de migraciones (`migrate-job.yaml`)

Corre la misma imagen de la API, pero con otro comando:

- `kind: Job`, `backoffLimit: 2` (o el default), `restartPolicy: Never` en el template del Pod (los Jobs usan `Never` o `OnFailure`).
- Contenedor: **misma imagen** `game-library-api:<tag>`, `command: ["node", "dist/database/migrate.js"]` (lo que corresponda a tu `npm run migrate`).
- `envFrom` tomando `DATABASE_URL` del Secret `db-credentials` (y `PORT` no hace falta).
- Si la base todavía no está lista, el Job falla y Kubernetes reintenta el Pod hasta `backoffLimit`. Antes de aplicar el Job, esperá a que `db` esté Ready:

```bash
kubectl apply -f infra/k8s/db-pvc.yaml -f infra/k8s/db-deployment.yaml -f infra/k8s/db-service.yaml
kubectl -n game-library rollout status deployment/db
kubectl apply -f infra/k8s/migrate-job.yaml
kubectl -n game-library wait --for=condition=complete job/migrate --timeout=180s
kubectl -n game-library logs job/migrate
```

**Re-ejecutar un Job:** el `Job` es inmutable en su plantilla. Si agregás una migración y querés correrla de nuevo:

```bash
kubectl -n game-library delete job migrate --ignore-not-found
kubectl apply -f infra/k8s/migrate-job.yaml
```

(Alternativa más limpia en Fase 6: nombre de Job con versión/sufijo generado, o Kustomize/Helm. Para el MVP, borrar y aplicar alcanza.)

### 5. API: ConfigMap, Deployment y Service

**ConfigMap** (`api-configmap.yaml`):

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: api-config
  namespace: game-library
data:
  PORT: "3000"
  NODE_ENV: "production"
```

**Deployment de `api`** — checklist de campos:

- [ ] `replicas: 1` (cuando todo funcione, probá `2` para ver que es sin estado y que el Service reparte; en local puede quedar en 1 por recursos).
- [ ] `image: game-library-api:<tag>` con `imagePullPolicy: IfNotPresent` (imagen local).
- [ ] `envFrom`: el ConfigMap `api-config` **y** el Secret `db-credentials`.
- [ ] `containerPort: 3000`, nombre del puerto (`http`) para referenciarlo en probes.
- [ ] `readinessProbe`: `httpGet /api/health/ready` en el puerto 3000, `periodSeconds: 5`, `failureThreshold: 3`.
- [ ] `livenessProbe`: `httpGet /api/health/live` en el puerto 3000, `periodSeconds: 10`, `failureThreshold: 3`, `initialDelaySeconds` moderado.
- [ ] `resources`: `requests: { cpu: 50m, memory: 96Mi }`, `limits: { cpu: 250m, memory: 256Mi }`.
- [ ] `selector.matchLabels` y `template.metadata.labels` con `app: api` (coincidentes entre sí y con el Service).
- [ ] `imagePullSecrets` no hace falta (imagen local), `terminationGracePeriodSeconds` default está bien.

Por qué las probes así:

- **Readiness** pega a `/ready`, que verifica la base. Si la base no responde, el pod sigue vivo pero **no recibe tráfico** (Kubernetes lo saca del Service). Cuando la base vuelve, el pod vuelve a estar Ready solo.
- **Liveness** pega a `/live`, que **no** toca la base. Si el proceso está colgado (no responde ni el live), Kubernetes lo reinicia. Si la base se cae, el pod **no** se reinicia en bucle.

**Service de `api`** (`api-service.yaml`): `type: ClusterIP`, `selector: { app: api }`, `ports: [{ name: http, port: 3000, targetPort: http }]` (o `targetPort: 3000`). El Ingress lo va a llamar como `api:3000`.

### 6. Web: Deployment y Service

**Deployment de `web`** — checklist:

- [ ] `replicas: 1` (o 2).
- [ ] `image: game-library-web:<tag>`, `imagePullPolicy: IfNotPresent`.
- [ ] `containerPort: 80` (o 8080 si usás nginx unprivileged).
- [ ] Sin variables de entorno: el JS ya tiene `/api` incrustado desde el build.
- [ ] `readinessProbe` / `livenessProbe`: `httpGet /` en el puerto 80.
- [ ] `resources`: `requests: { cpu: 20m, memory: 32Mi }`, `limits: { cpu: 100m, memory: 128Mi }`.
- [ ] Etiquetas `app: web` en selector y template.

**Service de `web`**: `type: ClusterIP`, `selector: { app: web }`, `port: 80`, `targetPort` del contenedor.

> Fijate que el Deployment de `web` **no** necesita el Secret ni el ConfigMap. Y el `nginx.conf` con proxy a `api` que armaste en Compose no se usa en Kubernetes para `/api` (el Ingress intercepta esa ruta antes); el fallback de SPA sí sigue trabajando.

### 7. Ingress

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: game-library
  namespace: game-library
spec:
  ingressClassName: nginx
  rules:
    - http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 3000
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80
```

- **Sin `host`**: la regla vale para cualquier hostname, así que `http://localhost` (Docker Desktop) o `http://localhost:8080` (port-forward en kind) funcionan sin tocar `/etc/hosts`. Si más adelante querés `http://game-library.local`, agregás `host: game-library.local` y una línea en `/etc/hosts`.
- `/api` es más específico que `/`, así que ingress-nginx manda `/api/...` a `api:3000`. **No hace falta `rewrite-target`** porque la API espera el prefijo `/api` tal cual (por el `setGlobalPrefix('api')`).
- `ingressClassName: nginx` tiene que coincidir con la clase del controlador instalado (`kubectl get ingressclass`).

### 8. Aplicar todo (resumen de comandos)

```bash
kubectl apply -f infra/k8s/namespace.yaml

# (una sola vez) crear el secret con kubectl create secret generic ... como arriba

kubectl apply -f infra/k8s/db-pvc.yaml -f infra/k8s/db-deployment.yaml -f infra/k8s/db-service.yaml
kubectl -n game-library rollout status deployment/db

kubectl apply -f infra/k8s/migrate-job.yaml
kubectl -n game-library wait --for=condition=complete job/migrate --timeout=180s
kubectl -n game-library logs job/migrate

kubectl apply -f infra/k8s/api-configmap.yaml -f infra/k8s/api-deployment.yaml -f infra/k8s/api-service.yaml
kubectl -n game-library rollout status deployment/api

kubectl apply -f infra/k8s/web-deployment.yaml -f infra/k8s/web-service.yaml
kubectl -n game-library rollout status deployment/web

kubectl apply -f infra/k8s/ingress.yaml
kubectl -n game-library get ingress
```

Probar sin Ingress (siempre funciona, sirve para aislar problemas):

```bash
kubectl -n game-library port-forward svc/web 8080:80
# abrir http://localhost:8080  → si esto funciona, web está bien; si no, el problema es el Ingress
kubectl -n game-library port-forward svc/api 3001:3000
curl -s http://localhost:3001/api/health/ready
```

Con Ingress:

- Docker Desktop: `http://localhost` (puerto 80).
- kind con port-forward del controlador: `http://localhost:8080`.
- Si no carga, revisar `kubectl -n ingress-nginx logs deploy/ingress-nginx-controller`.

---

## Cómo se ve un manifiesto completo (ejemplo: `web`)

Para que tengas una referencia al escribir los demás:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: game-library
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: game-library-web:0.2.0
          imagePullPolicy: IfNotPresent
          ports:
            - name: http
              containerPort: 80
          readinessProbe:
            httpGet:
              path: /
              port: http
            initialDelaySeconds: 2
            periodSeconds: 5
          livenessProbe:
            httpGet:
              path: /
              port: http
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 20m
              memory: 32Mi
            limits:
              cpu: 100m
              memory: 128Mi
```

Cada Deployment es `metadata` + `spec` (selector, réplicas, template con labels, containers con imagen, puertos, probes, recursos, env). Los demás siguen exactamente la misma forma cambiando nombres, imagen, puerto y variables.

---

## Actualizar la app después de un cambio

Las imágenes se referencian por **tag**. Regla: no uses `:latest` para trabajar; usá tags versionados (`0.1.0`, `0.2.0`, `0.2.1`) para saber qué corre y poder volver atrás.

```bash
# 1. Reconstruir la imagen con un tag nuevo (en la raíz)
docker build -t game-library-api:0.2.1 ./apps/api

# 2. Si usás kind, cargarla
kind load docker-image game-library-api:0.2.1

# 3. Actualizar el tag en api-deployment.yaml y aplicar
kubectl apply -f infra/k8s/api-deployment.yaml

# 4. Ver el rolling update
kubectl -n game-library rollout status deployment/api
```

- Si reutilizás el mismo tag, Kubernetes no ve cambios (la plantilla es igual): hay que forzar `kubectl rollout restart deployment/api` después de reconstruir la imagen. Por eso es mejor tag nuevo.
- `kubectl -n game-library rollout undo deployment/api` vuelve a la revisión anterior (útil para experimentar).
- Si cambiaste migraciones: corré el Job de nuevo **antes** de aplicar el Deployment nuevo.
- Si cambiaste el Deployment de la base, cuidado: un cambio en su plantilla puede recrear el Pod; con `Recreate` y PVC los datos sobreviven.

---

## Diagnóstico

### Comandos que hay que saber de memoria (o casi)

```bash
# ver el estado de todo
kubectl -n game-library get all
kubectl -n game-library get pods -o wide
kubectl -n game-library get svc,endpoints,pvc,ingress

# por qué un pod no arranca
kubectl -n game-library describe pod <nombre-del-pod>   # leer los Events del final
kubectl -n game-library logs <pod> --previous           # logs del intento anterior
kubectl -n game-library logs -f deploy/api

# entrar a un pod
kubectl -n game-library exec -it deploy/api -- sh
# adentro: probar la API local
wget -qO- http://localhost:3000/api/health/ready
# adentro de api: probar DNS/red contra la base
wget -qO- http://db:5432 || true      # no es HTTP, pero si resuelve/conecta no da "bad address"
nslookup db

# base de datos
kubectl -n game-library exec -it deploy/db -- psql -U game_library -d game_library

# eventos recientes del namespace (oro puro cuando algo falla)
kubectl -n game-library get events --sort-by=.lastTimestamp

# port-forward para probar sin Ingress
kubectl -n game-library port-forward svc/web 8080:80
kubectl -n game-library port-forward svc/api 3000:3000

# reiniciar / ver rollout
kubectl -n game-library rollout restart deployment/api
kubectl -n game-library rollout status deployment/api

# ayuda de campos (sin googlear)
kubectl explain deployment.spec.template.spec.containers.readinessProbe
```

### Estados de Pod y qué significan

| Estado | Qué está pasando | Dónde mirar |
|---|---|---|
| `ContainerCreating` | Creando el contenedor; normalmente pasajero. | `describe pod` (Events). |
| `Pending` | No se pudo asignar a un nodo o el PVC no está listo / faltan recursos. | `describe pod` → Events; `kubectl get pvc`. |
| `ImagePullBackOff` / `ErrImagePull` | No encuentra la imagen: nombre/tag mal, no está cargada en kind, o `imagePullPolicy` intenta bajarla de un registry. | Revisar tag en el Deployment; `kind load docker-image`; `describe pod`. |
| `CrashLoopBackOff` | El contenedor arranca y se cae. | `kubectl logs <pod> --previous` y logs actuales. |
| `CreateContainerConfigError` | Falta un ConfigMap/Secret o una clave referenciada. | `describe pod` (Events). |
| `Running` pero la app no responde | Readiness fallando, Service sin endpoints por selector, o Ingress mal ruteado. | `kubectl get endpoints`, `describe pod` (Readiness), logs de ingress-nginx, probar con `port-forward`. |

### Problemas típicos

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `curl http://localhost/api/entradas` da 404 (texto de nginx) | Ingress no está aplicado o la ruta no coincide. | `kubectl -n game-library describe ingress game-library`; ver `kubectl get ingressclass`; logs del controlador. |
| 502 Bad Gateway desde el Ingress | El Service no tiene endpoints (selector que no coincide) o el pod no está Ready. | `kubectl -n game-library get endpoints`; comparar labels; `describe pod`. |
| La API crashea con `ECONNREFUSED` | `DATABASE_URL` con host `localhost` en el Secret, o la base no está lista. | El host debe ser `db`. Verificar `rollout status deployment/db`. |
| La API crashea con `relation "entradas" does not exist` | No se corrió el Job de migración o falló. | `kubectl logs job/migrate`; borrar y re-aplicar el Job. |
| `CreateContainerConfigError` en `api` | Falta el Secret `db-credentials` o el ConfigMap `api-config`. | `kubectl -n game-library get secret,configmap`. |
| El PVC queda `Pending` | El clúster no tiene una StorageClass por defecto. | `kubectl get storageclass`; revisar la configuración del clúster (Docker Desktop/kind la traen). |
| Cambié el código y no pasa nada | No se reconstruyó la imagen o se reutilizó el mismo tag. | Reconstruir con tag nuevo + `kind load` si aplica + `kubectl apply`; o `rollout restart`. |
| El Job de migración no se puede re-aplicar | El Job ya existe y es inmutable. | `kubectl -n game-library delete job migrate` y aplicar de nuevo. |
| La base perdió datos al reiniciar | El Deployment no montaba el PVC o se borró el PVC. | Revisar `volumes`/`volumeMounts` y `kubectl get pvc`. |

### Limpiar

```bash
kubectl delete -f infra/k8s/ingress.yaml -f infra/k8s/web-service.yaml -f infra/k8s/web-deployment.yaml ... # uno por uno
# o todo de una (¡BORRA el PVC y los datos!):
kubectl delete namespace game-library
```

Para desarrollo, `kubectl delete namespace game-library` y volver a desplegar desde cero es la mejor forma de comprobar que los manifiestos están completos. **Pide confirmación antes de borrar un namespace con datos que te importen.**

---

## Después de esta fase (Fase 6, opcional)

Cuando el despliegue básico funcione, estas son las mejoras naturales — una por vez, no todas juntas:

- **Kustomize**: `base/` con los manifiestos y `overlays/local/` que cambia tags y réplicas. Evita duplicar YAML.
- **Imágenes en un registry** (GitHub Container Registry, Docker Hub) y `imagePullPolicy: Always` con tags inmutables (`sha-<commit>`).
- **CI/CD** (GitHub Actions): lint + tests + build de imágenes + push.
- **HPA** (HorizontalPodAutoscaler) sobre `api` (necesita `resources.requests` bien puestos y metrics-server).
- **NetworkPolicies** para limitar quién habla con quién.
- **cert-manager** para TLS en el Ingress.
- **`securityContext`** no-root y filesystem de solo lectura para los pods.
- **Secretos gestionados** (External Secrets / Sealed Secrets).
- **Observabilidad**: logs centralizados, métricas (Prometheus) y trazas.
- **Postgres gestionado** en un cloud real en lugar de un Pod con PVC.

---

## Definición de terminado de la Fase 5

- [ ] Hay un clúster local funcionando (`kubectl get nodes` → Ready) con ingress-nginx instalado.
- [ ] Namespace `game-library`, Secret `db-credentials` creado (no commiteado), PVC y `db` Running/Ready.
- [ ] Job `migrate` completado; sus logs muestran las migraciones aplicadas.
- [ ] `api` y `web` Running y Ready, con probes configuradas y `resources` definidos.
- [ ] `kubectl -n game-library get endpoints` muestra IPs para `db`, `api` y `web`.
- [ ] La app funciona completa por Ingress en `http://localhost` (o `localhost:8080` en kind) y también vía `port-forward`.
- [ ] `kubectl delete namespace game-library` + volver a desplegar todo desde cero funciona (documentado en el README).
- [ ] Se probó reconstruir la API con un tag nuevo y aplicar el cambio con `kubectl apply` + `rollout status`.
- [ ] El README de la raíz tiene la sección de Kubernetes con los comandos en orden.

## Autoevaluación (para explicar en voz alta)

1. ¿Qué hace un Deployment que no hace un contenedor suelto con `docker run`?
2. ¿Por qué la API es un Deployment con réplicas y Postgres es un Deployment de una réplica con PVC? ¿Cuándo usarías un StatefulSet?
3. ¿Qué pasa exactamente si el `selector` del Service no coincide con los labels de los Pods?
4. ¿Por qué `readiness` consulta la base y `liveness` no? ¿Qué pasaría si `liveness` también consultara la base?
5. ¿Qué diferencia hay entre ConfigMap, Secret y PVC?
6. ¿Por qué las migraciones son un Job y no un `initContainer` del Deployment de la API?
7. ¿Por qué en Kubernetes no hace falta el proxy `/api` de nginx dentro de `web`?
