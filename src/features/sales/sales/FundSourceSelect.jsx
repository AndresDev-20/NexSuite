import { forwardRef } from "react";
import Select from "../../../components/forms/Select/Select";
import { usePaymentMethods } from "./paymentMethods";

export const GENERAL_CASH = { value: "caja_general", label: "Caja general (efectivo del administrador)" };

/**
 * «¿De dónde salió la plata?» (Fase 67, B.1): la caja general y los bancos o billeteras configurados en
 * Configuración → Medios de pago (Transferencia, Nequi, Daviplata, Bancolombia…). withGeneral = false: solo cuentas
 * (para una transferencia o la tarjeta del negocio). Compatible con register().
 */
const FundSourceSelect = forwardRef(function FundSourceSelect({ withGeneral = true, label = "¿De dónde salió la plata?", placeholder = "Elige de dónde salió", ...props }, ref) {
  const { accountMethods } = usePaymentMethods();
  const options = withGeneral ? [GENERAL_CASH, ...accountMethods] : accountMethods;
  return <Select ref={ref} label={label} placeholder={placeholder} options={options} {...props} />;
});

export default FundSourceSelect;

/** El nombre de donde salió la plata («Caja general», «Bancolombia»…); pide los medios si hace falta. */
export const PaidFromName = ({ code }) => {
  const { labelOf } = usePaymentMethods();
  return code === GENERAL_CASH.value ? "Caja general" : labelOf(code);
};
