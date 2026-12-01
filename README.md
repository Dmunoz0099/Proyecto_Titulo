# Plataforma de Apoyo al Cuidado de Adultos Mayores (CuidaMayor)

Plataforma web fullstack para apoyar el cuidado de adultos mayores con deterioro
cognitivo. Permite gestionar **medicamentos y tomas**, la **agenda diaria**,
**alertas SOS** ("Necesito ayuda"), **juegos de estimulación cognitiva** con
seguimiento del progreso, y **recordatorios** para el paciente.

Proyecto de título. Pensado con foco en **accesibilidad** para personas mayores
(tipografía grande, alto contraste, botones grandes y navegación simple).

> 📖 La explicación detallada del código y su funcionamiento está en
> [`explicación.md`](./explicación.md).

---

## 🧱 Stack tecnológico

| Capa            | Tecnología                                  |
| --------------- | ------------------------------------------- |
| Frontend        | React + Vite, React Router, Axios           |
| Backend         | Node.js + Express (ES Modules)              |
| Base de datos   | Supabase (PostgreSQL)                       |
| ORM             | Prisma                                       |
| Autenticación   | JWT + bcryptjs                              |
| Validación      | Zod                                          |
| Gestor paquetes | **pnpm**                                     |

---

## 👥 Roles de la plataforma

Cada rol tiene **acciones propias**, no solo más o menos permisos:

| Rol          | Qué puede hacer |
| ------------ | --------------- |
| **PACIENTE** | Vista simple y accesible. Botón **SOS "Necesito ayuda"** (exclusivo), campana de recordatorios, marcar sus tomas, jugar (Memorice y Sopa de letras). |
| **FAMILIAR** | **Administra** el cuidado: crea al adulto mayor, crea las cuentas del **paciente** (usuario + PIN) y de la **persona cuidadora**, comparte el código y desvincula miembros. Gestiona medicamentos, agenda y calendario (junto con el cuidador). Ve y atiende alertas SOS y el progreso. No juega. |
| **CUIDADOR** | **Opera** el día a día: gestiona medicamentos, agenda y calendario, marca las tomas, ve y atiende alertas SOS, juega con el paciente y ve el seguimiento. Se une con el código de la familia (o entra con la cuenta que le creó el familiar). Ve la red de apoyo en solo lectura. |

El inicio de sesión es por **nombre de usuario** (no email), pensado para adultos
mayores que pueden no tener o no recordar un correo. El email es opcional.

El flujo parte por el **FAMILIAR**: se registra, crea al adulto mayor y obtiene un
**código de invitación**. La **persona cuidadora** tiene dos caminos: el familiar le
crea la cuenta desde el módulo "Familia" (y entra directo, ya vinculada), o ella se
registra y se une tecleando el código. El **PACIENTE** (adulto mayor) **no se registra
solo**: su cuenta la crea el familiar, con un usuario y un **PIN de 4 números** y
**sin correo**. La razón de fondo: la cuidadora puede cambiar (renuncias, turnos),
la familia no, así que la administración queda en la familia. Por eso el **código de
invitación lo ve y lo controla solo el familiar**: puede renovarlo cuando quiera y se
renueva solo al desvincular a alguien, para que quien salió no pueda volver a entrar.

---

## ✨ Funcionalidades

- **Autenticación completa**: registro, login y perfil con JWT; rutas protegidas por
  rol tanto en el backend como en el frontend. El registro público solo acepta
  **cuidador** y **familiar** (el backend rechaza `PACIENTE` aunque se llame directo a
  la API). El vínculo con el adulto mayor se confirma contra la BD y se recuerda 30
  segundos en memoria: casi no suma viajes de red y, si el familiar desvincula a
  alguien, su sesión abierta deja de servir (antes el `adultoMayorId` del token
  seguía valiendo hasta que vencía).
- **Vinculación cuenta↔adulto mayor por código de invitación**: tras registrarse, el
  familiar/cuidador pasa por `/vincular`. El **familiar** crea al adulto mayor y recibe
  un código corto (`CM-XXXXX`); la persona cuidadora (u otro familiar) se une al mismo
  adulto mayor con ese código (sin duplicar datos). El paciente no puede usar el
  código. Al vincular se re-emite el JWT ya con el vínculo.
- **Cuentas creadas por el familiar**: desde el módulo **"Familia"**, el familiar crea
  la cuenta del **paciente** (usuario + PIN, sin correo) y la de la **persona
  cuidadora** (usuario + contraseña). Ambas quedan ligadas al mismo adulto mayor y
  entran directo a su inicio.
- **Login accesible para el adulto mayor**: (1) **tarjetas de usuario** — el
  dispositivo recuerda quiénes ya entraron y los muestra como tarjetas grandes con
  avatar y nombre; se toca la propia y no se teclea el usuario; (2) **PIN numérico** —
  el paciente entra con un **PIN de 4 números** en un teclado grande (sin escribir
  texto); el familiar lo crea y lo puede cambiar desde el módulo "Familia";
  (3) **"Mantener sesión iniciada"** (activada por defecto) que emite un token de
  larga duración (30 días), para no volver a iniciar sesión cada día en el
  dispositivo de casa.
- **Inicio diferenciado por rol**: el paciente ve su botón SOS y módulos simples;
  cuidador/familiar ven el panel de alertas y la gestión. Incluye un "vistazo de
  hoy" con la próxima toma, la siguiente actividad y el próximo evento del calendario.
- **Medicamentos**: CRUD (cuidador y familiar), registro de tomas (cuidador o
  paciente) con historial de quién y cuándo, y borrado lógico para no perder el historial.
- **Agenda diaria**: rutina del día ordenada por hora, con iconos; la gestionan el
  cuidador y el familiar. Catálogo de **22 iconos agrupados por categoría** (rutina, salud, social,
  salidas) para identificar mejor cada actividad.
- **Calendario a largo plazo**: eventos con fecha concreta (horas médicas, centro de
  madres, paseos del barrio, cumpleaños, trámites...). El cuidador y el familiar los
  gestionan en una grilla mensual; el paciente ve una lista de "Próximas actividades".
  Complementa a la agenda (que es la rutina diaria, sin fecha).
- **Alertas SOS**: el paciente pide ayuda con un botón grande; el cuidador/familiar
  las ven (pendientes primero) y las marcan como atendidas.
- **Familia (red de apoyo)**: módulo `/familia` con distinto alcance por rol, porque
  la familia es el rol **estable** (el cuidador puede renunciar o faltar).
  - **Familiar (administra)**: ve la red de apoyo, **crea/gestiona la cuenta del
    adulto mayor** (usuario + PIN), **crea la cuenta de la persona cuidadora**, comparte
    el **código de invitación** (botón copiar), puede **generar un código nuevo** (el
    anterior deja de servir) y puede **desvincular** ("Quitar", con confirmación) a
    cualquiera de la red menos a sí mismo y al paciente. Al desvincular, el código se
    renueva solo.
  - **Cuidador (solo lectura)**: ve los datos del adulto mayor y con quién está
    conectado, sin acciones de gestión y **sin el código de invitación**.
- **Juegos** (dos, con selección previa): **Memorice** (parejas de emojis por temas
  —frutas, autos, objetos, variado— y 3 niveles, sin presión de tiempo; la victoria
  solo se declara cuando la última carta está dada vuelta) y **Sopa de letras**
  (tablero 7×7 en fácil y 10×10 en normal/difícil, con palabras cortas en español por
  tema —animales, frutas, casa, variado—; se marca cada palabra letra por letra o
  tocando su primera y última letra; el tablero va arriba y las opciones de dificultad
  y tema al final, para no tener que deslizar hasta el juego). Cada partida se
  guarda como sesión (con su `tipoJuego`) y alimenta la pantalla de **Seguimiento**,
  que permite **filtrar por juego** (progreso partida a partida).
- **Campana de recordatorios** (paciente): avisa de tomas olvidadas (hora pasada sin
  registro) y actividades recientes; permite resolver la toma o avisar al cuidador.
  Además muestra un aviso informativo de los **próximos eventos del calendario** (hoy
  y mañana).
- **Centro de notificaciones** (cuidador y familiar): campana en la barra superior
  con las alertas SOS pendientes del adulto mayor; se atienden desde cualquier
  pantalla, sin volver al inicio.
- **Navegación instantánea**: una caché en memoria del cliente (`api/cache.js`,
  *stale-while-revalidate*) reutiliza los datos ya traídos, así al ir y volver entre
  pantallas no se ve "Cargando…" de nuevo; el refresco ocurre por detrás y los
  cambios (marcar una toma, crear un evento) se reflejan al instante en todas las
  vistas que comparten esos datos.

---

## 📁 Estructura del monorepo

```
Proyecto_Titulo/
├── explicación.md           # Explicación detallada del código y su funcionamiento
├── client/                  # Frontend (React + Vite) — puerto 8099
│   └── src/
│       ├── api/             # Capa Axios (única que habla con el backend)
│       ├── components/
│       │   ├── ui/          # Componentes reutilizables (Icon, Logo)
│       │   └── layout/      # AppBar (barra superior + campana)
│       ├── features/        # agenda, calendario, alertas, juegos, medicamentos, recordatorios, vinculacion
│       ├── context/         # AuthContext (sesión global)
│       ├── hooks/           # useAuth
│       ├── pages/           # Login, Registro, Vincular, Inicio, Familia
│       ├── routes/          # AppRoutes + RutaProtegida + ScrollToTop
│       ├── styles/          # Paleta (variables CSS) y estilos CuidaMayor
│       └── utils/           # Utilidades del frontend
│
└── server/                  # Backend (Express + Prisma) — puerto 4000
    ├── prisma/
    │   ├── schema.prisma         # Modelo de datos de Prisma
    │   ├── supabase_schema.sql   # DDL para ejecutar en Supabase
    │   └── seed.js               # Datos de prueba (idempotente)
    └── src/
        ├── config/          # config.js (env) y prisma.js (cliente singleton)
        ├── controllers/     # Reciben req/res y llaman a servicios
        ├── services/        # Lógica de negocio + acceso a datos (Prisma)
        ├── routes/          # Endpoints (auth, vinculacion, medicamentos, agenda, calendario, alertas, juegos)
        ├── middlewares/     # autenticar (JWT), autorizar (rol), validar (Zod), errores
        ├── validators/      # Esquemas Zod por módulo
        ├── utils/           # crearError, jwt
        ├── app.js           # Configura Express (CORS, JSON, /api/health)
        └── server.js        # Levanta el servidor y conecta a la BD
```

---

## 🔌 API (resumen)

Todos los endpoints bajo `/api`. 🔒 = requiere token JWT; entre paréntesis, roles
permitidos.

| Método | Ruta | Descripción |
| ------ | ---- | ----------- |
| GET    | `/health` | Health check |
| POST   | `/auth/registro` | Crear cuenta (solo rol CUIDADOR o FAMILIAR) |
| POST   | `/auth/login` | Iniciar sesión |
| GET    | `/auth/perfil` | 🔒 Perfil del usuario autenticado |
| GET    | `/vinculacion/estado` | 🔒 ¿Cuenta vinculada? (el código solo le llega al familiar) |
| GET    | `/vinculacion/red` | 🔒 Red de apoyo: adulto mayor, personas conectadas y código (este último solo al familiar) |
| POST   | `/vinculacion/paciente` | 🔒 (FAMILIAR) Crear al adulto mayor y obtener código |
| POST   | `/vinculacion/unir` | 🔒 (CUIDADOR, FAMILIAR) Unirse a un adulto mayor con el código |
| POST   | `/vinculacion/codigo` | 🔒 (FAMILIAR) Generar un código nuevo (el anterior deja de servir) |
| POST   | `/vinculacion/cuenta-paciente` | 🔒 (FAMILIAR) Crear la cuenta del paciente (usuario + PIN de 4 números) |
| POST   | `/vinculacion/pin-paciente` | 🔒 (FAMILIAR) Cambiar el PIN del paciente |
| POST   | `/vinculacion/cuenta-cuidador` | 🔒 (FAMILIAR) Crear la cuenta de la persona cuidadora (ya vinculada) |
| DELETE | `/vinculacion/miembro/:id` | 🔒 (FAMILIAR) Desvincular a alguien de la red (no al paciente ni a sí mismo); renueva el código |
| GET    | `/medicamentos` | 🔒 Medicamentos activos |
| POST   | `/medicamentos` | 🔒 (CUIDADOR, FAMILIAR) Crear |
| PUT    | `/medicamentos/:id` | 🔒 (CUIDADOR, FAMILIAR) Actualizar |
| DELETE | `/medicamentos/:id` | 🔒 (CUIDADOR, FAMILIAR) Borrado lógico |
| POST   | `/medicamentos/:id/tomas` | 🔒 Registrar toma |
| GET    | `/medicamentos/:id/tomas` | 🔒 Historial de un medicamento |
| GET    | `/medicamentos/tomas` | 🔒 Todas las tomas del adulto mayor |
| GET    | `/agenda` | 🔒 Eventos del día (por hora) |
| POST   | `/agenda` | 🔒 (CUIDADOR, FAMILIAR) Crear evento |
| PUT    | `/agenda/:id` | 🔒 (CUIDADOR, FAMILIAR) Actualizar evento |
| DELETE | `/agenda/:id` | 🔒 (CUIDADOR, FAMILIAR) Eliminar evento |
| GET    | `/calendario` | 🔒 Eventos del calendario (por fecha) |
| POST   | `/calendario` | 🔒 (CUIDADOR, FAMILIAR) Crear evento de calendario |
| PUT    | `/calendario/:id` | 🔒 (CUIDADOR, FAMILIAR) Actualizar evento de calendario |
| DELETE | `/calendario/:id` | 🔒 (CUIDADOR, FAMILIAR) Eliminar evento de calendario |
| POST   | `/alertas` | 🔒 (PACIENTE) Crear alerta SOS |
| GET    | `/alertas` | 🔒 (CUIDADOR, FAMILIAR) Listar alertas |
| POST   | `/alertas/:id/atender` | 🔒 (CUIDADOR, FAMILIAR) Atender alerta |
| POST   | `/juegos/sesiones` | 🔒 (PACIENTE, CUIDADOR) Guardar partida (con `tipoJuego`) |
| GET    | `/juegos/sesiones` | 🔒 Historial de partidas; filtro opcional `?tipoJuego=` |

---

## ✅ Requisitos previos

- **Node.js** 18 o superior.
- **pnpm** instalado globalmente. Si no lo tienes:
  ```bash
  npm install -g pnpm
  ```
- Una cuenta gratuita en **[Supabase](https://supabase.com)**.

---

## 🗄️ 1) Crear el proyecto en Supabase y obtener la `DATABASE_URL`

1. Entra a [supabase.com](https://supabase.com) e inicia sesión.
2. Pulsa **"New project"**, elige un nombre, una **contraseña de base de datos**
   (guárdala) y una región cercana.
3. Espera a que el proyecto termine de aprovisionarse (1–2 minutos).
4. Ve a **Project Settings → Database → Connection string** y selecciona la pestaña
   **"URI"** (o **"Connection pooling"**). Allí encontrarás:
   - **Connection pooling** (puerto **6543**) → la usaremos como `DATABASE_URL`
     (añadiendo `?pgbouncer=true`). Es la conexión de la app.
   - **Direct connection** (puerto **5432**) → la usaremos como `DIRECT_URL`
     (necesaria para las migraciones de Prisma).
5. Copia esas cadenas y reemplaza `[PASSWORD]` por tu contraseña real.

> Las cadenas tienen este aspecto:
> ```
> postgresql://postgres.[PROJECT-REF]:[PASSWORD]@[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true
> postgresql://postgres.[PROJECT-REF]:[PASSWORD]@[REGION].pooler.supabase.com:5432/postgres
> ```

### Configurar variables de entorno del backend

```bash
# Dentro de la carpeta server/
cp .env.example .env       # En Windows PowerShell: copy .env.example .env
```

Edita `server/.env` y pega tus `DATABASE_URL` y `DIRECT_URL` reales. Define también
un `JWT_SECRET` largo y aleatorio.

### Configurar variables de entorno del frontend

```bash
# Dentro de la carpeta client/
cp .env.example .env       # En Windows PowerShell: copy .env.example .env
```

---

## 🏗️ 2) Crear las tablas en la base de datos

Tienes **dos opciones equivalentes** (elige una):

### Opción A — Ejecutar el SQL en Supabase

1. En el panel de Supabase ve a **SQL Editor → New query**.
2. Abre el archivo `server/prisma/supabase_schema.sql`, copia todo su contenido y
   pégalo en el editor.
3. Pulsa **"Run"**. Esto crea los enums, las tablas, las claves foráneas y los índices.
4. Para que Prisma reconozca esas tablas ya creadas, genera el cliente:
   ```bash
   cd server
   pnpm prisma:generate
   ```

### Opción B — Usar migraciones de Prisma

```bash
cd server
pnpm prisma migrate dev --name init
```

Esto lee `schema.prisma`, crea las tablas en Supabase y genera el cliente.

> Nota: ambas opciones producen las mismas tablas y relaciones. El SQL define un
> `DEFAULT gen_random_uuid()` a nivel de base de datos; Prisma, en cambio, genera el
> UUID desde la aplicación. Ambos enfoques funcionan correctamente.

---

## 🚀 3) Instalar dependencias y levantar el proyecto

El proyecto es un **workspace de pnpm**: `client` y `server` se instalan juntos con
un solo comando desde la raíz.

```bash
# En la raíz del proyecto
pnpm install        # instala las dependencias de client y server de una vez
```

### Levantar todo de una vez (recomendado)

```bash
# En la raíz del proyecto
pnpm dev            # arranca server (nodemon) y client (Vite) en paralelo
```

Deberías ver en consola:
```
✅ Conexión establecida con la base de datos (Supabase/PostgreSQL)
🚀 Servidor escuchando en http://localhost:4000
```

### Levantar por separado (dos terminales)

Si prefieres logs separados:

```bash
pnpm dev:server     # solo el backend (nodemon), en una terminal
pnpm dev:client     # solo el frontend (Vite), en otra terminal
```

> El frontend usa el **proxy de Vite**: las peticiones a `/api` se reenvían
> automáticamente a `http://localhost:4000` (sin problemas de CORS en desarrollo).

> El frontend usa el **proxy de Vite**: las peticiones a `/api` se reenvían
> automáticamente a `http://localhost:4000` (sin problemas de CORS en desarrollo).

### Datos de prueba (seed)

```bash
# En la raíz
pnpm seed           # equivale a: pnpm -C server seed
```

Crea un adulto mayor (Luis Zapata, con código de invitación `CM-DEMO1`) con
medicamentos y agenda, y estos usuarios ya vinculados a él (contraseña `123456`
para todos):

| Usuario  | Rol      |
| -------- | -------- |
| `luis`   | PACIENTE |
| `milena` | CUIDADOR |
| `diego`  | FAMILIAR |

> El seed es idempotente: **borra todos los datos existentes** y los vuelve a crear.

> Para probar la **vinculación desde cero** (usuarios reales): regístrate como
> FAMILIAR → la app te lleva a `/vincular`, creas al adulto mayor y recibes un
> código. Desde el módulo **"Familia"** creas la **cuenta del paciente** (usuario +
> PIN) y la de la **persona cuidadora**; o bien, una cuenta nueva de CUIDADOR se une
> con el código. (El rol PACIENTE no aparece en el registro público: lo crea el familiar.)

---

## 🔍 4) Verificar que todo funciona

### Verificar el backend (`/api/health`)

- En el navegador abre: <http://localhost:4000/api/health>
- O por terminal:
  ```bash
  curl http://localhost:4000/api/health
  ```
- Respuesta esperada:
  ```json
  {
    "estado": "ok",
    "mensaje": "El servidor está funcionando correctamente",
    "entorno": "development",
    "timestamp": "2026-06-11T12:00:00.000Z"
  }
  ```

### Verificar el frontend

- Abre <http://localhost:8099>.
- Inicia sesión con uno de los usuarios del seed (p. ej. `milena` / `123456`) y
  deberías ver la página de inicio según el rol.

### Pruebas de caja negra (los 52 casos del informe)

`server/pruebas/casos_prueba.mjs` recorre los casos CP-01 a CP-52 contra la API y
compara el código y el mensaje de cada respuesta con lo esperado. Crea datos de
prueba, así que **solo corre contra una API local** apuntando a una base de prueba
(nunca a Supabase de producción). Con una PostgreSQL en memoria (PGlite), cada paso en
su propia terminal, desde `server/`:

```powershell
# 1) base de prueba en memoria, en el puerto 5433
npx -y -p @electric-sql/pglite -p @electric-sql/pglite-socket pglite-server --port 5433 --max-connections 20
```

```powershell
# 2) tablas + backend apuntando a esa base
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable&pgbouncer=true&connection_limit=1"
$env:DIRECT_URL = $env:DATABASE_URL; $env:JWT_SECRET = "prueba_local"; $env:PORT = "4000"
pnpm prisma db push --skip-generate; node src/server.js
```

```powershell
# 3) en otra terminal (desde server/), con las mismas variables
$env:DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable&pgbouncer=true&connection_limit=1"
$env:JWT_SECRET = "prueba_local"
pnpm pruebas
```

Imprime `OK`/`FALLA` por caso, deja el detalle en `server/pruebas/resultados.json` y
termina con `52 casos ejecutados; fallas: ninguna`. El `pgbouncer=true` es necesario
con PGlite para que Prisma no choque con sus *prepared statements*.

---

## 📜 Scripts disponibles

### Backend (`server/`)
| Comando               | Descripción                                  |
| --------------------- | -------------------------------------------- |
| `pnpm dev`            | Servidor en modo desarrollo (nodemon).       |
| `pnpm start`          | Servidor en modo producción.                 |
| `pnpm seed`           | Pobla la BD con datos de prueba.             |
| `pnpm pruebas`        | Corre los 52 casos de caja negra (API local).|
| `pnpm prisma:generate`| Genera el cliente de Prisma.                 |
| `pnpm prisma:migrate` | Crea/aplica migraciones.                     |

### Frontend (`client/`)
| Comando         | Descripción                          |
| --------------- | ------------------------------------ |
| `pnpm dev`      | Servidor de desarrollo (Vite).       |
| `pnpm build`    | Compila para producción.             |
| `pnpm preview`  | Previsualiza el build de producción. |
