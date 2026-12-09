import { useEffect, useState } from "react";
import { formatCurrency, toNumber } from "../../../utils/money";
import { claroApi } from "../claroApi";

/** Lo que Claro y la marca pagarían por este equipo (contado con meta pendiente y financiado). */
const EarningsPreview = ({ price, vatrate, brand, reference }) => {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!toNumber(price)) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const base = { price: toNumber(price), vatrate: toNumber(vatrate), brand: brand || undefined, reference: reference || undefined };
        const [cash, financed] = await Promise.all([
          claroApi.calculate({ ...base, operation: "contado", goal: "pendiente" }),
          claroApi.calculate({ ...base, operation: "financiado" }),
        ]);
        if (active) setPreview({ cash, financed });
      } catch {
        if (active) setPreview(null);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [price, vatrate, brand, reference]);

  if (!preview || !toNumber(price)) return null;
  return (
    <aside className="claro-preview" aria-live="polite">
      <p className="claro-preview__title">Lo que pagaría Claro por este equipo</p>
      <dl className="claro-preview__grid">
        <div>
          <dt>Precio antes de IVA</dt>
          <dd>{formatCurrency(preview.cash.priceBeforeVat)}</dd>
        </div>
        <div>
          <dt>Claro paga de contado</dt>
          <dd>{formatCurrency(preview.cash.expectedIncome)}</dd>
          <small>
            Reconocimiento {formatCurrency(preview.cash.recognition)} + acelerador {formatCurrency(preview.cash.accelerator)} (si no se cumple la meta) + marca{" "}
            {formatCurrency(preview.cash.brandIncentive)}
          </small>
        </div>
        <div>
          <dt>Claro paga financiado</dt>
          <dd>{formatCurrency(preview.financed.expectedIncome)}</dd>
        </div>
      </dl>
      {reference && !preview.cash.incentiveFound && (
        <p className="claro-preview__hint">No hay incentivo de marca para esta referencia este mes (debe escribirse igual que en la tabla de incentivos).</p>
      )}
    </aside>
  );
};

export default EarningsPreview;
