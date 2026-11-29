import { useCallback, useEffect, useState } from "react";
import Button from "../../components/ui/Button/Button";
import Icon from "../../components/ui/Icon/Icon";
import Field from "../../components/forms/Field/Field";
import useToast from "../../components/feadback/Toast/useToast";
import getErrorMessage from "../../utils/getErrorMessage";
import { downloadBackup, getBackups, runBackup } from "./backupApi";
import "./backupSettings.css";

/*
 * Respaldos (Fase 57.1, docs/PLAN-RESPALDOS-DRIVE.md): solo el Developer.
 * - Estado: el último respaldo, si se subió a Google Drive y si el automático (cada noche) está corriendo.
 * - «Hacer respaldo ahora» y la lista para descargar (pide la contraseña).
 * Restaurar es por consola en el VPS (decisión del 2026-11-28): aquí solo están los pasos.
 */

const dateTime = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const whenOf = (iso) => (iso ? dateTime.format(new Date(iso)) : "—");
// Los nombres traen la hora de Colombia («2026-11-28T18:39»)
const fileWhen = (date) => dateTime.format(new Date(`${date}:00-05:00`));
const sizeOf = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("es-CO")} KB`);
const TRIGGERS = { automatico: "Automático", manual: "Manual", actualizacion: "Antes de actualizar el sistema" };

const remoteText = (result) => {
  if (!result?.remote) return "No se subió a Google Drive (no está enlazado)";
  return result.remote.ok ? "Subido a Google Drive" : `No se pudo subir a Google Drive: ${result.remote.error}`;
};

const Status = ({ data }) => {
  const { last, lastAutomatic, remote, automaticLate } = data;
  return (
    <div className="backup-status">
      <div className={`backup-status__item backup-status__item--${remote ? "ok" : "warn"}`}>
        <Icon name={remote ? "shield" : "alert"} />
        <div>
          <strong>{remote ? "Google Drive enlazado" : "Google Drive sin enlazar"}</strong>
          <span>{remote ? `Cada respaldo se sube a ${remote}.` : "Los respaldos solo quedan en el servidor: si el servidor se daña, se pierden."}</span>
        </div>
      </div>
      <div className={`backup-status__item backup-status__item--${!last ? "warn" : last.ok && last.remote?.ok !== false ? "ok" : "danger"}`}>
        <Icon name={last?.ok ? "shield" : "alert"} />
        <div>
          <strong>{last ? `Último respaldo: ${whenOf(last.at)}` : "Todavía no hay respaldos"}</strong>
          {last && (
            <span>
              {TRIGGERS[last.trigger] ?? last.trigger}
              {last.by ? ` · ${last.by}` : ""}
              {last.ok ? ` · ${sizeOf(last.size)} · ${remoteText(last)}` : ` · Falló: ${last.error}`}
            </span>
          )}
        </div>
      </div>
      <div className={`backup-status__item backup-status__item--${automaticLate ? "warn" : "ok"}`}>
        <Icon name={automaticLate ? "alert" : "shield"} />
        <div>
          <strong>{automaticLate ? "El respaldo automático no ha corrido en el último día" : "Respaldo automático: cada noche"}</strong>
          <span>{lastAutomatic ? `El último automático fue el ${whenOf(lastAutomatic.at)}.` : "Todavía no ha corrido ninguno: revisa que esté programado en el servidor."}</span>
        </div>
      </div>
    </div>
  );
};

const FileRow = ({ file, open, busy, onOpen, onCancel, onDownload }) => {
  const [password, setPassword] = useState("");
  useEffect(() => {
    if (!open) setPassword("");
  }, [open]);
  return (
    <li className={`backup-files__row${open ? " backup-files__row--open" : ""}`}>
      <div className="backup-files__main">
        <span className="backup-files__when">{fileWhen(file.date)}</span>
        <span className="backup-files__name">{file.name}</span>
        <span className="backup-files__size">{sizeOf(file.size)}</span>
        {!open && (
          <Button variant="outline" icon="download" disabled={busy} onClick={onOpen}>
            Descargar
          </Button>
        )}
      </div>
      {open && (
        <form
          className="backup-files__ask"
          onSubmit={(event) => {
            event.preventDefault();
            onDownload(password);
          }}
        >
          <p>Este archivo tiene toda la información del negocio. Escribe tu contraseña para descargarlo.</p>
          <Field label="Tu contraseña" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus />
          <div className="backup-files__actions">
            <Button type="submit" icon="download" disabled={busy || !password}>
              {busy ? "Descargando…" : "Descargar"}
            </Button>
            <Button variant="outline" disabled={busy} onClick={onCancel}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </li>
  );
};

const FileList = ({ title, files, opened, busy, onOpen, onCancel, onDownload }) => (
  <section className="backup-files">
    <h3 className="backup-files__title">
      {title} <span>{files.length}</span>
    </h3>
    {files.length === 0 ? (
      <p className="backup-files__empty">Todavía no hay.</p>
    ) : (
      <ul>
        {files.map((file) => {
          const key = `${file.folder}/${file.name}`;
          return (
            <FileRow key={key} file={file} open={opened === key} busy={busy} onOpen={() => onOpen(key)} onCancel={onCancel} onDownload={(password) => onDownload(file, password)} />
          );
        })}
      </ul>
    )}
  </section>
);

const BackupSettings = () => {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [opened, setOpened] = useState(null); // «carpeta/nombre» del que pide la contraseña
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(() => {
    getBackups()
      .then((result) => (setData(result), setError("")))
      .catch((err) => setError(getErrorMessage(err, "No se pudieron cargar los respaldos.")));
  }, []);
  useEffect(load, [load]);

  const makeNow = async () => {
    setRunning(true);
    try {
      const result = await runBackup();
      setData(result.status);
      if (result.remote?.ok === false) toast.error(result.message);
      else toast.success(result.message);
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo sacar el respaldo."));
      load();
    } finally {
      setRunning(false);
    }
  };

  const download = async (file, password) => {
    setDownloading(true);
    try {
      await downloadBackup({ folder: file.folder, name: file.name, password });
      toast.success("Respaldo descargado. Guárdalo en un lugar seguro.");
      setOpened(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "No se pudo descargar el respaldo."));
    } finally {
      setDownloading(false);
    }
  };

  if (error) return <p className="backup-error" role="alert">{error}</p>;
  if (!data) return <p className="backup-loading">Cargando respaldos…</p>;

  const listProps = { opened, busy: downloading, onOpen: setOpened, onCancel: () => setOpened(null), onDownload: download };
  return (
    <div className="backup-settings">
      <Status data={data} />

      <div className="backup-now">
        <Button icon={running ? "refresh" : "shield"} disabled={running} onClick={makeNow} className={running ? "backup-now__busy" : ""}>
          {running ? "Sacando respaldo…" : "Hacer respaldo ahora"}
        </Button>
        <span>Saca la base completa en este momento{data.remote ? " y la sube a Google Drive" : ""}.</span>
      </div>

      <FileList title={`Diarios (últimos ${data.keep.days} días)`} files={data.daily} {...listProps} />
      <FileList title={`Mensuales (uno por mes, ${data.keep.months} meses)`} files={data.monthly} {...listProps} />

      <details className="backup-help">
        <summary>Si el sistema se daña: cómo volver a montar la información</summary>
        <ol>
          <li>Descarga el respaldo más reciente (de aquí o de la carpeta del Google Drive).</li>
          <li>En el servidor nuevo, crea la base y mete el respaldo con <code>npm run restore -- --archivo &lt;respaldo&gt; --base &lt;base nueva&gt; --confirmar &lt;base nueva&gt; --crear</code>.</li>
          <li>Pon el nombre de esa base en el <code>.env</code> y arranca el sistema. Los pasos completos están en <code>docs/DESPLIEGUE.md</code> (paso 13).</li>
        </ol>
        <p>Restaurar no se hace desde esta pantalla: reemplaza la información y se hace con cuidado por consola.</p>
      </details>
    </div>
  );
};

export default BackupSettings;
