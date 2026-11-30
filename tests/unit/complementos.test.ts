import { describe, expect, it } from "vitest";
import type { AccionPersonal } from "@/lib/dominio/acciones";
import { gruposDe, gruposPropios, productosConComplementos } from "@/lib/dominio/complementos";
import { estadoDeEjemplo } from "@/lib/dominio/demo";
import { importeLinea } from "@/lib/dominio/importes";
import { cuentaDeMesa, reducirPersonal } from "@/lib/dominio/reducir";
import type { Empleado, Estado, GrupoOpciones } from "@/lib/dominio/tipos";
import { vistaCliente, vistaPersonal } from "@/lib/servidor/vistas";
import { contexto } from "./ayuda";

const ctx = contexto();

function preparar() {
  let estado: Estado = estadoDeEjemplo(ctx);
  const ana = estado.empleados.find((e) => e.rol === "encargado") as Empleado;
  const hacer = (accion: AccionPersonal) => {
    estado = reducirPersonal(estado, accion, ana, ctx).estado;
  };
  return {
    get estado() {
      return estado;
    },
    hacer,
  };
}

const extras = (tomate = 30): GrupoOpciones => ({
  id: "comp-extras",
  nombre: "Extras",
  obligatorio: false,
  multiple: true,
  opciones: [
    { id: "op-tomate", nombre: "Tomate", suplemento: tomate },
    { id: "op-york", nombre: "York", suplemento: 60 },
  ],
});

describe("complementos compartidos", () => {
  it("van detrás de las opciones propias, sin repetirse ni romperse si se borran", () => {
    const propio: GrupoOpciones = { ...extras(), id: "propio", nombre: "Pan" };
    const producto = { grupos: [propio], complementos: ["comp-extras", "no-existe"] };
    expect(gruposDe(producto, [extras()]).map((g) => g.id)).toEqual(["propio", "comp-extras"]);
    // Si la copia ya los trae puestos (aparato sin conexión), no se duplican.
    const yaPuestos = { grupos: [propio, extras()], complementos: ["comp-extras"] };
    expect(gruposDe(yaPuestos, [extras()])).toHaveLength(2);
    expect(gruposPropios(yaPuestos).map((g) => g.id)).toEqual(["propio"]);
  });

  it("se asignan de golpe, se cobran y un cambio de precio vale solo para lo nuevo", () => {
    const t = preparar();
    const [a, b, c] = t.estado.productos.filter((p) => !p.grupos.length);
    t.hacer({ tipo: "guardar_complemento", complemento: extras(), productoIds: [a!.id, b!.id] });
    expect(t.estado.productos.filter((p) => p.complementos?.includes("comp-extras"))).toHaveLength(
      2,
    );

    const mesa = t.estado.mesas[0]!;
    t.hacer({ tipo: "abrir_cuenta", mesaId: mesa.id, comensales: 1 });
    const cuentaId = cuentaDeMesa(t.estado, mesa.id)!.id;
    const anotar = () =>
      t.hacer({
        tipo: "anotar",
        cuentaId,
        lineas: [{ productoId: a!.id, cantidad: 1, opciones: ["op-tomate"], nota: "" }],
      });
    anotar();
    t.hacer({ tipo: "guardar_complemento", complemento: extras(50) });
    anotar();
    const [antes, despues] = cuentaDeMesa(t.estado, mesa.id)!.lineas;
    expect(antes!.opciones).toEqual([{ grupo: "Extras", nombre: "Tomate", suplemento: 30 }]);
    expect(importeLinea(antes!)).toBe(a!.precio + 30);
    expect(importeLinea(despues!)).toBe(a!.precio + 50);

    // Un producto que no lo lleva no acepta sus opciones.
    expect(() =>
      t.hacer({
        tipo: "anotar",
        cuentaId,
        lineas: [{ productoId: c!.id, cantidad: 1, opciones: ["op-tomate"], nota: "" }],
      }),
    ).toThrow(/ya no existe/);
  });

  it("la lista de productos es exacta: quita a los que no se nombran; y se borra de todos", () => {
    const t = preparar();
    const [a, b] = t.estado.productos;
    t.hacer({ tipo: "guardar_complemento", complemento: extras(), productoIds: [a!.id, b!.id] });
    t.hacer({ tipo: "guardar_complemento", complemento: extras(), productoIds: [b!.id] });
    expect(t.estado.productos.find((p) => p.id === a!.id)!.complementos).toBeUndefined();
    expect(t.estado.productos.find((p) => p.id === b!.id)!.complementos).toEqual(["comp-extras"]);

    t.hacer({ tipo: "borrar_complemento", complementoId: "comp-extras" });
    expect(t.estado.complementos).toEqual([]);
    expect(t.estado.productos.some((p) => p.complementos)).toBe(false);
  });

  it("guardar un producto sin el campo conserva sus complementos", () => {
    const t = preparar();
    const a = t.estado.productos[0]!;
    t.hacer({ tipo: "guardar_complemento", complemento: extras(), productoIds: [a.id] });
    const {
      favorito: _f,
      agotadoPorStock: _s,
      complementos: _c,
      ...datos
    } = t.estado.productos[0]!;
    void _f;
    void _s;
    void _c;
    t.hacer({ tipo: "guardar_producto", producto: { ...datos, nombre: "Otro nombre" } });
    expect(t.estado.productos[0]!.complementos).toEqual(["comp-extras"]);
    t.hacer({
      tipo: "guardar_producto",
      producto: { ...datos, complementos: ["comp-extras", "inventado"] },
    });
    expect(t.estado.productos[0]!.complementos).toEqual(["comp-extras"]);
  });

  it("el equipo y la carta QR reciben los productos con sus complementos puestos", () => {
    const t = preparar();
    const a = t.estado.productos.find((p) => !p.grupos.length && !p.oculto)!;
    t.hacer({ tipo: "guardar_complemento", complemento: extras(), productoIds: [a.id] });
    const conTodo = productosConComplementos(t.estado).find((p) => p.id === a.id)!;
    expect(conTodo.grupos.map((g) => g.nombre)).toEqual(["Extras"]);
    const personal = vistaPersonal(t.estado, "local", t.estado.empleados[0]!);
    expect(personal.productos.find((p) => p.id === a.id)!.grupos).toHaveLength(1);
    const cliente = vistaCliente(t.estado, t.estado.mesas[0]!.token)!;
    expect(cliente.productos.find((p) => p.id === a.id)?.grupos).toHaveLength(1);
  });
});
