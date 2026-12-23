# Lista de verificación de NexSuite (Fase 17.5)

Todo lo que está **hecho pero sin verificar** en `PROGRESS.md`, ordenado como se usaría en un día de
trabajo: primero lo que se configura, luego compras e inventario, ventas, caja, garantías, gastos e
informes, y al final seguridad y producción. Cada punto dice **qué hacer** y **qué debes ver**.

Cómo usarla:

- Pruébala en tu base de **desarrollo** (no en la real), con un usuario Developer o Administrador y,
  donde se indique, con un usuario de otro rol (Gerente o Cajero / vendedor) para ver lo que le
  cambia.
- Marca `[x]` lo que funcione. Si algo no funciona, anota qué hiciste y qué viste: eso basta para
  corregirlo.
- Al terminar cada bloque, dile al asistente «verifiqué el bloque N»: él marca esas filas como
  `verificado` en `PROGRESS.md`.

> Lo que ya marcaste como verificado antes (seguridad base, compras con cuentas por pagar, A7, etc.)
> no se repite aquí.

---

## 1. Configuración inicial

- [ ] **Datos del negocio** (Configuración → Datos del negocio): llena nombre, NIT, teléfono, correo,
      dirección, ciudad y pie. *Debes ver* la vista previa de la tirilla cambiar mientras escribes y,
      al guardar, «Último cambio: tú · fecha». Un usuario sin «Configurar el negocio» no ve la sección.
- [ ] **Apariencia** (Configuración): tema Claro / Noche / Automático, animaciones y tamaño del texto.
      *Debes ver* el cambio al instante y que se recuerda al recargar.
- [ ] **Menú y accesos**: el menú va Inicio → Administrativo → Compras → Inventarios → Ventas → Caja →
      Gastos → Informes → Configuración. Escribe a mano `#/inventario` y `#/administrativo` con un
      usuario que no ve la primera pantalla de esa sección: *debes* llegar a la primera que sí puede
      ver (o al inicio).
- [ ] **Inicio de sesión**: deja la cédula vacía → «Ingresa tu número de cédula». Pulsa
      «¿Olvidaste tu contraseña?» → aviso de pedírsela a un administrador.
- [ ] **Sucursales activas e inactivas** (Administrativo → Sucursales): desactiva una sucursal con
      existencias → *te dice por qué no* (unidades, turnos, fiados o compras en borrador). Desactiva una
      vacía → etiqueta «Inactiva», sale del selector del encabezado y ofrece «Activar».
- [ ] **Cajas** (Caja → Cajas): cada caja con «Abre sola 08:00 – 19:00» y la base del día ($550.000);
      marca un **día sin abrir** para una sucursal y comprueba que ese día no abre.

## 2. Usuarios, roles y alcance por sucursal

- [ ] **Usuarios** con un Gerente de una sola sucursal: *solo ve* a los usuarios de su sucursal; la
      ficha de otro responde «no existe». En Sucursales ve solo la suya.
- [ ] **Asignar sucursales a un usuario** con ese Gerente: *solo le salen* sus sucursales.
- [ ] **Roles** (Administrativo → Roles): aparecen los permisos nuevos «Reabrir turnos contados»
      (Caja) y «Configurar el negocio» (Administrativo · Configuración del negocio).
- [ ] **Auditoría**: un intento de sesión con clave errada aparece **sin autor** y no impide eliminar
      a ese usuario si no tiene más historial.

## 3. Catálogo, compras e inventario

- [ ] **Categorías y productos**: crear, editar, nombre de categoría hasta 100 letras; precio de venta
      0 → no lo deja.
- [ ] **Producto con SKU vacío al editar** → queda con su `PRD-000123`.
- [ ] **Asignar a sucursales** al crear un producto (con y sin IMEI) y **Asignar a otra sucursal**
      desde su ficha.
- [ ] **Ajustar existencias** (aumentar / disminuir con motivo) con y sin serial.
- [ ] **Archivar** un producto con historia y **Restaurarlo** desde el filtro Archivados.
- [ ] **Ficha del proveedor** (Compras → Proveedores → Ver): compras, lo que se debe, productos y
      unidades que nos vendió.
- [ ] **Compra que documenta lo ya cargado**: a un producto que ya tiene existencias sin compra, al
      agregarlo a una compra *debe ofrecer* «Documentar lo cargado» y no sumar otra vez.
- [ ] **Compra compartida** con una sucursal ajena, vista por un Gerente: *solo consulta* («solo
      puedes consultarla»), sin Editar, Confirmar ni Abonar.
- [ ] **Traslados**: un producto inactivo → no lo deja trasladar. Un traslado que falla no deja el
      producto con 0 en el destino.

## 4. Ventas, clientes y cartera

- [ ] **Clientes** (Ventas → Clientes): crear, cupo de crédito y plazo.
- [ ] **Vender** con caja compartida: un vendedor sin turno propio elige la caja abierta y el vendedor.
- [ ] Venta de contado con vueltas, mixta (efectivo + Nequi) y fiada (dentro del cupo).
- [ ] **Comprobante**: tirilla y carta con los **datos del negocio** de la sección 1 y los de la
      sucursal; los 4 botones bien acomodados en la ventana «Venta registrada».
- [ ] **Cartera** (Ventas → Cartera): estado de cuenta, abono en efectivo (entra a la caja elegida) y
      por Nequi, anular abono, cargar y anular saldo inicial.
- [ ] **Reportes** (Ventas → Reportes): Hoy / Ayer / Este mes / Mes anterior, filtro por vendedor,
      animaciones, «Ver las ventas».
- [ ] **Balance mensual** (botón en Reportes → página `/ventas/balance`): tablas en pantalla, PDF y
      Excel; en el PDF las filas largas crecen con su texto y los negativos salen «-$550.000».
- [ ] **Inicio**: gráficas de 7 días / 30 días / 12 meses con datos reales y la ganancia después de
      gastos (con «Ver costos»).

## 5. Caja

- [ ] **Caja automática**: la caja abre sola a su hora con la base del día y a las 19:00 queda «Por
      contar».
- [ ] **Mi caja de hoy** como **vendedor sin «Ver turnos»**: *no ve* el efectivo esperado; al contar,
      la nota es opcional y solo ve «Contaste $…» y lo que entrega.
- [ ] **Mi caja de hoy** como administrador: ve el esperado y la diferencia.
- [ ] **Recibir la entrega** (Caja → Turnos): el administrador confirma el dinero recibido.
- [ ] **Reabrir conteo** (Caja → Turnos, con «Reabrir turnos contados»): con motivo, vuelve a «Por
      contar», se cuenta otra vez y el detalle muestra «Reabierto el … por … · motivo». Después de
      recibir la entrega ya no deja.
- [ ] **Pagos por medio** (Caja → Pagos por medio): lo pagado con tarjeta, Nequi, Daviplata y
      transferencia, que no entra a la caja.

## 6. Anulaciones y garantías

- [ ] **Anular una venta** con motivo: vuelven las existencias y sale del efectivo esperado; el
      comprobante se reimprime marcado ANULADA.
- [ ] **Garantía**: recibir el caso, seguirlo y entregarlo (documento en tirilla y carta con los datos
      del negocio y de la sucursal).
- [ ] **Cambiar por otro equipo** y **devolver el dinero** (desde una caja abierta o a la cuenta del
      cliente); los reportes y el balance restan la devolución.

## 7. Gastos

- [ ] **Gastos** (Gastos → Gastos): registrar con efectivo de una caja (sale del turno), fuera de caja
      y por transferencia; anular con motivo.
- [ ] **Categorías de gastos**: crear, renombrar, desactivar.
- [ ] **Gastos fijos**: «Por pagar este mes», pagar con un clic, vencidos en rojo; anular el pago
      libera el mes.
- [ ] Los gastos aparecen en **Reportes**, **Inicio** y el **Balance** (ganancia después de gastos).

## 8. Informes

- [ ] **Inventario**: existencias, bajo mínimo, rotación, mercancía quieta (30/60/90 días), Excel.
- [ ] **Compras**: por proveedor, producto y sucursal, mes a mes, por pagar por antigüedad, Excel.
- [ ] **Caja**: turnos, faltantes y sobrantes, entregas, ingresos y retiros, por medio, Excel.
- [ ] **Gastos**: por categoría, sucursal y medio, mes a mes y gastos fijos al día, Excel.
- [ ] **Comparativo mensual**: 12 meses contra el año anterior, % en verde o rojo, Excel.
- [ ] Un usuario sin «Ver costos» no ve costos ni ganancias en ninguno.

## 9. Chatbot de WhatsApp y bandeja Chats

En desarrollo, sin conectar Meta (los mensajes se ven en la bandeja; para el chatbot real sigue
`docs/CHATBOT-WHATSAPP.md`):

- [ ] **Ventas → Chats** aparece con «Ver chats»; los filtros Abiertas, Esperando, Mías, Con el asistente y
      Cerradas funcionan y la búsqueda encuentra por nombre o número.
- [ ] La **campana** del encabezado muestra cuántas esperan vendedor y abre Chats.
- [ ] Tomar, responder, devolver al asistente y cerrar (con «Atender chats»); sin ese permiso, solo se consulta.
- [ ] Una conversación de otra sucursal no se ve; las que no tienen sucursal sí.

Con Meta y Anthropic conectados (`docs/CHATBOT-WHATSAPP.md`, paso 6):

- [ ] El primer mensaje recibe el aviso de datos y una respuesta con productos reales (precio, cuántas y dónde).
- [ ] Pedir algo que no hay: dice que no hay y ofrece algo parecido, sin inventar.
- [ ] «Lo quiero comprar» pasa a un vendedor y la campana lo avisa; la respuesta desde la bandeja llega al celular.

### 9.1 Chatbot, segunda etapa: servidor (16.5 y 16.6)

La migración `20261228000000-chatbot-stage-two` ya está en desarrollo (en el VPS hay que aplicarla en las dos empresas). Las pantallas están en 9.2; el bot se
prueba con Meta conectado (`docs/CHATBOT-WHATSAPP.md`).

- [ ] Pregunta por un producto con oferta: el asistente dice el precio normal y el de oferta, y en qué sucursales vale.
- [ ] Pregunta por las características de un producto que las tenga en la tienda: las dice.
- [ ] «¿A qué hora abren?»: responde 8:00 a. m. a 7:00 p. m. Fuera de ese horario, al pedir un asesor llega el aviso de fuera de servicio.
- [ ] Desde el celular de un cliente registrado, «¿cuánto debo de mi apartado?»: pide los 4 últimos de la cédula; con los buenos dice el saldo; con otro número de cédula no dice nada.
- [ ] Tres veces mal los 4 dígitos: se bloquea, pasa a un asesor y queda en la auditoría.
- [ ] «Quiero apartar el …» desde un número no registrado: pide nombre y cédula, deja la solicitud y la conversación pasa a la sucursal con el motivo «Solicitud de apartado».
- [ ] Un vendedor sin «Configurar el chat» no puede cambiar los ajustes.

### 9.2 Chatbot, segunda etapa: pantallas (16.7)

- [ ] **Ventas → Chats → Ajustes** (Administrador): cambia la hora de cerrar y el mensaje de fuera de servicio; *la vista previa* muestra cómo le llega al cliente. Guarda y vuelve a abrir: *queda* con tu nombre como último cambio. Un vendedor *no ve* el botón.
- [ ] Una conversación con solicitud *sale* con la etiqueta «Solicitud» en la lista; un cliente que dio sus 4 dígitos, con «Verificado».
- [ ] En la tarjeta de la solicitud: **Convertir en pedido a caja** abre el pedido ya lleno con la nota para la caja. Envíalo: *la tarjeta queda* «Convertida: Pedido a caja #N».
- [ ] **Convertir en apartado**: Vender abre lleno y con el cliente elegido. Pide más de lo que hay: *el aviso dice* «pidió X y solo hay Y». Aparta: *la solicitud queda* convertida.
- [ ] **Descartar** con motivo: *queda* «Descartada» con el motivo.
- [ ] **Tirilla** y **Carta** de la solicitud: salen con el cliente, los productos, la sucursal y el total informativo.
- [ ] En el celular la tarjeta y los botones se ven completos.

### 9.3 Los dos negocios conectados (16.8 y 16.3)

Sigue `docs/CHATBOT-WHATSAPP.md`, sección 11, primero en Recarga Movil y luego en Mundo celumovil.

- [ ] En cada negocio, migración aplicada (`npx sequelize-cli db:migrate:status` sin la `chatbot-stage-two` pendiente) y Chats → Ajustes abre.
- [ ] Desde tu celular, el número de prueba de **cada** app contesta con los productos de **ese** negocio (no los del otro).
- [ ] La prueba 11.5 completa en los dos: oferta, horario, verificación con 4 dígitos y solicitud convertida.
- [ ] En la consola de Anthropic, el gasto de cada negocio sale en su espacio de trabajo y cada uno tiene su límite.

### 9.4 Entrenar al asistente (16.9)

Primero hay que aplicar la migración `chatbot-training` en cada negocio.

- [ ] **Ventas → Chats → Entrenar al asistente** (Administrador): escribe una regla y una pregunta frecuente, guarda y vuelve a abrir: *quedan*. Un vendedor *no ve* el botón.
- [ ] En **Probar**, escribe como cliente algo que responda tu regla (ej. «¿hacen domicilios?»): *contesta según la regla*. Cámbiala sin guardar y pregunta otra vez: *usa la nueva*.
- [ ] Pregunta por un celular que hay en una sola sucursal: *dice que pases por él a esa sucursal* y no ofrece llevarlo ni pasarlo a otra.
- [ ] Pide «quiero comprarlo»: *sale la nota* «Con un cliente real pasaría a un vendedor» y en la bandeja *no aparece* ninguna conversación nueva.
- [ ] Por WhatsApp real, la pregunta frecuente *se responde* como la escribiste.

### 9.4 bis Cambiar las reglas a mitad de conversación (16.12)

- [ ] (16.12) Escríbele al asistente, guarda un cambio en «Entrenar al asistente» y vuelve a escribirle en la misma conversación: *sigue respondiendo* (antes pasaba a un asesor con «El asistente no estuvo disponible»).

- [ ] (16.16) Pide comprar un producto que haya en varias sucursales, desde un número sin registrar: *el asistente no pregunta la sucursal y pide nombre, cédula y teléfono*. En Chats, la solicitud muestra el teléfono, también en la tirilla y la carta.
- [ ] (16.17) Escríbele al número de prueba de Mundo celumovil: *contesta el asistente de Mundo celumovil y Recarga Movil no recibe nada* (no aparece en sus Chats). Escríbele a Recarga Movil: *sigue contestando como antes*.
- [ ] (16.15) En el celular, abre la tienda en línea y toca «Pedir por WhatsApp» en un producto: *se abre el chat del chatbot con el producto escrito, y al enviarlo el asistente dice si hay y en qué sucursal*. Haz lo mismo con el carrito con dos productos.
- [ ] (16.14) Pregunta por las características de un celular del catálogo que no las tenga guardadas (ej. «¿qué cámara tiene el iPhone 14?»): *las da diciendo «según la ficha del fabricante»*; con un modelo raro o que no conoce, *no adivina y ofrece un asesor*.
- [ ] (16.13) Pregúntale al asistente «¿tienen iPhone?»: *menciona los celulares iPhone que hay* (ej. el iPhone 14 256 GB), no solo accesorios.

### 9.5 Cierre automático de los chats (16.10)
- [ ] (16.18) Mundo celumovil ya tiene su número real (321 255 4294): escríbele desde otro celular; *contesta con los productos de Mundo celumovil*. En Chats, responde como vendedor: *el mensaje le llega al cliente*.

Primero hay que aplicar la migración `chat-auto-close` en cada negocio.

- [ ] **Chats → Ajustes → Cierre automático**: pon 5 minutos y una despedida con {negocio}; *la vista previa* muestra el nombre del negocio. Guarda.
- [ ] Escríbele al WhatsApp del negocio y no respondas al asistente: a los 5 a 6 minutos *te llega la despedida* y en la bandeja la conversación *queda cerrada* con «Cerrada automáticamente».
- [ ] Vuelve a escribir: *empieza otra conversación* y no repite el aviso de datos.
- [ ] Una conversación que espera vendedor *no se cierra* a los 5 minutos; pasadas 24 horas sin mensajes del cliente, *se cierra sola* sin mandar nada.
- [ ] Deja los minutos como quieras que queden (por defecto 30).

### 9.6 Clientes con nombre de usuario de WhatsApp (16.11)

Primero hay que aplicar la migración `chat-whatsapp-usernames` en cada negocio.

- [ ] Pide a alguien que tenga nombre de usuario en WhatsApp y oculte su número que le escriba al negocio: *el asistente le responde* y en la bandeja *aparece* con su nombre y «@usuario».
- [ ] Pásalo a un vendedor y respóndele desde la bandeja: *le llega* el mensaje.
- [ ] Busca «@usuario» en la bandeja: *aparece*.
- [ ] Si pide sus apartados o su crédito, el asistente *no lo verifica* (no hay número) y lo pasa a un asesor.

## 10. Pedidos a caja desde la tablet (Fase 18)

Usa los roles **Vendedor** (tablet: arma y envía pedidos) y **Cajero** (abre la caja, cobra y recibe abonos). El rol «Cajero / vendedor» pasó a llamarse «Vendedor»: a quien maneja la caja, cámbiale el rol a «Cajero».

- [ ] **Ventas → Pedido a caja** en una tablet: busca, suma cantidades con − / +, elige el IMEI de un celular y
      envía. *Debes ver* «Pedido #N» con el total y el tiempo que le queda.
- [ ] Mientras está pendiente, en **Vender** ese producto sale con «apartadas» y el IMEI apartado no aparece.
- [ ] **Ventas → Pedidos por cobrar** (cajero con «Vender»): el pedido aparece solo, con cuenta regresiva y la
      campana avisa. Cóbralo con un cliente con cupo y parte fiada: *la venta queda a nombre del vendedor*.
- [ ] **Rechazar** con motivo: en la tablet, «Últimos pedidos» muestra «Rechazado» y el motivo.
- [ ] Deja uno sin cobrar 20 minutos: *se vence solo* y lo apartado vuelve a estar libre.

## 11. Clientes al vender y fiado a cuotas (Fase 19)

- [ ] **Vender → + Nuevo cliente** (con el rol Cajero): crea un cliente; *debe quedar elegido* en la venta y sin campos de
      cupo. Como Administrador o Gerente el formulario sí trae cupo y plazo.
- [ ] Vende fiado a un cliente con cupo: *sale* «una sola cuota el …» a su plazo. Pulsa **Pagar en cuotas**, arma 3
      cuotas y cobra. *No deja cobrar* si no suman lo fiado o si una fecha va antes que la anterior.
- [ ] El **comprobante** imprime el plan de cuotas.
- [ ] **Cartera → la cuenta del cliente**: *debe mostrar* los productos que debe (con IMEI) y las cuotas.
- [ ] Registra un abono mayor que la primera cuota: la primera sale **pagada** y la segunda con lo que falta.
- [ ] **Pedidos por cobrar → Cobrar**: también deja crear el cliente y fiar a cuotas.
- [ ] En la **tablet**, **+ Nuevo cliente** crea el cliente (el pedido sigue sin cliente; lo elige la caja).
- [ ] **Fiar sin cupo** (con el permiso «Fiar sin cupo»): a un cliente sin cupo con documento y teléfono, elige
      «Crédito (fiado)», escribe la **cuota inicial** (por ejemplo la mitad) y en **Plazo para pagar lo fiado** elige una
      sola fecha (prueba los botones de 15/30/60/90 días) o «En cuotas». *El efectivo de
      entrada entra a la caja y en la cartera queda debiendo solo el resto.* Sin documento o teléfono *no deja fiar*.

## 12. Cuadre del día en Excel (Fase 20)

- [ ] Haz un día de prueba: una venta de contado, una fiada con cuota inicial, una fiada sin dar nada, una anulada,
      un gasto y un abono. En **Ventas → Reportes → Cuadre en Excel** *debes ver* en «Cuadre del día» la ganancia de lo
      vendido, los gastos y la **GANANCIA DEL DÍA**, y en «Ventas» quién vendió cada cosa, lo que pagó y lo que debe.
- [ ] Las cifras coinciden con la pantalla de Reportes e Inicio del mismo día.
- [ ] Con un usuario sin «Ver costos» el Excel sale sin costos ni ganancias.

## 13. Histórico día a día (Fase 21)

- [ ] **Ventas → Reportes → Este mes**: la sección **Día a día** muestra todos los días del mes (los sin ventas en gris)
      y la fila **Total**; compárala con tu sistema anterior para unos días.
- [ ] **Cuadre en Excel** del mes: la primera hoja es **Día a día**, con título, encabezado fijo y total resaltado.
- [ ] Un turno con faltante sale en rojo y uno con sobrante en verde.

## 14. P y G y productos vendidos (Fase 22)

- [ ] **Ventas → Reportes → Balance mensual**: el bloque **Balance de P y G** y la primera hoja «P y G» del Excel (y en el
      PDF). Compara un mes con el P y G de tu sistema anterior (aquí el % es sobre las ventas netas).
- [ ] **Ventas → Reportes → Productos vendidos → Detalle**: cada producto con vendedor, código, hora, valor y comprobante;
      **Productos en Excel** lo descarga.

## 14.1 Centro de informes: catálogo (Fase 23, F1)

- [ ] **Informes → Centro de informes** muestra las tarjetas por tema (Ventas y ganancias, Mercancía, Dinero), cada una
      con su ícono, título y descripción. Con tu rol de Developer o Administrador salen las 10.
- [ ] Con un rol que tenga solo algunos permisos de *Informes · Centro de informes* (en Roles), salen solo esos;
      **Ganancias** pide además «Ver costos». Sin «Descargar informes» no sale el aviso de Excel y PDF.
- [ ] Se ve bien en celular, tablet y computador, en claro y en noche.

## 14.2 Centro de informes: la página de cada informe (Fase 23, F2)

- [ ] Abre cada uno de los 10 informes desde el catálogo. Compara **Ventas** y **Ganancias** de un mes con *Ventas →
      Reportes* y el *Balance mensual*: deben dar lo mismo.
- [ ] **Hoy, Esta semana, Este mes, Mes anterior, Este año y Otro rango** cambian las cifras; **Automático / Por día /
      Por mes** cambia las gráficas y la tabla día a día o mes a mes. Recarga la página: sigue con el mismo filtro.
- [ ] La **sucursal** de arriba filtra el informe.
- [ ] En **Caja**, los faltantes salen en rojo en la gráfica y en la tabla.
- [ ] En **Detalle**, cada pestaña muestra su tabla con buscar, ordenar, páginas y totales.
- [ ] **Excel** y **PDF** descargan el archivo con el nombre del informe y el periodo, y traen lo mismo que la pantalla.
- [ ] Con un rol sin «Ver costos», **Ganancias** dice que hace falta ese permiso; sin «Descargar informes» no salen
      los botones de descarga.
- [ ] Un periodo sin ventas (por ejemplo, un mes de hace dos años) dice «Sin movimientos en este periodo».
- [ ] **Lo que tenían las pantallas viejas está en el centro**: Inventario → *Movimientos del periodo*; Compras → *Compras
      una por una*; Caja → *Por quien contó* e *Ingresos y retiros*; Gastos → *Gastos fijos*; Comparativo con *Otro
      rango* de 12 meses → *Mes a mes contra el periodo anterior* (cada mes contra el mismo del año pasado).
- [ ] En *Configuración → Animaciones reducidas*, los números de las tarjetas salen sin contar y nada se mueve.
- [ ] El menú *Informes* tiene Centro de informes, Inventario, Compras, Caja, Gastos y Comparativo, y cada uno abre su
      página nueva. Un enlace viejo (por ejemplo `#/informes/caja`) lleva a la nueva.
- [ ] **Caja** trae arriba lo entregado al administrador, lo que falta recibir, lo de fuera de la caja e ingresos y
      retiros; en *Turnos*, quién abrió, cuánto entregó y quién lo recibió. **Comparativo** abre con los últimos 12 meses.
- [ ] Se ve bien en celular, tablet y computador, en claro y en noche.

## 14.3 Tienda en línea: administración (Fase 24)

- [ ] **Inventarios → Productos → Editar**: activa **«Mostrar en la tienda»** y agrega características (por ejemplo
      «Memoria: 128 GB»); súbelas y bájalas. Guarda y vuelve a abrir: siguen en ese orden.
- [ ] Un nombre repetido o una fila con nombre y sin valor avisa en la misma fila y no deja guardar.
- [ ] En la lista sale la etiqueta verde **«En tienda»**; **Filtrar por tienda** muestra los de la tienda o los de afuera.
- [ ] **Configuración → Datos del negocio → WhatsApp de la tienda**: escribe tu número con el 57; uno incompleto avisa.

## 14.4 Tienda en línea: lo que ven los clientes (Fase 24)

- [ ] Marca 3 o 4 productos con «Mostrar en la tienda» y pon el WhatsApp de la tienda. Abre **Tienda en línea** del menú
      (o la dirección de Configuración) en tu celular **sin iniciar sesión**.
- [ ] Salen solo los marcados, con precio y «Disponible», «Últimas unidades» o «Agotado»; uno agotado no deja agregar.
- [ ] Buscar, las categorías y ordenar por precio funcionan; al compartir el enlace se ve lo mismo.
- [ ] Entra a un producto: se ven la descripción y las características; **Pedir este por WhatsApp** abre tu chat.
- [ ] Agrega varios al carrito, cambia cantidades, pon un nombre y **Pedir por WhatsApp**: llega el pedido escrito con
      cantidades, valores y total. Cierra y vuelve a abrir la tienda: el carrito sigue ahí.
- [ ] Se ve bien en celular, tablet y computador, en claro y en noche (el botón de la luna en la tienda).
- [ ] **Productos → Subir a la tienda (N)**: sube de una vez los que ves en la lista (filtra por categoría si quieres solo
      unos); **Quitar de la tienda (N)** los quita. Pide confirmación.
- [ ] La portada cambia sola cada pocos segundos; las filas por categoría se deslizan con el dedo; al agregar sale el aviso
      «Agregado al carrito» y el número del carrito salta; el buscador de arriba busca mientras escribes.

## 14.5 Diseños de temporada (Fase 25)

- [ ] Hoy (12 nov) no hay temporada: al entrar sale el saludo normal («Buenos días / Buenas tardes…») y nada más.
- [ ] Como **Developer**, en **Configuración → Diseño de temporada (Developer)** elige **Navidad**: al instante cae nieve,
      salen las luces bajo el encabezado, la franja roja y verde y el gorro en el logo. Cierra sesión y vuelve a entrar:
      el inicio de sesión tiene nieve y gorro, y al entrar sale «¡Jo, jo, jo! Bienvenido…» **con su canción**.
- [ ] Prueba también Halloween (telarañas, murciélagos y el órgano de Bach), Año Nuevo, Amor y Amistad, Madre, Padre e
      Independencia (banderines amarillo, azul y rojo). Vuelve a **Automático** al terminar.
- [ ] Con un usuario que no sea Developer, esa sección no aparece.
- [ ] **Temporadas en este equipo → Sin adornos** quita todo solo en ese equipo; **Música de bienvenida → En silencio**
      deja el saludo sin música. **Animaciones → Reducidas** deja los adornos quietos y sin música.
- [ ] Abre **NexStore** en temporada: la portada empieza con el anuncio de la temporada, el encabezado cambia de color,
      salen los adornos y, al primer toque, el saludo con la canción (una vez por visita).
- [ ] Los adornos no tapan nada: puedes tocar botones, escribir en formularios y usar el menú normal, en celular y PC,
      en claro y en noche.
- [ ] En Navidad, cada medio minuto Papá Noel cruza la barra con sus renos; en el espacio vacío de la barra cuelgan
      bolas, estrellas y bastones; debajo del menú está el árbol con regalos y el muñeco de nieve. Lo mismo con su
      propio estilo en las demás (la bruja, el cóndor con la bandera, la avioneta de Año Nuevo…).
- [ ] Al entrar en temporada suena su canción corta (10 a 15 s): «Jingle Bells» en Navidad, el órgano de Bach en
      Halloween… La «×» del saludo la silencia. En **Configuración → Diseño de temporada** escúchalas todas (▶).

## 14.6 Espacio y archivo de la auditoría (Fase 26)

- [ ] Como **Developer**, en **Configuración → Espacio y archivo** ves cuánto ocupa la base y las tablas que más pesan.
      Con otro usuario esa sección no aparece.
- [ ] Pon `DB_STORAGE_LIMIT_MB` (el límite de tu plan de Aiven) en el `.env` del servidor y reinícialo: sale la barra
      con el % usado.
- [ ] Hoy no hay auditoría de más de 12 meses, así que dice que todo es del último año (es lo correcto). Cuando
      haya, **Descargar Excel** baja el archivo y solo entonces se puede escribir ARCHIVAR y archivar.

## 14.7 Proveedor habitual y formularios nuevos (Fase 27)

- [ ] **Productos → Nuevo producto**: está en secciones; en «Clasificación y proveedor» elige un proveedor o usa
      **Nuevo proveedor** (al guardarlo queda elegido). Guarda y vuelve a abrir: el proveedor sigue ahí.
- [ ] Con un usuario sin «Consultar proveedores» el campo no aparece y el producto se guarda igual.
- [ ] Ya no sale «Unidad de medida». Con **Nueva categoría** creas una ahí mismo y queda elegida.
- [ ] **Nuevo producto** va por pasos (Producto → Precios → Tienda → Sucursales) en una ventana ancha, con la tarjeta
      del producto armándose a la izquierda. No deja seguir sin lo obligatorio; «Atrás» y los círculos conservan lo
      escrito. En **Sucursales** asigna (con serial, los IMEI) y «Crear y asignar N unidades» lo deja listo; sin
      elegir sucursales queda pendiente. Al editar son 3 pasos y guarda desde cualquiera.
- [ ] **Compras → Nueva compra**: agrega primero ese producto: el proveedor se elige solo («Proveedor de …»).
      Confirma una compra con un producto sin proveedor: queda con el de la compra.
- [ ] Existencias iniciales de un producto con serial: el proveedor sale ya elegido.
- [ ] **Productos**: ya no hay filtro de sucursal; al cambiar la sucursal del encabezado, la lista y las unidades cambian.
      «Filtrar por proveedor» deja solo los productos de ese proveedor habitual.
- [ ] **Nuevo proveedor** (Identificación → Contacto → Ubicación) y **Nuevo usuario** (Persona → Acceso) van por pasos;
      cliente, gasto, caja y sucursal van por secciones con ícono. Todas las ventanas tienen ícono y los campos
      entran con animación.
- [ ] **Nueva compra** (sin pasos): productos a la izquierda en tarjetas numeradas que entran y salen animadas; a la
      derecha los datos de la compra y el resumen con el total; el total también junto a «Guardar borrador». A crédito
      dice cuándo vence. En celular: datos, productos y resumen, en ese orden.
- [ ] **Vender**: buscador tipo escáner, resultados en tarjetas con existencias de colores, carrito numerado que entra
      y sale animado, total grande en tarjeta oscura, «Cambios» en verde y «Cobrar» que brilla cuando ya está pagado.
- [ ] **Caja → Mi caja de hoy**: cada caja tiene su caja registradora animada (roja «VENTA» si está vendiendo, ámbar
      «CONTAR» con el cajón abierto si está por contar).
- [ ] **Registrar gasto**: el resumen de la derecha se llena mientras escribes; el monto se ve grande; los medios de
      pago son tarjetas con ícono que se marcan con ✓.
- [ ] **Nueva sucursal**: la tirilla de la derecha muestra cómo sale el comprobante y el número de la primera venta.
      **Nuevo usuario**: el carné de la derecha se arma con el nombre, el rol y la contraseña.
- [ ] En cualquier ventana con formulario, Guardar y Cancelar quedan siempre a la vista abajo (en celular, lado a
      lado). Precios con «$», la tarjeta de ganancia en verde o rojo; en claro y en noche.

## 14.8 Importar productos desde Excel (Fase 28)

Usa una copia del Excel del otro sistema (o la plantilla). Hazlo primero con pocas filas.

- [ ] Con «Todas mis sucursales» en el encabezado, **Productos → Importar Excel** pide elegir una sucursal y no deja
      subir el archivo. Con una sucursal elegida, la ventana dice en cuál se cargará.
- [ ] **Descargar plantilla** baja un Excel con los títulos y dos filas de ejemplo.
- [ ] Al soltar o elegir el .xlsx pasa a **Columnas**: cada dato ya trae su columna (por el título) y la puedes cambiar
      o dejar en «— No usar —». Un .xls viejo o un archivo que no es Excel muestran el aviso.
- [ ] **Revisión**: productos nuevos, unidades, ya existían (mismo SKU o código de barras) y con errores (fila y
      motivo); las categorías y proveedores que se van a crear; «Descargar en Excel» baja las filas malas.
- [ ] **Importar**: los productos quedan en la lista con sus existencias en esa sucursal (en Movimientos como
      «Inventario inicial») y las categorías nuevas en Categorías.
- [ ] En **Compras → Proveedores** los creados salen con la etiqueta **«Por completar»**; al editarlos y llenar sus datos
      la etiqueta desaparece.
- [ ] Subir el mismo Excel otra vez: todo sale como «ya existía» (lo que tenga SKU o código de barras).
- [ ] Un usuario sin «Ver costos» importa sin columna de costo (el costo queda en 0).
- [ ] **Varias sucursales:** importa un Excel en la sucursal 1; elige la sucursal 2 y sube su Excel con algunos productos
      iguales (mismo SKU, o sin SKU pero el mismo nombre): la revisión los muestra en **«Ya existían: se les carga la
      cantidad en …»** y al importar **no se crean otra vez** (en Productos sale uno solo, con su cantidad en cada
      sucursal). Si el Excel trae otro precio, avisa y se deja el del sistema.

## 14.9 Logo y nombre de la empresa (Fase 29)

- [ ] **Configuración → Datos del negocio → Logo de la empresa**: suelta o elige un PNG, JPG o WebP; sale «Nuevo logo
      listo» con su tamaño y la vista previa (encabezado, inicio de sesión, comprobante y pestaña) se ve con él.
      **Guardar logo** → ya se ve en el encabezado y en el ícono de la pestaña.
- [ ] Cambia el **Nombre del negocio** y guarda: el encabezado y la pestaña dicen ese nombre.
- [ ] Cierra sesión: el **inicio de sesión** muestra el logo y el nombre de la empresa, y abajo «© año · Empresa ·
      Hecho por NEXOON».
- [ ] La **tienda en línea** tiene el logo y el nombre de la empresa (encabezado, bienvenida, pie con «Hecho por
      NEXOON» y la pestaña); el mensaje de WhatsApp dice «Pedido desde <empresa>».
- [ ] Un **comprobante de venta** (tirilla y carta), el **balance** en PDF y en Excel y un **informe** en PDF salen
      con el logo arriba; los PDF dicen «Hecho por NEXOON» al pie.
- [ ] Las vistas previas de **Nueva sucursal** y del **carné** del usuario usan el logo de la empresa.
- [ ] Escribe un **Eslogan** y guarda: el nombre se ve como **letrero** (mayúsculas, rojo, el eslogan debajo entre
      dos líneas) en el inicio de sesión, el encabezado (eslogan en pantallas anchas) y la tienda; el comprobante
      lo trae debajo del nombre. Bórralo y guarda: el nombre vuelve al estilo de NexSuite (cursiva, primera palabra
      en rojo).
- [ ] **Quitar** el logo: todo vuelve al de NexSuite.
- [ ] **Comprobante de venta** renovado: en la tirilla la **sucursal de venta** sale en un bloque negro con su nombre
      grande y el número del comprobante grande; el TOTAL en una barra negra. En carta, la sucursal en una banda
      resaltada, el número en una tarjeta arriba a la derecha y el TOTAL en rojo. Los descuentos salen con «-».
- [ ] Un usuario sin «Configurar el negocio» no ve la tarjeta del logo.
- [ ] En celular (375 px) nada se sale de la pantalla; en modo noche el logo se ve.

## 14.10 Apartados (Fase 30)

Dale los permisos de apartados a los roles que los usan (**Administrativo → Roles → Ventas · Apartados**).

- [ ] En **Vender** arma un carrito (un producto por cantidad y un celular con su IMEI) y toca **«Apartar»**: elige el
      cliente, escribe un abono pequeño en efectivo y aparta. Se abre la ficha del apartado y el carrito queda vacío.
- [ ] Ese celular ya no sale para vender (ni en Vender ni en la tienda) y la cantidad apartada no se puede vender,
      trasladar ni ajustar hacia abajo.
- [ ] **Caja → Mi caja de hoy**: el abono en efectivo aparece como ingreso «Abono al apartado APT-…».
- [ ] **Ventas → Apartados**: está en «Vigentes» con su barra; ábrelo y **Abona** por Nequi con referencia (sale en
      **Pagos por medio**); imprime la **Tirilla** y descarga la **Carta**.
- [ ] Sube el precio del producto y luego **Entrega**: la venta sale con el precio del día en que se apartó, pagada con
      «Abonos del apartado», y la caja no vuelve a sumar ese dinero. Esa venta no se puede anular.
- [ ] Otro apartado: **Entregar** con saldo pendiente avisa que lo que falta queda fiado (con cupo del cliente).
- [ ] Otro: **Cancelar** pide el motivo y cómo se devuelve; en efectivo sale de la caja y el producto queda libre.
- [ ] **Ampliar fecha** no deja pasar los días máximos de Datos del negocio (cámbialos ahí y prueba).
- [ ] Al día siguiente de la fecha límite el apartado pasa a **Vencidos** y sale en **Dinero por devolver**; la campana
      lo avisa; **Devolver** lo deja en $0.

## 14.11 Ofertas al vender (Fase 31.3)

Antes: crea en **Ventas → Ofertas** un regalo (por ejemplo, cabina → manos libres o teléfono) y un combo (vidrio + funda).

- [ ] En **Vender** agrega la cabina: sale la etiqueta «Cabina con regalo» y abajo el **OBSEQUIO** en $0 con el primer regalo que haya.
- [ ] Cambia el regalo por otro de la lista; quítalo («El cliente no lo quiere») y vuélvelo a agregar.
- [ ] Si un regalo es un celular: «Elegir IMEI», marca uno y «Regalar 1 unidad».
- [ ] Agrega el vidrio y la funda: cada línea muestra «Kit protección − $…» y el total resta **Ofertas** aparte de los descuentos.
- [ ] Cobra: la venta sale por el total con ofertas; el regalo sale de las existencias (o su IMEI queda vendido).
- [ ] En la oferta (Ventas → Ofertas) sube el contador de usos.
- [ ] En **Pedido a caja** (tablet) arma lo mismo: sale el total con ofertas y el aviso «Le toca regalo».
- [ ] En **Pedidos por cobrar** → Cobrar: el total ya trae las ofertas; elige el regalo y cobra.
- [ ] Anula una de esas ventas: el uso de la oferta se devuelve.

Ojo: en la tarjeta del pedido en la lista de «Pedidos por cobrar» y en «Mis pedidos en caja» el valor es el de lista (sin ofertas); el cobro sí las aplica.

## 14.12 Ofertas: comprobante, tienda e informe (Fase 31.4)

- [ ] Vende algo con regalo y con precio especial e imprime la **tirilla** y la **carta**: el regalo dice «OBSEQUIO · oferta» en $0 (GRATIS en la carta); la línea con oferta dice «Oferta: …»; los totales muestran Obsequios, Ofertas y Descuentos por separado y abajo «Ahorraste $…».
- [ ] En **Ventas → historial**, abre esa venta: el regalo dice «🎁 Obsequio · oferta» y «Gratis».
- [ ] Marca «Mostrar en la tienda» en los productos de una oferta de **todas las sucursales** y abre la tienda: la tarjeta lleva su etiqueta y, si es precio especial, el precio normal tachado.
- [ ] En la portada sale la sección **Ofertas** con una tarjeta por oferta y «Productos en oferta».
- [ ] Agrega al carrito un producto con precio especial: el carrito y el mensaje de WhatsApp usan el precio de oferta; uno con regalo anota «(oferta: Lleva gratis …)».
- [ ] Una oferta de solo algunas sucursales **no** sale en la tienda.
- [ ] **Informes → Ofertas**: ventas con oferta, ahorro, regalos y, con «Ver costos», lo que costaron; descarga Excel y PDF.
- [ ] Un usuario sin «Ver costos» abre el informe y no ve el costo de los regalos.

## 14.13 Compra abierta con varios proveedores (Fase 32.2)

- [ ] **Compras → Nueva compra**: escribe un nombre (o déjalo vacío: queda «Compra del …») y créala. Se abre vacía.
- [ ] **Agregar productos**: elige un proveedor y sus productos con las cantidades por sucursal. No pide fecha, factura ni forma de pago.
- [ ] Agrega productos de **otro proveedor**: la compra muestra una tarjeta por proveedor y arriba el total, lo que vale a precio de venta y la ganancia esperada.
- [ ] Quita un producto; si era el único de ese proveedor, el proveedor sale de la compra.
- [ ] **Editar productos de…** un proveedor: cambia una cantidad y guarda.
- [ ] Antes de confirmar, las existencias no cambian.
- [ ] **Confirmar compra**: un proveedor de contado y otro a crédito con días y factura. Entra la mercancía; el de crédito aparece en Cuentas por pagar y se le puede abonar desde la compra.
- [ ] En la lista, la compra sale como CP-… con sus proveedores; las compras de antes (OC-…) se ven igual que siempre.
- [ ] **Compra de un proveedor** sigue funcionando como antes.
- [ ] Anula una compra abierta en borrador: queda anulada con sus proveedores.

## 14.14 «¿A qué compra va?» en Nuevo producto (Fase 32.3)

- [ ] Abre una compra en **Compras → Nueva compra**.
- [ ] En **Inventarios → Productos → Nuevo producto**, llena los pasos (con su proveedor y su costo). En **Sucursales** sale «¿A qué compra va?» con la compra en **Recientes · últimas 24 horas**.
- [ ] Elígela, pon las cantidades por sucursal y pulsa «Crear y agregar a …»: el producto se crea con 0 unidades.
- [ ] En Compras, la compra ya tiene ese producto con su proveedor, su costo y sus cantidades.
- [ ] Crea otro producto de **otro proveedor** a la misma compra: aparece como segundo proveedor.
- [ ] Una compra de hace más de un día sale en **Anteriores**; una confirmada o anulada no sale.
- [ ] Con «Ninguna», el producto se crea como siempre (inventario inicial).
- [ ] Confirma la compra: las unidades entran a las sucursales.

## 14.15 Agregar productos a una compra confirmada (Fase 32.4)

- [ ] En **Compras**, una compra confirmada tiene el botón **+** al lado del ojito; también «Agregar productos» dentro de su detalle.
- [ ] Agrega un producto nuevo y más unidades de uno que ya tenía: «Agregar y cargar al inventario».
- [ ] Las existencias suben de una vez en cada sucursal; el producto repetido suma sus unidades.
- [ ] El total de la compra sube. De **contado** sigue pagada; a **crédito** sube el saldo en Cuentas por pagar (el vencimiento no cambia).
- [ ] Con un celular: pide un IMEI por unidad; quedan disponibles para vender.
- [ ] En una compra con varios proveedores, «Agregar productos de …» en cada proveedor.
- [ ] Una compra en borrador o anulada no tiene el botón **+**.
- [ ] El buscador de Compras se ve completo y los filtros alineados.

## 14.16 Subcategorías (Fase 33.1 y 33.2)

- [ ] En **Inventarios → Categorías** cada categoría muestra sus subcategorías como etiquetas, con «Agregar» o «Ver».
- [ ] En «Ver» o «Agregar»: crea «Samsung» e «iPhone» en Teléfonos. Repetir «samsung» en Teléfonos no se deja; en Accesorios sí.
- [ ] Renombra y desactiva una subcategoría (sale tachada en la tabla). Una con productos no se puede eliminar; una sin productos sí.
- [ ] Una categoría con subcategorías no se puede eliminar (desactívala o elimina primero sus subcategorías).
- [ ] El buscador de Categorías también encuentra por la subcategoría.
- [ ] En **Nuevo producto**, al elegir Teléfonos sale «Subcategoría (opcional)» con sus subcategorías activas; «Nueva subcategoría» la crea y la deja elegida.
- [ ] Si cambias la categoría, la subcategoría se borra y salen las de la nueva categoría.
- [ ] Edita un producto viejo y ponle subcategoría; quitarla también se puede.
- [ ] En **Productos** la columna dice «Teléfonos · Samsung»; al filtrar por Teléfonos aparece el filtro «Subcategoría»; buscar «samsung» trae los de esa subcategoría.
- [ ] En **Auditoría** aparece el área «Subcategorías».

## 14.17 Subcategorías en la tienda, el chatbot, la importación y los informes (Fase 33.3)

- [ ] En **NexStore**, al entrar a Teléfonos salen los botones «Todos · Samsung · …» con cuántos productos tiene cada uno, y filtran.
- [ ] La ficha del producto dice «Teléfonos · Samsung» y la ruta de arriba lleva a esa subcategoría.
- [ ] Buscar «samsung» en la tienda trae los de esa subcategoría.
- [ ] El chatbot de WhatsApp encuentra un producto por su subcategoría (ej. «tienen samsung?»).
- [ ] **Importar desde Excel** con una columna «Subcategoría»: la vista previa dice «Teléfonos · Samsung» y avisa qué subcategorías nuevas se van a crear; al importar quedan en su categoría. Una subcategoría inactiva no deja entrar la fila.
- [ ] Una columna «Marca» sigue tomándose como **Proveedor**, como antes.
- [ ] **Informes → Productos**: «Los más vendidos» y «Con existencias y sin ventas» tienen la columna Subcategoría.
- [ ] **Productos vendidos con detalle**: la categoría sale con su subcategoría, y el Excel tiene la columna Subcategoría.

## 14.18 Sistecrédito, Addi y Alocrédito (Fase 34)

- [ ] En **Vender**, la lista de medios trae Sistecrédito, Addi y Alocrédito; se cobra una venta con cada uno, con su referencia.
- [ ] Pago mixto: una parte en efectivo y el resto por Addi; a la caja solo entra el efectivo.
- [ ] **Cobrar pedido** también los ofrece.
- [ ] Una venta fiada no deja usarlos: la cuota inicial no los muestra y, si se combinan con fiado, avisa antes de cobrar.
- [ ] El **comprobante** dice «Sistecrédito», «Addi» o «Alocrédito» con su valor y referencia.
- [ ] **Pagos por medio** los muestra con su nombre, su total y su filtro; el turno los muestra en «Fuera de la caja».
- [ ] Los **abonos** de apartados y del fiado no los ofrecen.
- [ ] **Informes** de ventas y de caja (y su Excel) los muestran por medio.

## 14.19 Tirilla del cuadre (Fase 35)

- [ ] Al contar la caja en **Mi caja**, sale «Imprimir cuadre» e imprime en la térmica: ventas, por vendedor, por medio, efectivo, ENTREGA y firmas.
- [ ] Un cajero sin «Ver turnos» imprime su tirilla **sin** «Debería haber» ni la diferencia; tú (con «Ver turnos») la ves con «Cuadra / Sobran / Faltan».
- [ ] «Por vendedor» trae solo las ventas y el total de cada uno (sin ganancia); el costo y la utilidad salen al final de TOTALES, solo con «Ver costos».
- [ ] En **Caja → Turnos**, el detalle de un turno contado tiene «Imprimir cuadre» para reimprimirla.
- [ ] En **Ventas → Reportes** (un solo día), «Tirilla del día» trae las ventas, los vendedores, los medios, cada caja con su entrega y la ganancia del día.
- [ ] Con el turno todavía vendiendo no deja imprimir el cuadre (primero se cuenta).
- [ ] La sección **TOTALES** sigue la cascada de tu tirilla anterior: venta neta − electrónicos − crédito = saldo efectivo, − gastos, − proveedores (día), + abonos = **Efectivo disponible**; efectivo final (contado); costo real, % y $ utilidad.
- [ ] Las cifras de TOTALES cuadran con un día real que conozcas.
- [ ] Las tirillas terminan con «Facturado por NEXOON».
- [ ] La tirilla que se imprime al contar la caja **no** trae costo, % ni utilidad; después de que el administrador da «Recibir», al reimprimirla desde Caja → Turnos sí los trae.

## 14.20 Precio de compra al vender, paginación y orden de productos (Fase 36)

- [ ] En **Vender**, con «Ver costos», la búsqueda dice «Compra $X» debajo del precio, y cada línea «Precio de compra $X c/u» con la ganancia.
- [ ] Un descuento que pasa la ganancia pone la línea en rojo: «Pierdes $X».
- [ ] Un vendedor **sin** «Ver costos» no ve el precio de compra en ningún lado.
- [ ] **Productos** muestra 50 por página con «Anterior / Siguiente» y el total.
- [ ] «Ordenar»: Nombre A→Z, Z→A, primero el más antiguo y primero el más reciente; al buscar o filtrar vuelve a la página 1.

## 14.21 Volver a vender un turno por contar (Fase 37)

- [ ] Una caja de hoy que quedó «por contar» tiene «Volver a vender» (Mi caja de hoy y Caja → Turnos); al confirmarlo vuelve a «Vendiendo» con lo vendido antes.
- [ ] Pasada su hora de cierre, el reloj ya no la detiene: se cierra con «Contar y cerrar ya», y la tirilla trae todo el turno.
- [ ] Un turno de ayer por contar no deja volver a vender; si la caja ya tiene otro turno vendiendo, tampoco.
- [ ] En Roles aparece «Volver a vender un turno por contar», marcado en todos los roles; al quitárselo a uno, ese rol ya no ve el botón.

## 14.22 Conteo por denominaciones (Fase 38)

- [ ] En «Contar la caja», «Contar por billetes y monedas» abre la tabla; al escribir cuántos hay de cada valor sale el subtotal y el total llena «Efectivo contado».
- [ ] «Escribir el total» vuelve a escribir el total a mano (sin detalle).
- [ ] Al guardar, la tirilla del cuadre trae «CONTEO POR DENOMINACIÓN» y el detalle del turno (Caja → Turnos) lo muestra.
- [ ] Al reabrir el conteo, el detalle anterior se borra (queda en la auditoría).
- [ ] «Contar la caja» abre primero con la tabla de billetes; «Escribir el total» permite contar sin billetes.
- [ ] Al dar «Recibir», se abre el turno con «Imprimir cuadre del administrador»: dice «CUADRE DE CAJA · ADMINISTRADOR» y trae la ganancia por vendedor y la utilidad; la del cajero no.
- [ ] Un cajero (aunque tenga «Ver turnos» o «Ver costos», como en la empresa de Carlos) que abre un turno ya recibido en Caja → Turnos ve «Imprimir cuadre» y le sale la tirilla del cajero, sin ganancias ni utilidad.

## 14.23 Comprobante por correo (Fase 39)

- [ ] Con `bash ~/set-mail.sh carlos` (y armando) el script dice «Gmail aceptó la cuenta».
- [ ] En una venta, «Enviar por correo» a tu propio correo: llega con el PDF adjunto y el remitente con el nombre del negocio.
- [ ] Si respondes ese correo, la respuesta va al correo de la sucursal.

## 14.24 Medios de pago del negocio (Fase 40)

- [ ] Configuración → Medios de pago: crea «Bancolombia» (Transferencia) y aparece en la lista.
- [ ] Al vender (POS y cobrar pedido) sale Bancolombia en «Medio»; la venta se registra y no suma a la caja.
- [ ] En el cuadre del turno, la tirilla y Caja → Pagos sale «Bancolombia» con su valor.
- [ ] En un abono de crédito y en uno de apartado se puede elegir Bancolombia; Addi, Sistecrédito y Alocrédito no salen ahí.
- [ ] Oculta Daviplata: ya no aparece al cobrar; las ventas viejas con Daviplata siguen diciendo «Daviplata».
- [ ] Renombra Bancolombia: las ventas viejas muestran el nombre nuevo.
- [ ] Un usuario sin «Configurar medios de pago» no ve la sección en Configuración.

## 14.25 Terceros de Gastos (Fase 41)

Antes de probar en desarrollo hay que aplicar la migración `20261218000000-expense-third-parties`
(ver `PLAN-TERCEROS.md`).

- [ ] Gastos → «Terceros» (con «Configurar gastos»): abre la lista con búsqueda y Activos / Inactivos / Todos.
- [ ] «Nuevo tercero»: pide los mismos datos del proveedor (tipo de organización, documento, nombre, teléfono, correo, dirección, departamento, ciudad; contacto opcional). Con NIT, el DV sale solo.
- [ ] Crear otro tercero con el mismo tipo y número de documento: avisa «Ya existe un tercero con …».
- [ ] Editar un tercero: los cambios se ven en la lista y en su ficha (ojito).
- [ ] Registrar gasto: el selector se llama «Tercero» (ya no «Proveedor») y solo muestra los activos; si no se elige, sale «A quién se le pagó».
- [ ] El gasto registrado muestra el tercero en la lista y en su detalle; la búsqueda de gastos lo encuentra por el nombre del tercero.
- [ ] Gastos fijos: se puede elegir un tercero; al pagar el mes, el gasto ya trae ese tercero.
- [ ] Un tercero con gastos no se puede eliminar (botón apagado); se desactiva y deja de salir al registrar.
- [ ] Un tercero sin gastos se elimina.
- [ ] Un usuario que registra gastos pero no tiene «Configurar gastos» no ve el botón «Terceros», pero sí elige terceros al registrar.
- [ ] Los proveedores de Compras ya no aparecen en Gastos y siguen igual en Compras.

## 14.26 Comprobante de egreso de un gasto (Fase 42)

Sin migración (ver `PLAN-COMPROBANTE-GASTO.md`).

- [ ] Registra un gasto con tercero y transferencia (con referencia y factura): al guardar se abre «Gasto registrado» con «Imprimir tirilla», «Imprimir carta» y «Descargar PDF».
- [ ] La tirilla sale en la térmica (80 mm) con el logo y los datos del negocio, la sucursal, «COMPROBANTE DE EGRESO» y el número GTO-…, el gasto, el tercero con su documento, teléfono, correo y dirección, el VALOR PAGADO, el medio, la referencia, la factura, quién lo registró y las firmas «Entregó» y «Recibió».
- [ ] La carta muestra lo mismo en una hoja, con el diseño de los comprobantes de venta.
- [ ] «Descargar PDF» baja el archivo `GTO-….pdf`.
- [ ] Un gasto en efectivo de una caja dice de qué caja y qué turno salió; uno fuera de caja dice que no tocó ninguna caja.
- [ ] El pago del mes de un gasto fijo muestra el gasto fijo, el mes y el monto aproximado.
- [ ] Un gasto general dice «General del negocio».
- [ ] Desde la lista, el ojito de cualquier gasto permite reimprimir su comprobante; buscando el número GTO-… se encuentra.
- [ ] Un gasto anulado se imprime marcado ANULADO, con el motivo, quién y cuándo.
- [ ] Quien solo registra gastos puede imprimir el comprobante del gasto que acaba de registrar.

## 14.27 Descuento en el pedido a caja (Fase 43)

Migración `20261219000000-sale-order-discounts` (ver `PLAN-DESCUENTO-PEDIDO.md`). Para que el vendedor ponga descuentos, dale «Dar descuentos» a su rol en Roles.

- [ ] Con «Dar descuentos», en Pedido a caja cada producto tiene «Descuento ($)» y abajo «Descuento al pedido ($)»; al poner uno aparece «Motivo del descuento» (opcional).
- [ ] Los totales muestran Subtotal, Ofertas (si hay), Descuentos y Total, y el botón «Enviar a caja» lleva el total con descuento.
- [ ] Un descuento mayor que el producto (o que lo que queda después de su oferta) o que el pedido no deja enviar y dice por qué.
- [ ] Un vendedor sin «Dar descuentos» no ve los campos de descuento.
- [ ] En Pedidos a caja la tarjeta muestra el descuento de cada producto y «Descuento del vendedor − $… · motivo», con el total ya rebajado.
- [ ] El cajero (sin «Dar descuentos») cobra el pedido por el total con descuento; la venta, el comprobante y los reportes muestran ese descuento.
- [ ] Si el cajero no está de acuerdo, rechaza el pedido con motivo y el vendedor lo ve en «Últimos pedidos».
- [ ] Un pedido sin descuento funciona igual que antes.

## 14.28 Buscar por número de venta e IMEI (Fase 44)

Sin migraciones.

- [ ] La tirilla y la carta de una venta llevan el número arriba y también al pie: «Para cambios, garantías o anulaciones presente el número …».
- [ ] En Ventas, al escribir el número de una venta de **otro día** (ej. `MOV-000050`) aparece; Desde/Hasta se apagan y el conteo dice «en todas las fechas».
- [ ] Al borrar la búsqueda vuelven las fechas de antes (hoy, si no las cambiaste).
- [ ] En Ventas, buscar el IMEI de un celular vendido encuentra su venta, aunque sea de otro día.
- [ ] En Productos, escribir un IMEI, IMEI 2 o serial (completo o al menos 5 caracteres) muestra el producto de esa unidad, aunque esté vendida o en otra sucursal.
- [ ] En Nuevo traslado, «Agregar producto» busca por nombre, SKU o código de barras (ej. «cargador samsung») y al elegir lo agrega.
- [ ] Escanear o escribir un IMEI en «Agregar producto» agrega el celular con esa unidad ya marcada; otro IMEI del mismo celular la marca también, sin repetir el producto.
- [ ] Un IMEI que no está disponible en la sucursal de origen dice «Nada en esta sucursal coincide…».

## 14.29 Inicio: Hoy, Ayer y un día del calendario (Fase 45)

- [ ] En Inicio, el periodo tiene Hoy, Ayer, 7 días, 30 días y 12 meses, y al lado un calendario.
- [ ] Hoy muestra solo las ventas de hoy (dice «hoy» debajo del total) y Ayer las de ayer.
- [ ] Elegir un día en el calendario muestra las cifras de ese día; la gráfica dice «7 días hasta el …» y termina en ese día.
- [ ] El calendario no deja elegir días futuros; elegir hoy o ayer marca su botón.
- [ ] La flecha de tendencia de un día compara con el día anterior.

## 14.31 Bodega: préstamo y venta a relacionados (Fase 47) — verificado el 2026-11-24

Servidor (47.1) y pantallas (47.2); la migración ya está en desarrollo (bodega apagada: se prende en Datos del negocio). Todo está en Inventarios → Bodega.

- [x] Con la bodega apagada no se ve en ningún lado; en Datos del negocio, «Usar la bodega» la prende (solo Administrador o Developer).
- [x] Prestar un celular por IMEI al hermano: sale de las existencias, el IMEI dice «Prestado» y no aparece para vender ni trasladar.
- [x] Prestar por cantidad un producto sin serial: no deja prestar lo apartado ni más de lo que hay.
- [x] El préstamo vence en 30 días; ampliar la fecha funciona hasta 90 días desde que se prestó.
- [x] Devolver una parte: vuelve a la sucursal y se puede vender; devolver todo cierra el préstamo.
- [x] Vender al hermano (desde un préstamo y directo): se ve costo y precio de venta, el descuento da el precio especial y avisa si queda por debajo del costo.
- [x] Pagar una parte en efectivo en una caja: entra a la caja (y sale en la tirilla del cuadre como «Abonos de relacionados»); el resto queda por cobrar.
- [x] Abonar después (Nequi o efectivo): se aplica a la venta más vieja; el de Nequi sale en Pagos por medio.
- [x] Anular un abono que entró a caja saca el dinero de una caja abierta; una venta con abonos no se anula.
- [x] Las ventas a relacionados no suman en Ventas ni en el cuadre del día; sí salen aparte en el P y G del Balance mensual y en el informe «Ventas a relacionados».
- [x] Comprobantes de préstamo y de venta (tirilla y carta) con las firmas «Entrega» y «Recibe».
- [x] Al abonar sale «Abono ABR-… registrado» con Imprimir tirilla / carta / PDF; el recibo dice a qué ventas se aplicó, lo que quedó debiendo y lo que debe hoy.
- [x] Cada abono (en la cuenta del relacionado y en la ficha de la venta) se puede volver a imprimir con «Tirilla» o «Carta»; uno anulado sale «ANULADO».
- [x] Después de recibir una devolución o ampliar el plazo aparece el comprobante del préstamo al día para imprimir.
- [x] No deja apagar la bodega con préstamos vigentes o saldo por cobrar.
- [x] Las animaciones se ven fluidas: números que cuentan, pestañas con subrayado, tarjetas en cascada, barra del plazo, pasos que se deslizan, check al terminar y línea de tiempo; con «Animaciones reducidas» todo queda quieto.
- [x] En el celular la Bodega se ve completa, sin moverse de lado.
- [x] Con la bodega apagada no aparecen la entrada del menú, el aviso del encabezado, la tarjeta del informe ni los permisos de bodega en Roles.
- [x] Un celular prestado dice «Prestado · A … hasta el …» en la ficha del producto y no se puede cambiar de estado a mano.

## 14.30 Devoluciones de venta (Fase 46)

La migración `20261220000000-sale-returns` ya está aplicada en desarrollo (2026-11-24). Usa un usuario con «Hacer devoluciones»
(Administrador o Gerente) y una caja abierta en la sucursal de la venta.

- [x] Si NexSuite ya estaba abierto antes de la migración, recarga la página (F5) para que tome los permisos nuevos.
- [x] La tirilla de la devolución imprime en desarrollo (verificado por el usuario el 2026-11-24, tras aplicar la migración de la Bodega).
- [ ] En **Ventas → Devoluciones** toca **Nueva devolución**, busca una venta del mes pasado por su número, el cliente, el IMEI o el **nombre del producto** (ej.: «cargador 25w») y elígela: se abre el asistente (si pasó el plazo lo avisa).
- [ ] Vende 2 productos cobrando una parte en **efectivo** y otra por **Nequi**. En Ventas abre la venta y toca **Devolver** → «Devolver todo» → **Siguiente**: propone el efectivo de tu caja y el Nequi por lo que se pagó con cada uno.
- [ ] Cambia el efectivo a menos: dice «Faltan $…» y no deja seguir. Vuelve a dejarlo como estaba, sigue, escribe el motivo y **Registrar devolución**: sale el check y el comprobante DEV para imprimir (tirilla y carta, con firmas).
- [ ] En otra venta de efectivo + Nequi, en el paso del dinero toca **Todo en efectivo**: todo sale de la caja y se registra.
- [ ] En una venta pagada en efectivo, en **Todo por otro medio** elige **Transferencia**: se registra sin pedir caja (sirve con la caja cerrada o sin plata) y sale en Pagos por medio en negativo.
- [ ] La venta dice **Devuelta**, ya no tiene Anular ni Devolver, y los productos volvieron a Existencias (kárdex «Devolución de venta»).
- [ ] En **Mi caja / Turnos**, el efectivo esperado bajó lo devuelto; al contar, la tirilla del turno trae «- Devoluciones en efectivo». Un cajero que cuenta a ciegas no ve cuánto había si la caja no alcanza.
- [ ] En **Pagos por medio** sale «Devolución DEV-…» en negativo por Nequi.
- [ ] Con un celular vendido por IMEI, devuelve **un solo IMEI**: la venta queda **Devuelta en parte** y ese IMEI se puede vender otra vez.
- [ ] Una venta **fiada**: primero se rebaja lo que debe (Cartera baja) y solo el resto se entrega en dinero.
- [ ] Una venta con **oferta de regalo**: al marcar el producto, el regalo se marca solo; no se puede devolver uno sin el otro.
- [ ] En **Configuración del negocio** cambia «Días para devolver una venta». Una venta más vieja dice «Fuera de plazo» y solo la devuelve quien tenga «Devolver fuera de plazo».
- [ ] **Ventas → Devoluciones**: totales del periodo por medio, búsqueda por DEV, venta, cliente, IMEI o nombre del producto, y el detalle con su comprobante.
- [ ] **Ventas → Reportes**, histórico día a día, balance mensual y Excel del cuadre: lo devuelto resta de lo vendido el día en que se devolvió.
- [x] En Reportes la tarjeta grande dice **«Vendido (neto)»** y baja con las devoluciones (verificado por el usuario el 2026-11-24); en **Inicio**, «Ventas totales» también baja.

## 14.32 Permiso «Ver ganancias» (Fase 48)

Servidor (48.1) y pantallas (48.2) hechos. Con la migración aplicada en desarrollo:

- [ ] En **Roles** aparece «Ver ganancias» y «Ver costos y márgenes» se llama ahora «Ver precio de costo». Administrador y Developer tienen los dos; Gerente, Vendedor, Cajero e Inventario no tienen «Ver ganancias».
- [ ] Con un usuario **sin** «Ver ganancias» (por ejemplo, el Gerente): en Inicio, Ventas → Reportes, el detalle de una venta, el día a día y el Excel del cuadre no aparece ninguna ganancia, utilidad, margen ni costo de lo vendido.
- [ ] Ese usuario, aunque tenga «Descargar balance mensual», no puede abrir ni descargar el **Balance mensual**.
- [ ] En el **Centro de informes** no le sale el informe de Ganancias, y el de Productos no tiene columnas de costo, ganancia ni margen.
- [ ] Le das «Ver ganancias» a ese rol en Roles y, al volver a entrar, ve todo como el Administrador.
- [ ] En **Compras**, sin «Ver ganancias», el detalle de una compra muestra lo que costó, pero no «Ganancia esperada» ni lo que vale a precio de venta.
- [ ] Sin «Ver ganancias», en **Vender** se ve el precio de compra (si tiene «Ver precio de costo») pero no «Ganancia / Pierdes»; en la ficha y el formulario del producto no sale la ganancia por unidad ni el margen.
- [ ] Sin «Ver ganancias», en Ventas → Reportes no queda un espacio vacío donde estaba la tarjeta Ganancia (en computador y en celular), y en Compras las cifras del detalle quedan parejas.

## 14.33 Permisos del rol: rediseño (Fase 49)

En **Administrativo → Roles → Permisos** de un rol que no sea del sistema:

- [ ] En computador, a la izquierda salen los módulos con «activos/total»; al hacer clic en uno solo se ven sus permisos, y la lista de módulos se queda fija al bajar.
- [ ] En el celular, los módulos son fichas que se deslizan de lado y se quedan fijas debajo del encabezado; al tocar una, la pantalla vuelve al comienzo de ese módulo.
- [ ] «Activar todos» en un grupo enciende los que faltaban y avisa cuántos; «Quitar todos» los apaga; los contadores y las barras se mueven.
- [ ] El filtro «Activos» / «Sin activar» deja ver solo esos; los grupos se pliegan y despliegan con la flecha.
- [ ] El buscador encuentra en todo el sistema (por ejemplo «anular») y cada grupo dice de qué módulo es.
- [ ] En un rol del sistema (Administrador) todo se ve pero no se puede cambiar, y no salen los botones «Activar todos / Quitar todos».

## 14.34 Celulares con cliente obligatorio (Fase 50)

- [ ] En **Vender**, al agregar un celular (por IMEI o eligiéndolo) aparece el aviso amarillo y el cliente dice «Elige el cliente»; «Cobrar» no deja seguir hasta elegirlo.
- [ ] Con «Nuevo cliente» lo creas ahí mismo, queda elegido y la venta se registra a su nombre.
- [ ] Un cargador o un producto sin IMEI se sigue vendiendo a consumidor final, sin aviso.
- [ ] En **Pedidos a caja**, un pedido con celular pide el cliente al cobrarlo; uno sin celular, no.
- [ ] La tirilla y la carta de la venta del celular salen con el nombre del cliente.

## 14.35 Celular «Vendido» sin venta (Fase 51)

- [ ] En **Inventarios → Unidades con serial**, el IMEI 866152088213550 (Honor Magic8, Tienda Movil 2) → Editar: el estado dice «Vendido (sin venta)»; cámbialo a **Disponible** y guarda.
- [ ] La existencia de ese producto en Tienda Movil 2 sube 1 y en Movimientos sale «Unidad …: Vendido → Disponible».
- [ ] Ese celular ya se puede vender normal en Vender (con su cliente).
- [ ] En **Existencias → Ajustar**, al disminuir ya no aparece el motivo «Vendido».
- [ ] Un celular vendido en una venta real sigue sin dejar cambiar el estado («Lo cambia una devolución»).

## 14.36 Compra: «Documentar lo ya cargado» desmarcado (Fase 51.2)

- [ ] En **Compras → Compra de un proveedor**, agrega un producto que se creó con existencias: «Documentar lo ya cargado» viene **sin marcar** y explica cuándo marcarlo.
- [ ] Sin marcarla, la compra solo suma lo nuevo y, al confirmar, el costo del producto queda en el promedio (ej. 1 a 270.000 + 1 a 260.000 → 265.000).
- [ ] Al marcarla salen las unidades ya cargadas, la cantidad sube sola y aparece el aviso amarillo de que pasan a valer el costo de esta compra.
- [ ] En «Agregar producto» de la compra escribes parte del nombre (ej. «samsung a15») o el SKU y salen los que coinciden; al tocar uno se agrega a la compra.
- [ ] En los IMEI de la compra, uno mal escrito, uno repetido o uno que ya existe salen en rojo con su número de línea mientras escribes; si todos están bien dice «Los N pasan».
- [ ] Al confirmar una compra nueva, su detalle muestra en cada producto el «Cálculo del costo»: antes, si se documentó lo ya cargado, lo nuevo, la cuenta y «Hoy sigue en…».
- [ ] Si después editas a mano el precio de costo del producto, el detalle de esa compra dice «Hoy está en… Editado a mano por (tu nombre) el…».
- [ ] Un usuario sin «Ver precio de costo» ve la compra pero no el cuadro del cálculo.
- [ ] Al registrar una compra o «Agregar productos», debajo de cada sucursal dice cuántas hay hoy de ese producto.

## 14.37 Pedidos entre sucursales y NIT/logo por sucursal (Fase 52)

- [ ] **Inventarios → Pedidos entre sucursales → Nuevo pedido**: buscas un producto y ves en qué sucursales hay y cuántas; tocas una, pones la cantidad y lo envías. Queda PED-… «Pendiente».
- [ ] La otra sucursal lo ve en «Para mi sucursal» y en la campana; «Atender y enviar»: elige los IMEI (o la cantidad) y puede mandar menos. Queda «En camino» y en Traslados sale «En camino».
- [ ] Mientras va en camino, en ninguna de las dos sucursales se puede vender ese IMEI; en Unidades con serial dice «En camino».
- [ ] La sucursal que pidió toca «Recibido»: entra a su inventario; si mandaron menos, queda «Recibido parcial» con el faltante.
- [ ] Rechazar (con motivo), cancelar un pendiente y «Devolver el envío» (vuelve a la que envió) funcionan; tirilla y carta del pedido.
- [ ] En **Roles**, los permisos nuevos están en «Inventarios · Pedidos entre sucursales»; Gerente e Inventario tienen los 3; Cajero / vendedor, pedir y consultar.
- [ ] **Sucursales → Editar**: pones el NIT y subes un logo; la tirilla y la carta de una venta de esa sucursal salen con ese logo y ese NIT. Otra sucursal sin logo ni NIT sigue saliendo con los de Datos del negocio.

## 14.38 Recargo de las financieras (Fase 54)

- [ ] **Configuración → Medios de pago**: a Addi le pones 10 % de recargo y se guarda.
- [ ] En **Vender**, un celular de $3.300.000 por Addi muestra «Addi paga $3.630.000»; puedes cambiar el % a mano; el resumen dice «Recargo de financieras» y «Total con recargo».
- [ ] Mixta (efectivo + Addi): el recargo solo va sobre lo de Addi; el efectivo entra a la caja igual que siempre.
- [ ] La tirilla muestra «Recargo Addi (10 %)» y el total con recargo; la ganancia de la venta no cambia; en Reportes sale «Recargo de financieras» aparte.
- [ ] En una venta vieja por Addi, «Ajustar recargo» (con el permiso) le pone el 10 % y queda en la auditoría.
- [ ] Devolver una venta con recargo devuelve también su parte del recargo por Addi.

## 14.39 Pantallas en portátiles pequeños (54.2) — verificado el 2026-11-26

Prueba en un portátil de las tiendas (1366×768 o 1280×720), con el zoom al 100 % y al 110 %:

- [x] **Vender** con un celular por Addi: Medio y Valor en una fila, Referencia y % recargo en otra, «Addi paga…» abajo a lo ancho; nada cortado. «Recargo de financieras» y «Total con recargo» se leen bien sobre el rojo.
- [x] **Cobrar pedido**: la misma fila de pago, ordenada; con Addi al 10 % el botón dice el total con recargo (el mismo valor de «Addi paga…»). — verificado el 2026-11-26
- [x] **Inicio**: los filtros de arriba no se salen; **Ventas**, **Pagos por medio** y **Reportes**: las fechas se ven completas.
- [x] **Productos**: los filtros se leen completos; **Sucursales**: el botón «Nueva sucursal» no se sale.
- [x] Ninguna pantalla tiene barra de desplazamiento horizontal (solo dentro de alguna tabla ancha).
- [x] En el celular y la tablet todo sigue como antes.

## 14.40 Auditoría legible (54.3) — verificado el 2026-11-26

- [x] En **Administrativo → Auditoría** ya no sale ningún código como `branch-request.dispatch` ni «[object Object]»: cada fila dice lo que pasó en español, el área, la hora y el número del documento.
- [x] El detalle de un **pedido entre sucursales enviado** muestra el traslado y una tabla con el nombre del producto, la cantidad y los IMEI.
- [x] El detalle de una **venta** muestra total, cliente, vendedor, productos y pagos con el nombre del medio.
- [x] El detalle de una **edición** (usuario, producto, proveedor) muestra «Qué cambió» con lo de antes tachado y lo nuevo en verde.
- [x] El filtro **Área** trae Ventas, Caja, Pedidos entre sucursales, Bodega, Gastos, etc.
- [x] Se ve bien en modo noche.

## 14.41 Guías de la actualización y dos arreglos (54.4)

- [ ] Abre los 3 PDF de `docs/manuales/Novedades-*.pdf` y revisa que lo que dicen sea como trabajan en las tiendas antes de repartirlos.
- [ ] **Sucursales → Editar** una sucursal con NIT: el campo sale con el NIT y el logo propio se ve; cambias otra cosa, guardas y el NIT sigue ahí (en la tirilla también).
- [ ] **Pedidos entre sucursales → Atender y enviar**: cada producto se ve compacto y los IMEI aparecen enseguida, sin espacio vacío.

## 14.42 Nombre de la sucursal en los comprobantes (54.5)

- [ ] **Sucursales → Editar TIENDA MOVIL 1**: en «Nombre en los comprobantes» escribe «Klick y Listo» y guarda; la vista previa lo muestra.
- [ ] Imprime la tirilla de una venta de esa sucursal: dice «SUCURSAL DE VENTA · KLICK Y LISTO».
- [ ] En el menú, el selector de sucursal y los reportes sigue saliendo «TIENDA MOVIL 1».
- [ ] Borra el campo y guarda: la tirilla vuelve a salir con «TIENDA MOVIL 1».
- [ ] (54.6) En la tirilla de una sucursal **con logo propio** ya no sale «Recarga Movil» entre el logo y el bloque de la sucursal; en una **sin logo propio** sí sigue saliendo.

## 14.43 Filtros rápidos de fechas en Ventas (55.1)

- [ ] **Ventas → Ventas** abre en **Hoy** con las ventas de hoy; debajo de los botones dice la fecha.
- [ ] **Ayer**, **Últimos 7 días**, **Últimos 15 días**, **Últimos 30 días**, **Este mes** y **Mes anterior** cambian la lista y el rango escrito.
- [ ] **Este año** trae desde el 1 de enero hasta hoy; **Por año** muestra la lista de años y al cambiarla trae ese año completo.
- [ ] **Todas** muestra todas las ventas, con páginas, y dice «Todas las fechas».
- [ ] **Elegir fechas** muestra Desde y Hasta; Hasta no deja elegir un día antes de Desde.
- [ ] Al escribir un número, cliente o IMEI en Buscar, los botones se apagan y busca en todas las fechas; al borrarlo vuelven.
- [ ] Desde **Reportes**, al abrir las ventas de un vendedor o un día, llegan con sus fechas y el botón que corresponde.
- [ ] En el celular, la fila de botones se desliza de lado sin mover la página; en el computador se ven todos.

## 14.44 Filtros por vendedor y cliente, comisiones, cambio de vendedor y billetes de la base (Fase 56)

**Filtros en Ventas**
- [ ] En **Ventas → Ventas**, debajo de las fechas, salen **Vendedor** y **Cliente** uno al lado del otro (en el celular, uno debajo del otro).
- [ ] En Vendedor, al escribir parte del nombre o la cédula salen coincidencias; al elegir uno, la lista muestra solo sus ventas y la «×» lo quita.
- [ ] En Cliente, por nombre o documento; al elegirlo salen todas las ventas que se le han hecho (con las fechas elegidas).
- [ ] Los dos filtros se combinan con las fechas; al recargar la página siguen puestos.
- [ ] Con un vendedor o cajero (solo ve sus ventas) no sale el filtro de Vendedor y solo ve sus ventas.

**Comisiones**
- [ ] En **Ventas → Comisiones → Configurar reglas**, crea «Desde $500.000 → $10.000» y «Desde $1.000.000 → 1,5 %».
- [ ] Una venta de $700.000 deja $10.000 al vendedor; una de $1.200.000 deja $18.000 (gana la regla mayor).
- [ ] Una venta de menos de $500.000 no deja comisión.
- [ ] Una venta fiada comisiona el día de la venta; una con Addi comisiona sobre el precio, sin el recargo.
- [ ] Al anular una venta su comisión desaparece de lo pendiente.
- [ ] Con una devolución parcial la comisión baja (o desaparece si quedó por debajo de $500.000).
- [ ] La tarjeta de cada vendedor muestra pendiente y pagado; al abrirla salen sus ventas y ajustes.
- [ ] **Pagar comisiones** marca todo como pagado y enseguida deja imprimir la tirilla y la carta del pago (COM-…). La caja no cambia.
- [ ] **Estado en tirilla** y **Estado en carta** imprimen las comisiones del periodo.
- [ ] Un vendedor ve solo sus comisiones; no puede ver las de otro.
- [ ] Desactivar o cambiar una regla no cambia las comisiones ya calculadas.

**Cambiar el vendedor**
- [ ] En el detalle de una venta, el administrador ve **Cambiar vendedor**; elige al correcto, escribe el motivo y guarda.
- [ ] La venta queda a nombre del nuevo, con la nota «Vendedor cambiado el … por …: de … a … · motivo».
- [ ] La comisión pasa al nuevo vendedor (si ya estaba pagada, al anterior le sale un ajuste negativo para su siguiente pago).
- [ ] Un vendedor, un cajero y un gerente **no** ven el botón.
- [ ] El cambio sale en **Auditoría**.

**Billetes de la base**
- [ ] Al contar la caja por billetes y monedas, sale **«Qué dejar en la caja»** con cuántos de cada valor dejar y cuántos entregar; lo que se deja suma la base.
- [ ] Se dejan las monedas y los billetes pequeños; se entregan los grandes.
- [ ] Si no hay cambio para dejar la base exacta, avisa cuánto falta.
- [ ] La **tirilla del cuadre** trae «DEJAR EN LA CAJA (BASE)» y «ENTREGAR» billete por billete.
- [ ] El detalle del turno (Caja → Turnos) muestra qué se dejó y qué se entregó.
- [ ] Al escribir el total a mano (sin billetes) todo funciona como antes.

## 14.45 Comisiones por categoría, subcategoría o producto, con tramos (Fase 56.1)

- [ ] En **Ventas → Comisiones → Configurar reglas**, la regla de antes aparece como «Todos los productos» con sus tramos y da lo mismo que antes.
- [ ] **Nueva regla** para una categoría (por ejemplo Celulares) con tres tramos: de $300.000 a $400.000 → $5.000; de $400.001 a $1.000.000 → $10.000; de $1.000.001 en adelante → 1,5 %.
- [ ] Al tocar **+ Agregar tramo**, el nuevo empieza donde terminó el anterior.
- [ ] Un celular de $350.000 deja $5.000; uno de $400.000 también $5.000; uno de $1.200.000 deja $18.000; uno de $250.000 no deja nada.
- [ ] Una regla por **subcategoría** (por ejemplo iPhone) le gana a la de Celulares para los iPhone.
- [ ] (Opcional) Una regla por **producto**: se busca el producto por nombre o código, y le gana a su subcategoría y categoría.
- [ ] Una venta con un celular y accesorios da dos comisiones (Celulares y Todos los productos) que se suman; en el detalle del vendedor sale una línea por cada una con su tramo.
- [ ] Con un descuento a toda la venta, la comisión se calcula sobre lo que de verdad se cobró de cada producto.
- [ ] Al devolver solo un accesorio, baja solo la comisión de los accesorios; la del celular sigue igual.
- [ ] Si los tramos se cruzan, o hay un tramo sin «Hasta» que no es el último, la ventana avisa y no guarda.
- [ ] No deja crear dos reglas activas para lo mismo (misma sucursal y mismos productos).
- [ ] Cambiar los tramos de una regla no cambia las comisiones ya calculadas.
- [ ] En el celular, cada tramo se ve como una tarjeta y se puede quitar con la «×».
- [ ] La tirilla y la carta del estado y del pago dicen el grupo y el tramo.

## 14.46 Rifas en Ofertas y Regalo más fácil (Fase 57)

- [ ] **Ofertas → Nueva oferta → Regalo**: se ven los 3 pasos (qué compra, qué se lleva gratis, cuántos) y la vista previa cambia mientras se llena.
- [ ] **Nueva oferta → Rifa**: sin premio, sin fecha del sorteo o sin productos no deja guardar.
- [ ] Crear «Rifa de Navidad» con premio, fecha y un producto (por ejemplo un parlante). La tarjeta dice «Participa en la rifa de … · sorteo el …».
- [ ] En **Vender**, al agregar 2 parlantes sale el aviso morado «Participa en la rifa … · 2 oportunidades»; el total no cambia.
- [ ] Con una oferta de precio sobre el mismo producto, se aplican las dos (precio especial y rifa).
- [ ] La tirilla y la carta de esa venta traen el recuadro de la rifa; el detalle de la venta también.
- [ ] **Ver participantes** muestra la venta con el cliente (o «Consumidor final»), su documento, teléfono y 2 oportunidades; el buscador encuentra por documento o número de venta.
- [ ] **Imprimir lista** y **Descargar** dan el PDF carta con los participantes.
- [ ] Anular esa venta (turno abierto): en la lista queda tachada y las oportunidades bajan.
- [ ] Devolver 1 de 2 parlantes: la venta queda con 1 oportunidad.
- [ ] Con límite de 2 oportunidades, una venta de 3 da solo 2 y la oferta queda agotada.
- [ ] Una rifa que empieza en el futuro no da participación todavía.
- [ ] Al cobrar un **pedido a caja** con el producto de la rifa también sale el aviso.

## 14.47 Elegir proveedor sin ver sus datos (Fase 58)

- [ ] En Administrativo → Roles, «Compras · Proveedores» muestra «Ver proveedores» y el nuevo «Elegir proveedor (solo el nombre)».
- [ ] Cajero, Gerente de sucursal y Vendedor ya no tienen «Ver proveedores» y sí «Elegir proveedor»; Inventario tiene los dos.
- [ ] Con un cajero: el menú Compras → Proveedores no sale y #/compras/proveedores no abre.
- [ ] Con un usuario que crea productos pero solo tiene «Elegir proveedor»: en Nuevo producto la lista de proveedores sale con los nombres y se guarda el producto con su proveedor.
- [ ] En Unidades con serial y en la ficha del producto, ese usuario ve el nombre del proveedor pero no su teléfono ni su correo; el administrador sí los ve.
- [ ] En una garantía, el teléfono del proveedor sale solo para quien tiene «Ver proveedores».
- [ ] Si a un rol hecho a mano (por ejemplo el de Laura) se le quita «Ver proveedores» y se le da «Elegir proveedor», puede seguir creando productos con proveedor.

## 14.48 Recargo: lo que paga la financiera (Fase 54.1)

- [ ] Venta de $1.000.000 toda por Addi (10 %): el campo dice «Addi paga (con recargo)» con $1.100.000 y el botón «Cobrar $1.100.000».
- [ ] Efectivo $200.000 + Addi: en «Addi paga» se escribe $880.000 (lo que dice Addi); sale «Parte de la venta $800.000» y se puede cobrar, sin «Los pagos pasan el total».
- [ ] Si Addi redondea (por ejemplo $880.050), avisa «Se ajustaron $… por redondeo» y deja cobrar.
- [ ] En el detalle y el reporte, la venta vale $1.000.000 y el recargo sale aparte; la utilidad no lo incluye y a la caja solo entra el efectivo.
- [ ] Lo mismo en Ventas → Pedidos por cobrar (Cobrar pedido).

## 14.49 El recargo de la financiera sale de los pagos reales (Fase 54.2)

- [ ] En Configuración → Medios de pago, Sistecrédito (y las demás financieras) tienen su % (por ejemplo 12 %).
- [ ] Equipo de $3.300.000: Sistecrédito, «Crédito con Sistecrédito» $3.000.000 + Efectivo $660.000 → sale «Recargo de Sistecrédito: $360.000» y cobra $3.660.000.
- [ ] Equipo de $1.000.000: Efectivo $200.000 + crédito $920.000 → recargo $120.000; cobra $1.120.000.
- [ ] Todo por Sistecrédito: se puede cambiar el crédito a $1.120.000 (con el recargo adentro) y cobra.
- [ ] Si el recargo pasa del % (Efectivo $300.000 + crédito $900.000 en un equipo de $1.000.000), no deja cobrar y dice el máximo.
- [ ] En el detalle de la venta y en los reportes, la venta vale el precio del equipo y el recargo sale aparte; la utilidad no lo incluye.
- [ ] Al cerrar la caja, el efectivo esperado incluye todo el efectivo que dio el cliente ($660.000 o $200.000).
- [ ] En Pagos por medio, Sistecrédito muestra el crédito real de cada venta ($3.000.000, $920.000).
- [ ] Lo mismo al cobrar un pedido de la tablet.

## 14.50 Buscar por IMEI al vender (Fase 58.2)

- [ ] En Vender, escribir los últimos 6 dígitos de un IMEI disponible: sale el celular con su IMEI; al tocarlo entra al carrito con ese IMEI.
- [ ] Escribir o escanear el IMEI completo y Enter: entra directo.
- [ ] En Pedido a caja (tablet), lo mismo: se busca por IMEI completo o por una parte.
- [ ] Un IMEI apartado en otro pedido o de otra sucursal no aparece.

## 14.51 Pagar comisiones por fuera o de la caja (Fase 56.2)

- [ ] En Ventas → Comisiones → un vendedor → «Pagar comisiones» salen las dos opciones: «Por fuera de la caja» y «De una caja abierta».
- [ ] Por fuera de la caja: se paga y la caja no cambia.
- [ ] De una caja abierta: se elige la caja, se paga y en esa caja aparece el retiro «Pago de comisiones COM-…»; al cerrarla, el esperado ya lo descuenta.
- [ ] Si la caja no tiene tanto efectivo, no deja pagar.
- [ ] La tirilla y la carta del pago dicen «Salió de: Retiro de Caja … » o «Por fuera de la caja».

## 14.52 Pagar comisiones con la entrega del cajero (Fase 56.3)

- [ ] El cajero cuenta la caja; en Caja → Turnos, «Recibir» muestra «Pagar comisiones con esta entrega» con los vendedores que tienen comisiones pendientes.
- [ ] Al tocar «Pagar» sale el comprobante COM- (tirilla y carta) y las cuentas: entrega − comisiones = debes recibir; «Dinero recibido» se ajusta solo.
- [ ] Confirmar lo recibido sin nota cuando cuadra con «debes recibir».
- [ ] El cuadre del turno muestra las comisiones pagadas con la entrega y lo que recibe el administrador.
- [ ] Si las comisiones pasan de la entrega, el botón dice «No alcanza».
- [ ] En Comisiones → Pagar comisiones sale por defecto «De una caja abierta».

## 14.53 Elegir cuáles comisiones se pagan (Fase 56.4)

- [ ] Con un administrador, en Comisiones → vendedor → Pagar comisiones, cada comisión pendiente tiene su casilla (todas marcadas).
- [ ] Al desmarcar una, el texto y el botón muestran solo lo marcado; se paga y la desmarcada sigue pendiente.
- [ ] Un cajero o vendedor no ve el botón de pagar ni las casillas.

## 14.54 Comisión fija por unidad en una regla de producto (Fase 56.7)

- [ ] En Configurar reglas, una regla de un producto con valor fijo dice «Comisión por cada unidad» y la tarjeta «Por cada unidad».
- [ ] Vender 2 unidades de ese producto deja el doble de comisión; el detalle del vendedor dice «$… por unidad».
- [ ] Devolver 1 de las 2 unidades baja la comisión a una sola unidad.

## 14.55 Anular un pago de comisiones (Fase 56.8)

- [ ] Con un administrador, en Comisiones → vendedor → Pagos, «Anular pago» pide el motivo; al anular, el pago sale como «Anulado» y sus comisiones vuelven a pendiente.
- [ ] Un pago que salió de una caja abierta: al anularlo, en esa caja aparece el ingreso «Anulación del pago COM-…» y el esperado sube.
- [ ] Un pago de una caja ya cerrada no se deja anular (sale el aviso).
- [ ] La tirilla y la carta del pago anulado dicen ANULADO con el motivo.
- [ ] Un cajero o vendedor no ve «Anular pago».

## 14.56 Animación de carga al entrar (Fase 56.9)

- [ ] Con la temporada de Navidad (forzada en Configuración): Papá Noel lanza los 3 regalos del montón al trineo; al entrar se monta y se va volando con los renos.
- [ ] En Navidad con clave incorrecta: los renos se van sin Papá Noel y luego sale el mensaje.
- [ ] Con Halloween: la bruja vuela suave frente a la luna; con clave incorrecta se cae de la escoba.
- [ ] Sin temporada: anillo de progreso con chispas y visto verde; con clave incorrecta, anillo rojo con X.

## 14.57 Respaldos en Google Drive (Fase 57.1)

- [ ] Con el Developer, en Configuración → Respaldos se ve «Google Drive enlazado» y el último respaldo dice «Subido a Google Drive».
- [ ] «Hacer respaldo ahora» saca uno y aparece en la lista y en la carpeta del Drive.
- [ ] Descargar pide la contraseña; con una equivocada no baja nada.
- [ ] Al día siguiente, «Respaldo automático: cada noche» con la fecha del de anoche.
- [ ] Un administrador que no es Developer no ve la sección.
- [ ] (Una vez) Bajar un respaldo del Drive y meterlo en una base de revisión con `npm run restore … --crear`: están las ventas.

## 14.58 Comisión por medio de pago (Fase 56.10)

- [ ] En Comisiones → Configurar reglas → Nueva regla, «Aplica a: Un medio de pago»: elegir Addi, Porcentaje 2 y crearla.
- [ ] Vender un celular con cuota en efectivo + Addi con recargo: el vendedor tiene la comisión de la categoría **y** una línea «Pagado con Addi» con el 2 % de lo que pagó Addi sin el recargo.
- [ ] Una venta solo en efectivo no tiene la línea de Addi.
- [ ] Anular la venta deja la de Addi en $0 (o en ajuste negativo si ya se había pagado).

## 14.59 Cambio en el comprobante de venta (Fase 56.11)

- [ ] Vender en efectivo escribiendo «Recibido» (ej. $50.000 por $42.000): la tirilla y la carta muestran debajo del TOTAL «Efectivo recibido $50.000» y «CAMBIO $8.000».
- [ ] Sin escribir «Recibido» o pagando con Nequi, no sale el cambio.

## 14.60 La comisión del medio de pago se suma o reemplaza (Fase 56.12)

- [ ] Editar la regla de Alocrédito y elegir «Si el producto tiene comisión, pagar: Solo esta». Si hay ventas pendientes con las dos, sale el aviso con cuánto cambia; «Aplicar a esas ventas» deja solo la de Alocrédito.
- [ ] Vender un producto con comisión pagando con cuota en efectivo + Alocrédito: queda solo la de Alocrédito.
- [ ] Con «Solo la del producto»: queda solo la del producto.
- [ ] Las comisiones ya pagadas no cambian.

## 14.61 Seriales: lista para imprimir y ficha completa (Fase 57.2)

- [ ] En Inventario → Seriales, con la tienda arriba y Estado «Disponible», «Imprimir lista (carta)» sale agrupada por producto con casillas para chulear.
- [ ] La tirilla sale igual en la impresora de 80 mm.
- [ ] El ojito de un celular vendido muestra la venta (cliente, vendedor, precio, garantía) y su historia (ingreso, traslado, venta).
- [ ] Un usuario sin «Ver costos» no ve el costo en la ficha.

## 14.62 Precio de venta desde la compra (Fase 59)

- [ ] En una compra nueva, al elegir un producto sale «Precio de venta» con el precio de hoy.
- [ ] Al subirlo sale «Sube a $X (+%)» y la ganancia por unidad; «Dejar el de hoy» lo devuelve.
- [ ] Con el borrador guardado el producto sigue con el precio de antes; al **confirmar** la compra queda con el precio nuevo (en Vender y en Productos).
- [ ] Si cancelas el borrador, el precio no cambia.
- [ ] Un usuario sin «Editar productos» ve el precio pero no lo puede cambiar.

## 14.63 Cambiar de sucursal: «Estás en…» (Fase 59.1)

- [ ] En Ventas, Compras o Caja, al cambiar la sucursal arriba sale la carga, luego «Estás en [sucursal]» y quedas en el inicio.
- [ ] En Inventario → Productos no te saca de la pantalla: sale «Filtrando los productos de…» y la lista queda de esa sucursal.
- [ ] Con «Todas mis sucursales» dice «Todas tus sucursales».
- [ ] Un toque o Esc la cierra antes.

## 14.64 Editar el producto desde la compra (Fase 59.2)

- [ ] En una compra, «Editar» en un producto abre su formulario encima; cambias el nombre, «Guardar cambios» y la tarjeta muestra el nombre nuevo sin perder cantidades ni IMEI.
- [ ] El nombre nuevo sale también en Inventario → Productos.
- [ ] Un usuario sin «Editar productos» no ve el botón.

## 14.65 Descuento opcional al cobrar un pedido (Fase 60)

- [ ] Un pedido sin descuento: en Cobrar sale «Dar descuento»; con 10 % el total baja y el botón dice el nuevo valor.
- [ ] La tirilla dice «Descuento en caja (motivo)».
- [ ] Un pedido con descuento del vendedor: en Cobrar sale ya puesto, con candado, y no deja dar otro.
- [ ] Un cajero sin «Dar descuentos» no ve «Dar descuento».
- [ ] Para Armando: en Roles, quitar «Dar descuentos» al Vendedor y dejarlo al Cajero.

## 14.66 Acta de financiamiento (Fase 61)

- [ ] Al vender con Sistecrédito, Addi o Alocrédito (todo o una parte), junto a imprimir la factura sale «Acta de financiamiento».
- [ ] Con efectivo o transferencia solamente no sale.
- [ ] La ventanita muestra la financiera, el cliente, el producto y los valores; escribes cuotas, valor de la cuota, Claro/Libre e ICC.
- [ ] «Imprimir acta» saca la hoja carta llena (lo vacío queda en blanco para llenar a mano).
- [ ] En Ventas → historial, el detalle de esa venta también tiene el botón y trae lo que escribiste.
- [ ] También sale al cobrar un pedido pagado con financiera.

## 14.67 Comprobante de abono y estado de cuenta (Fase 62)

- [ ] En Cartera, al registrar un abono sale «Abono registrado» con lo que queda debiendo y los botones del comprobante.
- [ ] La tirilla trae el logo, el nombre y el NIT de la sucursal, debía antes / abonó / queda debiendo y a qué deuda se aplicó.
- [ ] Un abono que deja la deuda en cero sale con el sello «PAZ Y SALVO».
- [ ] En la cuenta del cliente, «Imprimir comprobante» en un abono viejo lo reimprime con sus cifras de ese día.
- [ ] «Imprimir estado de cuenta» saca lo que debe hoy, deuda por deuda, con los últimos abonos.
- [ ] Un abono anulado se reimprime con «ANULADO» y el motivo.

## 14.68 Cuenta del cliente más clara (Fase 62.1)

- [ ] En Cartera, la cuenta del cliente muestra arriba lo que debe y cuánto lleva pagado, y las cuatro cifras (vencido, próximo vencimiento, último abono, cupo).
- [ ] Al pasar el cursor por «Venta …» se subraya; con un clic abre el detalle de esa venta encima.
- [ ] En un abono, «Se aplicó a Venta …» también abre la venta.
- [ ] Se ve bien en modo oscuro y en el celular.

## 14.69 Cargar en mi sucursal un producto de otra (Fase 63)

- [ ] En Roles, Developer y Administrador tienen «Cargar productos de otras sucursales»; dáselo a quien reciba mercancía en una sola tienda.
- [ ] Con un usuario de una sola tienda, en Inventario → Productos → «Nuevo producto», escribe el código de barras (o el SKU) de un producto que solo tiene otra tienda: sale «Este producto ya está creado» con «Cargar en mi sucursal».
- [ ] «Cargar en mi sucursal» abre el formulario solo con tu tienda; al cargar la cantidad (o los IMEI) el producto aparece en tu lista y la otra tienda sigue igual.
- [ ] Si el producto ya está en tu tienda, la tarjeta dice «Ya está en …» con «Verlo en la lista».
- [ ] Sin el permiso nuevo, la tarjeta sale igual pero con el aviso de pedir el permiso (y el servidor no deja cargarlo).
- [ ] Escribiendo solo parte del nombre (por ejemplo «pro iphone») salen los productos de todo el sistema, aunque estén agotados, con «Ya está en tu sucursal», «En otra sucursal» o «Sin sucursal todavía».
- [ ] El botón «Buscar en todo el sistema» de Productos busca igual sin abrir «Nuevo producto».
- [ ] Importando un Excel sin el permiso nuevo, un producto que solo tiene otra tienda sale como saltado con el aviso del permiso.
- [ ] En Compras, al buscar un producto que solo tiene otra tienda sale la etiqueta «En otra sucursal · aún no en la tuya» (o «Sin sucursal todavía»).

## 14.70 Inicio: filtros ordenados y filtro por mes (Fase 63.1)

- [ ] En Inicio, la fecha y la sucursal salen como etiquetas bajo el título y los periodos, el día y el mes en una sola barra alineada.
- [ ] Elegir un mes (por ejemplo noviembre) muestra sus ventas, ganancia y la gráfica día por día, con «en noviembre de 2026».
- [ ] La segunda fila de tarjetas ocupa todo el ancho, sin hueco a la derecha.
- [ ] En el celular los filtros caben sin salirse y se ve bien en modo oscuro.

## 14.71 Factura de venta en hoja carta (Fase 64)

- [ ] En Ventas, imprime una venta en **hoja carta**: arriba «FACTURA DE VENTA N°» con día, mes y año; luego el cliente, los productos, el total y al final las firmas de vendedor y comprador.
- [ ] El cliente sale primero, sin las casillas de IMEI; el IMEI del equipo sale en la descripción del producto. ICCID, No. Cel. y Clave quedan en blanco para llenar a mano.
- [ ] Una venta pagada con Addi (o Sistecrédito, Alocrédito) sale con esa casilla marcada en «Afiliado a»; con acta de financiamiento de línea Claro, también CLARO. Pagada en efectivo, ninguna.
- [ ] Con recargo de la financiera o con cambio, «Afiliado a» no se monta sobre el TOTAL.
- [ ] La **tirilla** sale igual que antes.
- [ ] Una venta normal (dos o tres productos) cabe en una sola hoja.

## 14.72 Cobrar un pedido a caja por financiera (Fase 65)

- [ ] Desde la tablet manda un pedido a caja; en «Pedidos por cobrar» dale «Cobrar» y elige **Addi** (o Sistecrédito, Alocrédito): sale «Venta por Addi» con % de recargo, referencia y cuota inicial, como en Vender.
- [ ] Con 10 % sobre $2.400.000 y cuota inicial $640.000 en efectivo: dice recargo + $240.000, total con recargo $2.640.000 y «Addi paga $2.000.000»; el botón dice «Cobrar $ 2.640.000».
- [ ] Al cobrar, la venta queda en el precio con el recargo aparte, el efectivo de la cuota entra a la caja y el «Acta de financiamiento» sale como en Vender.
- [ ] Si la cuota inicial cubre todo, no deja cobrar y pide cambiar el medio de pago.

## 14.73 Contabilidad PUC · Fase A (Fase 66)

La migración `20261243000000-accounting-core.js` ya está aplicada en desarrollo (2026-12-08). Entra con un usuario que tenga los permisos de **Contabilidad**.

- [ ] En el menú sale **Contabilidad**; «Resumen» muestra modo **Apagado**, 36 decisiones por confirmar, 27 auxiliares propuestos y 0 parámetros sin cuenta.
- [ ] **Plan de cuentas**: busca «1105» y salen Caja, Caja general y Cajas registradoras; los auxiliares propuestos dicen «Confirmar con el contador». Crea la cuenta `11050003` «Caja menor»: queda como auxiliar bajo 1105.
- [ ] **Comprobantes → Comprobante manual**: débito $100.000 a 11050001 y crédito $100.000 a 37050001 (con tercero). Mientras no cuadre, el botón no deja registrar. Al registrar queda `CM-2026-000001`.
- [ ] Abre el comprobante y dale **Reversar** con un motivo: queda otro CM con las líneas al revés y el primero dice «Reversado». No hay botón de editar ni de borrar.
- [ ] **Libros → Balance de prueba** del mes: dice «¿Cuadra? Sí». Descarga el Excel y el PDF del libro diario.
- [ ] **Decisiones**: cambia una (por ejemplo, días del modo sombra) y vuelve a quedar «Confirmar con el contador»; dale «Confirmar» con una nota y queda «Confirmado» con tu nombre.
- [ ] **Periodos → Cerrar un mes** que ya terminó: un comprobante con fecha de ese mes ya no entra («ese mes está cerrado»). Reábrelo con motivo.
- [ ] **Terceros → Traer de los módulos**: salen los clientes, proveedores y vendedores con documento, ligados a su origen.
- [ ] Un usuario sin los permisos de Contabilidad no ve el menú y, si escribe `/contabilidad/resumen`, no entra.
- [ ] En **Auditoría** salen «Registró un comprobante contable», «Reversó…», «Cambió una decisión contable», etc.

## 14.74 Contabilidad PUC · el sistema es el contador (Fase 67)

No necesita migración. Hazlo primero en una copia o cuando quieras empezar de verdad: encenderla registra la apertura.

- [ ] En **Contabilidad → Resumen** sale «La contabilidad está apagada» y la tarjeta **Encender la contabilidad** con dos opciones (próximo mes, recomendado, o este mes).
- [ ] Enciéndela «desde el 1 de este mes»: sale «Contabilidad encendida» y el resumen muestra lo que tiene el negocio (caja y bancos, lo que le deben, mercancía), lo que debe y el patrimonio con **«cuadra ✓»**.
- [ ] La mercancía del resumen es igual al valor del inventario (cantidades × costo) de todas las sucursales.
- [ ] Haz una venta en efectivo: suben las ventas y la ganancia del mes, y en **Comprobantes** sale su FV (caja contra ventas y costo contra inventario).
- [ ] Anula esa venta: sale el reverso y las cifras del mes vuelven a como estaban.
- [ ] Un gasto sale en «Gastos del mes» y en la fila de su sucursal (o en «Administración» si es general).
- [ ] **Por sucursal** muestra ventas, costo, gastos y resultado de cada una; **Últimos seis meses** muestra las barras de ventas y ganancia.
- [ ] **Informes → Estado de resultados** (sale por defecto): su resultado es igual a la ganancia del resumen. **Estado de situación financiera**: dice «¿Cuadra? Sí».
- [ ] **Informes → Conciliación con los módulos**: los 6 conceptos dicen «Cuadra». **Operaciones sin asiento**: vacío.
- [ ] **Diseño**: arriba sale el encabezado oscuro tipo centro de control con el título de la vista, el estado (**«En línea»** con un punto verde que late, o «Apagada») y las vistas Resumen, Informes y Comprobantes. Al encender la contabilidad el estado cambia solo, sin recargar.
- [ ] En el Resumen, pasa el mouse sobre un mes de **Últimos seis meses**: sale un recuadro con ventas y ganancia de ese mes, sin salirse del panel. «Ver como tabla» muestra las mismas cifras.
- [ ] **Informes** ya no es un desplegable: son tarjetas agrupadas en Estados financieros, Controles y Libros contables; al elegir una sale su explicación arriba de las fechas.
- [ ] Revisa la página en el celular y en modo noche: nada se sale de la pantalla y todo se lee.
- [ ] Un usuario que solo consulta ve Resumen, Informes y Comprobantes, pero no «Ajustes avanzados». Con «Configurar la contabilidad» sale **Ajustes avanzados**: un tablero de 8 tarjetas (Estado y modo, Cuentas del sistema, Plan de cuentas, Terceros, Reglas, Periodos, Centros de costo, Impuestos y UVT); al entrar a una salen las migas «Ajustes avanzados › …» para volver. En ningún lado dice «Confirmar con el contador».
- [ ] En **Auditoría** salen «Encendió la contabilidad» y «Registró la apertura contable».

### ¿De dónde salió la plata? (B.1, necesita la migración `20261244000000-paid-from.js`)

- [ ] **Compras → Confirmar compra** de contado: sale «¿De dónde salió la plata?» con la caja general y los bancos y billeteras de Configuración → Medios de pago; sin elegir, no deja confirmar. Al confirmar, el detalle dice «Contado · Bancolombia» (o lo que elegiste) y «quedó pagada al confirmar la compra, con …».
- [ ] **Compra de un proveedor** de contado: el mismo selector en el formulario; si la pasas a crédito, desaparece.
- [ ] **Cuentas por pagar → Abonar** por transferencia o tarjeta: pide «¿De qué cuenta salió?»; en efectivo dice «Sale de la caja general».
- [ ] **Gastos → Registrar gasto** por transferencia o tarjeta: pide «¿De qué cuenta salió?» y el resumen dice «Sale de …».
- [ ] **Mi caja → Ingreso / Retiro**: pide el concepto. Ingreso: sencillo o plata de la caja general, préstamo del dueño u otro. Retiro: llevar a la caja general, retiro del dueño u otro.
- [ ] En **Contabilidad → Comprobantes**, esos comprobantes ya no van a «Partidas de caja por clasificar»: van al banco, la caja general, «Préstamos del dueño» o «Retiros del dueño». En el Resumen el préstamo sale en «Lo que debe» y el retiro baja «Lo que es del negocio»; las cuentas siguen cuadrando.
- [ ] Una venta con datáfono o con una financiera (Addi, Sistecrédito…) sale en Comprobantes contra «Bancos» (no contra una cuenta por cobrar), y en el Resumen suma en «Caja y bancos».
- [ ] Para que cada banco tenga su propio saldo, en **Ajustes avanzados → Cuentas del sistema → Bancos y billeteras** se le asigna a cada medio su cuenta (si no, todos van a «Bancos»).

## 14.75 Inventarios Claro · C1: catálogo y comisiones (Fase 68)

Plan en `docs/PLAN-INVENTARIOS-CLARO.md`. La migración `20261250000000-claro-base.js` ya está aplicada en desarrollo (2026-12-08; solo crea tablas `claro_*` nuevas y 7 permisos `claro.*`; no toca nada existente). Entra con un usuario Administrador.

- [ ] En el menú sale **Claro** con Productos Claro, Comisiones e incentivos, Calculadora y Ajustes.
- [ ] **Comisiones Claro**: salen tres tablas vigentes desde el 2026-12-01, iguales al Excel de Recarga Móvil: Reconocimiento (14 tramos; $299.001–$442.000 paga $34.600), Bonificación equipo financiado (13 tramos) y Acelerador de contado ($1.500.000–$2.499.999: $40.000 si cumple, $28.000 si no).
- [ ] **Incentivos de marca**: en diciembre de 2026 salen Xiaomi (12 referencias) y HONOR (15); en HONOR X7e 256Gb el total es $80.000 y el promotor $10.000.
- [ ] **Productos → Nuevo producto**: tipo Equipo, marca HONOR, referencia «HONOR X7e 256Gb», precio $899.000, costo $750.000. Abajo aparece lo que dejaría (contado y financiado) y el margen. Al guardar queda con código `CLA-000001` y **no** aparece en Inventario → Productos.
- [ ] **Calculadora**: precio $1.600.000 antes de IVA, contado, «Cumple la meta», HONOR / HONOR X7e 256Gb → Claro y la marca pagan **$167.700** (47.700 + 40.000 + 80.000). Con «Financiado» → $127.700 (sin acelerador).
- [ ] **Comisiones Claro → Nueva vigencia**: dos tramos que se cruzan no se guardan. Una vigencia desde una fecha futura no cambia la calculadora de hoy.
- [ ] **Prepago y pospago**: una línea pospago sin plan no se guarda; con plan, cargo básico y comisión, sí.
- [ ] **Ajustes**: «Una venta financiada se paga con…» viene en la tabla del kit. Cámbialo y la calculadora financiada usa la tabla general.
- [ ] Un vendedor con solo «Consultar Claro» ve los productos **sin costo** y no ve los botones de editar. Un usuario sin «Consultar Claro» no ve el menú y no entra a `/claro/productos`.
- [ ] En **Auditoría → Inventarios Claro** salen «Creó un producto Claro», «Cambió los ajustes de Claro», etc.

## 14.76 Inventarios Claro · C2: inventario por unidad (Fase 68)

No necesita migración nueva: usa las tablas `claro_*` que ya están en desarrollo. Entra con un usuario Administrador y ten a mano dos sucursales.

- [ ] En el menú **Claro** salen Inventario Claro, Entradas, Traslados y Devoluciones y bajas. `/claro` abre el Inventario.
- [ ] **Productos → Nuevo producto**: es el mismo asistente por pasos del inventario normal (Producto → Precios → Sucursales, con la tarjeta del producto armándose al lado). En «¿Qué es?» se elige Equipo, SIM card o Kit en tarjetas. Al abrir Claro y al cargar cada pestaña sale la pantalla de carga de Claro (sello rojo con ondas de señal).
- [ ] Paso **Precios**: precio $899.000, costo $750.000 → sale el margen antes de IVA y «Lo que pagaría Claro» (contado y financiado).
- [ ] Paso **Sucursales**: toca «Asignar» en la sucursal 1, cantidad 2 y dos IMEI uno por línea (Enter entre uno y otro); «Asignar» en la sucursal 2, cantidad 1 y un IMEI. El contador dice «2 de 2 IMEI» y arriba «3 unidades en 2 sucursales»; el botón dice «Crear y asignar 3 unidades». Un IMEI repetido entre sucursales o mal escrito sale marcado en rojo. En SIM se escribe el ICCID y en Kit el IMEI y el ICCID en la misma línea.
- [ ] Al crear sale el visto bueno animado con una entrada CE- por sucursal, cada una con **Tirilla** y **Carta**, y el producto queda con 3 disponibles. Si en el último paso no eliges sucursales, solo se crea el producto.
- [ ] Con «Menos animación» (Ajustes del equipo) no se mueve nada.
- [ ] **Entradas → Nueva entrada** (para cuando llega más de un producto que ya existe): sucursal, consignación, remisión «REM-1». Elige un equipo, escanea o escribe un IMEI de 15 números y pulsa Enter: queda en la lista. Un IMEI de 14 números no entra. Una SIM pide el ICCID (19 o 20) y un kit pide los dos (Enter en el IMEI pasa al ICCID).
- [ ] Al guardar sale **«Entrada CE-000001»** con los botones **Tirilla** y **Carta**. Los dos imprimen cada unidad con su IMEI/ICCID, el total al costo y las firmas de entrega y recibo.
- [ ] Repite el mismo IMEI en otra entrada: no se guarda y dice que ya está registrado.
- [ ] Cambia el último número de un IMEI real (el de control): no entra y avisa que revises cómo está escrito. Un IMEI que ya está en el inventario normal tampoco entra a Claro.
- [ ] **Inventario Claro**: el resumen muestra las unidades disponibles por producto y sucursal, el valor al costo y cuánto es de consignación. Busca parte del IMEI y abre el ojo: la historia dice «Entrada · CE-…».
- [ ] **Traslados → Nuevo traslado**: sale de la sucursal 1, llega a la 2, escanea el IMEI. Al guardar sale **CT-…** con tirilla y carta, y en el Inventario la unidad ya está en la sucursal 2. Trasladarla otra vez desde la 1 no deja.
- [ ] **Devoluciones y bajas**: «Devolución al distribuidor» con un motivo deja **CD-…** y la unidad queda «Devuelto al distribuidor». «Baja (pérdida)» avisa que no se deshace y deja **CB-…** con la pérdida al costo. Ninguna de las dos se puede volver a mover.
- [ ] Cada fila de las listas tiene **Tirilla** y **Carta** para reimprimir.
- [ ] Un usuario con «Consultar Claro» pero sin «Mover inventario Claro» ve las listas pero no los botones de nueva entrada, traslado o devolución. Sin «Ver precio de costo» no ve costos ni totales.
- [ ] El inventario normal (Inventario → Productos) no cambia con nada de esto.
- [ ] En **Auditoría → Inventarios Claro** salen «Registró una entrada Claro», «Trasladó unidades Claro», «Devolvió unidades Claro al distribuidor» y «Dio de baja unidades Claro».

## 14.77 Inventarios Claro · C3: venta Claro en el punto de venta (Fase 68)

Antes: una entrada Claro con un equipo (HONOR X7e 256Gb a $899.000) y una SIM en tu sucursal, y una caja abierta.

- [ ] **Ventas → Vender**: junto a «Buscar o escanear» está el botón rojo **«Claro»** (solo con «Vender productos Claro»).
- [ ] Escanea en el buscador normal el IMEI del equipo Claro y Enter: entra al carrito marcado **«Claro»** con su IMEI, «De contado» y el precio de lista.
- [ ] Con el botón «Claro» → «Equipo, SIM o kit», escanea la SIM: sale el visto bueno y entra a la venta. Un IMEI de otra sucursal avisa que hay que trasladarlo; uno ya vendido dice que no está disponible.
- [ ] «Claro» → «Línea»: tipo «Línea pospago», el plan (si cargaste tarifas en «Prepago y pospago»), número y lo que se cobra. «Recarga»: número y valor (la recarga no pide cliente).
- [ ] Agrega también un producto normal. El total suma todo; el descuento de la venta solo rebaja lo normal.
- [ ] Sin cliente no deja cobrar (equipos, SIM y líneas van a nombre de un cliente). Elige o crea el cliente y cobra con efectivo.
- [ ] El comprobante (**tirilla y carta**) trae las líneas «CLARO · …» con IMEI/ICCID, línea, plan, contado o financiado y «Legalización ante Claro pendiente». En la carta, las casillas ICCID y No. Cel. salen llenas.
- [ ] **Claro → Ventas Claro**: sale lo vendido con su venta, cliente y vendedor. Con «Ver informes y ganancia Claro» sale «Claro pagaría» (el HONOR de contado: $101.700 mientras el mes está abierto: acelerador provisional y sin el extra de HONOR, ver 14.78).
- [ ] «Legalizar»: marcar «Legalizada» sin número no deja; con el número de orden queda «Legalizada». En Auditoría sale «Completó o legalizó una venta Claro».
- [ ] **Anula la venta** (Ventas → Historial): el equipo y la SIM vuelven a «Disponible» en el Inventario Claro, su historia dice «Venta» y «Venta anulada», y en Ventas Claro la línea sale «Venta anulada».
- [ ] La ganancia de la venta (Ventas → Historial, con «Ver ganancias») y los informes de ventas **no cuentan** lo de Claro; la caja sí cuenta todo el efectivo.
- [ ] Las comisiones normales del vendedor no cuentan lo de Claro.
- [ ] Un vendedor sin «Vender productos Claro» no ve el botón y escanear un IMEI de Claro dice que no se encontró.
- [ ] Un producto Claro no se puede apartar: «Apartar» avisa que hay que quitarlo.

## 14.78 Inventarios Claro · C4: metas, cierre del mes, comisiones de asesores y devolución del cliente (Fase 68)

Antes: ventas Claro de contado de un mes que ya terminó (por ejemplo noviembre) y una caja abierta con efectivo. Necesitas «Cierre de mes y conciliación» (claro.settle) y, para la devolución, «Registrar devoluciones».

**Reglas del asesor**
- [ ] **Claro → Comisiones de asesores**: arriba está «Cuánto gana el asesor por Claro» con Equipos y kits, SIM y líneas, y Recargas. Pon Equipos y kits en «% de lo que paga Claro» = 10 y guarda.
- [ ] Vende un HONOR X7e de contado: en Ventas Claro sale «Claro pagaría $101.700», «Acelerador provisional» y «Extra de marca pendiente $30.000».

**Metas y cierre**
- [ ] **Claro → Metas y cierre**: elige el mes. «Nueva meta» → un asesor (o una sucursal, o todo el negocio) y cuántos equipos de contado. Sale la tarjeta con la barra de avance (los financiados no cuentan).
- [ ] La misma meta dos veces para el mismo asesor no deja. Un vendedor sin «Cierre de mes y conciliación» ve las metas pero no las cambia.
- [ ] Abajo, «Cierre de …» muestra las ventas del mes, lo que Claro pagaría (provisional), el acelerador si se cumple y si no, y las comisiones.
- [ ] «Cerrar el mes»: cada meta trae sugerido «Cumple» o «No cumple» según el avance; elige si HONOR cumplió su target. Al cerrar sale el visto bueno con «Claro pagaría $X → $Y».
- [ ] En Ventas Claro, las de ese mes ya dicen «Acelerador cumple meta» (o «no cumple»), sin «pendiente».
- [ ] Con el mes cerrado no se agregan ni cambian metas. «Reabrir» pide motivo y deja todo provisional otra vez.

**Pagar comisiones**
- [ ] En Comisiones de asesores, un mes abierto dice que las comisiones son provisionales y no hay botón de pagar.
- [ ] Con el mes cerrado: «Ver líneas» muestra cada venta con «10 % de $… + promotor $…». Desmarca una y el botón «Pagar» baja al valor de las marcadas.
- [ ] «Pagar» → «De una caja abierta» (o «Por fuera de la caja») → sale **CPC-000…** con **tirilla y carta**; la caja tiene un retiro «Pago de comisiones Claro CPC-… a …».
- [ ] Una caja sin suficiente efectivo no deja pagar. Lo pagado sale como «pagada en CPC-…» y no se paga dos veces.
- [ ] Con comisiones pagadas, el mes ya no se puede reabrir y esas ventas no se pueden anular.

**Devolución del cliente**
- [ ] **Ventas Claro** → «Devolución» en un equipo vendido: motivo, cuánto se le devuelve (por defecto lo cobrado) y la caja de esa sucursal. Sale **CR-000…** con **tirilla y carta**.
- [ ] El equipo vuelve a «Disponible» en el Inventario Claro y su historia dice «Devolución del cliente». La línea queda «Devuelta por el cliente» y su «Claro pagaría» sale tachado («No cuenta»). La caja tiene el retiro.
- [ ] Devolver más de lo cobrado no deja. Las líneas y recargas no tienen «Devolución». Una venta con un producto Claro devuelto ya no se puede anular.
- [ ] En «Devoluciones y bajas» sale la CR- como «Devolución del cliente» (no se crea desde ahí).
- [ ] En Auditoría salen «Creó una meta de contado Claro», «Cerró un mes de Claro», «Pagó comisiones Claro a un asesor» y «Recibió una devolución Claro de un cliente».

## 14.79 Inventarios Claro · C5: liquidación del distribuidor y ganancia Claro (Fase 68)

Antes: ventas Claro de un mes ya cerrado (14.78) y el Excel que manda el distribuidor con lo que pagó (una columna con el IMEI, ICCID o número de línea y otra con el valor). Necesitas «Cierre de mes y conciliación» para las liquidaciones y «Ver informes y ganancia Claro» para el Resumen.

**Liquidación del distribuidor**
- [ ] **Claro → Liquidaciones** (solo con «Cierre de mes y conciliación»): «Nueva liquidación», elige el mes de las ventas y el soporte del distribuidor. Sale **LIQ-000…** en borrador con una línea por venta del mes y lo que se espera de cada una.
- [ ] «Cargar el Excel»: elige el archivo. Encuentra solo la fila de títulos y las columnas (código, valor y detalle); puedes cambiarlas. Abajo se ven las primeras filas.
- [ ] «Cargar N filas»: lo de cada venta queda en «Pagado» (si una venta viene en dos filas, se suman). Una fila que no está en NexSuite queda como «No está en NexSuite» y la fila de TOTAL no se cuenta.
- [ ] Cada línea con diferencia sale en rojo con un motivo sugerido (Valor distinto, No legalizada, Reverso…); se puede cambiar. «Con diferencia» y «Sin llenar» filtran.
- [ ] «Lo que falta = $0» o «= lo esperado» llena lo vacío. «Agregar una venta» busca por IMEI, ICCID, número o venta (sirve para un reverso de otro mes). «×» quita una línea.
- [ ] «Confirmar» no deja si falta llenar algo. Al confirmar: «A una caja abierta» (efectivo, entra como ingreso del turno) o «Por fuera de la caja» (banco). Sale el visto bueno con **tirilla y carta**.
- [ ] Confirmada ya no se cambia ni se borra; un borrador sí se puede eliminar.
- [ ] En **Ventas Claro**, cada venta liquidada dice «Pagó el distribuidor $…» (en rojo si pagó de menos). Una venta liquidada ya no se puede anular.
- [ ] Si el cliente devuelve un equipo ya liquidado, la siguiente liquidación de ese mes trae esa venta esperando el reverso (negativo).

**Resumen (ganancia Claro)**
- [ ] **Claro → Resumen** es la primera pestaña (y a donde lleva «Claro» en el menú). Elige el mes: sale la **utilidad Claro** grande, si el mes está cerrado y cuántas liquidaciones tiene.
- [ ] «Cómo se llega a la utilidad»: margen de los equipos + lo que pagó el distribuidor + lo que falta por liquidar (+ pagos sin venta en NexSuite) − comisiones de asesores − bajas. Cuadra con la utilidad.
- [ ] «Pagó de menos» y «Pérdidas» suman lo que el distribuidor no pagó y las bajas del mes.
- [ ] Las barras de los últimos 6 meses; un mes sin cerrar lleva «·».
- [ ] Con varias sucursales, «Por sucursal» y el filtro de sucursal.
- [ ] Sin «Ver precio de costo» o sin «Ver ganancias» solo salen ventas e ingresos, sin margen ni utilidad.
- [ ] En Auditoría: «Creó una liquidación Claro», «Cargó el Excel de una liquidación Claro» y «Confirmó una liquidación Claro».

## 14.80 Inventarios Claro · C6: informes y tablas de un mes nuevo (Fase 68)

Antes: ventas Claro de algún mes, una meta y una liquidación (14.78 y 14.79). Necesitas «Ver informes y ganancia Claro» para los informes y «Productos y tablas de comisión» para importar.

**Informes**
- [ ] **Claro → Informes** (también «Informes Claro» en el menú): arriba están los 8 informes. Al elegir uno salen sus indicadores y sus tablas.
- [ ] **Calculadora Claro**: las mismas columnas de la hoja Calculadora del Excel de Recarga Móvil (Fecha … TOTAL estimado) y aparte las líneas, SIM y recargas.
- [ ] **Ganancia Claro**: lo mismo del Resumen, con la gráfica de 6 meses, por sucursal y por mes.
- [ ] **Conciliación**: lo liquidado venta por venta (esperado, pagado, diferencia y motivo) y lo que falta por recibir.
- [ ] **Legalizaciones pendientes**: las ventas sin legalizar o rechazadas, con los días; si en Ajustes hay plazo, dice «Vencida».
- [ ] **Comisiones de asesores**, **Metas de contado** (avance, cuánto falta y el acelerador si cumple o no) e **Inventario Claro** (a hoy: disponibles, valor al costo, lo que se le debe al distribuidor y días en bodega).
- [ ] **Historia de una unidad**: escribe o escanea el IMEI o ICCID y «Buscar»: salen sus movimientos con el documento y su venta.
- [ ] Filtros: mes, sucursal y asesor (cuando aplican). Con buscar y ordenar en cada tabla.
- [ ] **Excel** y **PDF** descargan el mismo informe (el Excel con una hoja por tabla).
- [ ] Sin «Ver precio de costo» no sale el costo; sin «Ver ganancias» no salen el margen ni la utilidad.

**Tablas de un mes nuevo desde Excel**
- [ ] **Claro → Comisiones Claro → «Importar el Excel de un mes nuevo»**: elige el mes (sale el siguiente) y el Excel que mande el distribuidor con el formato del Maestro de comisiones.
- [ ] Muestra cada tabla con «Igual a la vigente», «Cambia» o «Nueva» y, en las que cambian, el valor anterior al lado. Las iguales salen sin marcar.
- [ ] Muestra los incentivos de cada marca (Xiaomi, HONOR…) con base, extra, total y promotor. Las hojas Guía y Calculadora se ignoran.
- [ ] «Guardar lo elegido»: la tabla nueva queda vigente desde el 1 de ese mes y la anterior termina el día antes («empieza más adelante» mientras tanto). Lo ya vendido no cambia.
- [ ] Si la marca ya tenía incentivos ese mes, pide marcar «Reemplazar».
- [ ] Abre también el Excel de Recarga Móvil tal como llega (con comentarios en las celdas). Lo mismo al cargar una liquidación.
- [ ] En Auditoría: «Importó tablas de comisión Claro desde Excel».

## 14.81 Inventarios Claro · C7: asientos contables de Claro (Fase 68)

Antes: Contabilidad encendida (sombra o estricto) y la migración de C7 corrida. Lo de Claro va en 6 cuentas propias: Comisiones por cobrar a Claro (13800003), Equipos y SIM Claro (14350003), Distribuidor Claro (22050002), Venta de equipos y servicios Claro (41350010), Comisiones e incentivos Claro (41350011) y Costo de equipos Claro (61350002).

- [ ] **Contabilidad → Ajustes avanzados → Parámetros**: salen las 6 cuentas Claro configuradas (nada «por configurar»).
- [ ] **Entrada Claro a crédito**: asiento CC con Equipos y SIM Claro contra Distribuidor Claro. **En consignación**: no hay asiento (no es del negocio). **Propia**: contra «Partidas de caja por clasificar».
- [ ] **Vende un equipo Claro en el punto de venta**: el FV de la venta lleva la parte Claro en «Venta de equipos y servicios Claro» (no en «Venta de celulares y accesorios»), su costo, lo que pagaría Claro (comisiones por cobrar) y la comisión del asesor por pagar. Si la unidad era de consignación, el costo queda como deuda con el Distribuidor Claro.
- [ ] **Cierra el mes Claro**: un asiento por venta con solo la diferencia del acelerador, el extra de la marca y la comisión del asesor. Reabrirlo la devuelve.
- [ ] **Devolución del cliente (CR-)**: un NC con la venta Claro contra la caja y la unidad que vuelve; lo esperado de Claro y la comisión del asesor de esa venta quedan en cero. Ya no aparece un «retiro de caja» contra la cuenta puente.
- [ ] **Baja**: «Pérdidas y daños de inventario» contra Equipos y SIM Claro (o contra el Distribuidor si era de consignación). **Devolución al distribuidor**: baja la deuda con él.
- [ ] **Confirma una liquidación (LIQ-)**: la caja del turno (o Bancos si fue por fuera) contra Comisiones por cobrar a Claro. Lo que pagó de menos queda por cobrar; lo pagado sin venta en NexSuite va directo a comisiones Claro.
- [ ] **Paga comisiones a un asesor (CPC-)**: por pagar al asesor contra la caja del turno (por fuera: a «Partidas de caja por clasificar»).
- [ ] **Anula una venta con algo Claro**: se reversa todo, también lo Claro.
- [ ] El Resumen de Contabilidad sigue cuadrado (débitos = créditos).
- [ ] Lo de Claro hecho antes de correr esta migración no tiene asiento propio (las ventas de antes quedaron con todo en «Ventas»).

## 14.82 Inventarios Claro · modo Claro en el punto de venta (Fase 68)

Cambio pedido por Yeison el 2026-12-08: ya no sale una ventana flotante al tocar «Claro».

- [ ] **Ventas → Vender → botón «Claro»**: queda marcado (blanco con borde rojo) y el buscador cambia a «Buscar en Claro», con el borde rojo.
- [ ] Escribe parte del nombre, la referencia o la marca (por ejemplo «honor»): salen las unidades Claro **disponibles de esta sucursal**, cada una con su IMEI o ICCID y su precio. Toca una y entra a la venta; el buscador queda listo para la siguiente.
- [ ] Escanea un IMEI o ICCID completo y Enter: entra directo. Si lo escrito coincide con una sola unidad, Enter también la agrega.
- [ ] Debajo de los resultados: **Línea** y **Recarga** abren su formulario ahí mismo (sin ventana); «Agregar a la venta».
- [ ] Cada equipo en la venta trae «De contado / Financiado». Se cobra con los medios de siempre: efectivo, transferencia, financieras o **Crédito (fiado)** si hay cliente.
- [ ] Toca otra vez «Claro» para volver a buscar productos normales. Desde C8 (14.83), lo de Claro es una venta aparte: queda en espera y vuelve cuando tocas «Claro» de nuevo.
- [ ] Una unidad ya vendida, de otra sucursal o ya en la venta no se puede volver a agregar.

## 14.83 Inventarios Claro · C8: Caja Claro (Fase 68)

Pedido por Yeison el 2026-12-08: lo de Claro entra a su propia caja, con su turno, y no a la caja de la tienda.

**En desarrollo:** la migración ya está corrida (2026-12-08).

**Caja Claro**
- [ ] **Claro → Caja** (pestaña nueva). Con «Liquidar y conciliar Claro», toca **Crear la Caja Claro de …** para tu sucursal. Sale una sola por sucursal.
- [ ] Escribe la base y toca **Abrir turno**. Arriba sale «Tu turno en Caja Claro» con la base, las ventas en efectivo, los ingresos y retiros, y lo que debe haber.
- [ ] La Caja Claro **no aparece** en Caja → Cajas, Mi caja de hoy ni en el informe de caja de la tienda.
- [ ] Puedes tener abiertos a la vez tu turno de la caja normal y el turno Claro.

**Punto de venta**
- [ ] **Ventas → Vender → «Claro»**: arriba cambia a **Caja Claro** (borde rojo, sello C). El cliente que habías elegido pasa a la venta Claro.
- [ ] Agrega un equipo y cobra (efectivo, transferencia, financieras o fiado). La venta aparece en **Claro → Caja**, en la lista del turno, y suma en lo que debe haber.
- [ ] Mientras armas la venta Claro, toca «Claro» otra vez: vuelves a la venta normal y el botón muestra un número (la venta Claro en espera). Al volver a «Claro», sigue ahí. Lo mismo al revés.
- [ ] Sin Caja Claro abierta, en modo Claro sale el aviso «No hay Caja Claro abierta» con el botón **Abrir la Caja Claro**, y no deja cobrar.
- [ ] En modo normal, escanear un IMEI de Claro avisa que se vende con el botón «Claro».

**Plata que entra y sale por la Caja Claro**
- [ ] **Claro → Ventas Claro → Devolver**: el dinero sale de la Caja Claro (solo la lista esa).
- [ ] **Comisiones de asesores → Pagar** «De la Caja Claro», y **Liquidaciones → Confirmar** «A la Caja Claro»: aparecen como retiro o ingreso del turno Claro.
- [ ] **Ventas → Cartera**: un cliente con fiado de Claro y de la tienda muestra **«Lo de la tienda» / «Lo de Claro»** al abonar. El abono de Claro en efectivo entra a la Caja Claro. Si anulas ese abono, el dinero sale de la Caja Claro.

**Menú y ventas por medio de pago (pedido 2026-12-08)**
- [ ] El menú de Claro tiene tres grupos arriba: **Día a día**, **Resultados** y **Configuración**. Al tocar uno, debajo salen sus secciones con icono. En el celular los grupos salen como tres botones.
- [ ] En **Claro → Caja**, el turno muestra **Ventas por medio de pago**: una tarjeta por medio (efectivo, Nequi, Addi, Sistecrédito, fiado…) con el valor, cuántos pagos y qué parte de lo vendido es. La tabla de ventas tiene la columna **Medio de pago**.
- [ ] El comprobante del turno (tirilla y carta) trae «Por Nequi», «Por Efectivo»… con su valor.
- [ ] Un **abono del fiado Claro** (Ventas → Cartera → «Lo de Claro») por Nequi, Addi o efectivo suma en su tarjeta, que dice «Ventas $ … · abonos $ …». Debajo de las ventas sale la tabla **Abonos del fiado Claro** (cliente, medio y valor). Solo el efectivo cambia lo que debe haber en la caja.
- [ ] El menú de la izquierda, en **Claro**, va en el mismo orden con los títulos DÍA A DÍA, RESULTADOS y CONFIGURACIÓN, y ahora trae **Caja Claro**.

**Importar productos Claro desde Excel (pedido 2026-12-08)**
- [ ] **Claro → Productos → Importar productos**. Toca **Plantilla**: baja `plantilla-productos-claro.xlsx`, con la hoja Productos (Tipo y Modalidad traen lista para elegir) y la hoja Instrucciones. Sin permiso de costos no trae la columna Costo.
- [ ] Llénala (borra los ejemplos) y súbela. Sale la revisión: **Nuevos**, **Se actualizan**, **Iguales** y **Con errores**, cada fila con su error (tipo que no existe, precio que no es número, fila repetida…).
- [ ] **Importar N productos**: crea los nuevos con su código CLA-… y actualiza los que ya existían (misma marca y referencia). Las filas con error no se guardan; corriges el Excel y lo vuelves a subir.
- [ ] Las unidades (IMEI / ICCID) se cargan después en **Entradas**.

**Cierre**
- [ ] **Ingreso / Retiro** en el turno Claro y **Cerrar turno**: cuenta billetes o escribe el total. Sale «Turno cerrado» con **Tirilla** y **Carta**: base, cada venta, cada movimiento, lo esperado, lo contado y la diferencia.
- [ ] Sin «Liquidar» ni «Ver informes» Claro, el asesor cuenta a ciegas (no ve lo esperado).
- [ ] **Contabilidad**: el efectivo de Claro queda en la cuenta **11050003 Caja Claro**, no en las cajas de la tienda.

### 14.84 Ver en qué sucursal hay el producto y pedirlo desde Vender (pedido 2026-12-08)

Para dejarle a cada persona solo su sucursal: cuando el producto no está en la suya, ve en cuáles hay y cuántas, y lo pide.

**Productos normales** (permiso «Crear pedidos entre sucursales»)
- [ ] En Ventas → Vender busca por nombre, SKU o código un producto que tu sucursal no tiene: debajo sale **«En otras sucursales»** con cada sucursal que lo tiene y cuántas unidades (aunque no tengas acceso a ellas).
- [ ] Toca **«Pedir»**: se abre Inventario → Pedidos entre sucursales con el pedido ya lleno (tu sucursal, la que lo tiene, el producto y cantidad 1). Revisa y toca «Enviar pedido».
- [ ] Un producto que sí hay en tu sucursal no sale en ese bloque.

**Equipos Claro** (permiso «Vender productos Claro»)
- [ ] En Vender toca «Claro» y busca un equipo que tu sucursal no tiene: sale «En otras sucursales» con las unidades de cada una (sin IMEI).
- [ ] «Pedir» abre **Claro → Pedidos** con el pedido lleno (Pide / Le pide a, el equipo, cantidad y una nota). Al enviar queda PCL-000001 en «Pedí».
- [ ] En la sucursal que lo tiene (quien tiene «Mover inventario Claro»), Claro → Pedidos → **«Me piden»**: «Despachar» → eliges los IMEI (no más de los pedidos) → se registra el traslado CT- y los equipos quedan en la sucursal que pidió. Imprime la tirilla o la carta del traslado.
- [ ] «Rechazar» pide el motivo; quien pidió lo ve en «Pedí». Quien pidió puede «Cancelar» mientras siga pendiente.
- [ ] El menú Claro tiene «Pedidos entre sucursales» en «Día a día».

### 14.85 Claro: «Muy pronto» en Vender y datos sensibles protegidos (pedido 2026-12-08)

- [ ] En Vender, tocar «Claro» muestra 5 segundos «Muy pronto estará activado el módulo de Claro para las ventas. Por favor, espera.» y no cambia a modo Claro. Escanear un IMEI de Claro muestra el mismo aviso. (Para activarlo: `CLARO_SALES_READY = true` en `src/features/claro/pos/ClaroSoon.jsx`.)
- [ ] Un usuario con solo «Consultar Claro» y «Vender productos Claro» (cajero, vendedor) ve Caja, Ventas Claro (sin lo que paga Claro ni comisiones), Inventario, Entradas, Traslados, Pedidos, Devoluciones y Productos (sin «Lo que paga Claro»).
- [ ] Ese usuario NO ve Resumen, Informes, Metas y cierre, Comisiones de asesores, Liquidaciones, Comisiones Claro, Incentivos, Prepago y pospago, Calculadora ni Ajustes (ni en el menú ni por la dirección: el servidor responde «sin permiso»).
- [ ] Esas pantallas las ve quien tiene «Ver informes y ganancia Claro», «Liquidar y conciliar Claro» (metas y asesores) o «Configurar productos y comisiones Claro» (tablas y ajustes).
- [ ] Los permisos Claro solo los tienen Administrador y Developer: asígnalos a los roles de la tienda de Carlos en Configuración → Roles.

### 14.86 Módulo Claro: interruptor, horario de la Caja Claro, comisiones y colores de Claro (pedido 2026-12-08)

- [ ] Configuración → Datos del negocio → **«Usar el módulo Claro»** (debajo de «Usar la bodega»). Apagado: no sale «Claro» en el menú, ni el botón Claro en Vender, ni sus permisos en los roles; entrar a /claro dice que está apagado. Al prenderlo vuelve todo con lo ya registrado. **Empieza apagado: en Carlos hay que prenderlo.**
- [ ] Claro → Caja → «Crear la Caja Claro de …» abre un formulario: **abre a las, cierra a las, arranca con (base), Abrir sola, Se puede volver a abrir**. En cada caja, «Configurar» cambia lo mismo.
- [ ] Con «Abrir sola», la Caja Claro abre sola a su hora con la base y a la hora de cierre deja de vender (queda por contar). Si la cierran antes y tiene «Se puede volver a abrir», quien vende la abre otra vez ese día con su base.
- [ ] Una venta Claro (aunque se pague con una financiera) no genera comisión por las reglas de Ventas → Comisiones.
- [ ] El módulo Claro usa el rojo de Claro, letra limpia y botones redondeados; sale el logo oficial de Claro (bajado de claro.com.co: `public/marca/claro-logo-rojo.svg` y `claro-logo-blanco.svg`) en el encabezado, la caja, los pedidos, el buscador, el aviso «Muy pronto» y el botón Claro de Vender (rojo con el logo blanco; prendido, blanco con el logo rojo). En el celular el logo va arriba del título.

### 14.87 «Venta por Claro», aviso «Muy pronto» y «Acceso para vender» (pedido 2026-12-09)

- [ ] Vender y Pedido a caja: el botón dice **«Venta por [logo de Claro]»**, rojo; en la tarjeta angosta (celular) baja a su propia fila a lo ancho. Mientras la venta está cerrada lleva la etiqueta **«Pronto»**.
- [ ] Al tocarlo con la venta cerrada sale el aviso nuevo: una persona programando `claro-ventas.js` (el código se va escribiendo), con «Inventario Claro · Listo», «Caja Claro · Listo» y «Venta por Claro · Programando…». Se cierra solo a los 5 segundos o con «Entendido».
- [ ] Claro → Configuración → Ajustes → **«Acceso para vender»** (arriba, se guarda al tocarlo; solo quien maneja los productos Claro). Activo: en Vender, «Venta por Claro» abre la venta Claro; en Pedido a caja lleva a Vender con Claro abierto. Cerrado: vuelve el aviso, y el servidor rechaza cualquier venta Claro. Empieza cerrado.

### 14.88 Traslados: cuánto hay en cada sucursal y repartir a varias (pedido 2026-12-10)

- [ ] Inventario → Traslados → Nuevo traslado, saliendo de **Bodega**: en el buscador cada producto dice **«hay N · falta en M»** (M = sucursales que no tienen o están en su mínimo).
- [ ] Al agregar un producto salen las fichas con **cuánto hay hoy en cada sucursal**: en rojo las que no tienen o están en su mínimo, la de origen con borde punteado y la de destino resaltada. Lo ve también un usuario que solo tiene asignada Bodega.
- [ ] Marca **«Repartir a varias sucursales»**: en un producto sin IMEI escribe cuántas van a cada sucursal (debajo dice «Hoy hay N · mín. M»); el botón cambia a **«Registrar N traslados»**.
- [ ] En un celular con IMEI: cada IMEI tiene su lista («Se queda» o la sucursal), o elige **«Para»** y escanea; arriba dice «Van: Centro 1 · Norte 2».
- [ ] Al registrar sale un aviso con los números (TR-…) de cada sucursal y en la lista aparece un traslado por sucursal. Si repartes más de lo que hay, no se registra ninguno y el error dice para cuál sucursal.

### 14.89 Factura por financiera: el recargo dentro del precio y las cuotas (pedido 2026-12-11)

- [ ] Vende un celular por Addi con cuota inicial: en el panel de la financiera escribe **Número de cuotas** y **Valor de cada cuota**.
- [ ] Imprime la carta: VLR. UNIT. y VLR. TOTAL dicen el precio con el recargo (ej. $1.271.200), no sale «Recargo Addi (12 %)» ni «Incluye recargo», y en PAGO dice «Addi: $971.200 · 12 cuotas de $80.933». La tirilla igual.
- [ ] Acta de financiamiento: dice «VALOR DEL PRODUCTO» (sin «+ 10%») con el mismo valor, y el número y valor de las cuotas ya vienen llenos.
- [ ] Configuración → Datos del negocio → **«Mostrar el recargo en la factura»** (empieza apagado). Prendido, la factura y la tirilla vuelven a mostrar el recargo aparte y el acta dice «+ 10%».
- [ ] Cobrar un pedido a caja por financiera también deja escribir las cuotas y salen igual.

### 14.90 Reportes: el detalle de un medio de pago o de un vendedor (pedido 2026-12-11)

- [ ] Ventas → Reportes, «Lo que entró»: toca **Nequi** (o cualquier medio). Abre una ventana con lo que entró por Nequi (igual al valor de la fila), las ventas, la venta promedio, cómo se pagaron y lo más vendido.
- [ ] Abajo salen las ventas: toca una y se ven sus productos con IMEI, el cliente y los pagos con referencia; «Ver la venta completa» abre la ficha de siempre (imprimir, devolver…).
- [ ] Escribe en el buscador un número de venta, un cliente, un producto o un IMEI: filtra la lista.
- [ ] Toca una fila de «Abonos de cartera»: salen los abonos con el cliente y lo que quedó debiendo.
- [ ] «Por vendedor»: toca un vendedor. Salen todas sus ventas y por qué medios le pagaron.
- [ ] Cambia el periodo (este mes) o la sucursal y vuelve a tocar: el detalle sigue esos filtros. Un vendedor sin «Consultar ventas de todos» solo ve las suyas.

### 14.91 Clientes con nombres, apellidos, documento y teléfono (pedido 2026-12-13)

- [ ] Ventas → Clientes → Nuevo cliente: sin apellidos, sin número de documento o sin teléfono no deja crearlo; dice qué falta.
- [ ] Con todo lleno se crea y en la lista sale con nombre y apellido juntos.
- [ ] Elige NIT: en vez de nombres y apellidos pide la razón social.
- [ ] En Vender, «+ Nuevo cliente» pide lo mismo.
- [ ] Edita un cliente viejo que solo tenía el primer nombre: el formulario pide completar apellidos, documento y teléfono.

### 14.92 Chats con diseño nuevo (pedido 2026-12-14)

- [ ] Ventas → Chats en el computador: lista a la izquierda con avatar de colores, punto de estado (el de «Esperando vendedor» late), último mensaje y hora; la conversación a la derecha.
- [ ] Las conversaciones entran con animación; los mensajes del cliente a la izquierda en blanco, el asistente en azul y el vendedor en rojo, con separador de día («Hoy», «Ayer»).
- [ ] Escribe un mensaje largo: la caja crece; el botón redondo de enviar se pone rojo cuando hay texto; Enter envía y Mayús + Enter hace otra línea.
- [ ] Sube en una conversación larga y espera un mensaje nuevo: aparece el botón «Mensajes nuevos» para bajar.
- [ ] Tomar, Devolver al asistente y Cerrar siguen funcionando; la solicitud del asistente sigue saliendo arriba de los mensajes.
- [ ] En el celular: se ve la lista; al tocar un chat, la conversación ocupa toda la pantalla con flecha para volver; los filtros se deslizan de lado.
- [ ] En modo oscuro todo se lee bien.

### 14.93 Formato de garantía al vender (pedido 2026-12-14) — sin verificar por ti

- [ ] Vende un celular (con IMEI) a un cliente: en «Venta registrada», debajo de los botones del comprobante, sale «Formato de garantía» marcado OBLIGATORIO con «Imprimir garantía» y «Descargar».
- [ ] «Imprimir garantía» abre la impresión en hoja carta, con el logo, el WhatsApp y el nombre del negocio arriba, y la franja roja.
- [ ] El formato ya trae nombre, cédula y teléfono del cliente, vendedor, sucursal, marca/modelo, IMEI, plazo («12 meses · hasta …»), fecha de compra y número de factura.
- [ ] El texto de condiciones, tiempos de respuesta y aceptación es el mismo del PDF modelo; la cédula y la fecha salen sobre la raya de la firma.
- [ ] Vende solo un accesorio (sin IMEI): el bloque sale marcado OPCIONAL; el formato lleva el producto, «No aplica» en IMEI / serial y sus meses de garantía.
- [ ] Vende varios celulares en una venta: salen en una tabla y todo cabe en una hoja.
- [ ] Ventas → Ventas → abre esa venta: el mismo bloque está ahí; «Descargar» baja Garantia-NÚMERO.pdf.
- [ ] Anula la venta: el bloque desaparece.
- [ ] En Mundo Celumovil (Armando) sale con su nombre, logo y teléfono.
- [ ] Un celular con nombre largo (p. ej. «CELULAR TECNO SPARK GO3 128GB»): el nombre cabe en su raya, sin pasar al renglón de abajo.
- [ ] Vende por Addi (u otra financiera) sin número de cuotas o sin valor de la cuota: no deja cobrar y dice qué falta; con los dos, cobra y salen en la factura y en el acta.
- [ ] Inventarios → Productos → Nuevo producto → Precios: prende «Maneja serial»: sale «Meses de garantía» (en 12); cámbialo a 18 y en el paso Sucursales la garantía de las unidades ya dice 18.
- [ ] Edita un producto sin serial (un cargador): cambia sus meses de garantía; al venderlo, el formato de garantía muestra ese plazo.
- [ ] En Vender agrega un celular (elige su IMEI) y un accesorio: debajo de cada uno sale «Garantía: N meses desde hoy» (o «Sin garantía» si es 0).

### 14.94 Buscadores con la lista completa (pedido 2026-12-14)

- [ ] Ventas → Ofertas → Nueva oferta → Precio especial: busca una letra; arriba dice cuántos productos hay y la lista trae todos, con scroll.
- [ ] Baja hasta el final: van apareciendo todos, con animación, y los bordes de la lista se desvanecen.
- [ ] Toca uno: se agrega a la oferta.
- [ ] Lo mismo en Vender, Pedido a caja e Inventario → Traslados.
- [ ] En el celular, en Vender, el nombre del producto se lee completo y el precio sale debajo.

### 14.95 Editar la garantía de un celular (pedido 2026-12-14)

- [ ] Inventario → Productos → Editar un celular → Precios: sale «Meses de garantía» con la garantía que tienen sus equipos.
- [ ] Cámbiala y guarda: en Inventario → Unidades, los equipos disponibles quedan con la nueva; los vendidos, con la de antes.
- [ ] Edita otro dato (por ejemplo el precio) sin tocar la garantía: los equipos no cambian.

### 14.96 Gastos Claro y el ICCID de 17 del kit prepago (pedido 2026-12-14)

- [ ] Claro → Resultados → **Gastos Claro** (solo con el permiso «Gastos Claro»; Administrador y Developer ya lo tienen; a otro rol se le da en Roles). Cajeros y vendedores no lo ven.
- [ ] «Registrar gasto»: fecha, valor, categoría (las mismas de Gastos), descripción, sucursal y cómo se pagó. «Efectivo de la Caja Claro» sale del turno abierto de la Caja Claro como retiro y no deja la caja en negativo; también por fuera o electrónico con referencia.
- [ ] Al registrar sale con número **GC-000001** y los botones de tirilla, carta y PDF («Comprobante de egreso Claro»).
- [ ] Anular con motivo: si salió de la Caja Claro, la plata vuelve a esa caja (mientras el turno no se haya contado).
- [ ] Los GC- **no** salen en Gastos de la tienda, ni en sus informes, ni en el tablero; sí en Contabilidad. En Gastos normal la Caja Claro no aparece como caja para pagar.
- [ ] Claro → Resumen: en «Cómo se llega a la utilidad» sale **Gastos Claro** restando, y la Utilidad Claro baja ese valor. En Informes Claro, columna y tarjeta «Gastos Claro».
- [ ] Crear un producto kit prepago Claro y su entrada con un ICCID de **17 números**: entra. Con 16, «el ICCID debe tener de 17 a 20 caracteres».

### 14.97 Ofertas por categoría y premio por compras (pedido 2026-12-14)

- [ ] Ventas → Ofertas → Nueva oferta: salen dos tipos nuevos, **Descuento en %** y **Premio por compras**.
- [ ] Descuento en %: elige una categoría entera (por ejemplo Forros) con el botón de la categoría. En Vender, cualquier forro sale con el descuento; crea un forro nuevo y también lo toma.
- [ ] Precio especial por categoría: los productos que valen más que ese precio quedan a ese precio; los más baratos, igual.
- [ ] 2x1 por categoría: dos productos distintos de la categoría → el más barato sale gratis.
- [ ] Regalo por categoría: comprar cualquier celular de una categoría da a elegir el regalo de otra categoría.
- [ ] Premio por compras: «cuenta» una categoría, 3 compras en 5 meses, premio 50 %. Haz 3 ventas a nombre de un cliente con productos de esa categoría.
- [ ] En la 4.ª venta, al elegir el cliente sale «¡Ganó el premio!» y el descuento en los productos de la oferta. Antes sale su avance («2/3 compras»).
- [ ] Después del premio la cuenta vuelve a 0. Si anulas la venta del premio, vuelve a 3 y lo puede usar otra vez.
- [ ] Sin cliente en la venta no sale ni cuenta. Con premio de regalo, el regalo aparece para elegir o quitar (si lo quita, queda guardado para otra compra).

### 14.98 Ventas de otros días solo con permiso (pedido 2026-12-14, sin verificar por ti)

- [ ] Entra con un vendedor o cajero: en el Inicio no salen Hoy, Ayer, 7 días, 30 días, 12 meses, Día ni Mes; solo las ventas de hoy y sin la gráfica de días.
- [ ] Con ese mismo usuario, Ventas → Reportes dice «Ventas de hoy» y no deja cambiar las fechas.
- [ ] Con el administrador todo sigue igual (los filtros salen).
- [ ] Administración → Roles: dale «Ver ventas de otros días» a un rol (por ejemplo un gerente) y a ese rol le vuelven a salir los filtros.

### 14.99 Centro de alertas con sonido (Fase 80, sin verificar por ti)

- [ ] Administrativo → Roles: dale «Recibir alertas de existencias» al rol de Julián (los administradores ya lo tienen).
- [ ] Con otro usuario vende un celular: en menos de 20 segundos suena y sale al lado de la campana «la tienda vendió… queda N», con dónde más hay.
- [ ] Vende el último: dice «No queda ninguno» y suena más fuerte.
- [ ] Un producto sin serial avisa cuando baja al mínimo de su sucursal (Existencias) y cuando llega a cero.
- [ ] Toca la campana: salen también los pedidos a caja, chats, apartados y lo demás, cada uno con su enlace.
- [ ] Inventarios → Alertas: prueba «Celulares vendidos», «Agotados ahora» y «Por agotarse», el buscador y la sucursal.
- [ ] Configuración → Alertas en este equipo → «Probar el sonido»; apaga el sonido y ya no suena.
- [ ] (En producción) Prende «Avisar aunque NexSuite esté cerrado», cierra NexSuite y vende con otro usuario: llega el aviso. En iPhone: primero Compartir → Agregar a pantalla de inicio y abrirlo desde ahí.
- [ ] Configuración → De qué avisar: pon «Solo cuando queden pocos» y vende uno del que haya varios: no avisa.

### 14.100 Rifa por el valor de la compra (Fase 81, sin verificar por ti)

- [ ] Ofertas → Nueva oferta → Rifa: «Por el valor de la compra», desde 50000, «Todos los productos».
- [ ] En Vender lleva algo de $30.000: dice «Le faltan $20.000 para participar». Agrega otro producto de otra categoría y al pasar de $50.000 dice «Participa».
- [ ] Un descuento que la baje de $50.000 vuelve a mostrar cuánto falta.
- [ ] Cobra: sale en la factura y en «Ver participantes». Al anular la venta, se quita.
- [ ] Con «1 por cada $50.000», una compra de $160.000 da 3 oportunidades.

### 14.101 Compras a crédito con titular (Fase 82, sin verificar por ti)

- [ ] Confirma una compra a crédito: elige «A nombre de quién llegó» (o agrega un nombre) y escoge la fecha en «Vence el»: los días se llenan solos.
- [ ] Compras → Cuentas por pagar: sale cuánto se debe a nombre de cada uno; toca un nombre y quedan solo sus compras.
- [ ] En una compra de antes, el botón de personas de la fila deja ponerle el nombre.
- [ ] Una compra que se vence en 7 días o menos sale en la campana, con el nombre, el proveedor y el valor.
- [ ] Configuración → De qué avisar: cambia los días y la campana los respeta.

### 14.102 Ofertas y rifas por sucursal (Fase 83, sin verificar por ti)

- [ ] Ventas → Ofertas → Nueva oferta: lo primero es «¿En qué sucursales?». Con un usuario de una sola sucursal (Lady) no sale «Todas las sucursales».
- [ ] Lady crea su rifa en su sucursal: Lorena (otra sucursal) no la ve, y la de Lorena no la ve Lady.
- [ ] Como administrador se ven todas; las de todas las sucursales salen con candado para los demás.
- [ ] En la rifa, «Participantes» con el filtro de sucursal; el PDF dice «Sucursal: …».

### 14.103 Obsequios en la factura (Fase 84, sin verificar por ti)

- [ ] Roles: «Dar obsequios» está en caja y en el administrador; un vendedor sin el permiso no ve el botón.
- [ ] Vender: agrega un vidrio, toca «Dar de obsequio»: queda en $0 tachado y abajo sale «Obsequios».
- [ ] La factura (tirilla y carta) muestra el vidrio con lo que valía y «OBSEQUIO»; un descuento sale como valor, descuento y valor final.
- [ ] Reportes → Ofertas: los obsequios a mano salen aparte, con su costo.

### 14.104 Financieras (Fase 85, sin verificar por ti)

- [ ] Ventas → Financieras: salen Addi, Sistecrédito y Alocrédito; edita una y llena recargo según cuotas, cuota inicial mínima, comisión y días para consignar. El ejemplo de la derecha cambia.
- [ ] Configuración → Medios de pago ya no lista las financieras y tiene el enlace al apartado.
- [ ] Vender por esa financiera: salen los plazos como botones y el % se llena solo; con menos cuota inicial de la pedida no deja cobrar.
- [ ] Financieras → Por recibir: sale la venta con lo que presta, la comisión y hasta cuándo consigna; márcala consignada y deshazlo.
- [ ] Reportes → Ganancias: la comisión sale en los gastos y resta en la utilidad neta.
### 14.105 Obsequio con buscador y cobro de la tienda (Fase 86, sin verificar por ti)

- [ ] Vender: agrega un celular, toca «Agregar obsequio», busca «vidrio» y elígelo: queda debajo del celular en $0. El celular sigue con su precio.
- [ ] La factura muestra el vidrio justo debajo del celular, con su valor y «OBSEQUIO».
- [ ] Ventas → Financieras → Alocrédito → Editar: pon $120.000 en «Cobro de la tienda».
- [ ] Vender por Alocrédito: el cobro sale solo (se puede cambiar o borrar), el panel muestra los pasos, la barra y el desglose; el total suma el cobro.
- [ ] Reportes → Ganancias: el cobro suma a las ventas y a la utilidad. La comisión de $20.000 a los vendedores se pone en Comisiones → «Pagado con Alocrédito», valor fijo.
### 14.106 IMEI de baja, % de utilidad, traslados, Claro con financieras y varias financieras (Fase 87, sin verificar por ti)

- [ ] Inventarios → Unidades con serial → «Dadas de baja»: en el IMEI mal cargado toca «Cambiar de producto», elige el celular correcto y deja «Dejarla disponible» prendido. Queda en el producto correcto y disponible; las existencias de los dos productos cambian.
- [ ] Compras: carga un IMEI que ya existe. El mensaje dice en qué producto y sede está (y si está de baja) y qué hacer.
- [ ] Inventarios → Productos → Nuevo producto → Precios: costo 20.000 y venta 35.000 muestra «$15.000 · 75 % sobre el costo» (42,9 % del precio). Escribe 60 en «% que quieres ganar» y toca «Vender a $32.000».
- [ ] La lista de productos muestra la columna «% utilidad».
- [ ] Traslados y Pedidos entre sedes: cada producto muestra «Venta $…». Abre un traslado e imprime el comprobante en tirilla y en carta.
- [ ] Venta por Claro con Alocrédito: se deja cobrar. En Claro → Utilidad salen «Recargo y cobro de la tienda» y «Comisión de las financieras»; Reportes → Ganancias del negocio no cambia.
- [ ] Vender un celular con fiado + Addi + Alocrédito + efectivo: cada financiera muestra su parte, cuotas, % de recargo, cobro de la tienda y cuota inicial mínima. Si el efectivo no alcanza la inicial, no deja cobrar.
- [ ] La factura muestra cada pago con sus cuotas y su cobro; salen dos actas, una por financiera, cada una con sus cuotas.
- [ ] (87.6) Celular de $958.000 con dos financieras al 12 % y Nequi: el total sale $1.072.960 (12 % sobre todo el precio). Escribe en cada financiera el cupo que usa ($500.000 y $400.000) y en Nequi $172.960: no falta ni sobra. El % de la venta se puede cambiar en «% de recargo de la venta».

### 14.107 Un solo cajón: caja de la tienda y Caja Claro (Fase 88, sin verificar por ti)

- [ ] (87.6) Vender con una sola financiera y cuota inicial (Sistecrédito 10 %, $200.000 en efectivo): arriba y abajo sale el mismo recargo, sobre el precio, y la venta se cobra.
- [ ] En Vender, intenta cobrar con un dato faltante (por ejemplo, sin las cuotas): sale un aviso flotante con el motivo y la pantalla baja hasta el mensaje rojo.
- [ ] Caja → Mi caja → «Abrir una caja a mano»: elige la caja de una sede que tiene Caja Claro. Sale «Base de la Caja Claro»; al abrir, la Caja Claro de esa sede queda abierta también.
- [ ] Vende algo por Claro en efectivo y algo normal. En Mi caja, la tarjeta de la caja dice «Mismo cajón que la Caja Claro» y cuánto debería haber de Claro.
- [ ] Claro → Caja Claro: no sale «Cerrar turno»; dice que se cuenta junto con la caja de la tienda.
- [ ] Cuenta la caja de la tienda por billetes con TODA la plata del cajón. Antes de guardar se ve «Entregar a Claro», lo que se le entrega al administrador y lo que queda en el cajón (base de la tienda + base de Claro).
- [ ] Al guardar, el resumen y la tirilla dicen «ENTREGAR A CLARO» aparte de la entrega de la tienda; las dos Cajas quedan cerradas. Si sobró o faltó, la diferencia queda en la tienda; a Claro le toca exacto lo suyo.
- [ ] En Vender, modo Claro: el sello de Claro ya no se monta sobre el campo «Caja Claro», y se puede elegir el vendedor de la venta.

### 14.108 Cliente en la rifa, precio bajo el costo e Inventariar por seriales (Fase 89, sin verificar por ti)

- [ ] Vende un producto de una rifa con cliente: en la tirilla y en la carta, el recuadro de la rifa dice «A nombre de: …». Sin cliente sale una raya para escribirlo.
- [ ] Productos → Nuevo producto: costo 35.000 y venta 13.000. No deja seguir y lo dice en rojo; con 35.000 o más sí.
- [ ] Edita un producto y baja el precio por debajo del costo: no deja guardar. En una compra, «Vender a» por debajo del costo tampoco.
- [ ] Inventarios → Unidades con serial → «Inventariar»: pistolea los equipos. Sube «Pistoleadas», baja «Faltan» y abajo queda el producto y el IMEI de cada uno que falta.
- [ ] Pistolea uno ya vendido o de otra sede: dice qué pasó con él. Lo prestado sale en «Están afuera, no las busques».
- [ ] Recarga la página: lo pistoleado sigue. «Empezar de nuevo» lo borra; las existencias no cambian.

### 14.109 Aumento a la venta (Fase 90, sin verificar por ti)

- [ ] Vender: agrega un producto de $20.000 y escribe 10.000 en «Aumento a la venta». El total queda en $30.000 y el pago se llena solo.
- [ ] Cobra e imprime en tirilla y en carta: el producto sale a $30.000 y no dice «Aumento» en ninguna parte. Con descuento, el descuento sí sale.
- [ ] Abre la venta en Ventas: ahí sí dice cuánto se aumentó.
- [ ] Devuelve ese producto: se devuelven los $30.000 que pagó el cliente.
- [ ] Con «Venta por Claro» el campo no sale, y un vendedor sin «Dar descuentos» no lo ve.

### 14.110 Anular ventas solo para el Administrador (Fase 91, sin verificar por ti)

- [ ] Con el Administrador, abre una venta de un turno abierto: salen «Devolver» y «Anular venta».
- [ ] Con un Gerente de sucursal, la misma venta solo muestra «Devolver».
- [ ] Administrativo → Roles → Permisos del Gerente: «Anular ventas» ya no aparece para activarlo.

### 14.111 Ningún turno pasa al otro día (Fase 92, sin verificar por ti)

- [ ] Después de la hora de cierre, en Mi caja de hoy, elige la caja para abrirla a mano: advierte que ese turno no se detiene solo hoy.
- [ ] Ábrela y déjala así: al otro día, a la hora de abrir, ese turno sale «Por contar» y «De otro día», y la caja abrió sola con su base.
- [ ] En la auditoría, «Dejó de vender en el turno» dice «Quedó abierto de otro día».

### 14.112 Efectivo entregado en Reportes de ventas (Fase 93, sin verificar por ti)

- [ ] En Ventas → Reportes, elige una sucursal y un día con la caja contada: sale «Efectivo entregado» con el mismo valor de «ENTREGAS» en la «Tirilla del día».
- [ ] Un día con un turno sin contar dice «falta 1 por contar».
- [ ] Al filtrar por un vendedor, la tarjeta no sale.

### 14.113 Existencias por páginas (Fase 94, sin verificar por ti)

- [ ] Inventarios → Existencias abre rápido y abajo dice «Página 1 de …»; «Siguiente» muestra otros productos.
- [ ] Busca un producto que no esté en la primera página: aparece.
- [ ] En la página 3, cambia el mínimo de un producto: guarda y sigues en la página 3.
- [ ] En Unidades con serial, baja hasta el final apenas abra: no hay filas en blanco.

### 14.114 Falta por cobrar en el reporte y en Inicio (Fase 95, sin verificar por ti)

- [ ] Ventas → Reportes, un periodo con ventas fiadas: la tarjeta dice «Falta por cobrar», cuánto se fió y cuánto se ha descontado.
- [ ] Registra un abono en Cartera a una de esas ventas: al volver al reporte, la tarjeta bajó ese valor.
- [ ] En Inicio, debajo de «Ventas registradas», sale el mismo valor para el mismo periodo.

## 15. Producción (cuando montes el VPS)

Sigue `docs/DESPLIEGUE.md` y su **lista final** (sección 19), una vez por empresa. Además:

- [ ] El sitio real en Netlify **no** muestra «Demostración · datos ficticios» y el demo sigue igual.
- [ ] `npm run backup` deja el respaldo en el VPS y en el destino de rclone; restaurar en una base de
      revisión funciona.

---

## Lo que sigue pendiente (no es para verificar)

- **Fase 16 — Chatbot comercial**: en curso. Servidor, pantallas y guía de la segunda etapa hechos; falta conectar los dos negocios (llaves de Meta y Anthropic en el VPS) y la prueba real (secciones 9.1 a 9.6).
- **Facturación electrónica DIAN**: descartada por ahora (decisión 2026-10-27).
- `npm audit`: los avisos moderados de `uuid` dentro de sequelize 6 siguen vigilados (no se pueden
  aprovechar en NexSuite).
