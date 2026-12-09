# Conectar el chatbot de WhatsApp (Fase 16.4 y 16.8)

Paso a paso para que el chatbot conteste mensajes reales:

- **Meta (WhatsApp Business Cloud API)**: recibe y envía los mensajes del número del negocio.
- **Anthropic (Claude)**: entiende al cliente y consulta el catálogo.

Todo lo de NexSuite ya está hecho (16.1, 16.2 y la segunda etapa, 16.5 a 16.7). Aquí solo se crean las
cuentas, se sacan las llaves y se ponen en el `.env` del servidor.

> **Son dos negocios: Recarga Movil (Carlos) y Mundo celumovil (Armando).** Los pasos 1 a 6 se hacen **una vez
> por cada negocio**, cada uno con su app de Meta, su llave de Anthropic, su `.env` y su dirección. Empieza por la
> **sección 11**: ahí está qué es de cada uno y en qué orden se hace.

> **Las llaves son secretas.** `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET` y `ANTHROPIC_API_KEY` van
> **solo** en el `.env` del servidor. Nunca en el chat, en correos, en capturas ni en el repositorio.
> Si una se filtra, revócala y crea otra.

> Las pantallas de Meta y de Anthropic cambian con el tiempo. Si un nombre no coincide exactamente,
> busca la opción equivalente o sigue su documentación oficial (enlaces al final).

---

## 0. Lo que necesitas

| Qué | Para qué |
|---|---|
| Una cuenta de **Meta Business** (business.facebook.com) | Dueña del número de WhatsApp del negocio |
| Un **número de celular dedicado** | El WhatsApp del negocio. **No puede estar en la app normal de WhatsApp ni en WhatsApp Business del celular**: si lo está, hay que borrarlo de ahí primero |
| Una cuenta en la **consola de Anthropic** (console.anthropic.com) | La llave de Claude y el control de gastos |
| El servidor publicado con **HTTPS** (`docs/DESPLIEGUE.md`, pasos 1 a 11) | Meta solo envía mensajes a una dirección `https://` pública |

Para probar **antes** de tener el VPS, mira la sección 6 (túnel temporal).

---

## 1. Crear la app de Meta y el número de prueba

1. Entra a **developers.facebook.com** con la cuenta de Meta Business.
2. **Mis apps → Crear app**. Elige el tipo **Negocio** (*Business*) y asóciala a tu cuenta de Meta Business.
3. En la app, agrega el producto **WhatsApp** y pulsa **Configurar**.
4. En **WhatsApp → Configuración de la API** (*API Setup*) Meta te da un **número de prueba** gratis. Ahí ves:
   - el **identificador del número de teléfono** (*Phone number ID*): va en `WHATSAPP_PHONE_NUMBER_ID`;
   - un **token de acceso temporal**, que dura unas 24 horas: sirve para probar y va en `WHATSAPP_TOKEN`.
5. En esa misma pantalla, en **Para** (*To*), agrega tu celular personal como **destinatario de prueba**.
   El número de prueba solo puede escribirles a los números que agregues aquí (hasta 5).

## 2. El secreto de la app (valida que los avisos vengan de Meta)

En la app: **Configuración de la app → Básica** (*App settings → Basic*). Copia la **clave secreta de la
app** (*App secret*) y ponla en `WHATSAPP_APP_SECRET`.

Sin este secreto, NexSuite rechaza todos los avisos (responde 401), porque no puede comprobar que vengan de
Meta.

## 3. La llave de Anthropic y el límite de gasto

1. En **console.anthropic.com**, agrega un método de pago y crea una **llave de API** (*API Keys → Create
   Key*). Ponla en `ANTHROPIC_API_KEY`.
2. **Pon un límite de gasto mensual** (*Limits* / *Billing*): así un mes con muchos mensajes nunca te
   sorprende. El chatbot usa esfuerzo bajo y guarda en caché sus instrucciones fijas para gastar menos,
   pero el límite es tu tope seguro.
3. El modelo es **Claude Haiku 5.5** (`CHATBOT_MODEL=claude-haiku-5-5`), el económico: unos 10 a 20
   pesos por conversación según nuestra estimación (unos 15.000 a 30.000 pesos al mes con 50
   conversaciones al día). Si algún día se confunde con mensajes difíciles, `CHATBOT_MODEL=claude-opus-5-5`
   entiende mejor, a unas 40 veces el costo. Cambiarlo solo pide reiniciar el servidor.

## 4. El `.env` del servidor

En `~/app/BackEnd/.env` (las variables están en `.env.example`, sin valores):

| Variable | Valor |
|---|---|
| `WHATSAPP_TOKEN` | El token (temporal para probar; permanente para producción, paso 7) |
| `WHATSAPP_PHONE_NUMBER_ID` | El identificador del número (paso 1) |
| `WHATSAPP_VERIFY_TOKEN` | **Lo inventas tú**: una frase larga sin espacios. Genera una con `openssl rand -hex 16`. La vas a escribir igual en Meta en el paso 5 |
| `WHATSAPP_APP_SECRET` | La clave secreta de la app (paso 2) |
| `WHATSAPP_API_VERSION` | Déjalo en `v23.0` salvo que Meta indique otra versión |
| `ANTHROPIC_API_KEY` | La llave de Anthropic (paso 3) |
| `CHATBOT_MODEL` | `claude-haiku-5-5` (o `claude-opus-5-5` si hace falta más capacidad) |
| `CHATBOT_ENABLED` | `true`. Con `false`, los mensajes llegan a la bandeja Chats pero el asistente no contesta: sirve como **interruptor de emergencia** |

Luego: `chmod 600 .env` y `pm2 reload deploy/ecosystem.config.js --update-env` (desde la carpeta BackEnd).

## 5. Registrar el webhook en Meta

1. En la app: **WhatsApp → Configuración** (*Configuration*) → **Webhook → Editar**.
2. **URL de devolución de llamada** (*Callback URL*): `https://api.tudominio.com/api/v1/whatsapp/webhook`
3. **Token de verificación** (*Verify token*): exactamente el mismo `WHATSAPP_VERIFY_TOKEN` del `.env`.
4. Pulsa **Verificar y guardar**. Meta llama a NexSuite y, si el token coincide, queda verificado. Si
   falla, revisa el token y que `https://api.tudominio.com/health` responda.
5. En **Campos del webhook** (*Webhook fields*), **suscríbete a `messages`**. Sin esto Meta no envía los
   mensajes.
6. **Publica la app** (menú **Publicar**). Sin publicar, Meta solo entrega los mensajes de prueba que se
   envían desde el panel, no los de un celular. Para publicarla pide, en **Configuración de la app → Básica**,
   la URL de la política de privacidad (`https://<frontend>/privacidad-whatsapp.html`), la de eliminación
   de datos (la misma terminada en `#eliminar`), un correo de contacto y una categoría.
7. **Conecta la cuenta de WhatsApp a la app.** Con el número de prueba, Meta puede dejar la cuenta
   conectada solo a su app interna («WA DevX Webhook Events 1P App»); así el webhook queda verificado,
   pero los mensajes nunca llegan. Se arregla con `POST https://graph.facebook.com/v23.0/<WABA_ID>/subscribed_apps`
   y el token de la app (desde el VPS, sin mostrar el token). Se comprueba con un `GET` a la misma ruta:
   debe aparecer el nombre de la app.

## 6. Probar

1. Desde tu celular (el que agregaste como destinatario de prueba), escríbele al número de prueba: «Hola,
   ¿tienen cargadores tipo C?».
2. *Debes recibir* el aviso de datos (Ley 1581) y, enseguida, la respuesta del asistente con lo que hay en el
   catálogo.
3. Escribe «lo quiero comprar». *Debes recibir* «un asesor te escribe por aquí» y la campana de NexSuite
   debe mostrar 1 en espera. En **Ventas → Chats**, tómala y respóndele: te llega al celular.
4. Si algo no llega: `pm2 logs carlos-api` o `pm2 logs armando-api` (busca líneas `[whatsapp]` o `[chatbot]`) y la tabla de la
   sección 9.

**Probar sin VPS (túnel temporal):** con NexSuite corriendo en tu equipo (`npm run dev` en el puerto 8080),
un túnel gratis le da una dirección `https://` pública a tu equipo:

```bash
cloudflared tunnel --url http://localhost:8080
```

Usa la dirección que te muestra (`https://…trycloudflare.com/api/v1/whatsapp/webhook`) como URL del
webhook en el paso 5. **Solo para pruebas**: la dirección cambia cada vez que lo abres, y mientras esté
abierto tu equipo queda expuesto a internet.

## 7. Pasar a producción (el número real del negocio)

1. **Verifica el negocio** en Meta Business (*Configuración del negocio → Centro de seguridad →
   Verificación*). Meta pide documentos de la empresa (RUT o Cámara de Comercio). Puede tardar unos días.
2. En **WhatsApp → Configuración de la API**, **agrega el número real** del negocio. Lo verificas con un
   código por SMS o llamada. Elige el **nombre visible** que verán los clientes; Meta lo aprueba.
3. **Token permanente** (el temporal vence a las 24 horas):
   1. En Meta Business, *Configuración del negocio → Usuarios del sistema*, crea un **usuario del sistema**
      de tipo administrador.
   2. Asígnale la app y la cuenta de WhatsApp.
   3. Genera un token con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
   4. Ese token va en `WHATSAPP_TOKEN`.
4. Cambia `WHATSAPP_PHONE_NUMBER_ID` por el identificador del **número real** y `pm2 reload deploy/ecosystem.config.js --update-env` (desde la carpeta BackEnd).
5. **Método de pago en Meta**: las conversaciones que inicia el cliente son gratis o muy baratas, pero Meta
   pide una tarjeta registrada para el número real.

## 8. Lo que debes saber

- **Ventana de 24 horas:** WhatsApp solo deja escribirle libremente al cliente hasta 24 horas después de su
  último mensaje. Pasado ese tiempo, la bandeja no deja responder y lo explica: hay que esperar a que el
  cliente vuelva a escribir. Escribirle primero a un cliente necesitaría plantillas aprobadas por Meta, que
  NexSuite no maneja por ahora.
- **Datos personales:** los mensajes de los clientes pasan por Meta (WhatsApp) y por Anthropic (Claude) para
  poder contestarlos. Por eso el chatbot avisa del tratamiento de datos la primera vez que escribe cada número
  (Ley 1581 de 2012). Inclúyelo también en la política de datos del negocio.
- **Lo que el asistente puede ver:** el catálogo activo (precio de venta, ofertas vigentes, garantía,
  descripción, características y existencias por sucursal), las sucursales activas y el horario. Nunca costos,
  proveedores, ganancias ni ventas.
- **Lo de cada cliente (segunda etapa):** solo después de verificarlo. El número de WhatsApp debe ser el de **un
  solo** cliente registrado y el cliente escribe los **últimos 4 dígitos de su cédula**; los compara el servidor
  (Claude nunca ve la cédula). Verificado, el asistente le dice sus apartados, su crédito y sus garantías, de él y
  de nadie más. Tres intentos fallidos bloquean la consulta una hora y pasan a un asesor.
- **Solicitudes:** cuando el cliente quiere comprar o apartar, el asistente deja una **solicitud** en la
  conversación (productos, cantidades, sucursal; nombre y cédula si no está registrado) y la pasa a un vendedor.
  El asistente no mueve inventario ni plata: el vendedor la convierte en pedido a caja o en apartado desde la
  bandeja.
- **Horario y Ajustes:** en **Ventas → Chats → Ajustes** (permiso «Configurar el chat») se prende o apaga el
  asistente, se pone la hora de abrir y de cerrar (por defecto 8:00 a. m. a 7:00 p. m.), el mensaje de fuera de
  servicio y el saludo, y se apaga por separado «consultar» o «tomar solicitudes». `CHATBOT_ENABLED=false` en el
  `.env` sigue siendo el interruptor de emergencia y manda sobre los Ajustes.
- **Si algo falla** (Claude no responde, un mensaje que no sabe manejar, o una conversación que se alarga a
  más de 20 mensajes), el cliente recibe «en un momento te atiende un asesor» y la conversación pasa a la
  bandeja. Nunca se queda sin respuesta.
- **Solo texto:** si el cliente envía una foto, un audio o una ubicación, el asistente le pide que lo escriba.

## 9. Si algo falla

| Síntoma | Qué revisar |
|---|---|
| Meta dice que no pudo verificar el webhook | `WHATSAPP_VERIFY_TOKEN` igual en el `.env` y en Meta; `pm2 reload deploy/ecosystem.config.js --update-env` (desde la carpeta BackEnd) después de cambiarlo; que `https://api.tudominio.com/health` responda |
| Llegan avisos pero `pm2 logs` dice «Aviso rechazado: firma inválida» | `WHATSAPP_APP_SECRET` es la **clave secreta de la app** correcta (no el token) |
| Llega a NexSuite, pero al cliente no le llega nada («No se pudo enviar»; en `pm2 logs` sale `(131031) Business account has been locked`) | Meta bloqueó la cuenta. Se ve la causa con `GET /<PHONE_NUMBER_ID>?fields=health_status` (desde el VPS, con el token). Las causas comunes son tres: el perfil del negocio está incompleto (nombre legal, país y sitio web, en Meta Business Suite → Configuración → Información del negocio); falta un método de pago en el Administrador de WhatsApp; o falta la verificación del negocio |
| No llega nada a NexSuite | App publicada (paso 5.6); cuenta de WhatsApp conectada a la app (paso 5.7); suscripción al campo **`messages`** (paso 5.5); el número del cliente está entre los destinatarios de prueba (solo con el número de prueba) |
| El mensaje llega a la bandeja pero el asistente no contesta | `CHATBOT_ENABLED=true`; `ANTHROPIC_API_KEY` válida y con saldo; `pm2 logs` con `[chatbot]` |
| El cliente recibe siempre «en un momento te atiende un asesor» | El asistente está fallando: `[chatbot] … el asistente falló (…)` en los registros (llave inválida, sin saldo o límite de gasto alcanzado) |
| Los mensajes de la bandeja salen marcados «No se pudo enviar» | `WHATSAPP_TOKEN` vencido (el temporal dura 24 h: usa el permanente) o `WHATSAPP_PHONE_NUMBER_ID` equivocado |
| «Pasaron más de 24 horas…» al responder | Regla de WhatsApp: espera a que el cliente vuelva a escribir |

## 10. Lista antes de abrir el chatbot a los clientes

- [ ] Llaves en el `.env` del servidor (nunca en otro lado) y `chmod 600 .env`.
- [ ] Límite de gasto mensual puesto en Anthropic.
- [ ] Webhook verificado y suscrito a `messages`.
- [ ] Prueba completa del paso 6: aviso de datos, respuesta con productos reales, paso a vendedor y respuesta
      desde la bandeja.
- [ ] Datos del negocio llenos en Configuración (el asistente usa el nombre y la ciudad).
- [ ] Los vendedores tienen «Ver chats» y «Atender chats» y saben que la campana avisa.
- [ ] Número real verificado y token permanente (paso 7).
- [ ] En **Ventas → Chats → Ajustes**: el horario y el mensaje de fuera de servicio como los quiere el negocio.
- [ ] Prueba de la segunda etapa (sección 11.5): oferta, horario, verificación y solicitud convertida.
- [ ] Todo lo anterior **en los dos negocios**.

## 11. Los dos negocios (Fase 16.8)

### 11.1 Qué es de cada uno

| | Recarga Movil (Carlos) | Mundo celumovil (Armando) |
|---|---|---|
| Carpeta en el VPS | `~/apps/carlos/BackEnd` | `~/apps/armando/BackEnd` |
| Proceso PM2 (registros) | `carlos-api` | `armando-api` |
| App de Meta | una propia (por ejemplo «NexSuite Recarga Movil») | otra propia (por ejemplo «NexSuite Mundo celumovil») |
| Número de WhatsApp | el de prueba de su app; después, el real de Carlos | el de prueba de su app; después, el real de Armando |
| Webhook (paso 5) | `https://carlos-api.tudominio.com/api/v1/whatsapp/webhook` | `https://armando-api.tudominio.com/api/v1/whatsapp/webhook` |
| Llave de Anthropic | la del espacio de trabajo de Carlos | la del espacio de trabajo de Armando |
| `WHATSAPP_VERIFY_TOKEN` | inventado para Carlos | otro distinto para Armando |

Usa los dominios reales de `docs/DESPLIEGUE-HOSTINGER.md` en lugar de `tudominio.com`. **Nada se comparte**: si
pones el token o el secreto de una app en el `.env` del otro negocio, los avisos llegan rechazados (firma
inválida) o los mensajes salen por el número equivocado.

### 11.2 Meta: una app por negocio

- **Para las pruebas**, puedes crear las dos apps desde tu cuenta de desarrollador (paso 1, dos veces). Cada app
  trae **su propio número de prueba** y su lista de hasta 5 destinatarios: agrega tu celular en las dos.
- **Para el número real** (paso 7), el número y la verificación del negocio son **de cada empresa**: lo ideal es
  que cada app quede en la cuenta de Meta Business de su negocio (con los documentos de esa empresa) y que tú
  tengas acceso como administrador. Un número solo puede estar en una app a la vez.

### 11.3 Anthropic: un espacio de trabajo por negocio

En **console.anthropic.com → Workspaces** crea dos espacios de trabajo (por ejemplo «Recarga Movil» y «Mundo
celumovil»), crea **una llave en cada uno** y ponle a cada espacio su **límite de gasto mensual**. Así el gasto de
cada negocio se ve por separado y un mes con muchos mensajes en uno no frena al otro. (Si prefieres dos cuentas
separadas, también sirve: cada negocio con su método de pago.)

### 11.4 En el VPS, para cada negocio

Por SSH, **primero Carlos y luego Armando** (cambia `carlos` por `armando` en las rutas):

1. Que el código esté actualizado (el despliegue de siempre, `docs/DESPLIEGUE-HOSTINGER.md`).
2. **Aplica las migraciones** (incluye `20261228000000-chatbot-stage-two`: tablas `chatsettings` y
   `chatrequests`, verificación del cliente y el permiso «Configurar el chat»). Antes, saca un respaldo:

   ```bash
   cd ~/apps/carlos/BackEnd
   npm run backup
   npx sequelize-cli db:migrate:status   # mira qué está pendiente
   npm run db:migrate
   ```

3. Edita el `.env` (`nano .env`) con las variables del paso 4 **de ese negocio** (su token, su identificador de
   número, su secreto, su verify token y su llave de Anthropic). Las llaves se pegan **allá**, en el VPS: nunca
   pasan por el chat ni por el repositorio. Luego `chmod 600 .env`.
4. Recarga **solo ese proceso**:

   ```bash
   pm2 reload deploy/ecosystem.config.js --update-env
   pm2 logs carlos-api --lines 50
   ```

5. Registra el webhook de **su** app con **su** dirección y **su** verify token (paso 5) y suscríbete a `messages`.
6. En NexSuite de ese negocio: **Administrativo → Roles**, revisa que los vendedores tengan «Ver chats» y
   «Atender chats», y que «Configurar el chat» quede solo en Administrador y Developer. Luego **Ventas → Chats →
   Ajustes**: revisa el horario (8:00 a. m. a 7:00 p. m.) y el mensaje de fuera de servicio.

### 11.5 Prueba de la segunda etapa (en cada negocio)

Desde tu celular (destinatario de prueba de esa app):

1. «¿Tienen el …?» con un producto que tenga **oferta**: *debe decir* el precio normal y el de oferta.
2. «¿A qué hora abren?»: *debe responder* el horario de los Ajustes. Cambia en Ajustes la hora de cerrar a una
   que ya pasó y pide un asesor: *debe llegar* el mensaje de fuera de servicio. Déjala como estaba.
3. Registra tu celular en un cliente de prueba (Ventas → Clientes, con una cédula de prueba). Pregunta «¿cuánto
   debo de mi apartado?»: *debe pedir* los 4 últimos de la cédula; con los buenos responde; con otros no.
4. «Quiero apartar el …»: *debe dejar* la solicitud. En **Ventas → Chats** la conversación sale con
   «Solicitud»; ábrela, **Convertir en apartado**, aparta con un abono pequeño y *la tarjeta queda* «Convertida».
   Imprime la tirilla de la solicitud.
5. Al terminar, anula o cancela lo que creaste de prueba, como con cualquier venta o apartado de prueba.

### 11.6 Si algo falla en uno solo

Revisa los registros de **ese** proceso (`pm2 logs carlos-api` o `pm2 logs armando-api`) y la tabla de la
sección 9. Lo más común con dos negocios: las llaves cruzadas entre los dos `.env`, el webhook de una app
apuntando a la dirección del otro negocio, o la migración aplicada en uno solo (el chat falla con «Table
'chatsettings' doesn't exist» en los registros).

---

**Documentación oficial** (por si las pantallas cambian):

- WhatsApp Cloud API: developers.facebook.com/docs/whatsapp/cloud-api
- Webhooks de WhatsApp: developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks
- Consola de Anthropic: console.anthropic.com
- Documentación de Claude: docs.claude.com
