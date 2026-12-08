# Sistema DECE — Unidad Educativa Julio Moreno Espinosa

Sistema web del Departamento de Consejería Estudiantil (DECE). Incluye:

- Usuarios y roles
- Fichas de estudiantes
- Atenciones
- Casos y seguimiento
- Derivaciones
- Agenda de citas
- Reportes en PDF y Excel

Maneja **información confidencial de menores de edad**. Toda la seguridad de acceso está en la base de datos (Row Level Security de Supabase).

## Tecnologías

| Capa | Tecnología |
|---|---|
| Aplicación | Next.js 16 (App Router), React 19, TypeScript |
| Estilos | Tailwind CSS v4 |
| Base de datos y autenticación | Supabase (PostgreSQL + Auth + RLS) |
| Migraciones | Supabase CLI (`supabase/migrations/`) |
| Pruebas | Vitest |
| Calidad | ESLint (`eslint-config-next`), TypeScript estricto |
| CI/CD | GitHub Actions |
| Hosting | Vercel |
| Node.js | 24 (mínimo 20.9) |

## Desarrollo local

1. Instale las dependencias:

   ```bash
   npm ci
   ```

2. Copie `.env.example` a `.env.local` y complete los valores. Los encuentra en Supabase, en **Project Settings → API Keys**.

   > `.env.local` **nunca** se sube al repositorio, porque está excluido en `.gitignore`.

3. Levante el servidor:

   ```bash
   npm run dev
   ```

### Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run lint` | Revisión de calidad con ESLint |
| `npm run typecheck` | Genera los tipos de rutas y verifica TypeScript |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run build` | Compilación de producción |
| `npm run ci` | Ejecuta todo lo anterior, igual que GitHub Actions |
| `npm run db:revisar` | Muestra qué migraciones se aplicarían (sin aplicar nada) |
| `npm run db:subir` | Aplica las migraciones a Supabase |

## Pipeline CI/CD

```
push / Pull Request
        │
        ▼
┌─────────────────── CI (.github/workflows/ci.yml) ───────────────────┐
│ npm ci → auditoría → ESLint → TypeScript → Vitest → next build      │
│ Reporte de pruebas: resumen en la ejecución + artefacto junit.xml   │
└─────────────────────────────────────────────────────────────────────┘
        │ solo si TODO pasó y el push fue a main
        ▼
┌─────────────────── CD (.github/workflows/cd.yml) ───────────────────┐
│ (aprobación opcional del entorno "production")                       │
│ vercel pull → vercel build --prod → vercel deploy --prebuilt --prod │
└─────────────────────────────────────────────────────────────────────┘
```

### CI: integración continua

Se ejecuta en cada push a cualquier rama, en cada Pull Request (al crearlo o actualizarlo) y manualmente desde la pestaña **Actions**.

| Paso | Falla si… |
|---|---|
| `npm ci` | `package-lock.json` no coincide con `package.json` |
| Auditoría (`npm audit`) | hay vulnerabilidades **críticas** en dependencias de producción (las demás se muestran como aviso) |
| ESLint | hay errores de calidad o sintaxis |
| TypeScript | hay errores de tipos |
| Vitest | falla alguna prueba |
| `next build` | la aplicación no compila |

Detalles:

- **No necesita secrets.** La compilación usa valores ficticios de Supabase, porque no se conecta a la base de datos al compilar.
- **Reportes:** cada ejecución muestra un resumen con el número de pruebas, y el archivo `junit.xml` queda descargable 14 días como artefacto `reporte-pruebas`. Las pruebas fallidas aparecen marcadas en el código del Pull Request.

### CD: despliegue continuo

- **Cuándo despliega:** solo cuando el CI terminó **con éxito** sobre un **push a `main`**. Si una prueba falla, no hay despliegue.
- **Qué publica:** exactamente el commit que pasó el CI.
- **Despliegue único:** `vercel.json` desactiva el despliegue automático que Vercel hace por su cuenta en `main`, así solo despliega GitHub Actions. Las otras ramas siguen generando vistas previas en Vercel.
- **Sin secrets:** si faltan los secrets de Vercel, el workflow avisa y no despliega. No falla ni publica nada.
- **Claves de Supabase:** las claves reales no están en GitHub. `vercel pull` las trae del proyecto de Vercel durante el despliegue.

### Secrets necesarios

Configúrelos en GitHub, en **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Dónde se obtiene |
|---|---|
| `VERCEL_TOKEN` | vercel.com → **Account Settings → Tokens → Create**. Use un nombre como "GitHub Actions DECE" y una fecha de vencimiento. |
| `VERCEL_ORG_ID` | Archivo `.vercel/project.json` (campo `orgId`) tras ejecutar `npx vercel link`, o Vercel → **Team/Account Settings → General → ID** |
| `VERCEL_PROJECT_ID` | Archivo `.vercel/project.json` (campo `projectId`), o Vercel → proyecto → **Settings → General → Project ID** |

Las variables de la aplicación se configuran **en Vercel**, no en GitHub, en **Project → Settings → Environment Variables**, entorno Production:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`: solo servidor, nunca con prefijo `NEXT_PUBLIC_`.

### Activar el pipeline (una sola vez)

1. Suba los archivos del pipeline a `main` con `git push`. El CI empieza a correr solo.
2. Cree los 3 secrets de Vercel de la tabla anterior.
3. **Recomendado:** en GitHub, en **Settings → Environments → New environment**, cree `production` y active **Required reviewers**. Así cada despliegue espera su aprobación con un clic.
4. **Recomendado:** en **Settings → Branches → Add rule** para `main`, active **Require status checks to pass** y elija el check **Lint, tipos, pruebas y build**. Así no se puede integrar código que no pasa el CI.

### Procedimiento de despliegue

1. Trabaje en una rama, por ejemplo `git switch -c mejora-reportes`.
2. Suba la rama y abra un Pull Request hacia `main`. El CI lo valida.
3. Cuando el CI esté en verde, haga merge del Pull Request.
4. El CI vuelve a correr sobre `main` y, si pasa, el CD despliega a producción. Si configuró aprobación, primero apruebe en **Actions → CD → Review deployments**.
5. La URL publicada aparece en el resumen de la ejecución del CD.

**Volver a una versión anterior:** en Vercel, abra **Deployments**, elija un despliegue anterior y use **Promote to Production**.

### Migraciones de base de datos

Las migraciones **no** se aplican automáticamente, porque cambian datos reales de estudiantes. Antes de desplegar código que dependa de una migración:

```bash
npm run db:revisar   # revisar qué se aplicaría
npm run db:subir     # aplicar
```

## Seguridad

- No hay contraseñas ni claves en el código. `.env*` está excluido de Git; solo se versiona `.env.example`, sin valores.
- Los workflows usan **permisos mínimos** (`contents: read`) y no guardan las credenciales de Git en el runner.
- El CD solo despliega código del propio repositorio, nunca de forks, y solo si el CI pasó.
- La clave secreta de Supabase solo existe en Vercel y solo se usa en el servidor.
