# Frontend Next.js

Cliente web construido con Next.js, TypeScript, Tailwind CSS y App Router. Consume directamente la API FastAPI mediante `fetch`.

## Instalación

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\frontend
pnpm install
Copy-Item .env.example .env.local
```

## Variable de entorno

```text
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## Ejecución

```powershell
pnpm dev
```

Abrir:

```text
http://localhost:3000
```

## Scripts

| Comando | Uso |
|---|---|
| `pnpm dev` | Ejecuta el frontend en desarrollo |
| `pnpm build` | Compila la aplicación |
| `pnpm start` | Ejecuta la versión compilada |
| `pnpm lint` | Revisa el código con ESLint |

## Funcionamiento

La página principal se encuentra en `app/page.tsx`. Usa `"use client"` porque maneja estado, eventos del formulario y llamadas `fetch` desde el navegador.

Al cargar la página:

1. Consulta `/health`.
2. Muestra el estado del backend.
3. Consulta `/api/files`.
4. Muestra los archivos disponibles.

Al subir un archivo:

1. Crea un `FormData`.
2. Agrega el archivo con la clave `file`.
3. Envía la petición a `/api/files/upload`.
4. Muestra éxito o error.
5. Actualiza la lista.

