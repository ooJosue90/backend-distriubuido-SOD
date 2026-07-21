"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";

interface ServerFile {
  // Coincide con la respuesta que entrega FastAPI en GET /api/files.
  name: string;
  size: number;
  download_url: string;
}

// La URL se toma del entorno para no repetirla por todo el codigo.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function formatFileSize(size: number): string {
  // Convierte bytes a una unidad mas comoda para mostrar en la tabla.
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function getErrorMessage(data: unknown, fallback: string): string {
  // FastAPI puede responder errores como detail, mientras que otros endpoints
  // usan message. Esta funcion deja un texto simple para el usuario.
  if (data && typeof data === "object") {
    const response = data as { detail?: unknown; message?: unknown };

    if (typeof response.message === "string") {
      return response.message;
    }

    if (typeof response.detail === "string") {
      return response.detail;
    }

    if (
      response.detail &&
      typeof response.detail === "object" &&
      "message" in response.detail &&
      typeof (response.detail as { message?: unknown }).message === "string"
    ) {
      return (response.detail as { message: string }).message;
    }
  }

  return fallback;
}

export default function Home() {
  // Estados principales de la pantalla: servidor, archivos, subida y mensajes.
  const [serverStatus, setServerStatus] = useState("Verificando servidor...");
  const [isServerOnline, setIsServerOnline] = useState(false);
  const [files, setFiles] = useState<ServerFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error" | "info">("info");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function checkServer() {
    // Se usa /health porque es una ruta liviana para comprobar si el backend responde.
    try {
      const response = await fetch(`${API_URL}/health`);

      if (!response.ok) {
        throw new Error("Respuesta no valida");
      }

      setServerStatus("Backend conectado");
      setIsServerOnline(true);
    } catch {
      setServerStatus("No se pudo conectar con el servidor");
      setIsServerOnline(false);
    }
  }

  async function loadFiles() {
    // Consulta la lista de archivos y actualiza la tabla principal.
    try {
      const response = await fetch(`${API_URL}/api/files`);

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(getErrorMessage(data, "No se pudieron consultar los archivos"));
      }

      const data = (await response.json()) as ServerFile[];
      setFiles(data);
    } catch (error) {
      setFiles([]);
      setMessage(error instanceof Error ? error.message : "No se pudieron consultar los archivos");
      setMessageType("error");
    }
  }

  useEffect(() => {
    // Al cargar la pagina se comprueba el backend y se trae la lista inicial.
    const timerId = window.setTimeout(() => {
      void checkServer();
      void loadFiles();
    }, 0);

    return () => window.clearTimeout(timerId);
  }, []);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setMessage(file ? `Archivo seleccionado: ${file.name}` : "");
    setMessageType("info");
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setMessage("Selecciona un archivo antes de subirlo");
      setMessageType("error");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    setIsLoading(true);
    setMessage("Subiendo archivo...");
    setMessageType("info");

    try {
      const response = await fetch(`${API_URL}/api/files/upload`, {
        method: "POST",
        // No se define Content-Type manualmente: el navegador agrega el boundary multipart.
        body: formData,
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "No se pudo subir el archivo"));
      }

      setMessage(getErrorMessage(data, "Archivo subido correctamente"));
      setMessageType("success");
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await loadFiles();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo subir el archivo");
      setMessageType("error");
    } finally {
      setIsLoading(false);
    }
  }

  function handleDownload(file: ServerFile) {
    // La descarga se hace navegando al endpoint, no leyendo el archivo como JSON.
    window.location.assign(`${API_URL}${file.download_url}`);
  }

  async function handleRefresh() {
    setMessage("Actualizando lista de archivos...");
    setMessageType("info");
    await checkServer();
    await loadFiles();
  }

  return (
    <main className="min-h-screen px-4 py-8 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Sistemas operativos distribuidos
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950 sm:text-4xl">
            Sistema Cliente-Servidor
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-slate-700">
            Aplicacion academica donde un cliente Next.js envia solicitudes HTTP a una API
            FastAPI. El servidor valida, guarda y entrega archivos desde una carpeta local.
          </p>
        </section>

        <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3">
          <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-center">
            <p className="text-sm font-semibold text-blue-900">Cliente Next.js</p>
            <p className="mt-1 text-sm text-blue-800">Interfaz web en puerto 3000</p>
          </div>
          <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-center">
            <p className="text-sm font-semibold text-emerald-900">API FastAPI</p>
            <p className="mt-1 text-sm text-emerald-800">REST local en puerto 8000</p>
          </div>
          <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 text-center">
            <p className="text-sm font-semibold text-amber-900">Carpeta uploads</p>
            <p className="mt-1 text-sm text-amber-800">Almacenamiento sin base de datos</p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Estado del backend</h2>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-medium ${
                    isServerOnline
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {serverStatus}
                </span>
              </div>
            </div>

            <form
              onSubmit={handleUpload}
              className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-xl font-semibold">Subir archivo</h2>
              <p className="mt-2 text-sm text-slate-600">
                Formatos permitidos: .txt, .pdf, .png, .jpg y .jpeg. Tamano maximo: 10 MB.
              </p>

              <label className="mt-4 block">
                <span className="text-sm font-medium text-slate-700">Archivo</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-blue-700 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-800"
                />
              </label>

              <p className="mt-3 min-h-6 text-sm text-slate-600">
                {selectedFile ? selectedFile.name : "No hay archivo seleccionado"}
              </p>

              <button
                type="submit"
                disabled={isLoading}
                className="mt-4 w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isLoading ? "Subiendo archivo..." : "Subir archivo"}
              </button>
            </form>

            {message && (
              <div
                className={`rounded-lg border p-4 text-sm shadow-sm ${
                  messageType === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : messageType === "error"
                      ? "border-red-200 bg-red-50 text-red-900"
                      : "border-blue-200 bg-blue-50 text-blue-900"
                }`}
              >
                {message}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-semibold">Archivos almacenados</h2>
              <button
                type="button"
                onClick={handleRefresh}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                Actualizar archivos
              </button>
            </div>

            {files.length === 0 ? (
              <p className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
                No existen archivos almacenados.
              </p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-3 pr-4 font-semibold">Nombre</th>
                      <th className="py-3 pr-4 font-semibold">Tamano</th>
                      <th className="py-3 font-semibold">Accion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file) => (
                      <tr key={file.name} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 pr-4 font-medium text-slate-900">{file.name}</td>
                        <td className="py-3 pr-4 text-slate-700">{formatFileSize(file.size)}</td>
                        <td className="py-3">
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                          >
                            Descargar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
