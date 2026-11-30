"use client";

import clsx from "clsx";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDatos } from "@/components/datos-personal";
import { Boton, Campo, claseEntrada, Dialogo } from "@/components/ui";
import { usosDeComplementos } from "@/lib/dominio/complementos";
import { euros } from "@/lib/dominio/importes";
import type { GrupoOpciones } from "@/lib/dominio/tipos";
import {
  aGrupoBorrador,
  EditorGrupo,
  type GrupoBorrador,
  grupoVacio,
  leerGrupo,
} from "./editor-grupo";

type Edicion = { grupo: GrupoBorrador; productoIds: string[]; nuevo: boolean };

/** Las opciones de un complemento en una línea: «Tomate +0,30, York +0,60…». */
function resumen(g: GrupoOpciones, max = 6) {
  const texto = g.opciones
    .slice(0, max)
    .map((o) => (o.suplemento ? `${o.nombre} +${euros(o.suplemento)}` : o.nombre))
    .join(", ");
  return g.opciones.length > max ? `${texto}…` : texto;
}

/**
 * Complementos: grupos de opciones que llevan muchos productos (los extras de las tostadas, el
 * tipo de leche del café…). Se editan una vez y el cambio vale para todos los que los usan.
 */
export function Complementos() {
  const { estado, hacer } = useDatos();
  const complementos = estado.complementos ?? [];
  const usos = usosDeComplementos(estado.productos);
  const [edicion, setEdicion] = useState<Edicion | null>(null);

  function editar(c: GrupoOpciones) {
    setEdicion({
      grupo: aGrupoBorrador(c),
      productoIds: estado.productos.filter((p) => p.complementos?.includes(c.id)).map((p) => p.id),
      nuevo: false,
    });
  }

  return (
    <section
      className="mt-8 rounded-2xl bg-white p-4 ring-1 ring-zinc"
      aria-labelledby="t-complementos"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 id="t-complementos" className="mr-auto font-rotulo text-2xl font-bold">
          Complementos
        </h2>
        <Boton onClick={() => setEdicion({ grupo: grupoVacio(), productoIds: [], nuevo: true })}>
          <Plus aria-hidden className="size-4" /> Añadir
        </Boton>
      </div>
      <p className="mb-3 text-sm text-tinta-suave">
        Opciones que llevan muchos productos: los extras de las tostadas, el tipo de pan, la leche
        del café… Se editan una vez y el cambio vale para todos los productos que los usan. Lo que
        ya está anotado en una cuenta no cambia de precio.
      </p>

      {complementos.length === 0 ? (
        <p className="text-sm text-tinta-suave">Todavía no hay ninguno.</p>
      ) : (
        <ul className="divide-y divide-zinc">
          {complementos.map((c) => {
            const n = usos.get(c.id) ?? 0;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {c.nombre}
                    <span className="ml-2 text-sm font-normal text-tinta-suave">
                      en {n} {n === 1 ? "producto" : "productos"}
                      {c.obligatorio && " · obligatorio"}
                      {c.multiple && " · varias"}
                    </span>
                  </p>
                  <p className="truncate text-sm text-tinta-suave">{resumen(c)}</p>
                </div>
                <Boton
                  tamano="pequeno"
                  variante="fantasma"
                  aria-label={`Cambiar ${c.nombre}`}
                  onClick={() => editar(c)}
                >
                  <Pencil aria-hidden className="size-4" />
                </Boton>
                <Boton
                  tamano="pequeno"
                  variante="fantasma"
                  aria-label={`Borrar ${c.nombre}`}
                  onClick={() => {
                    if (
                      confirm(
                        `¿Borrar el complemento «${c.nombre}»? Deja de salir en ${n} ${n === 1 ? "producto" : "productos"}.`,
                      )
                    )
                      void hacer(
                        { tipo: "borrar_complemento", complementoId: c.id },
                        `${c.nombre} borrado`,
                      );
                  }}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Boton>
              </li>
            );
          })}
        </ul>
      )}

      <Dialogo
        abierto={edicion !== null}
        alCerrar={() => setEdicion(null)}
        titulo={edicion?.nuevo ? "Nuevo complemento" : "Cambiar complemento"}
        ancho="max-w-2xl"
      >
        {edicion && (
          <Formulario
            key={edicion.grupo.id}
            inicial={edicion}
            alCancelar={() => setEdicion(null)}
            alGuardar={async (grupo, productoIds) => {
              if (
                await hacer(
                  { tipo: "guardar_complemento", complemento: grupo, productoIds },
                  `${grupo.nombre} guardado`,
                )
              )
                setEdicion(null);
            }}
          />
        )}
      </Dialogo>
    </section>
  );
}

function Formulario({
  inicial,
  alCancelar,
  alGuardar,
}: {
  inicial: Edicion;
  alCancelar: () => void;
  alGuardar: (grupo: GrupoOpciones, productoIds: string[]) => Promise<void>;
}) {
  const { estado } = useDatos();
  const [grupo, setGrupo] = useState(inicial.grupo);
  const [elegidos, setElegidos] = useState(() => new Set(inicial.productoIds));
  const [filtro, setFiltro] = useState("");
  // Al abrir, se despliegan las categorías marcadas a medias (para ver cuáles sí y cuáles no).
  const [abiertas, setAbiertas] = useState<Set<string>>(
    () =>
      new Set(
        estado.categorias
          .filter((c) => {
            const ids = estado.productos.filter((p) => p.categoriaId === c.id).map((p) => p.id);
            const n = ids.filter((id) => inicial.productoIds.includes(id)).length;
            return n > 0 && n < ids.length;
          })
          .map((c) => c.id),
      ),
  );
  const [guardando, setGuardando] = useState(false);

  const categorias = [...estado.categorias].sort((a, b) => a.orden - b.orden);
  const buscado = filtro.trim().toLowerCase();
  const listo = leerGrupo(grupo);
  const valido = Boolean(listo.nombre) && listo.opciones.length > 0;

  function poner(ids: string[], si: boolean) {
    setElegidos((actual) => {
      const nuevo = new Set(actual);
      for (const id of ids) {
        if (si) nuevo.add(id);
        else nuevo.delete(id);
      }
      return nuevo;
    });
  }

  return (
    <div className="space-y-4">
      <EditorGrupo grupo={grupo} alCambiar={(cambios) => setGrupo({ ...grupo, ...cambios })} />

      <fieldset>
        <legend className="mb-1 font-semibold">
          Productos que lo llevan{" "}
          <span className="font-normal text-tinta-suave">({elegidos.size})</span>
        </legend>
        <p className="mb-2 text-sm text-tinta-suave">
          Marca una categoría entera o producto a producto.
        </p>
        <Campo etiqueta="Buscar producto" className="mb-2">
          <input
            type="search"
            className={claseEntrada}
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            placeholder="Tostada, café…"
          />
        </Campo>
        <div className="max-h-80 space-y-2 overflow-y-auto rounded-xl p-0.5">
          {categorias.map((c) => {
            const todos = estado.productos
              .filter((p) => p.categoriaId === c.id)
              .sort((a, b) => a.orden - b.orden);
            const visibles = buscado
              ? todos.filter((p) => p.nombre.toLowerCase().includes(buscado))
              : todos;
            if (!visibles.length) return null;
            const marcados = todos.filter((p) => elegidos.has(p.id)).length;
            const abierta = Boolean(buscado) || abiertas.has(c.id);
            return (
              <div key={c.id} className="rounded-xl ring-1 ring-zinc">
                <div className="flex items-center gap-3 px-3 py-2">
                  <label className="flex flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0"
                      checked={marcados === todos.length}
                      ref={(el) => {
                        if (el) el.indeterminate = marcados > 0 && marcados < todos.length;
                      }}
                      onChange={(e) =>
                        poner(
                          todos.map((p) => p.id),
                          e.target.checked,
                        )
                      }
                    />
                    <span className="font-semibold">{c.nombre}</span>
                  </label>
                  <button
                    type="button"
                    aria-expanded={abierta}
                    aria-controls={`comp-cat-${c.id}`}
                    onClick={() =>
                      setAbiertas((a) => {
                        const n = new Set(a);
                        if (n.has(c.id)) n.delete(c.id);
                        else n.add(c.id);
                        return n;
                      })
                    }
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-tinta-suave hover:bg-zinc-claro"
                  >
                    {marcados} de {todos.length}
                    <ChevronDown
                      aria-hidden
                      className={clsx("size-4 transition-transform", abierta && "rotate-180")}
                    />
                    <span className="sr-only">: ver productos de {c.nombre}</span>
                  </button>
                </div>
                {abierta && (
                  <ul
                    id={`comp-cat-${c.id}`}
                    className="grid gap-1 border-t border-zinc px-3 py-2 sm:grid-cols-2"
                  >
                    {visibles.map((p) => (
                      <li key={p.id}>
                        <label className="flex cursor-pointer items-center gap-2 py-1">
                          <input
                            type="checkbox"
                            className="size-4 shrink-0"
                            checked={elegidos.has(p.id)}
                            onChange={(e) => poner([p.id], e.target.checked)}
                          />
                          <span className="truncate text-sm">{p.nombre}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2">
        <Boton onClick={alCancelar}>Cancelar</Boton>
        <Boton
          variante="primario"
          disabled={!valido || guardando}
          onClick={async () => {
            setGuardando(true);
            await alGuardar(listo, [...elegidos]);
            setGuardando(false);
          }}
        >
          Guardar
        </Boton>
      </div>
    </div>
  );
}
