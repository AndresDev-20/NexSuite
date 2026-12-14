import { useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import useToast from "../../../components/feadback/Toast/useToast";
import getErrorMessage from "../../../utils/getErrorMessage";
import { downloadPdf, fetchPdf, printPdf } from "./receipt";
import "./warrantyFormat.css";

/**
 * Formato de garantía (Fase 74): la hoja carta que firma el cliente, ya llena con la venta (cliente, equipos con
 * IMEI o serial y su plazo, factura, sucursal y vendedor). Solo en ventas con un equipo con IMEI o serial y sin
 * anular (decisión del 2026-12-14). No se guarda: el servidor lo arma cada vez, así que siempre se puede reimprimir.
 */
const hasWarrantyFormat = (sale) =>
  Boolean(sale) && !sale.isVoided && ((sale.items ?? []).some((item) => (item.serials ?? []).length > 0) || (sale.claroDevices ?? 0) > 0);

const fetchFormat = (saleId) => fetchPdf(`/sales/${saleId}/warranty-format`);

const WarrantyFormatActions = ({ sale }) => {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  if (!hasWarrantyFormat(sale)) return null;

  const run = async (key) => {
    setBusy(key);
    try {
      const pdf = await fetchFormat(sale.id);
      if (key === "print") printPdf(pdf);
      else downloadPdf(pdf, `Garantia-${sale.number}.pdf`);
    } catch (error) {
      toast.error(getErrorMessage(error, "No se pudo preparar el formato de garantía."));
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="warranty-format" role="group" aria-label="Formato de garantía">
      <span className="warranty-format__badge" aria-hidden="true">
        <Icon name="shield" />
      </span>
      <div className="warranty-format__text">
        <strong>Formato de garantía</strong>
        <span>Hoja carta para firmar · ya lleva cliente, IMEI y plazo</span>
      </div>
      <div className="warranty-format__buttons">
        <Button icon="printer" disabled={Boolean(busy)} onClick={() => run("print")}>
          {busy === "print" ? "Preparando…" : "Imprimir garantía"}
        </Button>
        <Button variant="outline" icon="download" disabled={Boolean(busy)} onClick={() => run("download")}>
          {busy === "download" ? "Descargando…" : "Descargar"}
        </Button>
      </div>
    </div>
  );
};

export default WarrantyFormatActions;
