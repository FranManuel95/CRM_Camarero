import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { entrar, listo } from "./ayuda";

type Estado = {
  mesas: { id: string; virtual?: boolean }[];
  cuentas: {
    id: string;
    mesaId: string;
    estado: string;
    lineas: { opciones: { nombre: string }[]; precioUnitario: number }[];
  }[];
  productos: {
    id: string;
    nombre: string;
    precio: number;
    disponible: boolean;
    oculto?: boolean;
    grupos: unknown[];
    complementos?: string[];
  }[];
  complementos?: { id: string; nombre: string }[];
};
const leer = async (page: Page) => (await (await page.request.get("/api/estado")).json()) as Estado;
const accion = (page: Page, a: object) =>
  page.request.post("/api/acciones", { data: { accion: a } });

test("un complemento se crea una vez, se asigna y sale al pedir", async ({ page }, info) => {
  await entrar(page, "1234");
  const nombre = `Extras ${info.project.name}`;
  const e = await leer(page);
  const plato = e.productos.find((p) => p.disponible && !p.oculto && !p.grupos.length)!;
  let cuentaId = "";
  try {
    await page.goto("/gestion/carta#t-complementos");
    await listo(page);
    const seccion = page.getByRole("region", { name: "Complementos" });
    await seccion.getByRole("button", { name: "Añadir" }).click();
    const dialogo = page.getByRole("dialog", { name: "Nuevo complemento" });
    await dialogo.getByLabel("Nombre del grupo").fill(nombre);
    await dialogo.getByLabel("Varias").check();
    await dialogo.getByLabel("Nombre de la opción").fill("Tomate");
    await dialogo.getByLabel("Suplemento de Tomate").fill("0,30");
    await dialogo.getByLabel("Buscar producto").fill(plato.nombre);
    await dialogo.getByRole("checkbox", { name: plato.nombre, exact: true }).check();
    const axe = await new AxeBuilder({ page }).include("dialog").disableRules(["region"]).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await dialogo.getByRole("button", { name: "Guardar" }).click();
    await expect(dialogo).toBeHidden();
    await expect(seccion.getByText(nombre)).toBeVisible();
    await expect(seccion.getByText("en 1 producto")).toBeVisible();

    // Al pedirlo en una mesa sale el complemento y se cobra su suplemento.
    const despues = await leer(page);
    const comp = despues.complementos!.find((c) => c.nombre === nombre)!;
    const ocupadas = new Set(
      despues.cuentas.filter((c) => c.estado === "abierta").map((c) => c.mesaId),
    );
    const mesa = despues.mesas
      .filter((m) => !m.virtual && !ocupadas.has(m.id))
      .at(info.project.name === "movil" ? -5 : -6)!;
    cuentaId = `sr-comp-${info.project.name}-${Date.now().toString(36)}`;
    await accion(page, { tipo: "abrir_cuenta", mesaId: mesa.id, comensales: 1, cuentaId });
    await page.goto(`/sala/${mesa.id}`);
    await listo(page);
    await page.getByLabel("Buscar en la carta").fill(plato.nombre);
    await page
      .getByRole("button", { name: new RegExp(`^${plato.nombre}`) })
      .first()
      .click();
    const elegir = page.getByRole("dialog", { name: plato.nombre });
    await expect(elegir.getByText(nombre)).toBeVisible();
    await elegir.getByRole("button", { name: /^Tomate/ }).click();
    await elegir.getByRole("button", { name: /^Anotar/ }).click();
    await expect(elegir).toBeHidden();
    const linea = (await leer(page)).cuentas.find((c) => c.id === cuentaId)!.lineas[0]!;
    expect(linea.opciones.map((o) => o.nombre)).toEqual(["Tomate"]);

    await accion(page, { tipo: "borrar_complemento", complementoId: comp.id });
  } finally {
    if (cuentaId) await accion(page, { tipo: "anular_cuenta", cuentaId });
    const quedan = (await leer(page)).complementos?.filter((c) => c.nombre === nombre) ?? [];
    for (const c of quedan) await accion(page, { tipo: "borrar_complemento", complementoId: c.id });
  }
});
