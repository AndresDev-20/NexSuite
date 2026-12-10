import { useEffect, useState } from "react";
import api from "../../../api/client";
import Button from "../../../components/ui/Button/Button";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import { FormActions, FormLayout } from "../../../components/forms/FormLayout/FormLayout";
import Modal from "../../../components/feadback/Modal/Modal";
import Icon from "../../../components/ui/Icon/Icon";
import { toList } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import { todayInColombia } from "../../../utils/dates";
import { stripNonDigits } from "../../../utils/validators";
import TransferProductPicker from "./TransferProductPicker";
import "./transfers.css";

const MAX_QUANTITY_LENGTH = 7;
const unitsText = (count) => `${count} ${count === 1 ? "unidad" : "unidades"}`;
const normalizeSerial = (value) => value.replace(/\s+/g, "").toUpperCase();

/** Existencias de la sucursal de origen: solo lo que tiene algo para llevar. */
const loadOriginStock = async (branchId) =>
  toList(await api.get("/branch-stock", { params: { idbranch: branchId } }))
    .filter((row) => row.quantity > 0)
    .map((row) => ({
      productId: row.idproduct,
      name: row.product?.nameproduct ?? "",
      sku: row.product?.sku ?? "",
      barcode: row.product?.barcode ?? "",
      hasSerial: Boolean(row.product?.hasserial),
      available: row.quantity,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

/**
 * Cuánto hay en cada sucursal de lo que tiene el origen (2026-12-10, idea de un muchacho de la bodega:
 * «que aparezca de una vez en dónde hay existencia y cuántas»). Map productId → { idbranch: { quantity, min } }.
 */
const loadOverview = async (branchId) =>
  new Map(
    toList(await api.get("/transfers/stock", { params: { idbranch: branchId } })).map((row) => [
      row.idproduct,
      Object.fromEntries(row.branches.map((one) => [one.idbranch, { quantity: one.quantity, min: one.minquantity }])),
    ])
  );

/** Unidades disponibles de un producto con serial en la sucursal de origen. */
const loadUnits = async (productId, branchId) =>
  toList(await api.get("/product-units", { params: { idproduct: productId, idbranch: branchId, status: "disponible" } })).map(
    (unit) => ({ serial: unit.serial, imei2: unit.imei2 ?? null })
  );

/** Le falta a la sucursal: no tiene, o está en su mínimo o por debajo (mismo aviso de reposición del inventario). */
const isShort = (stock) => !stock || stock.quantity === 0 || (stock.min > 0 && stock.quantity <= stock.min);
const stockHint = (stock) => {
  const quantity = stock?.quantity ?? 0;
  const base = quantity === 0 ? "Hoy: no hay" : `Hoy hay ${quantity}`;
  return stock?.min > 0 ? `${base} · mín. ${stock.min}` : base;
};
const sumOf = (quantities) => Object.values(quantities).reduce((sum, value) => sum + (Number(value) || 0), 0);

/* ---------- Cuánto hay en cada sucursal ---------- */
const BranchStockStrip = ({ branches, stock, fromId, toId }) => (
  <ul className="transfer-stock" aria-label="Existencias hoy por sucursal">
    {branches.map((branch) => {
      const own = stock?.[branch.id];
      const origin = String(branch.id) === fromId;
      const className = [
        "transfer-stock__chip",
        origin && "transfer-stock__chip--origin",
        !origin && isShort(own) && "transfer-stock__chip--short",
        String(branch.id) === toId && "transfer-stock__chip--target",
      ]
        .filter(Boolean)
        .join(" ");
      return (
        <li key={branch.id} className={className}>
          <span>{branch.name}</span>
          <strong>{own?.quantity ?? 0}</strong>
          {own?.min > 0 && <small>mín. {own.min}</small>}
        </li>
      );
    })}
  </ul>
);

/* ---------- Un producto del traslado ---------- */
const TransferLine = ({ line, distribute, targets, branches, stock, fromId, toId, onChange, onRemove }) => {
  const [scan, setScan] = useState("");
  const [scanError, setScanError] = useState("");
  const [scanTarget, setScanTarget] = useState("");
  const set = (changes) => onChange({ ...line, ...changes });
  const target = scanTarget || (targets[0] ? String(targets[0].id) : "");

  const toggle = (serial) => {
    const selected = new Set(line.selected);
    if (selected.has(serial)) selected.delete(serial);
    else selected.add(serial);
    set({ selected: [...selected] });
  };
  const assign = (serial, branchId) => {
    const next = { ...line.assign };
    if (branchId) next[serial] = branchId;
    else delete next[serial];
    set({ assign: next });
  };

  // El lector de códigos escribe el IMEI y presiona Enter; al repartir va a la sucursal elegida en «Para»
  const handleScan = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const value = normalizeSerial(scan);
    if (!value) return;
    const unit = line.units.find((candidate) => candidate.serial === value || candidate.imei2 === value);
    if (!unit) {
      setScanError(`${value} no está disponible en esta sucursal.`);
      return;
    }
    if (distribute) {
      if (!target) {
        setScanError("Elige para qué sucursal escaneas.");
        return;
      }
      assign(unit.serial, target);
    } else if (!line.selected.includes(unit.serial)) {
      set({ selected: [...line.selected, unit.serial] });
    }
    setScan("");
    setScanError("");
  };

  const assigned = Object.keys(line.assign).length;
  const perTarget = targets
    .map((branch) => ({ branch, count: Object.values(line.assign).filter((id) => id === String(branch.id)).length }))
    .filter((one) => one.count > 0);
  const marked = distribute ? assigned : line.selected.length;

  return (
    <li className="transfer-line">
      <header className="transfer-line__head">
        <div className="transfer-line__name">
          <strong>{line.name}</strong>
          <span className="transfer-line__sku">
            {line.sku} · hay {unitsText(line.available)}
          </span>
        </div>
        <button type="button" className="transfer-line__remove" aria-label={`Quitar ${line.name}`} onClick={onRemove}>
          <Icon name="trash" className="transfer-line__remove-icon" />
        </button>
      </header>

      {stock && (!distribute || line.hasSerial) && <BranchStockStrip branches={branches} stock={stock} fromId={fromId} toId={toId} />}

      {line.hasSerial ? (
        <div className="transfer-line__serials">
          <div className={distribute ? "transfer-line__scan transfer-line__scan--split" : "transfer-line__scan"}>
            {distribute && (
              <label className="transfer-line__target">
                <span className="field__label">Para</span>
                <select value={target} onChange={(event) => setScanTarget(event.target.value)}>
                  {targets.map((branch) => (
                    <option key={branch.id} value={String(branch.id)}>
                      {branch.name} · {stock?.[branch.id]?.quantity ? `hoy hay ${stock[branch.id].quantity}` : "hoy no hay"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Field
              label={`Escanear o escribir IMEI (${marked} de ${line.available} ${distribute ? "repartidos" : "marcados"})`}
              autoComplete="off"
              spellCheck={false}
              placeholder="Escanea y presiona Enter"
              value={scan}
              error={scanError}
              onChange={(event) => setScan(event.target.value)}
              onKeyDown={handleScan}
            />
          </div>
          {distribute && perTarget.length > 0 && (
            <p className="transfer-line__hint">
              Van: {perTarget.map(({ branch, count }) => `${branch.name} ${count}`).join(" · ")}
            </p>
          )}
          {line.loading ? (
            <p className="transfer-line__hint">Cargando unidades…</p>
          ) : (
            <ul className={distribute ? "transfer-line__units transfer-line__units--split" : "transfer-line__units"}>
              {line.units.map((unit) => (
                <li key={unit.serial}>
                  {distribute ? (
                    <label className="transfer-line__unit transfer-line__unit--split">
                      <span>
                        {unit.serial}
                        {unit.imei2 && <span className="transfer-line__sku"> · {unit.imei2}</span>}
                      </span>
                      <select
                        aria-label={`A dónde va ${unit.serial}`}
                        value={line.assign[unit.serial] ?? ""}
                        onChange={(event) => assign(unit.serial, event.target.value)}
                      >
                        <option value="">Se queda</option>
                        {targets.map((branch) => (
                          <option key={branch.id} value={String(branch.id)}>
                            {branch.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="transfer-line__unit">
                      <input type="checkbox" checked={line.selected.includes(unit.serial)} onChange={() => toggle(unit.serial)} />
                      <span>
                        {unit.serial}
                        {unit.imei2 && <span className="transfer-line__sku"> · {unit.imei2}</span>}
                      </span>
                    </label>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : distribute ? (
        <fieldset className="transfer-line__split">
          <legend className="field__label">
            ¿Cuántas van a cada sucursal? ({sumOf(line.quantities)} de {line.available})
          </legend>
          <div className="transfer-line__branches">
            {targets.map((branch) => (
              <Field
                key={branch.id}
                label={branch.name}
                className={isShort(stock?.[branch.id]) ? "transfer-line__branch--short" : undefined}
                inputMode="numeric"
                autoComplete="off"
                maxLength={MAX_QUANTITY_LENGTH}
                placeholder="0"
                hint={stock ? stockHint(stock[branch.id]) : undefined}
                value={line.quantities[branch.id] ?? ""}
                onInput={stripNonDigits}
                onChange={(event) => set({ quantities: { ...line.quantities, [branch.id]: event.target.value } })}
              />
            ))}
          </div>
        </fieldset>
      ) : (
        <Field
          label="Cantidad a llevar"
          className="transfer-line__quantity"
          inputMode="numeric"
          autoComplete="off"
          maxLength={MAX_QUANTITY_LENGTH}
          value={line.quantity}
          hint={`Máximo ${line.available}.`}
          onInput={stripNonDigits}
          onChange={(event) => set({ quantity: event.target.value })}
        />
      )}
    </li>
  );
};

/* ---------- Formulario (solo existe mientras el modal está abierto) ---------- */
const TransferForm = ({ origins, destinations, defaultOriginId, busy, onCancel, onSubmit, onSubmitBatch }) => {
  const [fromId, setFromId] = useState(defaultOriginId ? String(defaultOriginId) : "");
  const [toId, setToId] = useState("");
  const [distribute, setDistribute] = useState(false);
  const [date, setDate] = useState(todayInColombia());
  const [notes, setNotes] = useState("");
  const [stock, setStock] = useState({ loading: Boolean(defaultOriginId), error: "", rows: [] });
  const [overview, setOverview] = useState({ fromId: "", byProduct: null });
  const [lines, setLines] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const today = todayInColombia();
  const canDistribute = Boolean(onSubmitBatch) && destinations.length > 2;

  // Lo que hay en el origen (se vuelve a cargar al cambiarlo); una respuesta vieja se descarta
  useEffect(() => {
    if (!fromId) return undefined;
    let active = true;
    loadOriginStock(fromId)
      .then((rows) => active && setStock({ loading: false, error: "", rows }))
      .catch((error) => active && setStock({ loading: false, error: getErrorMessage(error, "No se pudieron cargar las existencias."), rows: [] }));
    // Cuánto hay en las demás sucursales: si falla, el traslado se hace igual sin esa ayuda
    loadOverview(fromId)
      .then((byProduct) => active && setOverview({ fromId, byProduct }))
      .catch(() => active && setOverview({ fromId, byProduct: null }));
    return () => {
      active = false;
    };
  }, [fromId]);

  const byProduct = overview.fromId === fromId ? overview.byProduct : null;
  const targets = destinations.filter((branch) => String(branch.id) !== fromId);

  /** Otro origen: se empieza de nuevo con lo que hay allí. */
  const changeOrigin = (value) => {
    setFromId(value);
    setLines([]);
    setStock({ loading: Boolean(value), error: "", rows: [] });
  };

  const chosen = new Set(lines.map((line) => line.productId));
  const available = stock.rows.filter((row) => !chosen.has(row.productId));
  // En el buscador: a cuántas sucursales les falta el producto
  const pickerRows = byProduct
    ? stock.rows.map((row) => ({ ...row, missing: targets.filter((branch) => isShort(byProduct.get(row.productId)?.[branch.id])).length }))
    : stock.rows;

  const setLine = (line) => setLines((current) => current.map((item) => (item.productId === line.productId ? line : item)));
  const removeLine = (productId) => setLines((current) => current.filter((item) => item.productId !== productId));

  /** Agrega el producto; con serial (buscado por IMEI, Fase 44) lo deja marcado, y si ya estaba solo marca la unidad. */
  const addProduct = async (row, serial = null) => {
    if (chosen.has(row.productId)) {
      if (serial && !distribute) {
        setLines((current) =>
          current.map((item) => (item.productId === row.productId && !item.selected.includes(serial) ? { ...item, selected: [...item.selected, serial] } : item))
        );
      }
      return;
    }
    const fresh = { ...row, quantity: "1", quantities: {}, assign: {}, units: [], selected: serial ? [serial] : [], loading: row.hasSerial };
    setLines((current) => [...current, fresh]);
    if (row.hasSerial) {
      try {
        const units = await loadUnits(row.productId, fromId);
        setLines((current) => current.map((item) => (item.productId === row.productId ? { ...item, units, loading: false } : item)));
      } catch {
        setLines((current) => current.map((item) => (item.productId === row.productId ? { ...item, loading: false } : item)));
      }
    }
  };

  const validate = () => {
    const found = {};
    if (!fromId) found.fromId = "Elige de dónde sale.";
    if (!distribute) {
      if (!toId) found.toId = "Elige a dónde va.";
      else if (toId === fromId) found.toId = "Debe ser otra sucursal.";
    }
    if (!date) found.date = "Elige la fecha.";
    else if (date > today) found.date = "No puede ser una fecha futura.";
    if (lines.length === 0) found.lines = "Agrega al menos un producto.";
    lines.forEach((line) => {
      if (distribute) {
        if (line.hasSerial && Object.keys(line.assign).length === 0) found.lines = `${line.name}: elige a qué sucursal va cada IMEI.`;
        const total = sumOf(line.quantities);
        if (!line.hasSerial && total === 0) found.lines = `${line.name}: indica cuántas van a cada sucursal.`;
        if (!line.hasSerial && total > line.available) found.lines = `${line.name}: repartes ${total} y solo hay ${line.available}.`;
        return;
      }
      if (line.hasSerial && line.selected.length === 0) found.lines = `${line.name}: marca los IMEI que llevas.`;
      const quantity = Number(line.quantity);
      if (!line.hasSerial && !(quantity >= 1 && quantity <= line.available)) {
        found.lines = `${line.name}: la cantidad debe estar entre 1 y ${line.available}.`;
      }
    });
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  /** Al repartir: un traslado por sucursal con lo que le toca. */
  const batchOf = () =>
    targets
      .map((branch) => ({
        idbranchto: branch.id,
        items: lines.flatMap((line) => {
          if (line.hasSerial) {
            const serials = Object.entries(line.assign)
              .filter(([, id]) => id === String(branch.id))
              .map(([serial]) => serial);
            return serials.length ? [{ idproduct: line.productId, serials }] : [];
          }
          const quantity = Number(line.quantities[branch.id]) || 0;
          return quantity > 0 ? [{ idproduct: line.productId, quantity }] : [];
        }),
      }))
      .filter((one) => one.items.length > 0);

  const submit = async (event) => {
    event.preventDefault();
    setServerError("");
    if (!validate()) return;
    const common = { idbranchfrom: Number(fromId), transferdate: date, notes: notes.trim() || null };
    try {
      if (distribute) {
        await onSubmitBatch({ ...common, transfers: batchOf() });
        return;
      }
      await onSubmit({
        ...common,
        idbranchto: Number(toId),
        items: lines.map((line) =>
          line.hasSerial ? { idproduct: line.productId, serials: line.selected } : { idproduct: line.productId, quantity: Number(line.quantity) }
        ),
      });
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudo registrar el traslado. Inténtalo de nuevo."));
    }
  };

  const toOptions = (list) => list.map((branch) => ({ value: String(branch.id), label: branch.name }));
  const productHint = !fromId
    ? "Elige primero de dónde sale."
    : stock.loading
      ? "Cargando lo que hay en la sucursal…"
      : stock.error || (stock.rows.length === 0 ? "Esta sucursal no tiene mercancía para trasladar." : undefined);
  const batchCount = distribute ? batchOf().length : 0;

  return (
    <FormLayout onSubmit={submit} error={serverError}>
      <div className="form-layout__row">
        <Select
          label="Sale de"
          required
          placeholder="Selecciona la sucursal"
          options={toOptions(origins)}
          value={fromId}
          data-autofocus
          error={errors.fromId}
          onChange={(event) => changeOrigin(event.target.value)}
        />
        {distribute ? (
          <div className="transfer-mode__note">
            <span className="field__label">Va para</span>
            <p>Varias sucursales: en cada producto escribe cuántas van a cada una.</p>
          </div>
        ) : (
          <Select
            label="Va para"
            required
            placeholder="Selecciona la sucursal"
            options={toOptions(targets)}
            value={toId}
            error={errors.toId}
            onChange={(event) => setToId(event.target.value)}
          />
        )}
      </div>

      {canDistribute && (
        <label className="transfer-mode">
          <input type="checkbox" checked={distribute} onChange={(event) => setDistribute(event.target.checked)} />
          <span>
            <strong>Repartir a varias sucursales</strong>
            <small>Se registra un traslado por cada sucursal, todos de una vez.</small>
          </span>
        </label>
      )}

      <Field
        label="Fecha"
        type="date"
        required
        max={today}
        value={date}
        error={errors.date}
        onChange={(event) => setDate(event.target.value)}
      />

      <section className="transfer-products" aria-labelledby="transfer-products-title">
        <h3 className="transfer-products__title" id="transfer-products-title">
          Mercancía
        </h3>
        <TransferProductPicker
          fromId={fromId}
          rows={pickerRows}
          chosenIds={chosen}
          disabled={stock.rows.length === 0}
          hint={productHint ?? (available.length === 0 ? "Ya agregaste todo lo que hay; con un IMEI puedes marcar más unidades." : undefined)}
          onPickProduct={(row) => addProduct(row)}
          onPickUnit={(row, serial) => addProduct(row, serial)}
        />

        {lines.length > 0 && (
          <ul className="transfer-products__list">
            {lines.map((line) => (
              <TransferLine
                key={line.productId}
                line={line}
                distribute={distribute}
                targets={targets}
                branches={destinations}
                stock={byProduct?.get(line.productId) ?? null}
                fromId={fromId}
                toId={toId}
                onChange={setLine}
                onRemove={() => removeLine(line.productId)}
              />
            ))}
          </ul>
        )}

        {errors.lines && (
          <p className="transfer-products__error" role="alert">
            {errors.lines}
          </p>
        )}
      </section>

      <Field
        label="Notas"
        multiline
        maxLength={500}
        placeholder="Ej: las llevó Carlos en el carro"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />

      <FormActions>
        <Button variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" icon="check" disabled={busy}>
          {busy ? "Trasladando…" : distribute ? `Registrar ${batchCount > 1 ? `${batchCount} traslados` : "reparto"}` : "Registrar traslado"}
        </Button>
      </FormActions>
    </FormLayout>
  );
};

/**
 * Registrar un traslado: la mercancía sale del origen y entra al destino en el acto.
 * origins: sucursales del usuario ([{ id, name }]) · destinations: todas · defaultOriginId: la activa.
 * onSubmit(payload) y onSubmitBatch(payload) (reparto a varias sucursales) deben ser async y lanzar el error si algo falla.
 */
const TransferFormModal = ({ open, onClose, onSubmit, onSubmitBatch, ...formProps }) => {
  const [busy, setBusy] = useState(false);

  const busyWhile = (action) => async (payload) => {
    setBusy(true);
    try {
      await action(payload);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal icon="refresh" open={open} size="wide" title="Nuevo traslado" onClose={onClose} busy={busy}>
      <TransferForm
        busy={busy}
        onCancel={onClose}
        onSubmit={busyWhile(onSubmit)}
        onSubmitBatch={onSubmitBatch && busyWhile(onSubmitBatch)}
        {...formProps}
      />
    </Modal>
  );
};

export default TransferFormModal;
