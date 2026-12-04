import { useState } from "react";
import Field from "../../../components/forms/Field/Field";
import Modal from "../../../components/feadback/Modal/Modal";
import ExistingProductNotice from "./ExistingProductNotice";

/**
 * «Buscar en todo el sistema» (Fase 63): busca en todo el catálogo por nombre, SKU o
 * código de barras y carga en su sucursal el que ya existe. existing: { idbranch, branchName, actionFor }.
 */
const FindExistingModal = ({ open, existing, onClose }) => {
  const [query, setQuery] = useState("");
  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Modal open={open} icon="search" title="Buscar en todo el sistema" subtitle="Productos ya creados en cualquier tienda (o en ninguna), así estén agotados" onClose={close}>
      <div className="existing-product__finder">
        <Field
          label="Nombre, SKU o código de barras"
          autoComplete="off"
          maxLength={100}
          placeholder="Ej: iPhone 17 Pro Max, PRD-000412 o escanea el código"
          data-autofocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          hint="Solo ves el nombre, el SKU y la categoría: nada de las existencias de las otras tiendas."
        />
        {open && existing && (
          <ExistingProductNotice
            name={query}
            sku={query}
            barcode={query}
            idbranch={existing.idbranch}
            branchName={existing.branchName}
            actionFor={existing.actionFor}
          />
        )}
      </div>
    </Modal>
  );
};

export default FindExistingModal;
