# Traspaso entre sesiones

## Dónde estamos (24/10/2026)

- **Rama**: `claude/hopeful-maxwell-o3aibm`. Primera versión completa del producto (ronda 1).
- **Hecho**: carta QR con pedidos, sala con plano y avisos, comanda, cobro, cocina y barra, caja
  con cierre Z, gestión (resumen, informes, gastos, carta, mesas y QR, equipo, impresoras,
  ajustes), impresión ESC/POS por red, USB y navegador, y tickets con huella encadenada.
- **Pruebas**: unitarias (`npm test`) y E2E en móvil y escritorio con axe (`npm run test:e2e`), en
  verde.

## En la nube (24/10/2026)

- **Supabase**: proyecto `comanda-tpv` (`ayuiugvmzgtzpfsgxeue`, París, plan gratuito). Migración
  `20261024120000_tpv.sql` aplicada. Local `la-esquina` creado con su clave (hash en
  `privado.claves`). Para hacer sitio se pausó **AppCitas** (`wltzweynizuzoicsoyjp`) con permiso
  del usuario: sus datos siguen ahí y se reactiva desde el panel de Supabase.
- **Vercel**: proyecto `comanda-tpv` enlazado a GitHub, rama de producción
  `claude/hopeful-maxwell-o3aibm` (cada push despliega). Variables: `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `TPV_LOCAL`, `TPV_CLAVE` (sensible). La clave está
  también en `.env.local` del usuario (nunca en el repositorio).
- En la nube los tickets son definitivos: «Volver a los datos de ejemplo» no funciona allí.

## Fase 1: varios bares (25/10/2026)

- Hoja de ruta completa en `docs/PLAN.md`.
- Migración `20261025090000_varios_locales.sql` aplicada (sin borrar `privado.claves`, que queda
  sin uso: borrarla pide confirmación del usuario en el MCP de Supabase).
- Datos de prueba que se quedan: cuenta `perejonfcomanuel+prueba@gmail.com` (confirmada a mano
  por SQL, con permiso del usuario; contraseña de prueba solo en la sesión de trabajo) y el bar
  `bar-de-prueba-automatica`.
- Supabase rechaza correos de dominios inventados (example.com…): para probar altas hace falta un
  correo real.

## Fase 2: el servicio del día a día (25/10/2026)

- Cobro de una parte (`cobrar` con `partes`): las líneas cobradas llevan `ticketId` y la cuenta se
  cierra sola cuando no queda nada. La cuenta cobrada sigue en cocina mientras haya platos sin
  servir (`cuentaEnJuego`).
- Venta rápida (`/sala/rapida`, acción `venta_rapida`): cuenta con mesa `venta-rapida`.
- «Para después» y «Marcha»: las líneas `despues` se quedan `en_espera` hasta la acción `marchar`,
  que imprime una comanda con el título «¡MARCHA!».
- Propinas: en el ticket fuera de la base imponible, en el cierre Z y en informes por camarero.
- Menú del día: plantilla en el editor de la carta; cada opción puede ir a otra pantalla
  (`destino`), y cocina la ve en gris si el plato principal no es suyo.
- Cartas por horario (`src/lib/dominio/horario.ts`), textos en inglés (`nombreEn`,
  `descripcionEn`) y fotos en Supabase Storage (bucket `fotos`, migración
  `20261025120000_fotos.sql` aplicada; la app da un permiso de 10 minutos por foto). En modo
  archivo las fotos van a `datos/fotos` y se sirven por `/api/fotos/[archivo]`.
- El bar de demostración de la nube ya existía: los nombres en inglés de su carta se añadieron con
  una consulta SQL sobre `estados` (subiendo la revisión y avisando por Realtime).

## Fase 3: stock y compras (25/10/2026)

- `src/lib/dominio/stock.ts`: ingredientes (kg, l o ud), escandallos (`Producto.receta`), lista de
  la compra y lectura de facturas (`pedidoDeFactura`). Estado en versión 3 (`ingredientes`,
  `movimientosStock`; la migración los crea vacíos).
- Se descuenta al **mandar** a cocina (`mandarRonda`), no al cobrar; la línea queda `descontado`
  y, si se anula, se devuelve. Los platos sin stock para una ración se ponen agotados solos
  (`agotadoPorStock`) y vuelven al entrar género; lo agotado a mano no lo toca el stock.
- Acciones: `ajustar_stock` (recuento o merma, cualquiera del equipo), `guardar_ingrediente`,
  `borrar_ingrediente` y `recibir_compra` (suma, actualiza el precio y apunta el gasto).
- Pantalla `/gestion/stock` y escandallo en el editor de la carta. Los bares nuevos con la carta de
  ejemplo empiezan sin stock ni escandallos.
- Facturas con foto: `/api/facturas` → `src/lib/servidor/facturas.ts` (SDK `@anthropic-ai/sdk`,
  salida estructurada con Zod). Solo sale el botón si hay `ANTHROPIC_API_KEY`; sin la clave no se
  ha podido probar contra la API de verdad.
- Arreglado: en el móvil, el menú de Gestión ensanchaba toda la página
  (`grid-cols-[minmax(0,1fr)]`).

## Fase 4: equipo (25/10/2026)

- Estado en versión 4: `fichajes`, `cuadrante` e `incidencias` (`src/lib/dominio/equipo.ts`).
- **Registro de jornada** (art. 34.9 ET: entrada y salida diarias, cuatro años, a disposición de
  la persona, sus representantes y la Inspección). Se ficha en `/fichar` con el PIN, sin abrir
  sesión (`/api/fichar`); también hay un botón «Fichar» en la barra. Acción `fichar`
  (entrada, pausa, vuelta, salida). Los fichajes no se borran: `corregir_fichaje` (encargado, con
  motivo) guarda en `cambios` quién, cuándo, por qué y lo que había antes.
- En la nube, los fichajes van en la tabla `fichajes` (migración `20261026090000_fichajes.sql`,
  aplicada): `tpv_cargar` trae los recientes y los abiertos, `tpv_guardar_v2` guarda solo los que
  cambian y `tpv_fichajes` da un periodo entero para el CSV (`/api/registro-jornada`). La
  `tpv_guardar` antigua se queda sin uso; se puede borrar más adelante.
- Una entrada sin salida de más de 16 h se da por olvidada: deja volver a entrar y sale avisada
  en Equipo → Fichajes para corregirla.
- **Cuadrante** semanal (`guardar_turno`, `borrar_turno`, `copiar_semana`), con impresión.
  Guarda los últimos 120 días.
- **Informe por camarero** (Informes): ventas, tickets, propinas, anulaciones e invitaciones
  (de `incidencias`, que se apuntan al anular algo ya mandado o al invitar) y horas fichadas.
- `vistaPersonal` recibe quién mira: un camarero solo recibe sus fichajes e incidencias.
- Arreglado: los textos `sr-only` dentro de una tabla con scroll ensanchaban la página en el
  móvil (el contenedor necesita `relative`).

## Móvil al 100 % (25/10/2026)

- Revisadas todas las pantallas a 360 px (y 768 px). Nada se sale por los lados y no quedan
  botones de menos de 24 px; lo comprueba `tests/e2e/movil.spec.ts`.
- Barra de arriba: en el móvil, icono con el nombre debajo y todas las secciones a la vista.
  Menú de Gestión: en el móvil, un botón con la sección actual que despliega las demás.
- Sala con las zonas a todo lo ancho; carta de gestión, fichajes, impresoras y recibir pedido
  reordenados para pantallas estrechas; cuadrante como lista por días en el móvil.
- Ojo con `capitalize` de CSS: pone en mayúscula cada palabra («19 De Octubre»). Usar
  `conMayuscula` (`src/lib/fechas.ts`).
- Ojo con `pgrep -f next-server`: se encuentra a sí mismo. Usar `pgrep -f "^next-server"`.
- Datos de ejemplo: los fichajes siguen el cuadrante (que ahora cubre también el historial).

## Funciones activables (25/10/2026)

- `src/lib/dominio/funciones.ts`: lista de funciones (grupo, nombre, explicación, valor por
  defecto y, si hace falta, el servicio del servidor que necesitan). Se guardan en
  `ajustes.funciones`; lo que no está va por defecto. Gestión → Funciones las enciende y apaga
  (acción `cambiar_funcion`, solo encargado). `guardar_ajustes` no las toca.
- Apagada, una función desaparece de las pantallas (`useFuncion`, `<SiFuncion>`) y sus
  acciones se rechazan en el reductor (`apagada`). Los datos se conservan.
- Para añadir una función nueva: entrada en `FUNCIONES`, comprobación en el reductor y en las
  pantallas. Las que necesitan una clave declaran `necesita` y `servicios()` dice si está.

## Fase 6: a prueba de fallos (25/10/2026)

- Estado en versión 5 (`historial`). Todo activable en Gestión → Funciones.
- **Historial de cambios** (`src/lib/dominio/historial.ts`): `reducirPersonal` apunta una frase
  por cada acción importante (anular, invitar, descuentos, caja, carta, equipo, funciones…). Lo
  del día a día no. Solo lo ve el encargado. Como mucho 1000 entradas.
- **Copias de seguridad** (`src/lib/dominio/copia.ts`, `/api/copia`): descargar todo (en la nube
  con `tpv_tickets` y `tpv_fichajes`, migración `20261026120000_tickets_por_fechas.sql`
  aplicada). Restaurar solo en modo archivo, comprobando la cadena de huellas. En modo archivo,
  copia diaria automática en `datos/copias` (14 días).
- **App instalable**: `src/app/manifest.ts`, iconos en `public/iconos`, `public/sw.js` (nunca
  guarda `/api`; archivos estáticos primero de la caché, pantallas primero de la red).
- **Sin wifi** (`src/lib/cliente/sin-red.ts` + `datos-personal.tsx`): si una acción de servicio
  falla por red, se guarda en el aparato, se aplica en pantalla con el mismo reductor y se manda
  en orden al volver. `abrir_cuenta` acepta `cuentaId` (`sr-…`) para poder anotar en una mesa
  abierta sin red. Sin red, la sala abre la comanda dentro de sí misma (no puede navegar).
- SHA-256 propio (`src/lib/sha256.ts`, probado contra `node:crypto`) para que el reductor
  funcione en el navegador.
- Ojo: en la demo de la nube los tickets del historial antiguo no van en orden de fecha (eso ya
  está arreglado en `demo.ts`, pero el bar `la-esquina` se creó antes).

## Fase 5: clientes (25/10/2026)

- Estado en versión 6 (`reservas`, `pagosOnline`). Todo activable en Gestión → Funciones; lo que
  abre el bar a internet (reservar desde la web, encargar desde el móvil, reseñas) viene apagado.
- **Para llevar**: cada encargo es una cuenta con `llevar` y `mesaId` = `llevar-<id>` (una «mesa»
  propia; `buscarMesa` en `selectores.ts` da su nombre). Lista en la sala hasta entregarlo.
- **Encargos desde el móvil**: `/m/<bar>/llevar` → `/api/encargo/<bar>` crea la cuenta con un
  `token` y manda al cliente a `/m/<bar>/<token>`: la misma carta QR (`vistaCliente` y
  `reducirCliente` aceptan códigos de mesa o de encargo).
- **Reservas**: `/sala/reservas`, en el plano dos horas antes (`reservas.ts`), «Han llegado» abre
  la mesa (`sentar_reserva`). Desde la web, `/m/<bar>/reservar` (quedan por confirmar; 3 por
  teléfono como mucho). Se guardan 90 días.
- **Pagar desde el QR**: quitado el 29/10/2026 (el bar no quiere cobros desde el móvil). La
  migración a la versión 7 borra `pagosOnline`.
- **Ticket por correo** (`src/lib/servidor/correo.ts`, Resend): desde la caja y desde la carta
  después de pagar. El correo no se guarda. Necesita `RESEND_API_KEY` y `CORREO_REMITENTE`.
- **Reseñas**: enlace en Ajustes; sale en la carta al pagar y con un QR al pie del ticket.
- Sin probar contra Resend de verdad (no hay clave).

## VERI*FACTU (26/10/2026)

- Fechas (RDL 15/2025): obligatorio desde el 1/1/2027 para sociedades y desde el 1/7/2027 para
  el resto. Hacienda anunció en octubre de 2026 otro aplazamiento a 2028, sin publicar aún en el
  BOE. El fabricante del programa ya está obligado desde el 29/7/2025.
- **Huella** (`huella.ts`): la del registro de alta de la AEAT, con la fecha de Madrid
  («dd-mm-aaaa») y la hora con huso. Probada con el ejemplo oficial de la AEAT. Todos los tickets
  nuevos la usan, y además guardan `tipoFactura` (F2 o R5) y `generadoEn`. Los antiguos siguen
  encadenados (la comprobación mira solo los enlaces).
- **Con la función encendida** (`verifactu.ts`, `sellarTicket`):
  - Cada ticket lleva el QR de cotejo (`urlQr`) con «QR tributario:» y la leyenda VERI*FACTU.
  - Cada ticket deja su registro en `estado.verifactu.registros`.
  - La rectificativa es R5, por diferencias, y dice qué ticket rectifica.
- **Envío** (`src/lib/servidor/verifactu.ts`, `src/lib/aeat/xml.ts`):
  - Cuándo: SOAP con el certificado del bar, después de cada cobro (`after`) o con «Mandar lo
    pendiente» en Gestión → VERI*FACTU.
  - Espera entre envíos: la que pida la AEAT (60 s), apartando el turno antes de mandar.
  - Duplicados: el código 3000 cuenta como enviado.
  - El XML se ha validado contra el XSD oficial (SuministroLR.xsd) con lxml, fuera del
    repositorio.
- **Variables:**
  - `VERIFACTU_CERTIFICADO`: el .p12 en base64.
  - `VERIFACTU_CLAVE`: su contraseña.
  - `VERIFACTU_PRODUCTOR_NOMBRE` y `VERIFACTU_PRODUCTOR_NIF`: quien fabrica el programa.
  - `VERIFACTU_ENTORNO=produccion`: sin ella, los QR y el envío van al entorno de pruebas.
  - `VERIFACTU_SELLO=1`: si el certificado es de sello.
- **Falta:**
  - Probarlo contra la AEAT de pruebas con un certificado de verdad.
  - La declaración responsable del fabricante (art. 13 RD 1007/2023).
  - El registro de anulación: no se usa, porque los tickets se rectifican.
  - Los registros de evento: solo hacen falta en la modalidad no VERI*FACTU.
- Las pruebas E2E arrancan con un certificado falso (`playwright.config.ts`): se puede encender
  y se ve el fallo del envío sin llegar a la AEAT.

## Lo que pidió el primer bar (29/10/2026)

Estado en versión 7 (`clientes`; fuera `pagosOnline`). Todo con pruebas unitarias y E2E.

- **Servicio**
  - «Comanda en papel: sí/no» al mandar (`enviar_comanda.imprimir`); por defecto, lo de Ajustes →
    Servicio (`imprimirComandas`). Sin papel, solo va a la pantalla de cocina y barra.
  - «Precios y descuentos» en la cuenta y al cobrar (`sala/[mesaId]/precios.tsx`): % o precio
    nuevo a uno o varios artículos (`ajustar_lineas`), % o euros a toda la cuenta y «Cobrar
    justo». `preciosSoloEncargado` lo limita al encargado.
  - Productos ocultos (`producto.oculto`): no los ven ni camareros ni clientes; el encargado los
    ve con borde discontinuo y los anota igual, también los agotados.
- **Reseñas** (Gestión → Reseñas): con el Place ID sale el enlace directo a escribir la reseña;
  QR grande al cobrar, al pie del ticket y carteles para las mesas.
- **Club de clientes** (función `club`, apagada): alta desde el QR (`/m/<bar>/club`, con
  consentimiento RGPD apuntado) o en la cuenta. Puntos por euro, premio en euros que se canjea
  como descuento al cobrar, historial, favoritos y baja (borra los datos). Gestión → Clientes.
- **Fiado** (función `fiado`, apagada): «A deber» al cobrar si la cuenta tiene cliente del club;
  el ticket sale como siempre (método `fiado`) y la deuda se salda desde la ficha.
- **Tarifas** (`tarifas.ts`, función `tarifas`): % por horario, días y zona (happy hour,
  terraza). Se aplica al anotar; la carta QR enseña el precio de carta tachado.
- **Tiempos de cocina** (`tiempos.ts`): al marcar listo se guarda por día y plato; Informes los
  enseña del más lento al más rápido.
- **Reparto de propinas** (`repartoPropinas` en `equipo.ts`): por horas fichadas o a partes
  iguales, en Informes.
- **Alertas** (`alertas.ts`): descuadre, anulaciones, reservas por confirmar, rechazos de
  Hacienda, stock y deudas. En Gestión → Resumen, con contador en el menú y notificación del
  navegador si se permite.
- **Pantalla de pedidos** (`/pedidos`): para una tele de cara al público, los encargos para
  llevar «Preparando» y «¡Listo!», con el nombre y la inicial.
- El menú del día ya existía: plantilla en el editor de la carta.
- **Mesas sin ticket en papel** (`mesa.sinTicket`, en Gestión → Mesas): al cobrar no se
  imprime (el cobro lleva `imprimir`; el camarero puede cambiarlo en ese cobro). El ticket se
  genera y se encadena igual, y si se paga en efectivo se abre el cajón.
- **Decoraciones del plano** (`estado.decoraciones`, `components/decoracion-plano.tsx`):
  mostrador, pared, puerta, ventana, planta, columna, aseos, cocina y rótulo. Se arrastran como
  las mesas, con ancho, alto, girar y duplicar. En la sala se ven debajo de las mesas, sin tocar.

## Herramientas del encargado (29/10/2026)

- **Subir precios de golpe** (`precios-carta.ts`, acción `subir_precios`): % por categorías con
  redondeo a 0,05/0,10/0,50 y vista previa en Gestión → Carta. Los suplementos no cambian.
- **Cierre guiado** (Caja → Cerrar caja): pendiente (mesas, avisos, alertas) → contar (por
  billetes o el total) → resumen (métodos, datáfono, anulaciones, lo más vendido) → Z.
- **Resumen diario por correo** (`resumen-diario.ts`, `/api/resumen-diario`, cron en
  `vercel.json` a las 6:17 UTC): Gestión → Ajustes, con vista previa. Para mandarlo hacen falta
  `RESEND_API_KEY`, `CORREO_REMITENTE` y `CRON_SECRET` en Vercel (sin `CRON_SECRET` el cron no
  hace nada).
- **Permisos por persona** (`permisos.ts`, `empleado.permisos`): cobrar, anular, invitar,
  precios y descuentos, caja. El encargado siempre puede todo; el reductor lo comprueba y las
  pantallas esconden lo que no se puede.
- **Rápidos** (`rapidos.ts`): primera pestaña de la carta del camarero con lo más pedido a esa
  hora en las últimas 4 semanas (sale si hay al menos 4).
- **Distribuciones guardadas** (`estado.planos`, hasta 10): guardar/usar/borrar en Mesas y QR.
- **Carta desde una foto** (`src/lib/servidor/carta-foto.ts`, `/api/carta-foto`): con
  `ANTHROPIC_API_KEY`; se revisa antes de `importar_carta`, que no duplica lo que ya hay.
- **Buscador de Gestión** (`buscador.ts`, Ctrl+K): carta, tickets (se abren y se reimprimen),
  clientes, mesas, equipo, gastos, stock y secciones. `?producto=` y `?cliente=` abren la ficha.

## Escala, errores y seguridad (30/10/2026)

- **Datos en directo ligeros** (`vistas.ts`): solo los tickets de hoy y del turno abierto. Lo
  demás se pide con `/api/tickets?desde&hasta` (encargado) mediante `useConTickets`
  (`src/lib/cliente/use-tickets.ts`), que guarda lo pedido. «Rápidos», las cifras de los cierres
  (`turno.cifras`) y `hayTickets` llegan calculados. Bar de ejemplo: 419 KB → 40 KB por recarga.
- **Una lectura por acción**: `sesionActual` usa el equipo recordado 20 s (`equipoDe`);
  `ejecutarPersonal` vuelve a comprobar a la persona con los datos frescos y devuelve el estado,
  y `/api/acciones` contesta con la vista nueva (el cliente no vuelve a pedirla).
- **El bar no crece**: `podar` en el reductor quita cuentas cerradas hace más de 2 días y lo
  impreso hace más de un día (594 KB → 157 KB en el ejemplo).
- **Registro**: una línea JSON por suceso (`src/lib/servidor/registro.ts`): `accion` (bar, tipo,
  ms), `accion_rechazada`, `fallo_servidor`, `error_sin_capturar` (`src/instrumentation.ts`) y
  `error_pantalla` (errores de los navegadores, por `/api/errores`). Se ven y filtran en los logs
  de Vercel. Sin datos personales.
- **Pantallas de error** (`app/error.tsx`, `app/global-error.tsx`) que avisan solas.
- **Salud**: `/api/salud` para un vigilante externo (UptimeRobot o similar, gratis).
- **Cabeceras de seguridad** (`next.config.ts`): CSP, marcos solo propios, nosniff, permisos.
- Corregida una redirección abierta tras el PIN (`vuelta=//otra-web`).
- Supabase: tablas cerradas (RLS sin políticas: solo funciones con la clave del servidor). Falta
  activar «Leaked password protection» en Auth. `npm audit`: 0 vulnerabilidades.
- **Siguiente paso de escala** (cuando haya muchos bares grandes): que el servidor no cargue 62
  días de tickets en cada acción (necesita una función en la base de datos que dé solo el último
  ticket y el número de serie), y limitar intentos de PIN en la base de datos en vez de en memoria.

## Impresoras con cualquier conexión, carga ligera y auditoría (05/11/2026)

- **Conexiones** (`ConexionImpresora`): `red` (IP:9100), `sistema` (instalada en el ordenador del
  puente, por su nombre: cola de Windows con winspool en bruto, o `lp -o raw` en Mac/Linux),
  `puerto` (COM3, Bluetooth emparejada, /dev/usb/lp0; solo rutas de `RUTA_PUERTO`) y
  `navegador` (conectada a una pantalla). Las tres primeras las imprime el servidor del bar
  (`src/lib/servidor/salidas.ts`) o el puente; las de pantalla, la pantalla que la tenga.
- **Desde la pantalla** (`src/lib/cliente/impresion-local.ts`), por impresora y guardado en el
  navegador: WebUSB (en Windows suele chocar con el driver: mejor el puente), Web Bluetooth
  (bajo consumo, servicios típicos de las térmicas), Web Serial (puertos serie y Bluetooth
  clásico emparejado; Android desde Chrome 138) o el diálogo. Los fallos se apuntan en el trabajo
  (`POST /api/trabajos/[id]`) y se pueden reintentar.
- **Puente 2** (`public/puente-impresion.mjs`): red, sistema y puerto; escucha los avisos de
  Supabase Realtime (antes preguntaba cada 2 s leyendo el bar entero), latido con lo que ve
  (`estado.puente`, se guarda si cambia o cada 4 min), `instalar` (arranque solo en Windows, Mac y
  Linux), `listar` y `desinstalar`. Mismo código de impresión que el servidor (probado igual).
- Alertas: impresiones atascadas (y si el puente no da señales) o con error.
- **Número de cambio** (`estado.revision`): las pantallas no aceptan datos más viejos que los que
  tienen, ni piden lo que ya trajo la respuesta de su propia acción.
- **Carga ligera en la nube**: tickets de las últimas 36 h (y los del turno abierto), el último
  de cada serie para numerar, y bajo demanda el ticket o cierre antiguo que pida la acción
  (`extrasDe`). «Rápidos» se calcula en la base de datos (cache 30 min). Los cierres guardan sus
  cifras al cerrar. En producción, `/api/estado` pasó a 60 KB y menos de medio segundo.
- Migración `supabase/migrations/20261105120000_carga_ligera.sql` **aplicada** el 05/11/2026
  (`tpv_cargar_v3`, `tpv_tickets_por_id`, `tpv_mas_pedidos`, `tpv_intento(s)`); producción ya
  las usa. Si faltaran, la app vuelve sola a las funciones de antes y cuenta intentos en memoria.
- **Contraseñas filtradas**: la protección de Supabase solo existe en el plan Pro, así que la hace
  la app (`src/lib/servidor/clave-filtrada.ts`): al registrarse y al poner contraseña nueva se
  consulta Pwned Passwords con k-anonimato (solo 5 caracteres de la huella SHA-1). Si el servicio no
  responde, no bloquea. El cambio de contraseña ya pasa por `/api/dueno` (`accion: "nueva-clave"`).
  El aviso «Leaked Password Protection Disabled» de Supabase seguirá saliendo; es esperado.
- **PIN**: ahora se mira si hay demasiados fallos ANTES de comprobar el PIN (antes, tras 8 fallos
  el bueno seguía entrando) y los fallos se cuentan en la base de datos.
- Auditoría (pautas de interfaz): sin espera del doble toque (`touch-action`), foco visible en
  campos, fotos con tamaño, desplazamiento contenido en ventanas, enlace «Saltar al contenido».
  Las pantallas de cocina, pedidos y las que imprimen no se apagan solas (Wake Lock) y el móvil
  vibra con cada aviso nuevo.

## Lista para un bar real (08/11/2026)

- **IA de cualquier proveedor** (`src/lib/servidor/ia.ts`, `ia-config.ts`): facturas y carta desde
  foto prueban en cadena Gemini (`GEMINI_API_KEY`, gratis en Google AI Studio), cualquier API
  compatible con OpenAI (`IA_URL`, `IA_CLAVE`, `IA_MODELO`, `IA_PDF`) y Claude
  (`ANTHROPIC_API_KEY`). Si una está saturada, falla o no cumple el esquema, pasa a la siguiente.
  Orden con `IA_ORDEN`. Basta con una clave para encender la función. Sin probar con claves reales.
- **Textos legales** (`src/lib/dominio/legal.ts`): `/m/<bar>/legal` (aviso legal, privacidad y
  cookies del bar, solo con las funciones que tiene encendidas) y `/legal` (plataforma, con
  `LEGAL_TITULAR_*`). Enlazados desde la carta QR, reservas, encargos, club y el alta de dueño.
  Ajustes tiene «Correo de contacto» y avisa de lo que falta. Borradores del contrato y del
  encargo de tratamiento en `docs/legal/` (para revisar con un abogado).
- **Declaración responsable** (`src/lib/dominio/declaracion.ts`): `/declaracion-responsable` y
  `/api/declaracion` (texto). Datos del art. 15.1 de la Orden HAC/1177/2024 en orden; `SISTEMA`
  (Comanda, CM, 1.0) es lo mismo que se manda a la AEAT. Para firmarla:
  `docs/legal/declaracion-responsable.md`.
- **Copias nocturnas** (migración `20261108120000_copias_nocturnas.sql`, **aplicada** el
  08/11/2026; tarea `copias-nocturnas` de pg_cron a las 2:23 UTC): pg_cron copia cada madrugada el documento de cada bar si ha cambiado, 30
  días. Se listan y descargan en Gestión → Ajustes (`/api/copia/noches`). Sin la migración, la
  lista sale vacía.
- **`CRON_SECRET`** puesto en Vercel (Production, sensible). Falta Resend para que el resumen
  diario se mande.
- **Ensayo de carga** contra la nube (bar de demostración): con 3 aparatos, 54/54 acciones bien;
  con 8 aparatos a tope, 1 de cada 5 fallaba con «Hay mucho movimiento». Arreglado con una cola por
  bar en cada servidor (`enCola`) y 10 reintentos con espera creciente: 132/136 bien (los 4
  restantes, legítimos: stock agotado), p50 1,4 s y p90 2,7 s con 8 aparatos sin pausa. Numeración
  sin huecos ni repetidos en todos los casos. Después se cerraron las cuentas del ensayo y se
  repuso el stock de la demo.
- **Guía de instalación**: `docs/PUESTA_EN_MARCHA.md`.
- **VERI\*FACTU listo para encender** (`docs/ENCENDER_VERIFACTU.md`):
  - Al encenderlo (o al pasar de pruebas a producción, o tras apagarlo) el siguiente ticket abre
    cadena nueva para Hacienda: `inicioCadena`, huella con anterior vacía y `PrimerRegistro=S`.
    `estado.verifactu.cadena` guarda dónde empezó; `verificarCadena` solo acepta ese corte.
  - Gestión → VERI*FACTU se ve aunque esté apagado, con «Preparar y comprobar»
    (`/api/verifactu/comprobar`): datos del bar con NIF validado (`nif.ts`), certificado (titular,
    NIF y caducidad, `certificado.ts`), conexión TLS real con la AEAT sin mandar nada, y datos
    del fabricante.
  - Límite: un certificado por servidor (un bar con VERI*FACTU). Para varios, certificado por bar
    o uno de colaborador social.
  - Revisado con las aclaraciones oficiales de la AEAT (v1.3): VERI*FACTU ya no se apaga tras el
    primer ticket (FAQ 3), número de instalación fijo `CM-aaaammddhhmmss` (FAQ 4),
    IndicadorMultiplesOT por dueño (`duenoConVariosBares`), aviso en Mis bares con varios bares
    (FAQ 7). Pendiente: subsanación tras rechazo, registro de anulación e IGIC/IPSI (tabla en
    `docs/ENCENDER_VERIFACTU.md`).

## Cartas (17/11/2026)

- `src/lib/dominio/cartas.ts` y `estado.cartas` (opcional): cartas con nombre (Desayunos,
  Comidas, Copas…) y sus categorías; el **horario es opcional** (lo decide quien la crea). Una
  categoría puede estar en varias; la que no está en ninguna sale en todas.
  - Sin horario: siempre disponible; el camarero y el cliente la eligen a mano.
  - Con horario: solo disponible en su franja (fuera, no se puede pedir desde el QR) y es la
    que sale primero cuando toca (`cartaInicial`). Si no hay ninguna disponible y todo tiene
    carta, se enseña todo.
- Acciones `guardar_carta_horaria` y `borrar_carta_horaria` (encargado; máx. 12, nombres sin
  repetir); `borrar_categoria` la quita de las cartas.
- Carta QR: con varias cartas, pestañas arriba para elegir (se recuerda en la sesión); con una,
  su nombre bajo el del bar. Camarero (`CartaTpv`): un botón por carta («· ahora» en la que toca)
  y «Toda la carta»; se recuerda en la sesión; el buscador encuentra todo.
- Gestión → Carta → «Cartas», con modelos para empezar (Desayunos, Comidas, Cenas, Copas).
- Next.js 16.4.2 → 16.4.6 (GHSA-mfr8-8qww-v76h, moderada; el build se paraba por ella).

## Favoritos y «Rápidos» de cada camarero (20/11/2026)

- `producto.favorito` (acción `marcar_favorito`, estrella en Gestión → Carta): sale siempre en
  «Rápidos» (la pestaña aparece aunque no haya historia) y primero en «Lo más pedido» del QR.
- «Rápidos» de cada persona (`mezclarRapidos` en `rapidos.ts`): favoritos, después lo que más
  pide ella (hasta 6) y luego lo más pedido en el bar a esta hora; hasta 16, sin repetir.
  En la nube, lo de cada persona sale de `tpv_mas_pedidos_equipo` (migración
  `20261119120000_mas_pedidos_equipo.sql`, **aplicada** el 20/11/2026; día entero, 28 días,
  8 por persona, cache 30 min en `estado.masPedidosEquipo`, que no se guarda ni viaja). Sin
  ella, se calcula con los tickets que hay a mano.
- Carta QR: sección «Lo más pedido» arriba (`vista.destacados`, hasta 6, solo lo que se puede
  pedir de la carta que se ve y sin los alérgenos quitados; sale con 3 o más).

## Ayuda dentro de la app (21/11/2026)

- Manual en `src/lib/ayuda/` (sin React): una entrada por tarea con preguntas, pasos con los
  nombres reales de los botones, `ruta` para «Llévame ahí», quién puede (`quien`, `permiso`,
  `funcion`) y qué cubre (`acciones`, `pantallas`, `apis`, `funciones`).
- **`tests/unit/ayuda.test.ts` falla si algo queda sin explicar**: cada acción (camarero,
  encargado, cliente y páginas públicas), cada pantalla de `src/app`, cada función activable y
  cada `/api` (salvo las internas listadas). También comprueba que las rutas existen, que una
  entrada «equipo» no use acciones solo del encargado ni lleve a Gestión, y que el buscador
  acierta con las dudas típicas. **Al añadir una acción o pantalla, añade su entrada.**
- **Capturas** (`public/ayuda/<id>.webp` + `src/lib/ayuda/capturas.json`): `npm run capturas`
  (requiere el build) entra con los datos de ejemplo, abre la pantalla de cada pregunta, señala en
  naranja lo primero de los pasos que se vea (saltando la barra de arriba) y guarda la captura de
  móvil. Si señala algo raro, `captura: { ruta, marca, clic }` en la entrada; `captura: false`
  para lo que solo existe con la cuenta en la nube. **Vuelve a sacarlas si cambias una pantalla**;
  la prueba unitaria falla si una pregunta con pantalla se queda sin captura.
- Índice por temas (`categorias.ts`): 14 temas → subtemas → preguntas; sale debajo de los
  frecuentes cuando no se busca nada. **Cada entrada nueva va también en un subtema** (la
  prueba falla si falta o está repetida).
- Buscador sin IA (`buscar.ts`): sin tildes, raíces y sinónimos; a quien no puede hacerlo le dice
  quién lo hace («Esto lo hace el encargado», permiso, función apagada).
- Botón «Ayuda» en la barra (`src/components/ayuda.tsx`): frecuentes según el papel, dictado por
  voz si el navegador lo tiene, y «Llévame ahí» que pregunta con botones lo que falta (mesa
  abierta, línea de la cuenta, producto, cliente) y abre la pantalla.
- La cuenta de una mesa acepta `?abrir=cuenta|cobrar|mover|precios|anular`, `&lineas=a,b`
  (marcadas en «Precios y descuentos») y `&linea=x` (resaltada).
- Siguiente paso posible: respuestas con IA usando solo estas entradas y capturas automáticas.

## Pendiente (por orden)

1. **Planes de pago**: Vercel Pro (Hobby no permite uso comercial) y Supabase Pro (copias y sin
   pausas).
2. **Supabase Auth**: desactivar «Confirm email» y poner la Site URL / Redirect URLs.
3. **Papeles**: revisar con un abogado `docs/legal/` y firmar con el bar. Rellenar
   `LEGAL_TITULAR_*` en Vercel.
4. **VERI\*FACTU**: certificado del bar (.p12), prueba en el entorno de pruebas de la AEAT y firmar
   la declaración responsable (variables `VERIFACTU_PRODUCTOR_*` y `DECLARACION_*`).
5. **IA**: poner `GEMINI_API_KEY` (y, si se quiere, una de pago) y probar con una carta y una
   factura de verdad.
6. **Impresoras en el local**: probar con las del bar siguiendo `docs/PUESTA_EN_MARCHA.md`.
7. **Correo**: Resend (`RESEND_API_KEY`, `CORREO_REMITENTE`).
8. **Dominio**: comandatpv.es (registrador español, ~8–15 €/año) o comandatpv.com (Vercel,
   11,25 $/año).
9. Datáfono integrado (opcional).

## Trucos del entorno

- `next start` en segundo plano: matar el proceso con `pgrep -f "next start" | xargs kill`, no con
  `pkill -f` dentro del mismo comando (mata la propia shell).
- Los datos de prueba se guardan en `DATOS_DIR`; Playwright usa una carpeta temporal nueva en cada
  ejecución.
- Las pruebas E2E esperan a `html[data-conectado]`, que se pone cuando la pantalla recibe los datos
  en directo (antes de eso los clics se pierden porque React aún no ha hidratado).

## Altas solo por Comanda (22/11/2026)

- Solo los correos de `ADMIN_EMAILS` crean cuentas (`/api/dueno` registro) y bares
  (`/api/locales`). El alta es para la cuenta del dueño: si su correo no tiene cuenta, se crea con
  una contraseña provisional (`altaDeBar` en `nube.ts`, que busca el correo con
  `tpv_dueno_por_correo`, migración `20261122120000_alta_por_admin.sql`).
- `/registro` ya no es un formulario público: explica que el alta la hace Comanda; dentro de un
  desplegable queda el formulario para crear la cuenta de administración la primera vez.
- «Mis bares» del dueño: solo sus bares, sin «Dar de alta un bar».

## Complementos compartidos (30/11/2026)

- `Estado.complementos` (grupos de opciones) y `Producto.complementos` (ids). `gruposDe` (en
  `src/lib/dominio/complementos.ts`) junta los propios del producto y, detrás, sus complementos;
  no repite los que ya vengan puestos (la copia del aparato sin conexión los trae así).
- Las vistas (`vistaPersonal`, `vistaCliente`) mandan los productos con los complementos ya en
  `grupos`: carta del camarero, venta rápida y carta QR no cambian. El editor separa los propios
  con `gruposPropios` y, al guardar un producto entero (también al reordenar), manda solo esos.
- Acciones `guardar_complemento` (con `productoIds`: la lista exacta de productos que lo llevan)
  y `borrar_complemento`. `guardar_producto` sin `complementos` conserva los que tenía.
- Gestión → Carta → «Complementos»: lista, alta/edición con `EditorGrupo` (compartido con el
  editor de producto) y asignación por categoría o producto a producto.

## Marca: TPV Al Toque (03/12/2026)

- El producto se llama **TPV Al Toque** (dominio previsto: tpvaltoque.com y .es). «Comanda» sigue
  siendo la palabra del oficio para lo que se manda a cocina y barra, y el nombre del repositorio.
- Las copias de seguridad siguen con `formato: "comanda-copia"` para que las antiguas se puedan
  restaurar.
- Dominio: **https://tpvaltoque.com** (DNS en DonDominio: A 216.198.79.1 y 64.29.17.1, CNAME www).
  www y tpvaltoque.es redirigen en Vercel. `URL_PUBLICA` (Vercel, producción) es la dirección de
  los QR; `next.config.ts` redirige comanda-tpv.vercel.app a ella (salvo `/api`, por los cron).

### Pendiente (03/12/2026)

- **Correo de Supabase por Gmail** (SMTP `smtp.gmail.com:465` con contraseña de aplicación de la
  cuenta de Gmail de TPV Al Toque). Google no dejó crear la contraseña de aplicación con la cuenta
  recién hecha: reintentar al día siguiente. Después, plantillas de correo en español en
  Authentication → Emails → Templates. El ticket por correo y el resumen diario usan Resend
  (`RESEND_API_KEY`, `CORREO_REMITENTE`): si se quiere Gmail, hay que pasarlos a SMTP.
- **tpvaltoque.es**: DNS puestos en DonDominio; esperando a que Red.es active el dominio.
- **Auditorio**: impresoras (fotos), equipo (dos camareros), vincular aparatos, imprimir QR y
  limpiar los datos de prueba antes de empezar.

## Logo (03/12/2026)

- Kit de marca en `docs/marca/` (LEEME con colores y usos). En la app: `public/marca/` (logos e
  icono en SVG), iconos de la app en `public/iconos/` (el maskable lleva el dibujo al 70 % para la
  zona segura de Android), favicon e icono de Apple en `src/app/`, imagen para compartir en
  `src/app/opengraph-image.png`.
- Logo en portada, cabecera de las páginas de cuenta, pantalla de entrar y hoja de QR. El QR va
  limpio (sin logo encima), como pide el kit.
