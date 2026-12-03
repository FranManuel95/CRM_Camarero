import type { Metadata } from "next";
import { PaginaCuenta } from "@/components/pagina-cuenta";
import { TextoLegalVista } from "@/components/texto-legal";
import { legalDePlataforma, prestadorDe } from "@/lib/dominio/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aviso legal y privacidad" };

export default function Legal() {
  const texto = legalDePlataforma(prestadorDe(process.env), "TPV Al Toque");
  return (
    <PaginaCuenta titulo="Aviso legal y privacidad" ancho="max-w-2xl">
      <TextoLegalVista texto={texto} />
      <p className="mt-8 text-sm">
        <a href="/declaracion-responsable" className="font-semibold text-cobalto underline">
          Declaración responsable del sistema de facturación (VERI*FACTU)
        </a>
      </p>
    </PaginaCuenta>
  );
}
