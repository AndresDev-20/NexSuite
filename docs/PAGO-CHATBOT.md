# Cómo pagar la inteligencia artificial del chatbot

Guía para que cada negocio (Recarga Movil y Mundo celumovil) pague su propio chatbot. Revisada el 2026-12-22 con la ayuda oficial de Anthropic.

## Lo básico

- El asistente usa la inteligencia artificial de **Claude**, de la empresa **Anthropic**.
- **No es un plan mensual.** Funciona como una recarga de celular: se carga saldo y se gasta según los mensajes que conteste.
- **No hay que comprar Claude Pro ni Claude Max** (los de claude.ai). Esos son para que una persona chatee con Claude; el chatbot no los necesita.
- Cada negocio tiene **su cuenta, su tarjeta y su llave**. Si uno se queda sin saldo, el otro sigue funcionando.
- Los mensajes de WhatsApp que contesta el asistente se manejan aparte, con Meta. Esta guía es solo de la inteligencia artificial.

## Cuánto cuesta

Medido el 2026-12-22 con el asistente real: contestar un mensaje cuesta entre 0,0006 y 0,0008 dólares, unos **2 a 3 pesos**. En conversaciones largas puede subir a unos 5 pesos.

| Saldo | Mensajes que alcanza, calculando 5 pesos por mensaje |
|---|---|
| 5 dólares (unos 17.000 pesos) | más de 3.000 |
| 10 dólares (unos 34.000 pesos) | más de 6.000 |

El día de más movimiento de Recarga Movil fueron 59 mensajes de clientes: menos de 300 pesos ese día. Son cálculos; el gasto exacto se ve en la consola. La tarjeta puede sumar impuestos y la tasa de cambio del banco.

## Parte 1. La hace el dueño del negocio (15 minutos)

Mejor desde un computador, con el correo del negocio y una tarjeta que permita compras internacionales en dólares.

1. **Crear la cuenta.** Entrar a <https://platform.claude.com> y registrarse con el correo del **negocio** (no con el de Yeison ni con el del otro negocio). Si pide el nombre de la organización, poner `Recarga Movil` o `Mundo celumovil`.
2. **Cargar saldo.** Entrar a <https://platform.claude.com/spending/billing>, presionar **Buy credits**, agregar la tarjeta, escribir **10** dólares (o el mínimo que permita la página) y confirmar. El saldo queda disponible enseguida.
3. **Crear la llave.** Entrar a <https://platform.claude.com/keys/api-keys> y presionar **Create key**. Si primero ofrece otras formas de conectarse, elegir **Somewhere else**. Llenar así:
   - Nombre: `chatbot`
   - **Expires: Never.** Si se deja otra opción, el chatbot se apaga cuando la llave venza, y eso no se puede cambiar después.
   - **Linked account:** el nombre de uno, el que dice **(you)**.
   - **Scope:** el espacio de trabajo **Default**. No elegir «Organization».
4. **Copiar la llave.** Empieza por `sk-ant-` y **solo se muestra una vez**. Con ella se gasta el saldo de la cuenta: no se publica ni se manda por grupos o correos.

## Parte 2. La hace Yeison (2 minutos por negocio)

Con el dueño al lado o en llamada, para pegar la llave de una vez.

Recarga Movil:

```powershell
ssh -t nexoon@2.25.224.160 '~/bin/llave-claude.sh carlos'
```

Mundo celumovil:

```powershell
ssh -t nexoon@2.25.224.160 '~/bin/llave-claude.sh armando'
```

Se pega la llave y Enter (no se ve al pegar). El comando **prueba la llave antes de guardarla**: si está mal copiada, no tiene saldo o es la del otro negocio, lo dice y no cambia nada. Si sirve, guarda una copia de lo anterior y reinicia solo el servidor de ese negocio.

Para saber en cualquier momento si la llave funciona y tiene saldo:

```powershell
ssh nexoon@2.25.224.160 '~/bin/llave-claude.sh carlos probar'
```

```powershell
ssh nexoon@2.25.224.160 '~/bin/llave-claude.sh armando probar'
```

Al final, escribirle al WhatsApp del negocio y ver que conteste.

## Parte 3. Para no quedarse sin saldo

**Recarga automática (recomendada).** En <https://platform.claude.com/spending/billing>, sección **Credit balance**, presionar **Set up auto-reload**:

- **When credit balance reaches** (cuando el saldo llegue a): `2`
- **Bring credit balance back up to** (volver a dejarlo en): `10`

y presionar **Turn on**. Si la página pide valores más altos, poner el mínimo que acepte. Si el botón dice **Turn on and purchase**, cobra en ese momento.

**Sin recarga automática:** mirar el saldo en esa misma página cada mes y repetir **Buy credits**.

Tener en cuenta:

- El saldo comprado **vence al año** y **no se devuelve**: es mejor cargar poco.
- El gasto se ve en <https://platform.claude.com/spending/cost>.

## Si el saldo se acaba

No se pierde ningún mensaje. El asistente deja de contestar solo, el cliente recibe un aviso y la conversación queda **esperando en Chats** para que la atienda un vendedor. Al cargar saldo, el asistente vuelve a funcionar sin tocar nada.

## Situación al 2026-12-22

Los dos chatbots usan llaves distintas pero de la **misma cuenta de Anthropic**, la de Nexoon, con el saldo que regala el plan Max de Yeison (100 dólares al mes). Ese saldo se vence al terminar el ciclo del plan, el 2026-12-23, y no se acumula.

Si para ese día los negocios no tienen su cuenta, Yeison puede cargar 5 dólares en la cuenta de Nexoon (**Buy credits**): los dos asistentes siguen contestando mientras cada uno hace la suya. Al terminar, se borran las llaves viejas en la cuenta de Nexoon.

Fuentes: [pago del uso de la API](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage), [saldo incluido en los planes](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), [crear la llave](https://platform.claude.com/docs/en/get-api-key), [precios de Haiku 5.5](https://platform.claude.com/docs/en/models/haiku-5-5/overview).
