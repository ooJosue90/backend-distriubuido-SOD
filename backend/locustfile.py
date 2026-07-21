from pathlib import Path

from locust import HttpUser, between, task


BASE_DIR = Path(__file__).resolve().parent
ARCHIVO_INVALIDO = BASE_DIR / "archivo_prueba.exe"
ARCHIVO_GRANDE = BASE_DIR / "archivo_grande.pdf"
TAMANO_ARCHIVO_GRANDE = (10 * 1024 * 1024) + 1


def preparar_archivos_prueba():
    """Crea archivos locales para las pruebas de error si aun no existen."""

    # Este archivo simula una extension bloqueada por el backend.
    if not ARCHIVO_INVALIDO.exists():
        ARCHIVO_INVALIDO.write_bytes(b"archivo exe de prueba")

    # Este archivo supera por 1 byte el limite configurado en FastAPI.
    if not ARCHIVO_GRANDE.exists() or ARCHIVO_GRANDE.stat().st_size <= 10 * 1024 * 1024:
        with ARCHIVO_GRANDE.open("wb") as archivo:
            archivo.write(b"%PDF-1.4\n")
            archivo.write(b"0" * TAMANO_ARCHIVO_GRANDE)


preparar_archivos_prueba()


class UsuarioConsultaArchivos(HttpUser):
    """Escenario normal: consulta salud del servidor y lista de archivos."""

    wait_time = between(1, 3)

    @task(1)
    def verificar_salud(self):
        # Peso 1: se consulta menos porque solo confirma que la API esta activa.
        self.client.get("/health", name="GET /health")

    @task(3)
    def listar_archivos(self):
        # Peso 3: esta ruta es la mas importante para medir la latencia simulada.
        self.client.get("/api/files", name="GET /api/files")


class UsuarioErrorSimulado(HttpUser):
    """Escenario de fallo controlado: el backend responde HTTP 503."""

    wait_time = between(1, 2)

    @task
    def probar_error_503(self):
        self.client.get(
            "/api/simulated-error",
            name="GET /api/simulated-error - HTTP 503",
        )


class UsuarioFormatoInvalido(HttpUser):
    """Escenario de validacion: intenta subir un .exe y espera HTTP 400."""

    wait_time = between(1, 2)

    @task
    def subir_formato_invalido(self):
        # Locust envia el archivo como multipart/form-data, igual que lo haria el navegador.
        with ARCHIVO_INVALIDO.open("rb") as archivo:
            files = {
                "file": (
                    "archivo_prueba.exe",
                    archivo,
                    "application/octet-stream",
                )
            }

            self.client.post(
                "/api/files/upload",
                files=files,
                name="POST /api/files/upload - HTTP 400",
            )


class UsuarioArchivoGrande(HttpUser):
    """Escenario de limite de tamano: intenta subir un archivo mayor a 10 MB."""

    wait_time = between(2, 3)

    @task
    def subir_archivo_grande(self):
        with ARCHIVO_GRANDE.open("rb") as archivo:
            files = {
                "file": (
                    "archivo_grande.pdf",
                    archivo,
                    "application/pdf",
                )
            }

            self.client.post(
                "/api/files/upload",
                files=files,
                name="POST /api/files/upload - HTTP 413",
            )
