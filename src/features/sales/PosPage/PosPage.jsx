import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../../../api/client";
import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Field from "../../../components/forms/Field/Field";
import Select from "../../../components/forms/Select/Select";
import StateMessage from "../../../components/feadback/StateMessage/StateMessage";
import useToast from "../../../components/feadback/Toast/useToast";
import usePermissions from "../../auth/usePermissions";
import OtherBranchesStock from "../sales/OtherBranchesStock";
import useActiveBranch from "../../branches/useActiveBranch";
import { normalizeProduct } from "../../inventory/products/useProducts";
import useCustomers from "../customers/useCustomers";
import NewCustomerButton from "../customers/NewCustomerButton";
import { emptyPlan, planPayload, planProblems } from "../sales/InstallmentsEditor";
import { CreditPanel, buildPayments, creditAccess, downProblems, emptyDown } from "../sales/downPayment";
import useOpenRegisters, { pickSession, rememberedSession, rememberSession, sessionOptions } from "../sales/useOpenRegisters";
import { useReservedQuantities } from "../../saleOrders/useSaleOrders";
import useSales, { newSaleKey } from "../sales/useSales";
import { FinancierRow, isMultiFinance, MultiFinanceSummary, multiFinanceOf, multiFinancePayload, multiFinanceProblems } from "../sales/MultiFinance";
import { isFinancedMethod, paymentLabel, takesSurcharge, usePaymentMethods } from "../sales/paymentMethods";
import MethodPicker from "../sales/MethodPicker";
import { unwrap } from "../../../utils/apiResponse";
import getErrorMessage from "../../../utils/getErrorMessage";
import { formatCurrency } from "../../../utils/money";
import normalizeText from "../../../utils/normalizeText";
import { sanitizeDecimal } from "../../../utils/validators";
import SaleDoneModal from "./SaleDoneModal";
import ChatRequestBanner from "../../chats/ChatRequestBanner";
import { linesFromRequest, useChatRequestHandoff } from "../../chats/chatRequestHandoff";
import UnitPickerModal from "./UnitPickerModal";
import { ImeiMatches, exactUnit, unitForCart, useImeiMatches } from "../sales/imeiSearch";
import LayawayCreateModal from "../layaways/LayawayCreateModal";
import LayawayDetailModal from "../layaways/LayawayDetailModal";
import { GiftLines, LoyaltyNotice, OfferBadge, OffersSummary, RaffleNotice } from "../offers/cartOffers";
import { giftLinesOf, useCartOffers } from "../offers/cartOffersLogic";
import { IMEI_NEEDS_CUSTOMER, countPhones } from "../sales/imeiCustomer";
import { FinancePanel, PaymentAmountField, RealSurchargeNote, SurchargeTotals, financeInstallmentsPayload, financeInstallmentsProblems, financeRulesProblems, financePayments, overProblem, realSurchargeOf } from "../sales/surcharge";
import ClaroSearch from "../../claro/pos/ClaroSearch";
import ClaroCartLines from "../../claro/pos/ClaroCartLines";
import ClaroSoon from "../../claro/pos/ClaroSoon";
import ClaroSellButton from "../../claro/pos/ClaroSellButton";
import { useClaroEnabled, useClaroSalesEnabled } from "../../claro/module/claroModule";
import { claroPayload, claroProblems, claroTotalCents, unitLine } from "../../claro/pos/claroCart";
import { claroApi } from "../../claro/claroApi";
import "../../../styles/listPage.css";
import "./pos.css";
import useProgressiveList from "../../../hooks/useProgressiveList";
import ResultsCount from "../../../components/ui/ResultsCount/ResultsCount";
import ClaroMark from "../../claro/ClaroMark";
import CourtesyPicker from "./CourtesyPicker";

// Pesos con 2 decimales exactos: se calcula en centavos
const cents = (value) => Math.round(Number(value || 0) * 100);
const pesos = (value) => value / 100;

const emptyPayment = (method = "efectivo", amount = "") => ({ key: newSaleKey(), method, amount, received: "", reference: "" });

/** Una línea del carrito: con serial, la cantidad son los IMEI elegidos. */
const lineQuantity = (line) => (line.hasSerial ? line.units.length : Number(line.quantity) || 0);
const lineGross = (line) => cents(line.price) * lineQuantity(line);

// 2026-12-14: garantía con el cliente. Con serial, la más común de sus equipos en inventario; sin serial, la del producto
const productWarranty = (product) => Number((product.hasSerial ? product.unitWarrantyMonths : null) ?? product.warrantyMonths ?? 0);
const monthsText = (months) => (months > 0 ? `${months} ${months === 1 ? "mes" : "meses"}` : "sin garantía");

/** La garantía de la línea: la de los IMEI elegidos (pueden traer plazos distintos) o la del producto. */
const LineWarranty = ({ line }) => {
  const picked = line.hasSerial ? line.units.filter((unit) => unit.warrantymonths != null).map((unit) => Number(unit.warrantymonths)) : [];
  const months = [...new Set(picked.length ? picked : [Number(line.warrantyMonths ?? 0)])].sort((a, b) => b - a);
  const none = months.every((value) => value === 0);
  return (
    <p className={`pos__line-warranty ${none ? "pos__line-warranty--none" : ""}`.trim()}>
      <Icon name="shield" />
      {none ? "Sin garantía" : `Garantía: ${months.map(monthsText).join(" / ")}${months.length > 1 ? " (según el IMEI)" : ""} desde hoy`}
    </p>
  );
};

const PosPage = () => {
  const { can } = usePermissions();
  const toast = useToast();
  // Caja compartida: se vende en cualquier caja abierta de la sucursal y se elige el vendedor
  const { sessions, sellers, me, loading: sessionLoading, error: sessionError, getRegisters } = useOpenRegisters();
  // C8 Claro: las Cajas Claro abiertas, aparte (lo de Claro se cobra allí, en su propia venta)
  const { sessions: claroSessions, sellers: claroSellers, getRegisters: getClaroRegisters } = useOpenRegisters();
  const { activeBranchId } = useActiveBranch();
  const { customers, getAllCustomers } = useCustomers();
  const { createSale } = useSales();

  const canDiscount = can("sales.discount");
  // Fase 84: obsequio a mano (vidrio, silicona…): en $0 y la factura lo muestra con su precio normal
  const canGift = can("sales.gift");
  // Fase 48: «Ganancia / Pierdes» por línea solo con «Ver ganancias»; el precio de compra, con «Ver precio de costo»
  const showProfit = can("profits.read");
  const canReadCustomers = can("customers.read");
  // Inventarios Claro · C3 (Fase 68): lo de Claro va en la misma venta, aparte del inventario normal
  // Fase 68: solo con el módulo Claro prendido (Configuración → Datos del negocio)
  const claroEnabled = useClaroEnabled();
  // «Acceso para vender» (Claro → Ajustes): cerrado, al tocar Claro sale el aviso «Muy pronto»
  const claroSalesOpen = useClaroSalesEnabled() === true;
  const canClaro = can("claro.sell") && claroEnabled === true;

  const [products, setProducts] = useState({ items: [], loading: true, error: "" });
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState([]);
  const [claroLines, setClaroLines] = useState([]);
  // Fase 86: obsequios a mano (vidrio, forro…): se eligen desde el producto que se vende y van debajo en $0
  const [courtesies, setCourtesies] = useState([]); // { productId, parentId, name, sku, price, cost, quantity, available }
  const [giftFor, setGiftFor] = useState(null); // línea para la que se elige el obsequio
  // Modo Claro: el mismo buscador busca equipos, SIM y kits de Claro (y deja agregar líneas y recargas)
  // Desde Pedido a caja («Venta por Claro» con el acceso activo) llega con la venta Claro abierta
  const location = useLocation();
  const [claroMode, setClaroMode] = useState(() => Boolean(location.state?.claro));
  // Mientras se activa la venta Claro, el botón muestra el aviso «Muy pronto» (5 segundos)
  const [claroSoon, setClaroSoon] = useState(0);
  const claroResults = useRef([]);
  const [picking, setPicking] = useState(null); // línea con serial a la que se le eligen IMEI
  const [customerId, setCustomerId] = useState("");
  // Fase 16.7: la solicitud de apartado del chat llega a llenar el carrito y el cliente; se aparta con «Apartar»
  const handoff = useChatRequestHandoff();
  const [handoffNotes, setHandoffNotes] = useState([]);
  const handoffApplied = useRef(null);
  const [discount, setDiscount] = useState("");
  const [increase, setIncrease] = useState(""); // Fase 90: aumento a toda la venta
  const [payments, setPayments] = useState([emptyPayment()]);
  const [multiPercent, setMultiPercent] = useState(""); // Fase 87.6: % de la venta con varias financieras ("" = sale solo)
  const [notes, setNotes] = useState("");
  // Cuotas de lo fiado (Fase 19); vacío = una sola al plazo del cliente
  // Hasta cuándo se fía: una fecha o en cuotas (Fase 19)
  const [plan, setPlan] = useState(emptyPlan);
  // Cuota inicial al fiar (19.3): lo que paga hoy
  const [down, setDown] = useState(emptyDown);
  const [saleKey, setSaleKey] = useState(newSaleKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null); // venta registrada
  // Apartados (Fase 30): apartar el carrito para un cliente y ver el apartado recién creado
  const [layawayOpen, setLayawayOpen] = useState(false);
  // Ofertas (Fase 31): el regalo elegido de cada oferta ({ [idoffer]: { productId | null, units } })
  const [giftChoices, setGiftChoices] = useState({});
  const [createdLayaway, setCreatedLayaway] = useState(null);
  const searchRef = useRef(null);

  const [chosenSession, setChosenSession] = useState(null);
  const [chosenClaroSession, setChosenClaroSession] = useState(null);
  const [chosenSeller, setChosenSeller] = useState("");

  const refreshRegisters = useCallback(() => getRegisters({ idbranch: activeBranchId }), [getRegisters, activeBranchId]);
  useEffect(() => {
    refreshRegisters();
  }, [refreshRegisters]);
  const refreshClaroRegisters = useCallback(() => (canClaro ? getClaroRegisters({ idbranch: activeBranchId, claro: true }) : undefined), [canClaro, getClaroRegisters, activeBranchId]);
  useEffect(() => {
    refreshClaroRegisters();
  }, [refreshClaroRegisters]);

  // La caja elegida; si no, la recordada en el equipo, el turno propio o la única abierta
  const normalSession = sessions.find((item) => item.id === chosenSession) ?? pickSession(sessions, me);
  // Fase 88 (2026-12-20): con varias Cajas Claro abiertas, la de la misma sede que la caja de la tienda (es el mismo cajón)
  // (antes, con varias abiertas y ninguna a tu nombre, no elegía ninguna y decía «No hay Caja Claro abierta»)
  const sameDrawer = normalSession ? claroSessions.filter((item) => item.branchId === normalSession.branchId) : [];
  const claroSession =
    claroSessions.find((item) => item.id === chosenClaroSession) ??
    claroSessions.find((item) => item.id === rememberedSession(true)) ??
    (sameDrawer.length === 1 ? sameDrawer[0] : null) ??
    pickSession(claroSessions, me, true);
  // En modo Claro se cobra en la Caja Claro (puede no haber ninguna abierta: se avisa y no deja cobrar)
  const session = claroMode ? claroSession : normalSession;
  const branchSellers = useMemo(() => (session ? (claroMode ? claroSellers : sellers)[session.branchId] ?? [] : []), [session, sellers, claroSellers, claroMode]);
  // El vendedor elegido; por defecto quien inició sesión (si puede vender en esa sucursal)
  const sellerId = branchSellers.some((seller) => String(seller.id) === chosenSeller)
    ? chosenSeller
    : branchSellers.some((seller) => seller.id === me)
      ? String(me)
      : "";

  useEffect(() => {
    if (canReadCustomers) getAllCustomers();
  }, [canReadCustomers, getAllCustomers]);

  // Productos de la sucursal del turno, con su cantidad allí (los de otras sucursales no se venden aquí)
  const branchId = normalSession?.branchId;
  // Lo de Claro se busca en la sucursal de la Caja Claro (si no hay, en la de la caja normal)
  const claroBranchId = claroSession?.branchId ?? branchId;
  const loadProducts = useCallback(async () => {
    if (!branchId) return;
    try {
      const data = unwrap(await api.get("/products", { params: { idbranch: branchId, isactive: "true" } }));
      setProducts({ items: (data ?? []).map(normalizeProduct), loading: false, error: "" });
    } catch (err) {
      setProducts({ items: [], loading: false, error: getErrorMessage(err, "No se pudieron cargar los productos.") });
    }
  }, [branchId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Lo apartado en pedidos a caja (Fase 18) no se vende aquí: se resta de lo disponible
  const { reserved, reloadReserved } = useReservedQuantities(branchId);
  const freeOf = (product) => Math.max((product.branchQuantity ?? 0) - (reserved[product.id] ?? 0), 0);
  // Lo disponible aquí de un producto (undefined si no está en esta sucursal): para «En otras sucursales»
  const localStock = useCallback(
    (productId) => {
      const product = products.items.find((item) => item.id === productId);
      return product ? Math.max((product.branchQuantity ?? 0) - (reserved[product.id] ?? 0), 0) : undefined;
    },
    [products.items, reserved]
  );

  /* ---------- Buscar y agregar ---------- */
  const results = useMemo(() => {
    const term = normalizeText(query.trim());
    if (!term) return [];
    return products.items
      .filter((product) => normalizeText(`${product.name} ${product.sku} ${product.barcode}`).includes(term));
  }, [products.items, query]);
  // Todos los resultados (antes solo 8), con scroll: se pintan por tandas al bajar
  const { visible: shownResults, onScroll: onResultsScroll, delayOf } = useProgressiveList(results, query);
  // IMEI mientras se escribe (completo o una parte): las unidades disponibles de la sucursal
  const { matches: imeiMatches, searching: imeiSearching } = useImeiMatches(branchId, query);

  const inCart = (productId) => lines.find((line) => line.productId === productId);

  const addProduct = (product, units = null) => {
    setError("");
    const existing = inCart(product.id);
    if (product.hasSerial) {
      const line = existing ?? { productId: product.id, name: product.name, sku: product.sku, price: product.salePrice, cost: product.costPrice, hasSerial: true, available: freeOf(product), units: [], discount: "", warrantyMonths: productWarranty(product) };
      if (units) {
        const merged = [...line.units, ...units.filter((unit) => !line.units.some((current) => current.id === unit.id))];
        setLines((current) => (existing ? current.map((item) => (item.productId === product.id ? { ...item, units: merged } : item)) : [...current, { ...line, units: merged }]));
      } else {
        if (!existing) setLines((current) => [...current, line]);
        setPicking(line);
      }
    } else if (existing) {
      updateLine(product.id, { quantity: String(Math.min(Number(existing.quantity || 0) + 1, existing.available)) });
    } else {
      setLines((current) => [
        ...current,
        { productId: product.id, name: product.name, sku: product.sku, price: product.salePrice, cost: product.costPrice, hasSerial: false, available: freeOf(product), quantity: "1", units: [], discount: "", warrantyMonths: productWarranty(product) },
      ]);
    }
    setQuery("");
    searchRef.current?.focus();
  };

  /** Enter en el buscador: código de barras o SKU exacto, o un IMEI escaneado. */
  const handleSearchKey = async (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    if (claroMode) return claroEnter(text);
    const exact = products.items.find((product) => [product.barcode, product.sku].some((code) => code && code.toUpperCase() === text.toUpperCase()));
    if (exact) return addProduct(exact);
    if (results.length === 1) return addProduct(results[0]);
    // El IMEI ya encontrado mientras escribía (exacto, o el único que coincide)
    const typed = exactUnit(imeiMatches, text) ?? (imeiMatches.length === 1 ? imeiMatches[0] : null);
    const typedProduct = typed && products.items.find((item) => item.id === typed.idproduct);
    if (typedProduct) return addProduct(typedProduct, [unitForCart(typed)]);

    // ¿Un IMEI? Se busca la unidad disponible en la sucursal y se agrega con su producto
    try {
      const units = unwrap(await api.get("/product-units", { params: { search: text.replace(/\s+/g, ""), idbranch: branchId, status: "disponible" } })) ?? [];
      const unit = units.find((candidate) => !candidate.reserved && (candidate.serial === text.replace(/\s+/g, "").toUpperCase() || candidate.imei2 === text.replace(/\s+/g, "")));
      const product = unit && products.items.find((item) => item.id === unit.idproduct);
      if (product) return addProduct(product, [unitForCart(unit)]);
    } catch {
      // Sin permiso de consultar unidades: se queda la búsqueda por nombre
    }
    // Fase 68 · C3: ¿un IMEI o ICCID de Claro? Entra como línea Claro
    const code = text.replace(/\s+/g, "");
    if (canClaro && /^\d{14,22}$/.test(code)) {
      if (claroInCart(code)) {
        setError(`${code} ya está en la venta.`);
        return;
      }
      try {
        await claroApi.lookup(code, claroBranchId);
        // C8: lo de Claro es una venta aparte, en la Caja Claro
        if (!claroSalesOpen) setClaroSoon(Date.now());
        else setError(`${code} es de Claro: toca «Claro» para venderlo aparte, en la Caja Claro.`);
        return;
      } catch (err) {
        if (err?.response?.status !== 404) {
          setError(getErrorMessage(err, `No se pudo agregar "${text}".`));
          return;
        }
      }
    }
    setError(`No se encontró "${text}" en esta sucursal.`);
  };

  /* ---------- Claro (Fase 68 · C3) ---------- */
  /** Enter en modo Claro: un IMEI o ICCID completo se busca directo; si no, entra la única unidad que coincide. */
  const claroEnter = async (text) => {
    const code = text.replace(/\s+/g, "");
    if (/^\d{14,22}$/.test(code)) {
      if (claroInCart(code)) return setError(`${code} ya está en la venta.`);
      try {
        const unit = await claroApi.lookup(code, claroBranchId);
        addClaroLine(unitLine(unit));
        setQuery("");
      } catch (err) {
        setError(getErrorMessage(err, `No se pudo agregar "${text}".`));
      }
      return undefined;
    }
    const free = claroResults.current.filter((unit) => !claroUnitInCart(unit));
    if (free.length === 1) return addClaroUnit(free[0]);
    return setError(free.length > 1 ? "Hay varias unidades: toca la que vas a vender." : `No hay nada de Claro disponible con "${text}".`);
  };
  const claroUnitInCart = (unit) => claroLines.some((line) => line.unit?.id === unit.id);
  const addClaroUnit = (unit) => {
    addClaroLine(unitLine(unit));
    setQuery("");
    searchRef.current?.focus();
  };
  /**
   * C8: la venta normal y la venta Claro van aparte. Al cambiar de modo, la venta en curso queda en espera y vuelve la
   * otra (o una nueva). El cliente pasa a la otra venta si esa no tenía.
   */
  const [parked, setParked] = useState(null);
  const toggleClaro = () => {
    if (!claroSalesOpen) {
      setClaroSoon(Date.now());
      return;
    }
    setParked({ lines, claroLines, customerId, discount, increase, payments, notes, plan, down, giftChoices, saleKey });
    setLines(parked?.lines ?? []);
    setClaroLines(parked?.claroLines ?? []);
    setCustomerId(parked?.customerId || customerId);
    setDiscount(parked?.discount ?? "");
    setIncrease(parked?.increase ?? "");
    setPayments(parked?.payments ?? [emptyPayment()]);
    setNotes(parked?.notes ?? "");
    setPlan(parked?.plan ?? emptyPlan());
    setDown(parked?.down ?? emptyDown());
    setGiftChoices(parked?.giftChoices ?? {});
    setSaleKey(parked?.saleKey ?? newSaleKey());
    setClaroMode((on) => !on);
    setQuery("");
    setError("");
    claroResults.current = [];
    searchRef.current?.focus();
  };
  const claroInCart = (code) => claroLines.some((line) => line.unit && [line.unit.imei, line.unit.imei2, line.unit.iccid].includes(code));
  const addClaroLine = (line) => {
    setError("");
    setClaroLines((current) => (line.unit && current.some((item) => item.unit?.id === line.unit.id) ? current : [...current, line]));
  };
  const updateClaroLine = (key, changes) => setClaroLines((current) => current.map((line) => (line.key === key ? { ...line, ...changes } : line)));
  const removeClaroLine = (key) => {
    setLeaving((current) => [...current, key]);
    setTimeout(() => {
      setClaroLines((current) => current.filter((line) => line.key !== key));
      setLeaving((current) => current.filter((id) => id !== key));
    }, 200);
  };

  const updateLine = (productId, changes) =>
    setLines((current) => current.map((line) => (line.productId === productId ? { ...line, ...changes } : line)));
  const [leaving, setLeaving] = useState([]); // productos que salen del carrito con su animación
  const removeLine = (productId) => {
    setLeaving((current) => [...current, productId]);
    setTimeout(() => {
      setLines((current) => current.filter((line) => line.productId !== productId));
      // Fase 86: sus obsequios salen con él
      setCourtesies((current) => current.filter((gift) => gift.parentId !== productId));
      setLeaving((current) => current.filter((id) => id !== productId));
    }, 200);
  };

  /* ---------- Ofertas (Fase 31): las calcula el servidor con lo que se compra ---------- */
  // Fase 86: los obsequios a mano van aparte (courtesies) y no cuentan para las ofertas
  const boughtItems = useMemo(() => lines.map((line) => ({ idproduct: line.productId, quantity: lineQuantity(line), discount: line.discount })), [lines]);
  // Fase 78: con el cliente elegido salen sus premios por compras
  const { offers, ready: offersReady } = useCartOffers(branchId, boughtItems, customerId, discount);
  const offerOf = (line) => offers.lines.get(line.productId) ?? null;
  const lineNet = (line) => Math.max(lineGross(line) - cents(line.discount) - (offerOf(line)?.discount ?? 0), 0);
  // Libres de un producto para el regalo: lo disponible menos lo que ya va comprado en el carrito
  const freeOfId = (idproduct) => {
    const product = products.items.find((item) => item.id === idproduct);
    const inCartQuantity = lines.filter((line) => line.productId === idproduct).reduce((sum, line) => sum + lineQuantity(line), 0);
    return product ? Math.max(freeOf(product) - inCartQuantity, 0) : 0;
  };
  const gifts = giftLinesOf(offers.gifts, giftChoices, freeOfId);

  /* ---------- Obsequios a mano (Fase 86) ---------- */
  // Los que se pueden regalar: sin IMEI y con existencias libres (lo que ya se vende no cuenta)
  const courtesyOptions = useMemo(
    () =>
      giftFor
        ? products.items
            .filter((product) => !product.hasSerial)
            .map((product) => ({ ...product, free: freeOfId(product.id) - (courtesies.find((gift) => gift.productId === product.id)?.quantity ?? 0) }))
            .filter((product) => product.free > 0)
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [giftFor, products.items, lines, courtesies]
  );
  const addCourtesy = (product) => {
    const parentId = giftFor.productId;
    setCourtesies((current) =>
      current.some((gift) => gift.productId === product.id)
        ? current.map((gift) => (gift.productId === product.id ? { ...gift, quantity: gift.quantity + 1 } : gift))
        : [...current, { productId: product.id, parentId, name: product.name, sku: product.sku, price: product.salePrice, cost: product.costPrice, quantity: 1 }]
    );
    setGiftFor(null);
  };
  const changeCourtesy = (productId, quantity) =>
    setCourtesies((current) => (quantity <= 0 ? current.filter((gift) => gift.productId !== productId) : current.map((gift) => (gift.productId === productId ? { ...gift, quantity } : gift))));

  /* ---------- Totales ---------- */
  // Fase 86: los obsequios suman al subtotal con su precio y salen completos en descuentos (quedan en $0)
  const courtesyValue = courtesies.reduce((sum, gift) => sum + cents(gift.price) * gift.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + lineGross(line), 0) + courtesyValue;
  const lineDiscounts = lines.reduce((sum, line) => sum + Math.min(cents(line.discount), lineGross(line)), 0) + courtesyValue;
  // Lo de Claro se suma aparte: no lleva descuentos ni ofertas
  const claroTotal = claroTotalCents(claroLines);
  // Fase 90: el aumento sube el precio de los productos de la tienda (a lo de Claro no se le aplica)
  const priced = lines.some((line) => lineNet(line) > 0);
  const increaseTotal = canDiscount && priced ? cents(increase) : 0;
  const total = Math.max(subtotal - lineDiscounts - offers.savings - cents(discount), 0) + increaseTotal + claroTotal;
  const cartEmpty = lines.length === 0 && claroLines.length === 0;
  // Con un solo pago, su valor es el total (se calcula al mostrar, no se guarda aparte); si es fiado,
  // la cuota inicial va primero y lo fiado es el resto
  const singlePayment = payments.length === 1;
  const { effectivePayments: built, creditOnly } = buildPayments({ payments, total, down });
  // Fase 54.3: un solo pago por financiera (crédito): % de recargo sobre el precio y cuota inicial (entra a la caja);
  // la financiera paga el resto. La venta queda en el precio: el recargo va aparte y no es ganancia
  const finance = singlePayment && isFinancedMethod(payments[0].method) ? financePayments(payments[0], total, down) : null;
  // Fase 54.2: con un solo pago de otro medio con recargo se escribe el valor real
  const effectivePayments = finance ? finance.payments : singlePayment && takesSurcharge(payments[0].method) && payments[0].custom ? [{ ...built[0], amount: payments[0].amount }] : built;
  // Fase 87.5: con varios medios y alguna financiera, cada una con su parte, plazo, % y cobro de la tienda
  // Fase 87.6: un solo % para la venta, sobre todo el precio; en cada financiera se escribe el cupo que usa
  // Una sola financiera con cuota inicial también lleva dos pagos: esa es «finance», no «varias financieras»
  const multi = !finance && isMultiFinance(effectivePayments) ? multiFinanceOf(effectivePayments, total, multiPercent) : null;
  const paid = effectivePayments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  // Fase 54.2: lo que pase del precio con una financiera es su recargo (hasta su %): aparte, no entra a la ganancia
  // Fase 86: el cobro de la tienda (venta por financiera) suma a la venta; el tope del recargo sigue sobre el precio
  const storeFee = finance ? finance.storeFee : multi ? multi.storeFee : 0;
  const saleTotal = total + storeFee;
  const surchargeInfo = multi ? { surcharge: 0, over: 0, percent: 0, cap: 0, names: "" } : realSurchargeOf(effectivePayments, saleTotal, finance ? finance.percent : null, total);
  const surchargeTotal = multi ? multi.surcharge : surchargeInfo.surcharge;
  const pending = saleTotal + surchargeTotal - paid;

  const customer = customers.find((item) => String(item.id) === customerId) ?? null;
  // Con cupo, o sin cupo con «Fiar sin cupo» (19.3)
  const { canCredit, overLimit, problem: creditProblem } = creditAccess(customer, can("sales.credit-override"));
  // Fase 40: los medios configurados (Efectivo, los activos y Crédito)
  const { saleMethods } = usePaymentMethods();
  // Fase 87.4: una venta Claro también se cobra con las financieras (su recargo, cobro y comisión quedan en Claro)
  const methods = saleMethods.filter((method) => method.value !== "credito" || canCredit);

  const updatePayment = (key, changes) => setPayments((current) => current.map((payment) => (payment.key === key ? { ...payment, ...changes } : payment)));
  // Al pasar de uno a varios medios, el primero conserva el total para que se reparta a mano
  const addPayment = () => setPayments([...effectivePayments.map((payment) => (singlePayment ? { ...payment, custom: undefined } : payment)), emptyPayment("transferencia", pending > 0 ? String(pesos(pending)) : "")]);
  const removePayment = (key) => setPayments((current) => current.filter((payment) => payment.key !== key));

  const cashPayment = effectivePayments.find((payment) => payment.method === "efectivo");
  const change = cashPayment && cashPayment.received ? cents(cashPayment.received) - cents(cashPayment.amount) : 0;
  // Lo fiado y sus cuotas (solo cuentan si hay una parte a crédito)
  const credit = effectivePayments.filter((payment) => payment.method === "credito").reduce((sum, payment) => sum + cents(payment.amount), 0);

  /* ---------- Revisión antes de cobrar (el servidor vuelve a revisar todo) ---------- */
  // Celulares (2026-11-24): con un IMEI en la venta (también un regalo de oferta), el cliente es obligatorio
  const phones = countPhones([...lines.flatMap((line) => line.units), ...Object.values(giftChoices).flatMap((choice) => choice?.units ?? [])]);
  const claroNeedsCustomer = claroLines.some((line) => line.concept !== "recarga");
  const needsCustomer = (phones > 0 || claroNeedsCustomer) && !customer;

  const parkedCount = parked ? parked.lines.length + parked.claroLines.length : 0;
  const problems = [];
  if (!session) problems.push(claroSessions.length > 0 ? "Elige la Caja Claro en la que vas a cobrar." : "No hay Caja Claro abierta: abre su turno en Claro → Caja para cobrar lo de Claro.");
  if (cartEmpty) problems.push("Agrega al menos un producto.");
  if (phones > 0 && !customer) problems.push(IMEI_NEEDS_CUSTOMER);
  problems.push(...claroProblems(claroLines, { customer, canDiscount }));
  lines.forEach((line) => {
    const quantity = lineQuantity(line);
    if (quantity < 1) problems.push(`${line.name}: ${line.hasSerial ? "elige los IMEI" : "escribe la cantidad"}.`);
    else if (!line.hasSerial && quantity > line.available) problems.push(`${line.name}: solo hay ${line.available}.`);
    if (cents(line.discount) > lineGross(line) - (offerOf(line)?.discount ?? 0)) problems.push(`${line.name}: el descuento supera lo que queda después de la oferta.`);
  });
  if (!offersReady) problems.push("Calculando las ofertas… un momento.");
  for (const gift of courtesies) if (gift.quantity > freeOfId(gift.productId)) problems.push(`Obsequio ${gift.name}: solo hay ${freeOfId(gift.productId)}.`);
  problems.push(...gifts.problems);
  if (total > 0 && pending !== 0) problems.push(pending > 0 ? `Faltan ${formatCurrency(pesos(pending))} por pagar.` : overProblem(surchargeInfo));
  if (payments.some((payment) => payment.method === "credito") && !canCredit) problems.push("Para fiar elige un cliente con cupo.");
  if (credit > 0 && creditProblem) problems.push(creditProblem);
  // Fase 87.5: el fiado ya se combina con las financieras; cada una con su plazo y su cuota inicial mínima
  if (multi) problems.push(...multiFinanceProblems(effectivePayments, multi));
  problems.push(...downProblems(down, total, creditOnly));
  if (finance && total > 0 && finance.financed <= 0) problems.push("La cuota inicial cubre todo: si paga todo hoy, cambia el medio de pago.");
  // 2026-12-14: las cuotas de la financiera son obligatorias
  if (finance) problems.push(...financeInstallmentsProblems(payments[0]), ...financeRulesProblems(payments[0], total, finance));
  if (cashPayment && cashPayment.received && change < 0) problems.push("Lo recibido en efectivo no alcanza.");
  if (!sellerId) problems.push("Elige quién hizo la venta (vendedor).");
  problems.push(...planProblems(plan, pesos(credit), customer?.creditDays));

  // Llenar el carrito con la solicitud del chat una vez por sucursal, con los productos ya cargados
  useEffect(() => {
    const request = handoff.request;
    if (!request || !branchId || products.loading || handoffApplied.current === `${request.id}-${branchId}`) return;
    handoffApplied.current = `${request.id}-${branchId}`;
    const free = (product) => Math.max((product.branchQuantity ?? 0) - (reserved[product.id] ?? 0), 0);
    const { lines: prefilled, notes: problems } = linesFromRequest(request, products.items, free, (product, quantity) => ({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      price: product.salePrice,
      cost: product.costPrice,
      hasSerial: Boolean(product.hasSerial),
      available: free(product),
      quantity: String(quantity),
      units: [],
      discount: "",
      warrantyMonths: productWarranty(product),
    }));
    setLines(prefilled);
    if (request.customer) setCustomerId(String(request.customer.id));
    setHandoffNotes(problems);
  }, [handoff.request, branchId, products.loading, products.items, reserved]);

  const dropHandoff = () => {
    handoff.clear();
    setHandoffNotes([]);
    resetSale();
  };

  const resetSale = () => {
    setLines([]);
    setCourtesies([]);
    setClaroLines([]);
    setCustomerId("");
    setDiscount("");
    setIncrease("");
    setPayments([emptyPayment()]);
    setMultiPercent("");
    setNotes("");
    setPlan(emptyPlan());
    setDown(emptyDown());
    setGiftChoices({});
    setSaleKey(newSaleKey());
    setError("");
    searchRef.current?.focus();
  };

  // Siempre se ve por qué no se pudo cobrar: aviso flotante y la pantalla baja hasta el mensaje (pedido del 2026-12-20)
  const showChargeError = (message) => {
    setError(message);
    toast.error(message);
    requestAnimationFrame(() => document.querySelector(".pos__error[role='alert']")?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const charge = async () => {
    if (problems.length > 0) {
      showChargeError(problems[0]);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { sale, message } = await createSale({
        idempotencykey: saleKey,
        idsession: session.id,
        iduser: Number(sellerId),
        ...(customer && { idcustomer: customer.id }),
        items: [
          // Fase 86: cada obsequio va justo después del producto que se vende (así sale debajo en la factura)
          ...lines.flatMap((line) => [
            {
              idproduct: line.productId,
              ...(line.hasSerial ? { unitIds: line.units.map((unit) => unit.id) } : { quantity: Number(line.quantity) }),
              ...(canDiscount && cents(line.discount) > 0 && { discount: Number(line.discount) }),
            },
            ...courtesies.filter((gift) => gift.parentId === line.productId).map((gift) => ({ idproduct: gift.productId, quantity: gift.quantity, courtesy: true })),
          ]),
          // Regalos de las ofertas en $0 (el servidor revisa que le toquen)
          ...gifts.items,
        ],
        ...(canDiscount && cents(discount) > 0 && { discount: Number(discount) }),
        ...(increaseTotal > 0 && { increase: pesos(increaseTotal) }),
        ...(claroLines.length > 0 && { claroItems: claroPayload(claroLines) }),
        payments: effectivePayments
          .filter((payment) => cents(payment.amount) > 0)
          .map((payment) => ({
            method: payment.method,
            amount: Number(payment.amount),
            ...(payment.method === "efectivo" && payment.received && { received: Number(payment.received) }),
            ...(payment.reference.trim() && { reference: payment.reference.trim() }),
            // Fase 87.5: lo de cada financiera (sus cuotas y su cobro; amount = el cupo que usa)
            ...(multi?.rows.has(payment.key) && multiFinancePayload(payment, multi.rows.get(payment.key))),
          })),
        // Fase 54.3: el % de la financiera que se puso en la venta (el servidor lo usa de tope del recargo)
        ...(multi && { financepercent: multi.percent }),
        ...(finance && { financepercent: finance.percent, ...financeInstallmentsPayload(payments[0]), ...(finance.storeFee > 0 && { storefee: pesos(finance.storeFee) }) }),
        ...planPayload(plan, pesos(credit), customer?.creditDays),
        ...(notes.trim() && { notes: notes.trim() }),
      });
      toast.success(message ?? `Venta ${sale.number} registrada.`);
      setDone({ sale, change: change > 0 ? pesos(change) : 0 });
      rememberSession(session.id, claroMode);
      resetSale();
      loadProducts();
      reloadReserved();
      refreshRegisters();
      refreshClaroRegisters();
    } catch (err) {
      showChargeError(getErrorMessage(err, "No se pudo registrar la venta. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Apartar (Fase 30) ---------- */
  const canLayaway = can("layaways.create");
  const layawayCart = lines.map((line) => ({
    productId: line.productId,
    name: line.name,
    price: line.price,
    quantity: lineQuantity(line),
    ...(line.hasSerial && { unitIds: line.units.map((unit) => unit.id), serials: line.units.map((unit) => unit.serial).join(", ") }),
  }));
  const openLayaway = () => {
    if (claroLines.length > 0) {
      setError("Lo de Claro no se aparta: quítalo de la venta para apartar lo demás.");
      return;
    }
    const itemProblem = problems.find((problem) => /elige los IMEI|escribe la cantidad|solo hay|Agrega al menos/.test(problem));
    if (itemProblem) {
      setError(itemProblem);
      return;
    }
    setError("");
    setLayawayOpen(true);
  };
  const handleLayawayCreated = ({ message, data }) => {
    toast.success(message ?? `Apartado ${data.number} registrado.`);
    // Venía de una solicitud del chat: queda convertida en este apartado
    if (handoff.request) {
      handoff
        .convert("apartado", data.id)
        .then((text) => toast.success(text))
        .catch((err) => toast.error(getErrorMessage(err, "El apartado quedó, pero no se pudo marcar la solicitud del chat: márcala desde el chat.")));
      setHandoffNotes([]);
    }
    setLayawayOpen(false);
    setCreatedLayaway(data.id);
    rememberSession(session.id);
    resetSale();
    loadProducts();
    reloadReserved();
  };

  /* ---------- Sin turno ---------- */
  if (sessionLoading) {
    return (
      <section className="list-page">
        <p className="pos__hint" role="status">
          Buscando cajas abiertas…
        </p>
      </section>
    );
  }
  if (sessionError || !normalSession) {
    return (
      <section className="list-page">
        <header className="list-page__header">
          <div>
            <h1 className="list-page__title">Vender</h1>
          </div>
        </header>
        <div className="list-page__card">
          {sessionError ? (
            <StateMessage icon="alert" tone="error" title="No pudimos buscar las cajas abiertas" text={sessionError}>
              <Button variant="outline" icon="refresh" onClick={refreshRegisters}>
                Reintentar
              </Button>
            </StateMessage>
          ) : sessions.length === 0 ? (
            <StateMessage
              icon="wallet"
              title="No hay cajas abiertas"
              text="Para vender, alguien de la sucursal debe abrir el turno de una caja (Caja → Mi caja de hoy). Después todos pueden vender en ella."
            >
              {can("cash-sessions.operate") && (
                <Link className="pos__link-button" to="/caja/mi-caja">
                  Abrir una caja
                </Link>
              )}
            </StateMessage>
          ) : (
            <div className="pos__choose">
              <p className="pos__hint">Hay varias cajas abiertas: elige en cuál vas a cobrar. Este equipo la recordará.</p>
              <div className="pos__choose-list">
                {sessions.map((item) => (
                  <button key={item.id} type="button" className="pos__choose-item" onClick={() => setChosenSession(item.id)}>
                    <strong>{item.registerName}</strong>
                    <span>
                      {item.branchName} · {item.userName ? `turno de ${item.userName}` : "abrió sola"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="list-page pos">
      <header className="list-page__header">
        <div>
          <h1 className="list-page__title">Vender</h1>
          <p className="list-page__subtitle">
            {session ? `${session.branchName} · ${session.registerName} · ${session.userName ? `turno de ${session.userName}` : "abrió sola"}` : claroSessions.length > 0 ? "Elige la Caja Claro" : "Sin Caja Claro abierta"}
          </p>
        </div>
      </header>

      {/* El aviso, solo si de verdad no hay ninguna Caja Claro abierta; si hay varias, se elige abajo */}
      {claroMode && claroSessions.length === 0 ? (
        <div className="list-page__card pos__context pos__context--claro-missing" role="status">
          <ClaroMark size="sm" tone="red" />
          <div className="claro-pos-missing">
            <strong>No hay Caja Claro abierta{activeBranchId ? " en esta sucursal" : ""}</strong>
            <span>Lo de Claro se cobra en su propia caja, aparte de la tienda. Puedes armar la venta y cobrarla cuando abran la Caja Claro.</span>
          </div>
          <Link className="pos__link-button" to="/claro/caja">
            Abrir la Caja Claro
          </Link>
        </div>
      ) : (
        <div className={`list-page__card pos__context ${claroMode ? "pos__context--claro" : ""}`.trim()}>
          <span className={`pos__context-icon ${claroMode ? "claro-pos-missing__seal" : ""}`.trim()} aria-hidden="true">
            {claroMode ? <ClaroMark size="sm" /> : <Icon name="wallet" />}
          </span>
          <Select
            label={claroMode ? "Caja Claro" : "Caja"}
            placeholder={claroMode ? "Elige la Caja Claro" : undefined}
            options={sessionOptions(claroMode ? claroSessions : sessions)}
            value={session ? String(session.id) : ""}
            hint={claroMode ? "Lo de Claro entra a esta caja, aparte de la tienda." : "El efectivo entra a esta caja."}
            onChange={(event) => {
              const next = (claroMode ? claroSessions : sessions).find((item) => String(item.id) === event.target.value);
              // Otra sucursal: los productos y existencias cambian, el carrito empieza de nuevo
              if (next && session && next.branchId !== session.branchId && !cartEmpty) {
                resetSale();
                toast.success("Cambiaste de sucursal: la venta empezó de nuevo.");
              }
              if (claroMode) setChosenClaroSession(next?.id ?? null);
              else setChosenSession(next?.id ?? null);
              if (next) rememberSession(next.id, claroMode);
            }}
          />
          <Select
            label="Vendedor"
            required
            placeholder="Elige quién vendió"
            options={branchSellers.map((seller) => ({ value: String(seller.id), label: seller.id === me ? `${seller.name} (tú)` : seller.name }))}
            value={sellerId}
            hint={!session ? "Elige primero la caja." : branchSellers.length === 0 ? "Nadie con permiso «Vender» o «Enviar pedidos a caja» está asignado a esta sucursal." : "La venta queda a su nombre."}
            onChange={(event) => setChosenSeller(event.target.value)}
          />
        </div>
      )}

      <ChatRequestBanner
        request={handoff.request}
        notes={handoffNotes}
        extra={
          <>
            {handoff.request?.branch && handoff.request.branch.id !== branchId && <strong>Ojo: esta caja es de {normalSession.branchName} y la pidió en {handoff.request.branch.name}.</strong>}
            {handoff.request && !handoff.request.customer && handoff.request.given && (
              <strong>
                No está registrado: crea el cliente {handoff.request.given.name} (CC {handoff.request.given.document}{handoff.request.given.phone && `, tel. ${handoff.request.given.phone}`}) con «Nuevo cliente».
              </strong>
            )}
            {handoff.request?.type === "apartado" ? <span>Cuando esté listo, toca «Apartar».</span> : <span>Es una solicitud de compra: para marcarla, envíala como pedido a caja o apártala.</span>}
          </>
        }
        onDismiss={dropHandoff}
      />

      <div className="pos__grid">
        {/* ---------- Productos ---------- */}
        <div className="list-page__card pos__search">
          <header className="pos__panel-head">
            <span className="pos__panel-icon" aria-hidden="true">
              <Icon name="search" />
            </span>
            <span className="pos__panel-text">
              <label className="pos__panel-title" htmlFor="pos-search">
                {claroMode ? "Buscar en Claro" : "Buscar o escanear"}
              </label>
              <span className="pos__panel-subtitle">{claroMode ? "Equipos, SIM y kits Claro de esta sucursal; también líneas y recargas." : "Nombre, SKU, código de barras o IMEI."}</span>
            </span>
            {canClaro && (
              <ClaroSellButton
                on={claroMode}
                soon={!claroSalesOpen}
                waiting={parkedCount}
                waitingTitle={claroMode ? "Venta normal en espera" : "Venta Claro en espera"}
                onClick={toggleClaro}
                title={claroMode ? "Volver a los productos normales" : "Buscar equipos, SIM y kits de Claro, líneas y recargas"}
                label={claroMode ? "Venta por Claro: volver a los productos normales" : "Venta por Claro"}
              />
            )}
          </header>
          <div className={`pos__search-box ${claroMode ? "pos__search-box--claro" : ""}`.trim()}>
            <span className="pos__scanline" aria-hidden="true" />
            <Icon name="barcode" className="pos__search-icon" />
            <input
              id="pos-search"
              ref={searchRef}
              className="pos__search-input"
              autoComplete="off"
              autoFocus
              placeholder={claroMode ? "Nombre, referencia, IMEI o ICCID de Claro" : "Nombre, SKU, código de barras o IMEI y Enter"}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setError("");
              }}
              onKeyDown={handleSearchKey}
            />
          </div>

          {claroMode ? (
            <ClaroSearch
              query={query}
              branchId={claroBranchId}
              inCart={claroUnitInCart}
              onAddUnit={addClaroUnit}
              onAddService={(line) => {
                addClaroLine(line);
                searchRef.current?.focus();
              }}
              onResults={(items) => {
                claroResults.current = items;
              }}
            />
          ) : (
            <>
            {products.loading && <p className="pos__hint">Cargando productos…</p>}
            {products.error && <p className="pos__error">{products.error}</p>}
            {query.trim() && !products.loading && results.length === 0 && imeiMatches.length === 0 && (
              <p className="pos__hint">{imeiSearching ? "Buscando el IMEI…" : "Ningún producto ni IMEI coincide en esta sucursal."}</p>
            )}
            <ImeiMatches
              matches={imeiMatches}
              productOf={(id) => products.items.find((item) => item.id === id)}
              inCart={(unitId) => lines.some((line) => line.units.some((unit) => unit.id === unitId))}
              onPick={(unit, product) => addProduct(product, [unitForCart(unit)])}
            />

            {results.length > 0 && <ResultsCount total={results.length} />}
            {results.length > 0 && (
              <ul className="pos__results results-scroll" onScroll={onResultsScroll}>
                {shownResults.map((product, index) => {
                  const stock = freeOf(product);
                  const held = reserved[product.id] ?? 0;
                  const tone = stock <= 0 ? "out" : stock <= 3 ? "low" : "ok";
                  return (
                    <li key={product.id} style={{ "--i": delayOf(index) }}>
                      <button type="button" className="pos__result" disabled={stock <= 0} onClick={() => addProduct(product)}>
                        <span className={`pos__result-avatar ${product.hasSerial ? "pos__result-avatar--serial" : ""}`.trim()} aria-hidden="true">
                          {product.name.trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="pos__result-main">
                          <span className="pos__result-name">{product.name}</span>
                          <span className="pos__hint">
                            {product.sku}
                            {product.hasSerial && " · con serial"}
                            {held > 0 && ` · ${held} ${held === 1 ? "apartada" : "apartadas"} en pedidos`}
                          </span>
                        </span>
                        <span className="pos__result-side">
                          <strong>{formatCurrency(product.salePrice)}</strong>
                          {/* Precio de compra: el servidor solo lo manda con «Ver precio de costo» */}
                          {product.costPrice !== null && <span className="pos__cost">Compra {formatCurrency(product.costPrice)}</span>}
                          <span className={`pos__stock pos__stock--${tone}`}>{stock > 0 ? `${stock} disp.` : "Agotado"}</span>
                        </span>
                        <span className="pos__result-add" aria-hidden="true">
                          <Icon name="plus" />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {/* Lo que no hay aquí pero sí en otras sucursales, con «Pedir» (Pedir a otra sucursal) */}
            {can("branch-requests.create") && branchId && <OtherBranchesStock query={query} branchId={branchId} localStock={localStock} />}
            {!query.trim() && (
              <div className="pos__scan-empty">
                <span className="pos__scan-art" aria-hidden="true">
                  <Icon name="barcode" />
                </span>
                <strong>Listo para vender</strong>
                <span>Escribe para buscar o escanea el código de barras o el IMEI con el lector.</span>
              </div>
            )}
        
            </>
          )}
</div>

        {/* ---------- Venta ---------- */}
        <div className="list-page__card pos__sale">
          <header className="pos__panel-head">
            <span className="pos__panel-icon" aria-hidden="true">
              <Icon name="cart" />
            </span>
            <span className="pos__panel-text">
              <h2 className="pos__panel-title">Venta</h2>
              <span className="pos__panel-subtitle">{cartEmpty ? "Aún no hay productos." : "Revisa cantidades y descuentos."}</span>
            </span>
            <span className="pos__count" key={lines.length + claroLines.length}>
              {lines.length + claroLines.length}
            </span>
          </header>

          {cartEmpty ? (
            <div className="pos__cart-empty">
              <span className="pos__cart-art" aria-hidden="true">
                <Icon name="cart" />
              </span>
              <span>Busca o escanea un producto para empezar la venta.</span>
            </div>
          ) : (
            <ul className="pos__lines">
              {lines.map((line, index) => (
                <li className={`pos__line ${leaving.includes(line.productId) ? "pos__line--leaving" : ""}`.trim()} key={line.productId}>
                  <div className="pos__line-head">
                    <span className={`pos__line-index ${line.hasSerial ? "pos__line-index--serial" : ""}`.trim()} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="pos__result-name">{line.name}</span>
                    <button type="button" className="pos__remove" aria-label={`Quitar ${line.name}`} onClick={() => removeLine(line.productId)}>
                      <Icon name="x" />
                    </button>
                  </div>
                  <div className="pos__line-body">
                    {line.hasSerial ? (
                      <div className="pos__units">
                        {line.units.map((unit) => (
                          <span className="pos__unit" key={unit.id}>
                            {unit.serial}
                            <button
                              type="button"
                              aria-label={`Quitar ${unit.serial}`}
                              onClick={() => updateLine(line.productId, { units: line.units.filter((item) => item.id !== unit.id) })}
                            >
                              <Icon name="x" />
                            </button>
                          </span>
                        ))}
                        <Button variant="outline" icon="barcode" onClick={() => setPicking(line)}>
                          {line.units.length ? "Cambiar IMEI" : "Elegir IMEI"}
                        </Button>
                      </div>
                    ) : (
                      <Field
                        label={`Cantidad (hay ${line.available})`}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={6}
                        value={line.quantity}
                        onChange={(event) => updateLine(line.productId, { quantity: event.target.value.replace(/\D/g, "") })}
                      />
                    )}
                    {canDiscount && (
                      <Field
                        label="Descuento ($)"
                        inputMode="decimal"
                        autoComplete="off"
                        maxLength={12}
                        placeholder="0"
                        onInput={sanitizeDecimal}
                        value={line.discount}
                        onChange={(event) => updateLine(line.productId, { discount: event.target.value })}
                      />
                    )}
                  </div>
                  <p className="pos__line-total">
                    <span>
                      {lineQuantity(line)} × {formatCurrency(line.price)}
                      {cents(line.discount) > 0 && ` − ${formatCurrency(Number(line.discount))}`}
                    </span>
                    <strong key={lineNet(line)}>{formatCurrency(pesos(lineNet(line)))}</strong>
                  </p>
                  {/* Fase 86: sus obsequios (vidrio, forro…), debajo y en $0 */}
                  {courtesies.some((gift) => gift.parentId === line.productId) && (
                    <ul className="pos__gifts" aria-label={`Obsequios con ${line.name}`}>
                      {courtesies
                        .filter((gift) => gift.parentId === line.productId)
                        .map((gift) => (
                          <li className="pos__gift" key={gift.productId}>
                            <span className="pos__gift-icon" aria-hidden="true">
                              <Icon name="gift" />
                            </span>
                            <span className="pos__gift-name">
                              <strong>{gift.name}</strong>
                              <small>
                                Obsequio · valía <s>{formatCurrency(gift.price * gift.quantity)}</s>
                              </small>
                            </span>
                            <span className="pos__gift-qty">
                              <button type="button" aria-label={`Uno menos de ${gift.name}`} onClick={() => changeCourtesy(gift.productId, gift.quantity - 1)}>
                                −
                              </button>
                              <strong key={gift.quantity}>{gift.quantity}</strong>
                              <button type="button" aria-label={`Uno más de ${gift.name}`} disabled={gift.quantity >= freeOfId(gift.productId)} onClick={() => changeCourtesy(gift.productId, gift.quantity + 1)}>
                                +
                              </button>
                            </span>
                            <strong className="pos__gift-price">$0</strong>
                            <button type="button" className="pos__remove" aria-label={`Quitar el obsequio ${gift.name}`} onClick={() => changeCourtesy(gift.productId, 0)}>
                              <Icon name="x" />
                            </button>
                          </li>
                        ))}
                    </ul>
                  )}
                  {canGift && (
                    <button type="button" className="pos__courtesy" onClick={() => setGiftFor(line)}>
                      <Icon name="gift" />
                      <span>
                        <strong>Agregar obsequio</strong>
                        <small>Elige qué se le regala (vidrio, forro…): sale en la factura debajo, con su precio y $0</small>
                      </span>
                      <Icon name="plus" />
                    </button>
                  )}
                  {/* 2026-12-14: la garantía que se lleva el cliente (la del IMEI elegido o la del producto) */}
                  <LineWarranty line={line} />
                  {/* Con «Ver precio de costo»: lo que costó; con «Ver ganancias», además lo que queda (hasta dónde descontar) */}
                  {line.cost !== null && line.cost !== undefined && (() => {
                    // Fase 86: lo que cuestan sus obsequios también sale de la ganancia
                    const giftCost = courtesies.filter((gift) => gift.parentId === line.productId).reduce((sum, gift) => sum + cents(gift.cost ?? 0) * gift.quantity, 0);
                    const profit = lineNet(line) - cents(line.cost) * lineQuantity(line) - giftCost;
                    return (
                      <p className={`pos__line-cost ${showProfit && profit < 0 ? "pos__line-cost--loss" : ""}`.trim()}>
                        <span>Precio de compra {formatCurrency(line.cost)} c/u</span>
                        {showProfit && <span>{profit < 0 ? `Pierdes ${formatCurrency(pesos(-profit))}` : `Ganancia ${formatCurrency(pesos(profit))}`}</span>}
                      </p>
                    );
                  })()}
                  <OfferBadge offer={offerOf(line)} />
                </li>
              ))}
            </ul>
          )}
          <CourtesyPicker line={giftFor} products={courtesyOptions} onPick={addCourtesy} onClose={() => setGiftFor(null)} />
          <ClaroCartLines lines={claroLines} startIndex={lines.length} leaving={leaving} onChange={updateClaroLine} onRemove={removeClaroLine} />

          {/* Regalos de las ofertas: entran solos; se cambian o se quitan */}
          <GiftLines
            gifts={offers.gifts}
            choices={giftChoices}
            onChange={setGiftChoices}
            freeOf={freeOfId}
            onPickUnits={({ gift, option, units }) => setPicking({ productId: option.idproduct, name: option.name, hasSerial: true, units, giftOffer: gift.idoffer })}
          />

          <div className={`pos__row pos__customer ${needsCustomer ? "pos__customer--required" : ""}`.trim()}>
            {needsCustomer && (
              <p className="pos__customer-alert" role="alert">
                <Icon name="alert" />
                <span>
                  {phones === 0 ? "Lo de Claro va a nombre de un cliente" : phones === 1 ? "Hay un celular en la venta" : `Hay ${phones} celulares en la venta`}: elige el cliente o créalo con «Nuevo cliente».
                </span>
              </p>
            )}
            {canReadCustomers ? (
              <Select
                label="Cliente"
                placeholder={phones > 0 || claroNeedsCustomer ? "Elige el cliente" : "Consumidor final"}
                required={phones > 0 || claroNeedsCustomer}
                options={customers.filter((item) => item.isActive).map((item) => ({ value: String(item.id), label: `${item.name}${item.document ? ` · ${item.document}` : ""}` }))}
                value={customerId}
                hint={customer && customer.creditLimit > 0 ? `Cupo de crédito ${formatCurrency(customer.creditLimit)} a ${customer.creditDays} días` : undefined}
                onChange={(event) => {
                  setCustomerId(event.target.value);
                  setPlan(emptyPlan());
                  setPayments((current) => current.map((payment) => (payment.method === "credito" ? { ...payment, method: "efectivo" } : payment)));
                }}
              />
            ) : (
              <p className="pos__hint">
                {phones > 0 ? "Para vender celulares hace falta «Ver clientes»: pídele a un administrador que te lo dé." : "Cliente: consumidor final."}
              </p>
            )}
            {/* Fase 19: crear el cliente ahí mismo y dejarlo elegido */}
            <div className="pos__new-customer">
              <NewCustomerButton
                onCreated={async (created) => {
                  await getAllCustomers();
                  setCustomerId(String(created.id));
                  setPlan(emptyPlan());
                }}
              />
            </div>
            {/* Fase 90: el aumento al lado del descuento; lo de Claro no lleva aumento */}
            {canDiscount && (
              <div className="pos__adjust">
                <Field
                  className={`pos__adjust-field pos__adjust-field--down ${cents(discount) > 0 ? "is-on" : ""}`.trim()}
                  label="Descuento a la venta"
                  prefix="−$"
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={12}
                  placeholder="0"
                  hint="Le baja al total"
                  onInput={sanitizeDecimal}
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                />
                {!claroMode && (
                  <Field
                    className={`pos__adjust-field pos__adjust-field--up ${cents(increase) > 0 ? "is-on" : ""}`.trim()}
                    label="Aumento a la venta"
                    prefix="+$"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="0"
                    hint="Le sube al total"
                    onInput={sanitizeDecimal}
                    value={increase}
                    onChange={(event) => setIncrease(event.target.value)}
                  />
                )}
              </div>
            )}
          </div>

          <dl className="pos__totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{formatCurrency(pesos(subtotal))}</dd>
            </div>
            {offers.savings > 0 && (
              <div className="pos__offers-total">
                <dt>Ofertas</dt>
                <dd>− {formatCurrency(pesos(offers.savings))}</dd>
              </div>
            )}
            {courtesyValue > 0 && (
              <div className="pos__offers-total">
                <dt>Obsequios</dt>
                <dd>− {formatCurrency(pesos(courtesyValue))}</dd>
              </div>
            )}
            {lineDiscounts - courtesyValue + cents(discount) > 0 && (
              <div>
                <dt>Descuentos</dt>
                <dd>− {formatCurrency(pesos(lineDiscounts - courtesyValue + cents(discount)))}</dd>
              </div>
            )}
            {increaseTotal > 0 && (
              <div>
                <dt>Aumento</dt>
                <dd key={increaseTotal}>+ {formatCurrency(pesos(increaseTotal))}</dd>
              </div>
            )}
            {storeFee > 0 && (
              <div className="pos__offers-total">
                <dt>Cobro de la tienda</dt>
                <dd>+ {formatCurrency(pesos(storeFee))}</dd>
              </div>
            )}
            <div className="pos__grand">
              <dt>Total a cobrar</dt>
              <dd key={saleTotal}>{formatCurrency(pesos(saleTotal))}</dd>
            </div>
            <SurchargeTotals surcharge={surchargeTotal} total={saleTotal} />
          </dl>

          <OffersSummary offers={offers} />
          {/* Fase 57: la compra participa en estas rifas (el sorteo es aparte) */}
          <RaffleNotice raffles={offers.raffles} />
          {/* Fase 78: el avance del cliente en los premios por compras */}
          <LoyaltyNotice loyalty={offers.loyalty} />

          {/* ---------- Pagos ---------- */}
          <h2 className="pos__section-title">
            <Icon name="wallet" className="pos__section-icon" /> Pago
          </h2>
          {creditOnly && customer ? (
            <CreditPanel
              customer={customer}
              overLimit={overLimit}
              credit={credit}
              down={down}
              onDownChange={setDown}
              plan={plan}
              onPlanChange={setPlan}
              methodControl={
                <MethodPicker options={methods} value="credito" onChange={(method) => updatePayment(payments[0].key, { method, received: "", reference: "" })} />
              }
            />
          ) : finance ? (
            <FinancePanel
              payment={payments[0]}
              total={total}
              plan={finance}
              down={down}
              onDownChange={setDown}
              onChange={(changes) => updatePayment(payments[0].key, changes)}
              methodControl={
                <MethodPicker
                  options={methods}
                  value={payments[0].method}
                  onChange={(method) => updatePayment(payments[0].key, { method, received: "", reference: "", surcharge: undefined })}
                />
              }
            />
          ) : (
          <ul className="pos__payments">
            {effectivePayments.map((payment) => (
              <li className={`pos__payment ${multi?.rows.has(payment.key) ? "pos__payment--fin" : ""}`.trim()} key={payment.key}>
                <MethodPicker
                  label="Medio"
                  options={methods}
                  value={payment.method}
                  onChange={(method) => updatePayment(payment.key, { method, received: "", reference: "", custom: undefined })}
                />
                {multi?.rows.has(payment.key) ? (
                  <Field
                    label={`Cupo que usa ${paymentLabel(payment.method)}`}
                    prefix="$"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="0"
                    hint="Con su parte del recargo y el cobro de la tienda"
                    onInput={sanitizeDecimal}
                    value={payment.amount}
                    onChange={(event) => updatePayment(payment.key, { amount: event.target.value })}
                  />
                ) : (
                  <PaymentAmountField payment={payment} readOnly={singlePayment && !takesSurcharge(payment.method)} onChange={(changes) => updatePayment(payment.key, changes)} />
                )}
                {payment.method === "efectivo" ? (
                  <Field
                    label="Recibido"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="Con cuánto paga"
                    onInput={sanitizeDecimal}
                    value={payment.received}
                    onChange={(event) => updatePayment(payment.key, { received: event.target.value })}
                  />
                ) : payment.method !== "credito" && !multi?.rows.has(payment.key) ? (
                  <Field
                    label="Referencia"
                    autoComplete="off"
                    maxLength={100}
                    placeholder="Nº de la transacción"
                    value={payment.reference}
                    onChange={(event) => updatePayment(payment.key, { reference: event.target.value })}
                  />
                ) : payment.method === "credito" ? (
                  <p className="pos__hint">
                    Queda fiado a {customer?.name}.{overLimit && " Sin cupo: con tu permiso «Fiar sin cupo»."}
                  </p>
                ) : null}
                {/* Fase 87.5: plazo, cuotas, % y cobro de la tienda de esa financiera */}
                {multi?.rows.has(payment.key) && <FinancierRow payment={payment} row={multi.rows.get(payment.key)} onChange={(changes) => updatePayment(payment.key, changes)} />}

                {!singlePayment && (
                  <button type="button" className="pos__remove" aria-label="Quitar este pago" onClick={() => removePayment(payment.key)}>
                    <Icon name="x" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          )}
          {multi && <MultiFinanceSummary info={multi} value={multiPercent} onChange={setMultiPercent} />}
          {credit > 0 && customer && !creditOnly && (
            <CreditPanel customer={customer} overLimit={overLimit} credit={credit} showDown={false} plan={plan} onPlanChange={setPlan} />
          )}
          <div className="pos__pay-actions">
            <Button variant="outline" icon="plus" onClick={addPayment} disabled={payments.length >= 6}>
              Otro medio de pago
            </Button>
            {change > 0 && (
              <p className="pos__change" role="status" key={change}>
                <span>Cambios</span>
                <strong>{formatCurrency(pesos(change))}</strong>
              </p>
            )}
            {!finance && !multi && <RealSurchargeNote info={surchargeInfo} total={total} />}
            {!singlePayment && pending !== 0 && (
              <p className={`pos__pending ${pending < 0 ? "pos__pending--over" : ""}`.trim()}>
                {pending > 0 ? `Falta ${formatCurrency(pesos(pending))}` : `Sobra ${formatCurrency(pesos(-pending))}`}
              </p>
            )}
          </div>

          <Field label="Notas" multiline maxLength={255} placeholder="Opcional" value={notes} onChange={(event) => setNotes(event.target.value)} />

          {error && (
            <p className="pos__error" role="alert">
              {error}
            </p>
          )}

          <div className="pos__charge">
            <Button variant="outline" onClick={resetSale} disabled={busy || cartEmpty}>
              Cancelar venta
            </Button>
            {canLayaway && (
              <Button
                variant="outline"
                icon="lock"
                className="pos__layaway-button"
                title="El cliente abona y se le aparta: no es venta todavía y nadie más lo puede vender"
                onClick={openLayaway}
                disabled={busy || cartEmpty}
              >
                Apartar
              </Button>
            )}
            <Button
              icon="check"
              className={`pos__charge-button ${!cartEmpty && !busy && pending <= 0 ? "pos__charge-button--ready" : ""}`.trim()}
              onClick={charge}
              disabled={busy || cartEmpty}
            >
              {busy ? "Registrando…" : `Cobrar ${formatCurrency(pesos(saleTotal + surchargeTotal))}`}
            </Button>
          </div>
        </div>
      </div>

      <UnitPickerModal
        line={picking}
        branchId={branchId}
        verb={picking?.giftOffer ? "Regalar" : "Vender"}
        onClose={() => {
          // Si no eligió ninguno, la línea con serial vacía se quita (el regalo no es una línea del carrito)
          if (picking && !picking.giftOffer && !lines.find((line) => line.productId === picking.productId)?.units.length) removeLine(picking.productId);
          setPicking(null);
        }}
        onConfirm={(units) => {
          if (picking.giftOffer) setGiftChoices((current) => ({ ...current, [picking.giftOffer]: { productId: picking.productId, units } }));
          else updateLine(picking.productId, { units });
          setPicking(null);
          searchRef.current?.focus();
        }}
      />

      <SaleDoneModal result={done} onClose={() => setDone(null)} />


      <LayawayCreateModal
        open={layawayOpen}
        cart={layawayCart}
        session={session}
        sellerId={sellerId}
        customers={customers.filter((item) => item.isActive !== false)}
        initialCustomerId={customerId}
        onClose={() => setLayawayOpen(false)}
        onCreated={handleLayawayCreated}
      />
      <LayawayDetailModal layawayId={createdLayaway} onClose={() => setCreatedLayaway(null)} />
      {claroSoon > 0 && <ClaroSoon key={claroSoon} onDone={() => setClaroSoon(0)} />}
    </section>
  );
};

export default PosPage;
