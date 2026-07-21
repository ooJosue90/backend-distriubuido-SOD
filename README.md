# Sistema Cliente-Servidor para Transferencia de Archivos

## 1. Descripción general

Este proyecto demuestra una arquitectura cliente-servidor sencilla, pensada para una actividad académica de sistemas distribuidos. La aplicación permite subir, listar y descargar archivos desde una interfaz web, mientras el backend valida las solicitudes y almacena los archivos en una carpeta local.

La idea central es fácil de explicar: el navegador actúa como cliente, Next.js presenta la interfaz, FastAPI recibe las peticiones HTTP y la carpeta `uploads` funciona como almacenamiento local sin base de datos.

## 2. Objetivo

Construir una aplicación local que permita:

- Seleccionar y subir archivos al servidor.
- Consultar los archivos almacenados.
- Descargar archivos desde la API.
- Mostrar mensajes claros de éxito o error.
- Medir rendimiento con Locust.
- Simular latencia y errores controlados para explicar el comportamiento del sistema.

## 3. Arquitectura

```text
Frontend Next.js + TypeScript + Tailwind
                 |
                 | HTTP / API REST
                 v
           Backend FastAPI
                 |
                 v
           Carpeta uploads
```

El frontend y el backend se ejecutan por separado:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- Documentación Swagger: `http://localhost:8000/docs`
- Locust: `http://localhost:8089`

## 4. Tecnologías utilizadas

Backend:

- Python
- FastAPI
- Uvicorn
- python-multipart
- pathlib
- asyncio

Frontend:

- Node.js
- Next.js
- TypeScript
- Tailwind CSS
- App Router
- pnpm

Pruebas:

- Locust

## 5. Estructura del proyecto

```text
cliente-servidor/
├── backend/
│   ├── main.py
│   ├── locustfile.py
│   ├── requirements.txt
│   ├── uploads/
│   │   └── .gitkeep
│   └── README.md
├── frontend/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── public/
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── postcss.config.mjs
│   ├── eslint.config.mjs
│   ├── .env.example
│   └── README.md
├── .gitignore
└── README.md
```

## 6. Instalación del backend

Desde PowerShell:

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## 7. Ejecución del backend

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\backend
.\venv\Scripts\Activate.ps1
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Para comprobar que funciona:

```text
http://localhost:8000/health
```

## 8. Instalación del frontend

En otra terminal:

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\frontend
pnpm install
Copy-Item .env.example .env.local
```

El archivo `.env.example` contiene:

```text
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## 9. Ejecución del frontend

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\frontend
pnpm dev
```

Abrir:

```text
http://localhost:3000
```

## 10. Pruebas manuales recomendadas

1. Abrir el frontend en `http://localhost:3000`.
2. Confirmar que aparezca el estado `Backend conectado`.
3. Subir un archivo permitido: `.txt`, `.pdf`, `.png`, `.jpg` o `.jpeg`.
4. Verificar que el archivo aparezca en la tabla.
5. Descargar el archivo.
6. Intentar subir un `.exe` para observar el error HTTP 400.
7. Consultar `http://localhost:8000/api/simulated-error` para observar el error HTTP 503.

## 11. Endpoints principales

| Método | Ruta | Función |
|---|---|---|
| GET | `/health` | Verifica que el backend esté activo |
| GET | `/api/files` | Lista los archivos almacenados |
| POST | `/api/files/upload` | Sube un archivo usando multipart/form-data |
| GET | `/api/files/{filename}/download` | Descarga un archivo |
| GET | `/api/simulated-error` | Devuelve un error controlado HTTP 503 |

## 12. Explicación breve del backend

El archivo `backend/main.py` contiene toda la API. Se usa una estructura directa para que sea fácil de presentar:

- `UPLOAD_DIR` define la carpeta donde se guardan los archivos.
- `ALLOWED_EXTENSIONS` limita los formatos permitidos.
- `MAX_FILE_SIZE` define el límite de 10 MB.
- `SIMULATE_DELAY` activa una espera artificial de 2 segundos en `/api/files`.
- `obtener_nombre_seguro()` valida nombre, extensión y caracteres permitidos.
- `validar_ruta_en_uploads()` evita que un archivo se guarde fuera de `uploads`.
- `crear_nombre_disponible()` evita sobrescribir archivos existentes.

La subida lee el archivo por bloques. Esto es importante porque el servidor no confía en el tamaño enviado por el cliente: va sumando los bytes recibidos y corta la operación si el archivo supera el límite.

## 13. Explicación breve del frontend

El archivo `frontend/app/page.tsx` es un componente cliente porque usa estado, eventos y `fetch`.

La pantalla realiza estas acciones:

- Al cargar, consulta `/health` para saber si el backend está disponible.
- Luego consulta `/api/files` para mostrar la tabla de archivos.
- Al subir un archivo, crea un `FormData` y lo envía a `/api/files/upload`.
- Al descargar, navega directamente al enlace de descarga del backend.
- Si FastAPI responde con error, muestra un mensaje simple usando `detail` o `message`.

No se usan Server Actions ni rutas API en Next.js. El cliente consume directamente la API REST de FastAPI.

## 14. Pruebas con Locust

Primero debe estar corriendo FastAPI en `http://localhost:8000`.

Luego, en otra terminal, ejecutar Locust con selector de clases:

```powershell
(venv) PS C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\backend> locust -f locustfile.py `
>>   --host=http://localhost:8000 `
>>   --class-picker
```

Después abrir:

```text
http://localhost:8089
```

El parámetro `--class-picker` permite elegir desde la interfaz qué escenario se quiere ejecutar.

## 15. Escenarios disponibles en Locust

| Clase | Qué prueba | Resultado esperado |
|---|---|---|
| `UsuarioConsultaArchivos` | Consulta `/health` y `/api/files` | Respuestas HTTP 200 |
| `UsuarioErrorSimulado` | Consulta `/api/simulated-error` | Error HTTP 503 controlado |
| `UsuarioFormatoInvalido` | Sube `archivo_prueba.exe` | Error HTTP 400 |
| `UsuarioArchivoGrande` | Sube `archivo_grande.pdf` mayor a 10 MB | Error HTTP 413 |

Los errores 400, 413 y 503 aparecen como `Failures` en Locust. En este proyecto eso es correcto, porque son fallos provocados para demostrar que el servidor responde de manera controlada.

## 16. Cómo probar cada escenario de Locust

### Carga normal con latencia

Seleccionar:

```text
UsuarioConsultaArchivos
```

Valores sugeridos:

```text
Number of users: 20
Ramp up: 2
Run time: 1m
```

Como `SIMULATE_DELAY = True`, la ruta `/api/files` debe mostrar tiempos cercanos o superiores a 2000 ms.

### Error HTTP 503

Seleccionar:

```text
UsuarioErrorSimulado
```

Valores sugeridos:

```text
Number of users: 5
Ramp up: 1
Run time: 30s
```

Este escenario llama a `/api/simulated-error`, que siempre devuelve HTTP 503.

### Error HTTP 400 por formato inválido

Seleccionar:

```text
UsuarioFormatoInvalido
```

Valores sugeridos:

```text
Number of users: 5
Ramp up: 1
Run time: 30s
```

Locust intenta subir un archivo `.exe`. El backend lo rechaza porque solo permite `.txt`, `.pdf`, `.png`, `.jpg` y `.jpeg`.

### Error HTTP 413 por archivo grande

Seleccionar:

```text
UsuarioArchivoGrande
```

Valores sugeridos:

```text
Number of users: 2
Ramp up: 1
Run time: 30s
```

Locust intenta subir un PDF de más de 10 MB. El backend corta la subida, elimina cualquier archivo parcial y responde HTTP 413.

## 17. Configuración de cargas

| Escenario | Usuarios | Spawn rate | Duración |
|---|---:|---:|---:|
| Carga baja | 5 | 1 | 1 minuto |
| Carga media | 20 | 2 | 1 minuto |
| Carga alta | 50 | 5 | 1 minuto |
| Latencia simulada | 20 | 2 | 1 minuto |

## 18. Métricas de Locust

- `Requests`: total de solicitudes enviadas.
- `Failures`: solicitudes que terminaron con error.
- `Median`: mediana del tiempo de respuesta.
- `Average`: tiempo promedio de respuesta.
- `Min`: menor tiempo registrado.
- `Max`: mayor tiempo registrado.
- `Requests/s`: solicitudes por segundo.
- `Failure percentage`: porcentaje de solicitudes fallidas.
- `Percentiles`: tiempos bajo los cuales respondió cierto porcentaje de solicitudes.

## 19. Tabla para resultados

| Escenario | Usuarios | Tiempo promedio | Solicitudes/s | Fallos | Porcentaje de errores |
|---|---:|---:|---:|---:|---:|
| Carga baja | 5 | | | | |
| Carga media | 20 | | | | |
| Carga alta | 50 | | | | |
| Latencia simulada | 20 | | | | |
| Error 400 | 5 | | | | |
| Error 413 | 2 | | | | |
| Error 503 | 5 | | | | |

## 20. Capturas recomendadas para la exposición

- Frontend con `Backend conectado`.
- Subida exitosa de un archivo permitido.
- Lista de archivos almacenados.
- Descarga de un archivo.
- Swagger en `http://localhost:8000/docs`.
- Locust ejecutando `UsuarioConsultaArchivos`.
- Resultados con latencia simulada.
- Fallo HTTP 400 por formato inválido.
- Fallo HTTP 413 por archivo grande.
- Fallo HTTP 503 por error simulado.

## 21. Problemas comunes

- Si el frontend no conecta, revisar que FastAPI esté activo en el puerto 8000.
- Si CORS bloquea una petición, verificar que el frontend esté en `http://localhost:3000`.
- Si Locust no abre, confirmar que el entorno virtual esté activado.
- Si no aparece el selector de clases en Locust, revisar que el comando incluya `--class-picker`.
- Si la prueba de archivo grande tarda más, es normal: se está enviando un archivo de más de 10 MB.
- Si los errores 400, 413 o 503 aparecen en rojo, es esperado porque son fallos controlados.

## 22. Conclusión

El proyecto demuestra una comunicación cliente-servidor completa sin usar base de datos, autenticación, Docker ni servicios externos. El cliente Next.js envía solicitudes HTTP, el backend FastAPI valida y procesa archivos, y Locust permite observar el rendimiento y los fallos controlados del sistema.

Para una exposición, el flujo recomendado es: mostrar la arquitectura, subir y descargar un archivo, abrir Swagger, ejecutar Locust con carga normal, activar o mostrar la latencia, y terminar con los errores controlados 400, 413 y 503.

