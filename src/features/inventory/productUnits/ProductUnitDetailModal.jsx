import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import { FormActions } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import useToast from "../../../components/feadback/Toast/useToast";
import api from "../../../api/client";
import { unwrap } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import { formatDate, getStatusLabel } from "./productUnitOptions";
import "./unitSheet.css";

/*
 * Ficha completa de una unidad con serial (2026-12-02, pedido de Carlos: «al darle al ojito, información mucho más
 * amplia, mejor presentación y animación»). Pide al servidor su historia: el equipo, de dónde vino, a quién se vendió,
 * si está apartado y todo lo que le ha pasado (ingreso, traslados, venta, devoluciones, préstamos, garantías, conteos y
 * cambios a mano). El costo y el contacto del proveedor solo llegan a quien tiene permiso.
 */

const EMPTY = "—";
const dateTime = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const longDate = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "long", year: "numeric" });
const whenOf = (iso) => (iso ? dateTime.format(new Date(iso)) : EMPTY);
const dayOf = (iso) => (iso ? longDate.format(new Date(iso)) : EMPTY);

const EVENT_ICONS = { ingreso: "inbox", traslado: "refresh", venta: "cart", devolucion: "refresh", prestamo: "users", garantia: "shield", conteo: "search", cambio: "edit" };
const EVENT_TONES = { ingreso: "ok", traslado: "info", venta: "brand", devolucion: "warn", prestamo: "info", garantia: "warn", conteo: "muted", cambio: "muted" };
const STATUS_TONES = { disponible: "ok", vendido: "brand", garantia: "warn", devuelto_proveedor: "warn", baja: "danger", prestado: "info", en_camino: "info" };

const Fact = ({ label, children, wide = false }) => (
  <div className={`unit-sheet__fact${wide ? " unit-sheet__fact--wide" : ""}`}>
    <dt>{label}</dt>
    <dd>{children ?? EMPTY}</dd>
  </div>
);

const Section = ({ icon, title, index, children, tone }) => (
  <section className={`unit-sheet__section${tone ? ` unit-sheet__section--${tone}` : ""}`} style={{ "--i": index }}>
    <h3 className="unit-sheet__section-title">
      <Icon name={icon} />
      {title}
    </h3>
    {children}
  </section>
);

const Warranty = ({ warranty, emptyText }) =>
  warranty?.until ? (
    <span className={`unit-sheet__chip unit-sheet__chip--${warranty.active ? "ok" : "muted"}`}>
      {warranty.months} {warranty.months === 1 ? "mes" : "meses"} · {warranty.active ? "vigente hasta" : "venció el"} {dayOf(warranty.until)}
    </span>
  ) : (
    <span className="unit-sheet__chip unit-sheet__chip--muted">{emptyText}</span>
  );

const CopyButton = ({ value }) => {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copiado.");
    } catch {
      toast.error("No se pudo copiar.");
    }
  };
  return (
    <button type="button" className="unit-sheet__copy" onClick={copy} aria-label={`Copiar ${value}`} title="Copiar">
      Copiar
    </button>
  );
};

const Skeleton = () => (
  <div className="unit-sheet__skeleton" aria-hidden="true">
    {Array.from({ length: 4 }, (_, index) => (
      <span key={index} style={{ "--i": index }} />
    ))}
  </div>
);

const ProductUnitDetailModal = ({ unit, canEdit, onClose, onEdit }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!unit) return undefined;
    let current = true;
    setData(null);
    setError("");
    api
      .get(`/product-units/${unit.id}/history`)
      .then((response) => current && setData(unwrap(response)))
      .catch((err) => current && setError(getErrorMessage(err, "No se pudo cargar la historia de la unidad.")));
    return () => {
      current = false;
    };
  }, [unit]);

  const status = data?.status ?? unit?.status;
  const sale = data?.sale;
  const product = data?.product;
  const entry = data?.entry;

  return (
    <Modal icon="barcode" open={Boolean(unit)} title="Ficha de la unidad" subtitle={unit?.productName} size="wide" onClose={onClose}>
      {unit && (
        <div className="unit-sheet">
          {/* Lo principal, siempre a la vista */}
          <header className="unit-sheet__hero">
            <div className="unit-sheet__hero-main">
              <span className="unit-sheet__eyebrow">{unit.serialType === "serial" ? "Serial" : "IMEI"}</span>
              <span className="unit-sheet__serial">
                {unit.serial}
                <CopyButton value={unit.serial} />
              </span>
              {unit.imei2 && (
                <span className="unit-sheet__imei2">
                  IMEI 2: {unit.imei2}
                  <CopyButton value={unit.imei2} />
                </span>
              )}
              <span className="unit-sheet__product">{product?.name ?? unit.productName}</span>
            </div>
            <div className="unit-sheet__hero-side">
              <span className={`unit-sheet__status unit-sheet__status--${STATUS_TONES[status] ?? "muted"}`}>{getStatusLabel(status)}</span>
              <span className="unit-sheet__chip unit-sheet__chip--info">
                <Icon name="store" /> {data?.branch?.name ?? unit.branchName}
              </span>
              {data && (
                <span className="unit-sheet__chip unit-sheet__chip--muted">
                  {sale ? `Duró ${data.daysInStock} ${data.daysInStock === 1 ? "día" : "días"} en inventario` : `${data.daysInStock} ${data.daysInStock === 1 ? "día" : "días"} en inventario`}
                </span>
              )}
            </div>
          </header>

          {data?.reservation && (
            <p className="unit-sheet__banner" role="status">
              <Icon name="lock" />
              <span>
                <strong>{data.reservation.label}</strong>
                {data.reservation.by && ` · ${data.reservation.by}`}
                {data.reservation.until && ` · hasta ${dayOf(data.reservation.until)}`}
              </span>
            </p>
          )}

          {error && (
            <p className="unit-sheet__error" role="alert">
              {error}
            </p>
          )}
          {!data && !error && <Skeleton />}

          {data && (
            <div className="unit-sheet__grid">
              <Section icon="box" title="El equipo" index={0}>
                <dl className="unit-sheet__facts">
                  <Fact label="Producto" wide>
                    {product?.name}
                  </Fact>
                  <Fact label="Código">{product?.sku}</Fact>
                  <Fact label="Categoría">{[product?.category, product?.subcategory].filter(Boolean).join(" · ") || null}</Fact>
                  <Fact label="Precio de venta">{product?.salePrice != null ? formatCurrency(product.salePrice) : null}</Fact>
                  {product?.costPrice != null && <Fact label="Costo">{formatCurrency(entry?.unitCost ?? product.costPrice)}</Fact>}
                  {data.notes && (
                    <Fact label="Observaciones" wide>
                      {data.notes}
                    </Fact>
                  )}
                </dl>
              </Section>

              <Section icon="inbox" title="De dónde vino" index={1}>
                <dl className="unit-sheet__facts">
                  <Fact label="Ingresó">{formatDate(entry?.receivedAt)}</Fact>
                  <Fact label="Compra">{entry?.order ? [entry.order.number, entry.order.invoice && `Factura ${entry.order.invoice}`].filter(Boolean).join(" · ") : "Carga inicial"}</Fact>
                  <Fact label="Proveedor" wide>
                    {entry?.supplier?.name}
                  </Fact>
                  <Fact label="Garantía del proveedor" wide>
                    <Warranty warranty={entry?.providerWarranty} emptyText="Sin garantía del proveedor" />
                  </Fact>
                </dl>
                {(entry?.supplier?.phone || entry?.supplier?.email) && (
                  <div className="unit-sheet__links">
                    {entry.supplier.phone && (
                      <a className="unit-sheet__link" href={`tel:${entry.supplier.phone.replace(/[^\d+]/g, "")}`}>
                        <Icon name="phone" /> {entry.supplier.phone}
                      </a>
                    )}
                    {entry.supplier.email && (
                      <a className="unit-sheet__link" href={`mailto:${entry.supplier.email}?subject=Garantía ${unit.serial}`}>
                        <Icon name="mail" /> {entry.supplier.email}
                      </a>
                    )}
                    {entry.supplier.contact && <span className="unit-sheet__muted">Contacto: {entry.supplier.contact}</span>}
                  </div>
                )}
              </Section>

              {sale && (
                <Section icon="cart" title="Venta" index={2} tone="brand">
                  <dl className="unit-sheet__facts">
                    <Fact label="Venta">
                      {sale.number}
                      {sale.status === "anulada" && <span className="unit-sheet__chip unit-sheet__chip--danger">Anulada</span>}
                    </Fact>
                    <Fact label="Fecha">{whenOf(sale.date)}</Fact>
                    <Fact label="Cliente" wide>
                      {sale.customer ? [sale.customer.name, sale.customer.document && `CC ${sale.customer.document}`, sale.customer.phone].filter(Boolean).join(" · ") : "Consumidor final"}
                    </Fact>
                    <Fact label="Vendedor">{sale.seller || null}</Fact>
                    <Fact label="Precio">{sale.price != null ? formatCurrency(sale.price) : null}</Fact>
                    <Fact label="Garantía del cliente" wide>
                      <Warranty warranty={sale.customerWarranty} emptyText="Sin garantía para el cliente" />
                    </Fact>
                  </dl>
                </Section>
              )}

              <Section icon="refresh" title={`Historia (${data.events.length})`} index={3}>
                {data.events.length === 0 ? (
                  <p className="unit-sheet__muted">Todavía no tiene movimientos.</p>
                ) : (
                  <ol className="unit-sheet__timeline">
                    {data.events.map((event, index) => (
                      <li key={`${event.kind}-${event.at}-${index}`} className={`unit-sheet__event unit-sheet__event--${EVENT_TONES[event.kind] ?? "muted"}`} style={{ "--i": index }}>
                        <span className="unit-sheet__dot" aria-hidden="true">
                          <Icon name={EVENT_ICONS[event.kind] ?? "sparkles"} />
                        </span>
                        <div className="unit-sheet__event-body">
                          <strong>{event.title}</strong>
                          {event.detail && <span>{event.detail}</span>}
                          <time dateTime={event.at}>{whenOf(event.at)}</time>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </Section>
            </div>
          )}

          <FormActions>
            <Button variant="outline" onClick={onClose}>
              Cerrar
            </Button>
            {canEdit && (
              <Button icon="edit" data-autofocus onClick={() => onEdit(unit)}>
                Editar
              </Button>
            )}
          </FormActions>
        </div>
      )}
    </Modal>
  );
};

export default ProductUnitDetailModal;
