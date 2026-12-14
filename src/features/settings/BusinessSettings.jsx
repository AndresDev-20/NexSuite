import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import api from "../../api/client";
import Button from "../../components/ui/Button/Button";
import Field from "../../components/forms/Field/Field";
import { FormActions, FormLayout } from "../../components/forms/FormLayout/FormLayout";
import StateMessage from "../../components/feadback/StateMessage/StateMessage";
import useToast from "../../components/feadback/Toast/useToast";
import { formatDateTime } from "../administration/audit/auditOptions";
import { unwrap } from "../../utils/apiResponse";
import getErrorMessage from "../../utils/getErrorMessage";
import { SIGNATURE, useBrand } from "../brand/brandContext";
import LogoSettings from "./LogoSettings";
import WarehouseSetting from "../inventory/warehouse/WarehouseSetting";
import ClaroSetting from "../claro/module/ClaroSetting";
import SurchargeSetting from "./SurchargeSetting";

const FIELDS = ["name", "tagline", "layawaymaxdays", "returndays", "nit", "phone", "email", "address", "city", "receiptfooter", "shopwhatsapp"];
// WhatsApp de la tienda (Fase 24): el servidor guarda solo los dígitos, con el indicativo del país
const whatsappDigits = (value) => value.replace(/[\s()+-]/g, "");
const EMPTY = Object.fromEntries(FIELDS.map((field) => [field, ""]));
const toForm = (data) => Object.fromEntries(FIELDS.map((field) => [field, data?.[field] ?? ""]));

/** Encabezado del comprobante, igual que lo arma el servidor (businessSettings.service.headerLines). */
const headerLines = (values) =>
  [
    values.name.trim(),
    values.tagline.trim(),
    values.nit.trim() && `NIT ${values.nit.trim()}`,
    [values.phone.trim() && `Tel. ${values.phone.trim()}`, values.email.trim()].filter(Boolean).join(" · "),
    [values.address.trim(), values.city.trim()].filter(Boolean).join(" · "),
  ].filter(Boolean);

const RULES = {
  name: { validate: (value) => !value.trim() || value.trim().length >= 2 || "Mínimo 2 letras." },
  phone: { validate: (value) => !value.trim() || /^\+?[\d\s()-]{7,20}$/.test(value.trim()) || "Teléfono no válido." },
  shopwhatsapp: {
    validate: (value) => !value.trim() || /^\d{10,15}$/.test(whatsappDigits(value.trim())) || "Escribe el número con el indicativo del país, por ejemplo 57 300 123 4567.",
  },
  email: { validate: (value) => !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "Correo no válido." },
};

/** Vista previa del encabezado y el pie del comprobante mientras se escribe. */
const ReceiptPreview = ({ values, logo }) => {
  const lines = headerLines(values);
  return (
    <div className="business-preview" aria-label="Vista previa del comprobante">
      <p className="business-preview__label">Así sale en el comprobante</p>
      <div className="business-preview__ticket">
        {/* Logo de la empresa (Fase 29), como sale en la tirilla */}
        {logo && <img className="business-preview__logo" src={logo} alt="" />}
        {lines.length > 0 ? (
          lines.map((line, index) => (
            <p key={line} className={index === 0 ? "business-preview__name" : "business-preview__line"}>
              {line}
            </p>
          ))
        ) : (
          <p className="business-preview__line">Sin datos del negocio: el comprobante empieza con la sucursal.</p>
        )}
        <p className="business-preview__branch">Sucursal donde se vendió · su dirección y teléfono</p>
        <p className="business-preview__dots" aria-hidden="true">
          ···
        </p>
        {values.receiptfooter.trim() && <p className="business-preview__line">{values.receiptfooter.trim()}</p>}
        <p className="business-preview__line">Documento de venta interno. No es factura electrónica.</p>
        <p className="business-preview__signature">{SIGNATURE}</p>
      </div>
    </div>
  );
};

/** Dirección pública de la tienda en línea (Fase 24), para copiarla y compartirla. */
const ShopAddress = () => {
  const toast = useToast();
  const url = `${window.location.origin}${window.location.pathname}#/tienda`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Dirección de NexStore copiada.");
    } catch {
      toast.error("No se pudo copiar: selecciónala y cópiala a mano.");
    }
  };
  return (
    <div className="shop-address">
      <p className="shop-address__label">Dirección de NexStore, tu tienda en línea (para compartir con los clientes)</p>
      <code className="shop-address__url">{url}</code>
      <div className="shop-address__actions">
        <Button variant="outline" icon="edit" onClick={copy}>
          Copiar
        </Button>
        <a className="btn btn--outline" href={url} target="_blank" rel="noopener noreferrer">
          Abrir NexStore
        </a>
      </div>
    </div>
  );
};

/**
 * Datos del negocio (Fase 15): los que salen en comprobantes, garantías, balance y Excel. Solo con
 * «Configurar el negocio»; un dato vacío usa el del servidor como respaldo.
 */
const BusinessSettings = () => {
  const toast = useToast();
  const brand = useBrand();
  const [state, setState] = useState({ loading: true, error: "", saved: null });
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ defaultValues: EMPTY });
  const values = watch();

  const load = useCallback(async () => {
    setState({ loading: true, error: "", saved: null });
    try {
      const data = unwrap(await api.get("/settings/business"));
      reset(toForm(data));
      setState({ loading: false, error: "", saved: data });
    } catch (error) {
      setState({ loading: false, error: getErrorMessage(error, "No se pudieron cargar los datos del negocio."), saved: null });
    }
  }, [reset]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = handleSubmit(async (form) => {
    setServerError("");
    try {
      // Los días máximos de un apartado (Fase 30) van como número; lo demás, texto
      const payload = Object.fromEntries(FIELDS.map((field) => [field, String(form[field] ?? "").trim()]));
      payload.layawaymaxdays = Number(payload.layawaymaxdays) || 90;
      // Devoluciones (Fase 46): 0 = solo el mismo día
      payload.returndays = Number(payload.returndays);
      const data = unwrap(await api.put("/settings/business", payload));
      reset(toForm(data));
      setState({ loading: false, error: "", saved: data });
      brand.setInfo({ name: data.name, tagline: data.tagline }); // el nombre y el eslogan en el encabezado y la pestaña
      toast.success("Datos del negocio guardados: ya salen en los documentos.");
    } catch (error) {
      setServerError(getErrorMessage(error, "No se pudieron guardar los datos del negocio."));
    }
  });

  if (state.loading) return <p className="settings-section__subtitle">Cargando los datos del negocio…</p>;
  if (state.error) {
    return (
      <StateMessage tone="error" icon="alert" title="No pudimos cargar los datos del negocio" text={state.error}>
        <Button variant="outline" icon="refresh" onClick={load}>
          Reintentar
        </Button>
      </StateMessage>
    );
  }

  return (
    <div className="business-settings">
      <LogoSettings businessName={values.name} tagline={values.tagline} />
      <FormLayout onSubmit={submit} error={serverError}>
        <div className="business-settings__grid">
          <Field label="Nombre del negocio" maxLength={120} placeholder="Ej: Celulares Rovira" error={errors.name?.message} {...register("name", RULES.name)} />
          <Field
            label="Eslogan (opcional)"
            maxLength={80}
            placeholder="Ej: La mejor opción en tecnología"
            hint="Va debajo del nombre. Con eslogan el nombre se ve como letrero; sin él, con el estilo de NexSuite."
            error={errors.tagline?.message}
            {...register("tagline")}
          />
          <Field label="NIT" maxLength={30} placeholder="Ej: 900123456-7" error={errors.nit?.message} {...register("nit")} />
          <Field label="Teléfono" inputMode="tel" maxLength={20} placeholder="Ej: 300 123 4567" error={errors.phone?.message} {...register("phone", RULES.phone)} />
          <Field label="Correo" type="email" maxLength={120} placeholder="Ej: ventas@minegocio.com" error={errors.email?.message} {...register("email", RULES.email)} />
          <Field label="Dirección" maxLength={160} placeholder="Ej: Calle 5 # 4-20" error={errors.address?.message} {...register("address")} />
          <Field label="Ciudad" maxLength={80} placeholder="Ej: Rovira, Tolima" error={errors.city?.message} {...register("city")} />
        </div>
        <Field
          label="Pie del comprobante"
          multiline
          maxLength={255}
          placeholder="Ej: Gracias por su compra."
          hint="Sale al final de la tirilla y la carta."
          error={errors.receiptfooter?.message}
          {...register("receiptfooter")}
        />
        <Field
          label="WhatsApp de la tienda"
          inputMode="tel"
          maxLength={20}
          placeholder="Ej: 57 300 123 4567"
          hint="Aquí llegan los pedidos y preguntas de la tienda en línea. Pon el número del chatbot para que los atienda el asistente. Con el indicativo del país (57 en Colombia). Vacío: la tienda no deja pedir por WhatsApp."
          error={errors.shopwhatsapp?.message}
          {...register("shopwhatsapp", RULES.shopwhatsapp)}
        />
        <Field
          label="Días máximos de un apartado"
          type="number"
          inputMode="numeric"
          min={7}
          max={365}
          hint="Un apartado puede durar hasta estos días (30 por defecto al apartar). Entre 7 y 365."
          error={errors.layawaymaxdays?.message}
          {...register("layawaymaxdays", {
            validate: (value) => (Number(value) >= 7 && Number(value) <= 365 && Number.isInteger(Number(value))) || "Escribe un número entero de 7 a 365.",
          })}
        />
        <Field
          label="Días para devolver una venta"
          type="number"
          inputMode="numeric"
          min={0}
          max={365}
          hint="Desde el día de la venta. Pasado el plazo, solo devuelve quien tenga «Devolver fuera de plazo». Entre 0 y 365."
          error={errors.returndays?.message}
          {...register("returndays", {
            validate: (value) => (String(value).trim() !== "" && Number(value) >= 0 && Number(value) <= 365 && Number.isInteger(Number(value))) || "Escribe un número entero de 0 a 365.",
          })}
        />
        <ShopAddress />
        <ReceiptPreview values={values} logo={brand.hasLogo ? brand.logoUrl : null} />
        <p className="settings-section__subtitle">
          Salen en la tirilla y la carta de venta, el documento de garantía, el balance y los Excel. Un dato vacío usa el del servidor.
          {state.saved?.editor && ` Último cambio: ${state.saved.editor.name} · ${formatDateTime(state.saved.updatedat)}`}
        </p>
        <FormActions>
          <Button variant="outline" disabled={!isDirty || isSubmitting} onClick={() => reset(toForm(state.saved))}>
            Descartar cambios
          </Button>
          <Button type="submit" icon="check" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? "Guardando…" : "Guardar datos del negocio"}
          </Button>
        </FormActions>
      </FormLayout>
      {/* 2026-12-11: el recargo de la financiera aparte o dentro del precio; se guarda al tocarlo */}
      <SurchargeSetting enabled={state.saved?.showsurcharge} onSaved={(data) => setState((current) => ({ ...current, saved: { ...current.saved, showsurcharge: data.showsurcharge } }))} />
      {/* Bodega (Fase 47): opcional, se guarda al tocar el interruptor (no con el formulario) */}
      <WarehouseSetting />
      <ClaroSetting />
    </div>
  );
};

export default BusinessSettings;
