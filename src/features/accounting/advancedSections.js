import ChartOfAccounts from "./sections/ChartOfAccounts";
import ThirdParties from "./sections/ThirdParties";
import Parameters from "./sections/Parameters";
import Policies from "./sections/Policies";
import Periods from "./sections/Periods";
import Taxes from "./sections/Taxes";
import CostCenters from "./sections/CostCenters";
import Settings from "./sections/Settings";

/**
 * Lo técnico de la contabilidad (solo con «Configurar la contabilidad»). Se entra desde el centro de ajustes
 * (/contabilidad/avanzado); cada una vive en /contabilidad/<key>.
 */
export const ADVANCED = [
  { key: "ajustes", label: "Estado y modo", icon: "monitor", Component: Settings, description: "Si está encendida, desde cuándo, la apertura y los asientos que fallaron." },
  { key: "parametros", label: "Cuentas del sistema", icon: "key", Component: Parameters, description: "Qué cuenta del PUC usa NexSuite para ventas, caja, inventario y lo demás." },
  { key: "plan-de-cuentas", label: "Plan de cuentas", icon: "box", Component: ChartOfAccounts, description: "El PUC del Decreto 2650 con sus auxiliares, clases y grupos." },
  { key: "terceros", label: "Terceros", icon: "users", Component: ThirdParties, description: "Clientes, proveedores y vendedores ligados por su identificación." },
  { key: "decisiones", label: "Reglas", icon: "check", Component: Policies, description: "Las reglas con las que el sistema arma cada asiento, con su vigencia." },
  { key: "periodos", label: "Periodos", icon: "lock", Component: Periods, description: "Meses abiertos y cerrados. Un mes cerrado ya no recibe asientos." },
  { key: "centros", label: "Centros de costo", icon: "store", Component: CostCenters, description: "Uno por sucursal y «Administración» para lo general." },
  { key: "impuestos", label: "Impuestos y UVT", icon: "wallet", Component: Taxes, description: "Tarifas, retenciones y UVT. Hoy no se usan: el negocio no cobra IVA." },
];
