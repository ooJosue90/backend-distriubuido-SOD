from pathlib import Path
import asyncio
import re
from urllib.parse import quote

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse


# Constantes principales del servidor. Estan arriba para que durante la exposicion
# sea facil mostrar que puerto se usa, que cliente se permite y cual es el limite.
PORT = 8000
FRONTEND_URL = "http://localhost:3000"
MAX_FILE_SIZE = 10 * 1024 * 1024
SIMULATE_DELAY = True

# Todas las rutas salen desde la ubicacion real de este archivo. Asi el proyecto
# funciona igual aunque se abra desde otra terminal o carpeta.
BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# El backend es quien decide que archivos acepta. El frontend solo ayuda al usuario,
# pero la validacion importante siempre debe estar del lado del servidor.
ALLOWED_EXTENSIONS = {".txt", ".pdf", ".png", ".jpg", ".jpeg"}
CHUNK_SIZE = 1024 * 1024
SAFE_FILENAME_PATTERN = re.compile(r"^[A-Za-z0-9_. -]+$")

# FastAPI crea automaticamente la documentacion en /docs. Eso sirve para probar
# los endpoints sin escribir codigo adicional.
app = FastAPI(
    title="Sistema Cliente-Servidor",
    description="API academica para transferencia local de archivos",
    version="1.0.0",
)

# CORS permite que el cliente Next.js, que corre en el puerto 3000, pueda consumir
# esta API en el puerto 8000. No se habilitan otros origenes porque el proyecto es local.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def obtener_nombre_seguro(filename: str) -> str:
    """Valida el nombre recibido antes de usarlo como archivo local."""

    # Path(filename).name elimina carpetas. Si el resultado cambia, significa que
    # el cliente intento enviar una ruta en vez de un nombre simple.
    nombre = Path(filename).name

    if not nombre or nombre in {".", ".."}:
        raise HTTPException(status_code=400, detail="El archivo debe tener un nombre valido")

    if nombre != filename or ".." in Path(filename).parts:
        raise HTTPException(status_code=400, detail="El nombre del archivo no es seguro")

    # Se aceptan nombres sencillos para evitar caracteres raros en rutas locales.
    if not SAFE_FILENAME_PATTERN.fullmatch(nombre):
        raise HTTPException(status_code=400, detail="El nombre del archivo no es seguro")

    # La extension se revisa en minusculas para aceptar, por ejemplo, .PDF o .JPG.
    extension = Path(nombre).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Formato de archivo no permitido")

    return nombre


def validar_ruta_en_uploads(ruta: Path) -> Path:
    """Comprueba que la ruta final siga dentro de la carpeta uploads."""

    ruta_resuelta = ruta.resolve()
    uploads_resuelta = UPLOAD_DIR.resolve()

    # Esta revision evita path traversal: aunque alguien intente usar ../,
    # el archivo no puede escapar de uploads.
    if uploads_resuelta not in ruta_resuelta.parents and ruta_resuelta != uploads_resuelta:
        raise HTTPException(status_code=400, detail="Ruta de archivo no permitida")

    return ruta_resuelta


def crear_nombre_disponible(nombre: str) -> str:
    """Genera documento_1.pdf, documento_2.pdf, etc. si el nombre ya existe."""

    ruta_original = Path(nombre)
    base = ruta_original.stem
    extension = ruta_original.suffix
    candidato = nombre
    contador = 1

    while (UPLOAD_DIR / candidato).exists():
        candidato = f"{base}_{contador}{extension}"
        contador += 1

    return candidato


@app.get("/health")
async def health():
    """Endpoint pequeno para verificar que el servidor esta vivo."""

    return {
        "status": "ok",
        "message": "Servidor funcionando correctamente",
    }


@app.get("/api/files")
async def listar_archivos():
    """Lista los archivos guardados y la URL necesaria para descargarlos."""

    if SIMULATE_DELAY:
        # Latencia artificial para comparar resultados normales contra resultados lentos.
        await asyncio.sleep(2)

    archivos = []
    for ruta in sorted(UPLOAD_DIR.iterdir()):
        # .gitkeep solo existe para conservar la carpeta en Git; no es un archivo del usuario.
        if ruta.is_file() and ruta.name != ".gitkeep":
            archivos.append(
                {
                    "name": ruta.name,
                    "size": ruta.stat().st_size,
                    "download_url": f"/api/files/{quote(ruta.name)}/download",
                }
            )

    return archivos


@app.post("/api/files/upload", status_code=201)
async def subir_archivo(file: UploadFile | None = File(None)):
    """Recibe un archivo multipart, lo valida y lo guarda sin sobrescribir otros."""

    if file is None:
        raise HTTPException(status_code=400, detail="No se envio ningun archivo")

    nombre_seguro = obtener_nombre_seguro(file.filename or "")
    nombre_final = crear_nombre_disponible(nombre_seguro)
    ruta_destino = validar_ruta_en_uploads(UPLOAD_DIR / nombre_final)
    tamano_total = 0

    try:
        with ruta_destino.open("wb") as archivo_destino:
            while True:
                # El archivo se lee por bloques. Asi no se carga completo en memoria
                # y se puede cortar la subida si supera el limite permitido.
                bloque = await file.read(CHUNK_SIZE)
                if not bloque:
                    break

                tamano_total += len(bloque)
                if tamano_total > MAX_FILE_SIZE:
                    # Si el archivo era demasiado grande, se borra el parcial para no
                    # dejar basura dentro de uploads.
                    archivo_destino.close()
                    ruta_destino.unlink(missing_ok=True)
                    raise HTTPException(status_code=413, detail="El archivo supera el limite de 10 MB")

                archivo_destino.write(bloque)
    except HTTPException:
        raise
    except Exception as exc:
        # Ante un error inesperado se devuelve un mensaje corto. No se envian trazas
        # al frontend porque no aportan al usuario y pueden exponer detalles internos.
        ruta_destino.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail="Error interno al guardar el archivo") from exc
    finally:
        await file.close()

    return {
        "success": True,
        "message": "Archivo subido correctamente",
        "file_name": nombre_final,
    }


@app.get("/api/files/{filename}/download")
async def descargar_archivo(filename: str):
    """Valida el nombre solicitado y devuelve el archivo como descarga."""

    nombre_seguro = obtener_nombre_seguro(filename)
    ruta_archivo = validar_ruta_en_uploads(UPLOAD_DIR / nombre_seguro)

    if not ruta_archivo.exists() or not ruta_archivo.is_file():
        raise HTTPException(status_code=404, detail="Archivo no encontrado")

    return FileResponse(
        path=ruta_archivo,
        filename=nombre_seguro,
        media_type="application/octet-stream",
    )


@app.get("/api/simulated-error")
async def fallo_simulado():
    """Endpoint de demostracion: siempre responde con un error controlado 503."""

    return JSONResponse(
        status_code=503,
        content={
            "success": False,
            "message": "Fallo simulado del servidor",
        },
    )
