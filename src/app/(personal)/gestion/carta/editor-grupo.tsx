"use client";

import clsx from "clsx";
import { Plus, Trash2 } from "lucide-react";
import { Boton, claseEntrada } from "@/components/ui";
import { leerEuros } from "@/lib/dominio/importes";
import type { Destino, GrupoOpciones } from "@/lib/dominio/tipos";

export const nuevoId = () => Math.random().toString(36).slice(2, 10);
const aTexto = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Un grupo de opciones como se edita (suplementos en texto). */
export type GrupoBorrador = Omit<GrupoOpciones, "opciones"> & {
  opciones: {
    id: string;
    nombre: string;
    nombreEn?: string;
    suplemento: string;
    destino?: Destino;
  }[];
};

export function aGrupoBorrador(g: GrupoOpciones): GrupoBorrador {
  return {
    ...g,
    opciones: g.opciones.map((o) => ({
      ...o,
      suplemento: o.suplemento ? aTexto(o.suplemento) : "",
    })),
  };
}

/** El grupo listo para guardar: sin opciones vacías y con los suplementos en céntimos. */
export function leerGrupo(g: GrupoBorrador): GrupoOpciones {
  return {
    ...g,
    nombre: g.nombre.trim(),
    opciones: g.opciones
      .filter((o) => o.nombre.trim())
      .map((o) => ({
        ...o,
        nombre: o.nombre.trim(),
        suplemento: leerEuros(o.suplemento || "0") ?? 0,
      })),
  };
}

export function grupoVacio(nombre = ""): GrupoBorrador {
  return {
    id: nuevoId(),
    nombre,
    obligatorio: false,
    multiple: false,
    opciones: [{ id: nuevoId(), nombre: "", suplemento: "" }],
  };
}

/**
 * Editar un grupo de opciones: nombre, si es obligatorio, si se pueden elegir varias y sus
 * opciones (nombre, suplemento y quién la prepara).
 */
export function EditorGrupo({
  grupo: g,
  alCambiar,
  alQuitar,
}: {
  grupo: GrupoBorrador;
  alCambiar: (cambios: Partial<GrupoBorrador>) => void;
  /** Sin esto, no sale la papelera del grupo (por ejemplo, en un complemento). */
  alQuitar?: () => void;
}) {
  const cambiarOpcion = (oi: number, cambios: Partial<GrupoBorrador["opciones"][number]>) =>
    alCambiar({ opciones: g.opciones.map((x, i) => (i === oi ? { ...x, ...cambios } : x)) });
  return (
    <div className="rounded-xl bg-zinc-claro p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input
          className={clsx(claseEntrada, "min-w-40 flex-1")}
          value={g.nombre}
          placeholder="Punto, Extras, Leche…"
          aria-label="Nombre del grupo"
          onChange={(e) => alCambiar({ nombre: e.target.value })}
        />
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={g.obligatorio}
            onChange={(e) => alCambiar({ obligatorio: e.target.checked })}
          />{" "}
          Obligatorio
        </label>
        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={g.multiple}
            onChange={(e) => alCambiar({ multiple: e.target.checked })}
          />{" "}
          Varias
        </label>
        {alQuitar && (
          <Boton tamano="pequeno" variante="fantasma" aria-label="Quitar grupo" onClick={alQuitar}>
            <Trash2 aria-hidden className="size-4" />
          </Boton>
        )}
      </div>
      {g.opciones.map((o, oi) => (
        <div key={o.id} className="mb-1 flex flex-wrap gap-2 sm:flex-nowrap">
          <input
            className={clsx(claseEntrada, "min-w-32 flex-1")}
            value={o.nombre}
            placeholder="Opción"
            aria-label="Nombre de la opción"
            onChange={(e) => cambiarOpcion(oi, { nombre: e.target.value })}
          />
          <input
            className={clsx(claseEntrada, "w-24")}
            value={o.suplemento}
            inputMode="decimal"
            placeholder="+0,00"
            aria-label={`Suplemento de ${o.nombre || "la opción"}`}
            onChange={(e) => cambiarOpcion(oi, { suplemento: e.target.value })}
          />
          <select
            className={clsx(claseEntrada, "w-32")}
            aria-label="Quién la prepara"
            value={o.destino ?? ""}
            onChange={(e) =>
              cambiarOpcion(oi, { destino: (e.target.value || undefined) as Destino | undefined })
            }
          >
            <option value="">Como el plato</option>
            <option value="cocina">Cocina</option>
            <option value="barra">Barra</option>
          </select>
          <Boton
            tamano="pequeno"
            variante="fantasma"
            aria-label={`Quitar ${o.nombre || "opción"}`}
            className="h-11"
            onClick={() => alCambiar({ opciones: g.opciones.filter((_, i) => i !== oi) })}
          >
            <Trash2 aria-hidden className="size-4" />
          </Boton>
        </div>
      ))}
      <Boton
        tamano="pequeno"
        variante="fantasma"
        onClick={() =>
          alCambiar({ opciones: [...g.opciones, { id: nuevoId(), nombre: "", suplemento: "" }] })
        }
      >
        <Plus aria-hidden className="size-4" /> Opción
      </Boton>
    </div>
  );
}
