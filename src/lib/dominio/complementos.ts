import type { Estado, GrupoOpciones, Producto } from "./tipos";

/** Como mucho, complementos por bar y por producto. */
export const MAX_COMPLEMENTOS = 60;
export const MAX_COMPLEMENTOS_PRODUCTO = 10;

/**
 * Las opciones que se eligen al pedir un producto: las suyas y, detrás, las de los complementos
 * compartidos que lleva (en su orden). Un complemento borrado simplemente deja de salir.
 */
export function gruposDe(
  producto: Pick<Producto, "grupos" | "complementos">,
  complementos: GrupoOpciones[] = [],
): GrupoOpciones[] {
  // Si ya vienen puestos (la copia del aparato los trae así), no se repiten.
  const ya = new Set(producto.grupos.map((g) => g.id));
  const compartidos = (producto.complementos ?? [])
    .filter((id) => !ya.has(id))
    .map((id) => complementos.find((c) => c.id === id))
    .filter((c): c is GrupoOpciones => Boolean(c));
  return [...producto.grupos, ...compartidos];
}

/** Los productos con sus complementos ya puestos en `grupos`, para las pantallas que piden. */
export function productosConComplementos(estado: Pick<Estado, "productos" | "complementos">) {
  if (!estado.complementos?.length) return estado.productos;
  return estado.productos.map((p) =>
    p.complementos?.length ? { ...p, grupos: gruposDe(p, estado.complementos) } : p,
  );
}

/** Las opciones propias de un producto, sin las de sus complementos (para editarlo). */
export function gruposPropios(producto: Pick<Producto, "grupos" | "complementos">) {
  const compartidos = new Set(producto.complementos ?? []);
  return producto.grupos.filter((g) => !compartidos.has(g.id));
}

/** Cuántos productos usan cada complemento. */
export function usosDeComplementos(productos: Pick<Producto, "complementos">[]) {
  const usos = new Map<string, number>();
  for (const p of productos)
    for (const id of p.complementos ?? []) usos.set(id, (usos.get(id) ?? 0) + 1);
  return usos;
}
