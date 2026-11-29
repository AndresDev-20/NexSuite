# Plan: respaldos automáticos y manuales en Google Drive (Fase 57.1)

Pedido del 2026-11-28: «enlazar una cuenta de Google Drive para hacer copias de seguridad de la base de datos, por
si se cae el sistema y se pierde la información; que se pueda bajar el respaldo y meterlo en otra base de datos;
cada 2 días por temporizador y también manual».

## Lo que ya existe y lo que falta

Ya está hecho (Fase 17.3):

- `npm run backup` saca la base completa comprimida (`.sql.gz`, con fecha y hora de Colombia), guarda los de los
  últimos 30 días y uno por mes durante 12 meses, y **si hay un destino de Google Drive** copia todo ahí (rclone).
- `npm run restore` mete un respaldo en **otra base nueva** (`--crear`) o en la real (pide confirmar y antes saca un
  respaldo de cómo estaba). Está probado.

Lo que encontré en el VPS hoy:

| | Carlos | Armando |
|---|---|---|
| Respaldos en el VPS | 23 (706 KB el último) | 23 (467 KB el último) |
| ¿Quién los sacó? | Solo las actualizaciones (antes de cada despliegue) | Igual |
| Respaldo automático programado | **No hay** | **No hay** |
| Copia en Google Drive | **No** (rclone instalado pero sin cuenta enlazada) | **No** |

Si el VPS se daña hoy, **se pierde todo**: los respaldos están en el mismo disco.

## Qué se hace

### 1. Enlazar Google Drive (una vez, en el VPS)

- Con **rclone** (ya instalado) y una cuenta de Google que tú elijas. **El ingreso a Google lo haces tú**: yo dejo
  el VPS esperando, tú abres el enlace que da rclone en tu navegador, entras con la cuenta y autorizas.
- Carpetas en el Drive: `NexSuite-respaldos/carlos` y `NexSuite-respaldos/armando` (cada empresa aparte).
- Espacio: ~1 MB por respaldo → ~40 MB por empresa con la rotación. El Drive gratis (15 GB) alcanza de sobra.
- rclone pide permiso **solo para los archivos que él crea** (alcance `drive.file`): no ve el resto de tu Drive.

### 2. Automático cada día

- En el VPS (cron), a las **2:30 a. m.** (Carlos) y **2:45 a. m.** (Armando), cada día.
- Se guarda en el VPS **y** se sube a Google Drive. Se guardan los de los últimos 30 días y uno por mes
  durante 12 meses; lo mismo queda en el Drive.

### 3. Pantalla «Respaldos (Developer)» en Configuración

Junto a «Espacio y archivo (Developer)», solo para el **Developer** (el servidor lo revisa, no la pantalla):

- **Estado**: último respaldo (fecha, tamaño), si se subió a Google Drive o falló (con el motivo), y cuándo es el
  próximo automático.
- **«Hacer respaldo ahora»**: saca uno en ese momento y lo sube al Drive (uno a la vez; si ya hay uno corriendo,
  espera).
- **Lista de respaldos** (los diarios y los mensuales) con **«Descargar»**: baja el `.sql.gz` a tu equipo.
- Todo queda en la **auditoría** (quién hizo o descargó un respaldo y cuándo).

### 4. Volver a montar la información si todo se daña

- En `docs/DESPLIEGUE.md` y en la misma pantalla, los pasos cortos: crear la base nueva y meter el respaldo
  (`npm run restore -- --archivo … --base … --confirmar … --crear`), bajándolo del Drive si el VPS no existe.
- **No** se pone un botón para restaurar desde la pantalla (ver la pregunta 3).
- Antes de terminar, lo pruebo de verdad: bajo un respaldo del Drive, lo meto en una base nueva de revisión y
  comparo que estén las ventas, productos y usuarios; después borro esa base de revisión.

## Seguridad

- Un respaldo es **toda la información** (clientes, ventas, usuarios con sus claves cifradas). Por eso: solo el
  Developer, revisado en el servidor; cada descarga queda en la auditoría; la descarga no pasa por la URL ni deja
  copia en el servidor web.
- La llave de Google queda en el VPS (configuración de rclone), nunca en el código ni en git.

## Decisiones (2026-11-28)

1. **Cuenta**: una cuenta de Google **nueva solo para los respaldos** (la creas tú).
2. **Frecuencia**: **cada día** (2:30 a. m. Carlos, 2:45 a. m. Armando), además del botón manual.
3. **Restaurar**: **solo por consola** en el VPS con los pasos documentados; sin botón en la pantalla.
4. **Descargar**: **pide la contraseña del Developer** antes de bajar el archivo.

## Cambios

- Servidor: `GET /system/backups` (estado y lista), `POST /system/backups` (hacer ahora), `GET /system/backups/:nombre/download`;
  el script guarda su estado (`estado.json` en la carpeta de respaldos) para que la pantalla vea el último
  resultado, también el del automático. Sin migraciones de base de datos.
- Pantalla: sección nueva en Configuración.
- VPS: rclone enlazado, `BACKUP_REMOTE` en el `.env` de cada empresa y las dos líneas de cron.
- Pruebas: hacer ahora, la lista, descargar (solo Developer, 403 para los demás) y que un nombre raro no deje bajar
  otros archivos del servidor.
