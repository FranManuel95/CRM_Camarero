"use client";

import clsx from "clsx";
import {
  ArrowLeft,
  ArrowRightLeft,
  Ban,
  Check,
  ChefHat,
  Gift,
  MessageSquare,
  Minus,
  Plus,
  Percent,
  Printer,
  MonitorSmartphone,
  QrCode,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDatos, useFuncion, usePuede } from "@/components/datos-personal";
import { Boton, Campo, claseEntrada, Dialogo, Vacio } from "@/components/ui";
import {
  euros,
  importeLinea,
  lineasCobrables,
  pagadoCuenta,
  precioConOpciones,
  subtotalCuenta,
  totalCuenta,
} from "@/lib/dominio/importes";
import type { Cuenta, EstadoLinea, LineaCuenta } from "@/lib/dominio/tipos";
import { formatearHora, minutosEntre } from "@/lib/fechas";
import { useAhora } from "@/lib/cliente/use-ahora";
import { CartaTpv } from "@/components/carta-tpv";
import { buscarMesa, esParaLlevar } from "@/lib/dominio/selectores";
import { AnularLineas } from "./anular";
import { Cobrar } from "./cobrar";
import { PreciosYDescuentos } from "./precios";
import { ClienteDeCuenta } from "./cliente";
import { PedirResena, useEnlaceResena } from "@/components/qr-resena";

const TEXTO_ESTADO: Record<EstadoLinea, string> = {
  por_confirmar: "Por aceptar",
  anotada: "Sin mandar",
  enviada: "Preparando",
  lista: "Listo",
  servida: "Servido",
  anulada: "Anulado",
  en_espera: "Para después",
};

/**
 * La cuenta de una mesa. `alSalir`, si viene, sustituye a volver a /sala (sin red no se puede
 * navegar: la sala abre la mesa dentro de sí misma).
 */
/** Lo que puede abrir un enlace (de la ayuda) al entrar en la mesa. */
export type AbrirEnMesa = "cuenta" | "cobrar" | "mover" | "precios" | "anular";

export function Comanda({
  mesaId,
  alSalir,
  abrir,
  lineas: lineasMarcadas = [],
  resaltar,
}: {
  mesaId: string;
  alSalir?: () => void;
  abrir?: AbrirEnMesa;
  /** Líneas ya marcadas en «Precios y descuentos». */
  lineas?: string[];
  /** Línea que se resalta en la cuenta. */
  resaltar?: string;
}) {
  const { estado, hacer } = useDatos();
  const paraDespues = useFuncion("paraDespues");
  const porPartes = useFuncion("cobrarPorPartes");
  const propinas = useFuncion("propinas");
  const bizum = useFuncion("bizum");
  const conFiado = useFuncion("fiado");
  const conClub = useFuncion("club");
  const fiado = conFiado && conClub;
  const router = useRouter();
  const salir = () => (alSalir ? alSalir() : router.push("/sala"));
  const mesa = buscarMesa(estado, mesaId);
  const cuenta = estado.cuentas.find((c) => c.mesaId === mesaId && c.estado === "abierta");
  // Si hay un pedido del QR por aceptar, en el móvil se abre directamente la cuenta.
  const [panel, setPanel] = useState<"carta" | "cuenta">(() =>
    abrir || resaltar || cuenta?.lineas.some((l) => l.estado === "por_confirmar")
      ? "cuenta"
      : "carta",
  );
  const [dialogo, setDialogo] = useState<null | "cobrar" | "mover" | "precios" | "anular">(
    abrir && abrir !== "cuenta" && cuenta ? abrir : null,
  );
  const [preseleccion, setPreseleccion] = useState<string[]>(lineasMarcadas);
  const enlaceResena = useEnlaceResena();
  /** Mensaje del cobro, mientras se enseña el QR de la reseña. */
  const [cobrado, setCobrado] = useState<string | null>(null);
  const puedeCobrar = usePuede("cobrar");
  const puedePrecios = usePuede("descuentos");
  const puedeAnular = usePuede("anular");
  const abrirPrecios = (lineaIds: string[] = []) => {
    setPreseleccion(lineaIds);
    setDialogo("precios");
  };
  // Si la comanda sale en papel: lo que diga Ajustes, y se puede cambiar en cada envío.
  const [enPapel, setEnPapel] = useState(estado.ajustes.imprimirComandas ?? true);
  // O, si el bar lo prefiere, se pregunta cada vez al pulsar «Mandar».
  const preguntarPapel = estado.ajustes.preguntarPapel ?? false;
  const [eligiendoPapel, setEligiendoPapel] = useState(false);
  const mandar = (papel = enPapel) =>
    hacer(
      { tipo: "enviar_comanda", cuentaId: cuenta!.id, imprimir: papel },
      papel ? "Comanda mandada" : "Mandada a pantalla (sin papel)",
    );

  if (!mesa)
    return (
      <main className="p-6">
        <Vacio
          titulo={esParaLlevar(mesaId) ? "Este encargo ya está cerrado" : "Esta mesa ya no existe"}
        >
          <Link href="/sala" className="font-semibold text-cobalto underline">
            Volver a la sala
          </Link>
        </Vacio>
      </main>
    );
  // Recién cobrada: el QR de la reseña en grande antes de volver a la sala.
  if (!cuenta && cobrado !== null)
    return (
      <main className="p-6">
        <PedirResena abierto detalle={cobrado} alCerrar={salir} />
      </main>
    );
  if (!cuenta)
    return (
      <main className="mx-auto max-w-md p-6">
        <Vacio
          titulo={
            esParaLlevar(mesaId) ? "Este encargo ya está cerrado" : `${mesa.nombre} está libre`
          }
        >
          <p className="mb-4">La cuenta se ha cobrado o cerrado desde otra pantalla.</p>
          <button type="button" onClick={salir} className="font-semibold text-cobalto underline">
            Volver a la sala
          </button>
        </Vacio>
      </main>
    );

  const sinMandar = cuenta.lineas.filter((l) => l.estado === "anotada");
  const porAceptar = cuenta.lineas.filter((l) => l.estado === "por_confirmar");
  const enEspera = cuenta.lineas.filter((l) => l.estado === "en_espera");
  const pagado = pagadoCuenta(cuenta);
  const unidades = (ls: LineaCuenta[]) => ls.reduce((s, l) => s + l.cantidad, 0);

  return (
    <main className="mx-auto flex max-w-screen-2xl flex-col lg:h-[calc(100dvh-3.5rem)]">
      <header className="flex flex-wrap items-center gap-2 border-b border-zinc-oscuro/50 bg-white px-3 py-2">
        {alSalir ? (
          <button
            type="button"
            onClick={alSalir}
            className="rounded-lg p-2 hover:bg-zinc"
            aria-label="Volver a la sala"
          >
            <ArrowLeft aria-hidden className="size-5" />
          </button>
        ) : (
          <Link href="/sala" className="rounded-lg p-2 hover:bg-zinc" aria-label="Volver a la sala">
            <ArrowLeft aria-hidden className="size-5" />
          </Link>
        )}
        <h1 className="font-rotulo text-3xl font-bold">{mesa.nombre}</h1>
        {cuenta.llevar?.telefono && (
          <a
            href={`tel:${cuenta.llevar.telefono.replace(/\s/g, "")}`}
            className="text-sm underline"
          >
            {cuenta.llevar.telefono}
          </a>
        )}
        <div
          className={clsx(
            "flex items-center gap-1 rounded-lg bg-zinc-claro px-1 ring-1 ring-zinc",
            cuenta.llevar && "hidden",
          )}
        >
          <button
            type="button"
            className="p-2"
            aria-label="Una persona menos"
            disabled={cuenta.comensales <= 1}
            onClick={() =>
              hacer({
                tipo: "cambiar_comensales",
                cuentaId: cuenta.id,
                comensales: cuenta.comensales - 1,
              })
            }
          >
            <Minus aria-hidden className="size-4" />
          </button>
          <span className="flex items-center gap-1 font-semibold">
            <Users aria-hidden className="size-4" /> {cuenta.comensales}
            <span className="sr-only">personas</span>
          </span>
          <button
            type="button"
            className="p-2"
            aria-label="Una persona más"
            onClick={() =>
              hacer({
                tipo: "cambiar_comensales",
                cuentaId: cuenta.id,
                comensales: cuenta.comensales + 1,
              })
            }
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
        <p className="text-sm text-tinta-suave">
          Abierta a las {formatearHora(cuenta.abiertaEn)}
          {cuenta.empleadoId &&
            ` · ${estado.empleados.find((e) => e.id === cuenta.empleadoId)?.nombre ?? ""}`}
        </p>
        <div className="ml-auto flex flex-wrap gap-1">
          <ClienteDeCuenta cuenta={cuenta} />
          {!cuenta.llevar && (
            <Boton tamano="pequeno" variante="fantasma" onClick={() => setDialogo("mover")}>
              <ArrowRightLeft aria-hidden className="size-4" /> Mover o juntar
            </Boton>
          )}
          {puedePrecios && (
            <Boton tamano="pequeno" variante="fantasma" onClick={() => abrirPrecios()}>
              <Percent aria-hidden className="size-4" /> Precios y descuentos
            </Boton>
          )}
          {puedeAnular && (
            <Boton tamano="pequeno" variante="fantasma" onClick={() => setDialogo("anular")}>
              <Ban aria-hidden className="size-4" />{" "}
              {cuenta.llevar ? "Anular encargo" : "Anular mesa"}
            </Boton>
          )}
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Panel"
        className="grid grid-cols-2 border-b border-zinc-oscuro/50 bg-white lg:hidden"
      >
        {(["carta", "cuenta"] as const).map((p) => (
          <button
            key={p}
            role="tab"
            type="button"
            aria-selected={panel === p}
            onClick={() => setPanel(p)}
            className={clsx(
              "h-11 font-semibold",
              panel === p ? "border-b-3 border-cobalto text-cobalto" : "text-tinta-suave",
            )}
          >
            {p === "carta" ? "Carta" : `Cuenta · ${euros(totalCuenta(cuenta))}`}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[1fr_26rem]">
        <section
          aria-label="Carta"
          className={clsx("min-h-0 overflow-y-auto p-3", panel !== "carta" && "hidden lg:block")}
        >
          <CartaTpv
            permitirDespues={paraDespues}
            zonaId={estado.mesas.find((m) => m.id === mesaId)?.zonaId ?? null}
            alAnotar={(linea) => hacer({ tipo: "anotar", cuentaId: cuenta.id, lineas: [linea] })}
          />
          <div className="sticky bottom-0 -mx-3 mt-3 grid grid-cols-2 gap-2 border-t border-zinc-oscuro/50 bg-zinc-claro p-3 lg:hidden">
            <Boton onClick={() => setPanel("cuenta")}>
              Ver cuenta · {euros(totalCuenta(cuenta))}
            </Boton>
            <Boton
              variante="primario"
              disabled={!sinMandar.length}
              onClick={() => (preguntarPapel ? setEligiendoPapel(true) : mandar())}
            >
              <ChefHat aria-hidden className="size-5" />
              Mandar{sinMandar.length ? ` (${unidades(sinMandar)})` : ""}
            </Boton>
          </div>
        </section>
        <section
          aria-label="Cuenta"
          className={clsx(
            "flex min-h-0 flex-col border-zinc-oscuro/50 bg-white lg:border-l",
            panel !== "cuenta" && "hidden lg:flex",
          )}
        >
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {porAceptar.length > 0 && (
              <div className="mb-4 rounded-xl bg-qr-claro p-3 ring-2 ring-qr">
                <p className="mb-2 flex items-center gap-2 font-semibold">
                  <QrCode aria-hidden className="size-5" /> Pedido desde el QR (
                  {unidades(porAceptar)})
                </p>
                <Lineas cuenta={cuenta} lineas={porAceptar} />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Boton
                    variante="secundario"
                    onClick={() =>
                      hacer({ tipo: "rechazar_pedido_qr", cuentaId: cuenta.id }, "Pedido rechazado")
                    }
                  >
                    <X aria-hidden className="size-4" /> Rechazar
                  </Boton>
                  <Boton
                    variante="primario"
                    onClick={() =>
                      hacer(
                        { tipo: "aceptar_pedido_qr", cuentaId: cuenta.id },
                        "Mandado a cocina y barra",
                      )
                    }
                  >
                    <Check aria-hidden className="size-4" /> Aceptar y mandar
                  </Boton>
                </div>
              </div>
            )}
            {cuenta.lineas.length === 0 ? (
              <Vacio titulo="Cuenta vacía">Toca un producto de la carta para anotarlo.</Vacio>
            ) : (
              <Lineas
                cuenta={cuenta}
                lineas={cuenta.lineas.filter((l) => l.estado !== "por_confirmar")}
                alTocarPrecio={puedePrecios ? (id) => abrirPrecios([id]) : undefined}
                resaltar={resaltar}
              />
            )}
          </div>

          <footer className="border-t border-zinc-oscuro/50 p-3">
            {(cuenta.descuento > 0 ||
              Boolean(cuenta.descuentoImporte) ||
              Boolean(cuenta.canje)) && (
              <button
                type="button"
                disabled={!puedePrecios}
                onClick={() => abrirPrecios()}
                className="flex w-full justify-between text-sm text-tinta-suave hover:underline"
              >
                <span>Subtotal {euros(subtotalCuenta(cuenta))}</span>
                <span>
                  Descuento{" "}
                  {[
                    cuenta.descuento ? `${cuenta.descuento} %` : "",
                    cuenta.descuentoImporte ? euros(cuenta.descuentoImporte) : "",
                    cuenta.canje ? `premio ${euros(cuenta.canje.importe)}` : "",
                  ]
                    .filter(Boolean)
                    .join(" + ")}
                </span>
              </button>
            )}
            {pagado > 0 && (
              <p className="flex justify-between text-sm text-cuenta">
                <span>Ya pagado</span>
                <span className="font-semibold">{euros(pagado)}</span>
              </p>
            )}
            {enEspera.length > 0 && (
              <Boton
                variante="secundario"
                className="mb-2 w-full ring-2 ring-qr"
                onClick={() =>
                  hacer({ tipo: "marchar", cuentaId: cuenta.id }, "¡Marcha! Mandado a preparar")
                }
              >
                Marcha · {unidades(enEspera)} para después
              </Boton>
            )}
            <p className="mb-3 flex items-baseline justify-between">
              <span className="font-semibold">{pagado > 0 ? "Pendiente" : "Total"}</span>
              <span className="font-rotulo text-4xl font-bold">{euros(totalCuenta(cuenta))}</span>
            </p>
            {!preguntarPapel && (
              <button
                type="button"
                aria-pressed={enPapel}
                onClick={() => setEnPapel((v) => !v)}
                className="mb-2 flex items-center gap-2 text-sm font-semibold text-tinta-suave"
              >
                {enPapel ? (
                  <Printer aria-hidden className="size-4" />
                ) : (
                  <MonitorSmartphone aria-hidden className="size-4" />
                )}
                Comanda en papel: {enPapel ? "sí" : "no, solo en pantalla"}
                <span className="font-normal underline">cambiar</span>
              </button>
            )}
            <div className="grid grid-cols-[auto_1fr_1fr] gap-2">
              <Boton
                aria-label="Imprimir la cuenta"
                onClick={() =>
                  hacer(
                    { tipo: "imprimir_precuenta", cuentaId: cuenta.id },
                    "Cuenta mandada a imprimir",
                  )
                }
              >
                <Printer aria-hidden className="size-5" />
              </Boton>
              <Boton
                variante="primario"
                tamano="grande"
                disabled={!sinMandar.length}
                onClick={() => (preguntarPapel ? setEligiendoPapel(true) : mandar())}
              >
                <ChefHat aria-hidden className="size-5" />
                Mandar{sinMandar.length ? ` (${unidades(sinMandar)})` : ""}
              </Boton>
              {puedeCobrar ? (
                <Boton variante="exito" tamano="grande" onClick={() => setDialogo("cobrar")}>
                  Cobrar
                </Boton>
              ) : (
                <Boton variante="exito" tamano="grande" disabled>
                  Cobra el encargado
                </Boton>
              )}
            </div>
          </footer>
        </section>
      </div>

      <Cobrar
        abierto={dialogo === "cobrar"}
        lineas={lineasCobrables(cuenta)}
        descuento={cuenta.descuento}
        descuentoImporte={(cuenta.descuentoImporte ?? 0) + (cuenta.canje?.importe ?? 0)}
        alAjustar={
          puedePrecios
            ? () => {
                setDialogo(null);
                abrirPrecios();
              }
            : undefined
        }
        comensales={cuenta.comensales}
        permitirPartes={porPartes}
        permitirPropina={propinas}
        bizum={bizum}
        fiadoA={fiado ? estado.clientes.find((c) => c.id === cuenta.clienteId)?.nombre : undefined}
        alCerrar={() => setDialogo(null)}
        ticketPapel={!estado.mesas.find((m) => m.id === cuenta.mesaId)?.sinTicket}
        cobrar={async ({ pagos, propina, partes, imprimir }, mensaje) => {
          const ok = await hacer(
            { tipo: "cobrar", cuentaId: cuenta.id, pagos, propina, partes, imprimir },
            mensaje,
          );
          // Si queda algo por pagar, la mesa sigue abierta.
          if (ok && !partes) {
            if (enlaceResena) setCobrado(mensaje);
            else salir();
          }
          return ok;
        }}
      />
      <Mover abierto={dialogo === "mover"} cuenta={cuenta} alCerrar={() => setDialogo(null)} />
      <PreciosYDescuentos
        abierto={dialogo === "precios"}
        cuenta={cuenta}
        preseleccion={preseleccion}
        alCerrar={() => setDialogo(null)}
      />
      <Dialogo
        abierto={eligiendoPapel}
        alCerrar={() => setEligiendoPapel(false)}
        titulo="¿Cómo lo mandas?"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              [true, "Con papel", "Sale la comanda en cocina y barra.", Printer],
              [false, "Solo en pantalla", "Sin papel: lo ven en su pantalla.", MonitorSmartphone],
            ] as const
          ).map(([papel, titulo, detalle, Icono]) => (
            <button
              key={titulo}
              type="button"
              onClick={async () => {
                setEligiendoPapel(false);
                await mandar(papel);
              }}
              className={clsx(
                "flex min-h-28 flex-col items-center justify-center gap-1 rounded-xl p-4 text-center",
                papel
                  ? "bg-cobalto text-white hover:bg-cobalto-oscuro"
                  : "bg-white ring-1 ring-zinc-oscuro hover:bg-zinc-claro",
              )}
            >
              <Icono aria-hidden className="size-7" />
              <span className="font-rotulo text-2xl font-bold">{titulo}</span>
              <span className={clsx("text-sm", papel ? "text-white/85" : "text-tinta-suave")}>
                {detalle}
              </span>
            </button>
          ))}
        </div>
      </Dialogo>
      <Dialogo
        abierto={dialogo === "anular"}
        alCerrar={() => setDialogo(null)}
        titulo="Anular la mesa"
      >
        <p className="mb-4">
          Se anula todo lo de {mesa.nombre} y la mesa queda libre. No sale ticket. Si ya se ha
          servido algo, mejor cóbralo o invítalo.
        </p>
        <div className="flex justify-end gap-2">
          <Boton onClick={() => setDialogo(null)}>No, volver</Boton>
          <Boton
            variante="peligro"
            onClick={async () => {
              if (await hacer({ tipo: "anular_cuenta", cuentaId: cuenta.id }, "Mesa anulada"))
                salir();
            }}
          >
            Anular la mesa
          </Boton>
        </div>
      </Dialogo>
    </main>
  );
}

function Lineas({
  cuenta,
  lineas,
  alTocarPrecio,
  resaltar,
}: {
  cuenta: Cuenta;
  lineas: LineaCuenta[];
  /** Tocar el importe de una línea abre «Precios y descuentos» con ella marcada. */
  alTocarPrecio?: (lineaId: string) => void;
  /** Línea a la que lleva un enlace de la ayuda: se resalta y se ve. */
  resaltar?: string;
}) {
  const { hacer } = useDatos();
  const paraDespues = useFuncion("paraDespues");
  const puedeAnular = usePuede("anular");
  const puedeInvitar = usePuede("invitar");
  const ahora = useAhora();
  const [anulando, setAnulando] = useState<LineaCuenta | null>(null);
  const [notando, setNotando] = useState<LineaCuenta | null>(null);

  return (
    <>
      <ul className="divide-y divide-zinc">
        {lineas.map((l) => {
          const editable = l.estado === "anotada";
          const anulada = l.estado === "anulada";
          return (
            <li
              key={l.id}
              ref={l.id === resaltar ? (el) => el?.scrollIntoView({ block: "center" }) : undefined}
              className={clsx(
                "py-2",
                anulada && "opacity-50",
                l.id === resaltar && "-mx-2 rounded-lg bg-ocupada-claro px-2 ring-2 ring-ocupada",
              )}
            >
              <div className="flex items-start gap-2">
                <span className="w-7 shrink-0 text-right font-rotulo text-xl font-bold">
                  {l.cantidad}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={clsx("font-semibold", anulada && "line-through")}>{l.nombre}</p>
                  {l.opciones.length > 0 && (
                    <p className="text-sm text-tinta-suave">
                      {l.opciones.map((o) => o.nombre).join(", ")}
                    </p>
                  )}
                  {l.nota && <p className="text-sm font-medium text-aviso">«{l.nota}»</p>}
                  <p
                    className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-tinta-suave"
                    suppressHydrationWarning
                  >
                    <EtiquetaEstado estado={l.estado} />
                    {l.ticketId && (
                      <span className="rounded bg-cuenta-claro px-1.5 py-0.5 font-semibold text-cuenta">
                        Pagado
                      </span>
                    )}
                    {l.estado === "anotada" && l.despues && (
                      <span className="rounded bg-qr-claro px-1.5 py-0.5 font-semibold text-qr">
                        Para después
                      </span>
                    )}
                    {l.origen === "qr" && <span>QR</span>}
                    {l.enviadaEn && l.estado === "enviada" && (
                      <span>hace {minutosEntre(l.enviadaEn, ahora)} min</span>
                    )}
                    {l.invitacion && <span className="font-semibold text-cuenta">Invitación</span>}
                    {l.descuentoLinea ? (
                      <span className="font-semibold text-cuenta">−{l.descuentoLinea} %</span>
                    ) : null}
                    {l.precioCambiado !== undefined && (
                      <span className="font-semibold">Precio cambiado</span>
                    )}
                    {l.tarifa && <span className="font-semibold text-cuenta">{l.tarifa}</span>}
                    {l.motivoAnulacion && <span>{l.motivoAnulacion}</span>}
                  </p>
                </div>
                {anulada ? (
                  <span className="shrink-0 font-semibold">—</span>
                ) : alTocarPrecio && !l.ticketId && l.estado !== "por_confirmar" ? (
                  <button
                    type="button"
                    onClick={() => alTocarPrecio(l.id)}
                    className="shrink-0 rounded-md px-1 text-right font-semibold tabular-nums underline decoration-dotted underline-offset-4 hover:bg-zinc"
                    aria-label={`${euros(importeLinea(l))}. Cambiar precio o descuento de ${l.nombre}`}
                  >
                    {euros(importeLinea(l))}
                    {(l.precioCambiado !== undefined || Boolean(l.descuentoLinea)) && (
                      <span className="block text-xs font-normal text-tinta-suave line-through">
                        {euros(precioConOpciones(l) * l.cantidad)}
                      </span>
                    )}
                  </button>
                ) : (
                  <span className="shrink-0 font-semibold tabular-nums">
                    {euros(importeLinea(l))}
                  </span>
                )}
              </div>
              {l.estado !== "por_confirmar" && !anulada && !l.ticketId && (
                <div className="mt-1 flex flex-wrap justify-end gap-1 pl-9">
                  {editable ? (
                    <>
                      <Boton
                        tamano="pequeno"
                        variante="fantasma"
                        aria-label={`Una ${l.nombre} menos`}
                        onClick={() =>
                          l.cantidad > 1
                            ? hacer({
                                tipo: "cambiar_cantidad",
                                cuentaId: cuenta.id,
                                lineaId: l.id,
                                cantidad: l.cantidad - 1,
                              })
                            : hacer({ tipo: "quitar_linea", cuentaId: cuenta.id, lineaId: l.id })
                        }
                      >
                        <Minus aria-hidden className="size-4" />
                      </Boton>
                      <Boton
                        tamano="pequeno"
                        variante="fantasma"
                        aria-label={`Una ${l.nombre} más`}
                        onClick={() =>
                          hacer({
                            tipo: "cambiar_cantidad",
                            cuentaId: cuenta.id,
                            lineaId: l.id,
                            cantidad: l.cantidad + 1,
                          })
                        }
                      >
                        <Plus aria-hidden className="size-4" />
                      </Boton>
                      <Boton
                        tamano="pequeno"
                        variante="fantasma"
                        aria-label={`${l.nota ? "Cambiar la nota" : "Poner una nota"} a ${l.nombre}`}
                        onClick={() => setNotando(l)}
                      >
                        <MessageSquare aria-hidden className="size-4" /> Nota
                      </Boton>
                      {(paraDespues || l.despues) && (
                        <Boton
                          tamano="pequeno"
                          variante="fantasma"
                          aria-pressed={Boolean(l.despues)}
                          onClick={() =>
                            hacer({
                              tipo: "cambiar_despues",
                              cuentaId: cuenta.id,
                              lineaId: l.id,
                              despues: !l.despues,
                            })
                          }
                        >
                          {l.despues ? "Ahora" : "Después"}
                        </Boton>
                      )}
                      <Boton
                        tamano="pequeno"
                        variante="fantasma"
                        aria-label={`Quitar ${l.nombre}`}
                        onClick={() =>
                          hacer({ tipo: "quitar_linea", cuentaId: cuenta.id, lineaId: l.id })
                        }
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </Boton>
                    </>
                  ) : (
                    <>
                      {l.estado === "lista" && (
                        <Boton
                          tamano="pequeno"
                          variante="exito"
                          onClick={() =>
                            hacer({ tipo: "marcar_servida", cuentaId: cuenta.id, lineaIds: [l.id] })
                          }
                        >
                          Servido
                        </Boton>
                      )}
                      {puedeAnular && (
                        <Boton tamano="pequeno" variante="fantasma" onClick={() => setAnulando(l)}>
                          Anular
                        </Boton>
                      )}
                    </>
                  )}
                  {puedeInvitar && (
                    <Boton
                      tamano="pequeno"
                      variante="fantasma"
                      aria-pressed={l.invitacion}
                      onClick={() =>
                        hacer({
                          tipo: "invitar_linea",
                          cuentaId: cuenta.id,
                          lineaId: l.id,
                          invitacion: !l.invitacion,
                        })
                      }
                    >
                      <Gift aria-hidden className="size-4" /> {l.invitacion ? "Cobrar" : "Invitar"}
                    </Boton>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {notando && (
        <NotaLinea
          key={notando.id}
          linea={notando}
          alCerrar={() => setNotando(null)}
          alGuardar={async (nota) => {
            if (
              await hacer({ tipo: "cambiar_nota", cuentaId: cuenta.id, lineaId: notando.id, nota })
            )
              setNotando(null);
          }}
        />
      )}
      {anulando && (
        <AnularLineas
          key={anulando.id}
          cuenta={cuenta}
          inicial={anulando}
          alCerrar={() => setAnulando(null)}
        />
      )}
    </>
  );
}

function EtiquetaEstado({ estado }: { estado: EstadoLinea }) {
  return (
    <span
      className={clsx(
        "rounded px-1.5 py-0.5 font-semibold",
        estado === "anotada" && "bg-ocupada-claro text-tinta",
        estado === "por_confirmar" && "bg-qr text-white",
        estado === "enviada" && "bg-cobalto-claro text-cobalto-oscuro",
        estado === "lista" && "bg-cuenta text-white",
        estado === "servida" && "bg-zinc text-tinta-suave",
        estado === "anulada" && "bg-zinc text-tinta-suave",
        estado === "en_espera" && "bg-qr-claro text-qr",
      )}
    >
      {TEXTO_ESTADO[estado]}
    </span>
  );
}

function Mover({
  abierto,
  cuenta,
  alCerrar,
}: {
  abierto: boolean;
  cuenta: Cuenta;
  alCerrar: () => void;
}) {
  const { estado, hacer } = useDatos();
  const router = useRouter();
  return (
    <Dialogo abierto={abierto} alCerrar={alCerrar} titulo="Mover o juntar mesa" ancho="max-w-2xl">
      <p className="mb-3 text-sm text-tinta-suave">
        Elige la mesa de destino. Si está ocupada, las dos cuentas se juntan en una.
      </p>
      {[...estado.zonas]
        .sort((a, b) => a.orden - b.orden)
        .map((z) => (
          <div key={z.id} className="mb-3">
            <p className="mb-1 font-semibold">{z.nombre}</p>
            <div className="flex flex-wrap gap-2">
              {estado.mesas
                .filter((m) => m.zonaId === z.id && m.id !== cuenta.mesaId)
                .map((m) => {
                  const ocupada = estado.cuentas.some(
                    (c) => c.mesaId === m.id && c.estado === "abierta",
                  );
                  return (
                    <Boton
                      key={m.id}
                      variante={ocupada ? "secundario" : "primario"}
                      onClick={async () => {
                        if (
                          await hacer(
                            { tipo: "mover_cuenta", cuentaId: cuenta.id, mesaId: m.id },
                            ocupada ? `Juntada con ${m.nombre}` : `Movida a ${m.nombre}`,
                          )
                        ) {
                          alCerrar();
                          router.replace(`/sala/${m.id}`);
                        }
                      }}
                    >
                      {m.nombre}
                      {ocupada && " (juntar)"}
                    </Boton>
                  );
                })}
            </div>
          </div>
        ))}
    </Dialogo>
  );
}

/** Atajos de nota para lo que más se pide en barra; también se puede escribir. */
const NOTAS_RAPIDAS = [
  "Sin hielo",
  "Con hielo",
  "Con limón",
  "Bien fría",
  "Del tiempo",
  "Para llevar",
];

function NotaLinea({
  linea,
  alCerrar,
  alGuardar,
}: {
  linea: LineaCuenta;
  alCerrar: () => void;
  alGuardar: (nota: string) => Promise<void>;
}) {
  const [nota, setNota] = useState(linea.nota);
  return (
    <Dialogo abierto alCerrar={alCerrar} titulo={`Nota para ${linea.nombre}`}>
      <div className="mb-3 flex flex-wrap gap-2">
        {NOTAS_RAPIDAS.map((n) => (
          <Boton
            key={n}
            tamano="pequeno"
            aria-pressed={nota === n}
            variante={nota === n ? "primario" : "secundario"}
            onClick={() => setNota(nota === n ? "" : n)}
          >
            {n}
          </Boton>
        ))}
      </div>
      <Campo etiqueta="Nota para cocina o barra" className="mb-4">
        <input
          className={claseEntrada}
          value={nota}
          maxLength={140}
          autoFocus
          onChange={(e) => setNota(e.target.value)}
          placeholder="Sin cebolla, poco hecho…"
        />
      </Campo>
      <div className="flex justify-between gap-2">
        {linea.nota ? (
          <Boton variante="fantasma" onClick={() => alGuardar("")}>
            Quitar la nota
          </Boton>
        ) : (
          <span />
        )}
        <Boton variante="primario" onClick={() => alGuardar(nota.trim())}>
          Guardar
        </Boton>
      </div>
    </Dialogo>
  );
}
