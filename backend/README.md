# Backend FastAPI

Este backend expone una API REST local para subir, listar y descargar archivos. También incluye endpoints y pruebas pensadas para demostrar latencia y errores controlados.

## Instalación

```powershell
cd C:\projects\proyecto-sistemas-distribuidos\cliente-servidor\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Ejecución

```powershell
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Comprueba que el servidor esté activo |
| GET | `/api/files` | Lista archivos guardados en `uploads` |
| POST | `/api/files/upload` | Sube un archivo mediante multipart/form-data |
| GET | `/api/files/{filename}/download` | Descarga un archivo |
| GET | `/api/simulated-error` | Devuelve HTTP 503 de forma intencional |

## Validaciones principales

- Solo se aceptan `.txt`, `.pdf`, `.png`, `.jpg` y `.jpeg`.
- El límite máximo es 10 MB.
- El servidor lee por bloques y suma el tamaño real recibido.
- Se evita sobrescribir archivos usando nombres como `documento_1.pdf`.
- Se valida el nombre del archivo para evitar path traversal.
- Si un archivo supera el límite, se elimina cualquier archivo parcial.

## Locust

```powershell
locust -f locustfile.py `
  --host=http://localhost:8000 `
  --class-picker
```

Abrir `http://localhost:8089` y elegir el escenario:

- `UsuarioConsultaArchivos`
- `UsuarioErrorSimulado`
- `UsuarioFormatoInvalido`
- `UsuarioArchivoGrande`

