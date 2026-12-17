import Button from "../../../components/ui/Button/Button";
import Icon from "../../../components/ui/Icon/Icon";
import Select from "../../../components/forms/Select/Select";
import { formatCurrency } from "../../../utils/money";
import { giftChoiceOf } from "./cartOffersLogic";
import { drawDayText } from "./offerApi";
import "./cartOffers.css";

/* Ofertas en el carrito (Fase 31): la etiqueta, los regalos y el resumen. La lógica está en cartOffersLogic.js. */

/** Etiqueta de la oferta en una línea del carrito. */
export const OfferBadge = ({ offer }) =>
  offer ? (
    <span className={`cart-offer cart-offer--${offer.type}`}>
      <Icon name="sparkles" />
      {offer.name}
      {offer.discount > 0 && <strong> − {formatCurrency(offer.discount / 100)}</strong>}
    </span>
  ) : null;

/**
 * Los regalos que le tocan al cliente. Se agregan solos (el primero con existencias); se pueden cambiar por otro de la
 * lista o quitar. onPickUnits({ gift, option, units }) abre el selector de IMEI.
 */
export const GiftLines = ({ gifts, choices, onChange, freeOf, onPickUnits }) =>
  gifts.length > 0 && (
    <ul className="cart-gifts">
      {gifts.map((gift, index) => {
        const chosen = giftChoiceOf(gift, choices, freeOf);
        const set = (productId) => onChange({ ...choices, [gift.idoffer]: { productId, units: [] } });
        return (
          <li key={gift.idoffer} className={`cart-gift ${chosen ? "" : "cart-gift--off"}`.trim()} style={{ "--i": index }}>
            <span className="cart-gift__icon" aria-hidden="true">
              🎁
            </span>
            <div className="cart-gift__body">
              <span className="cart-gift__title">
                <strong>Obsequio</strong> · {gift.name}
                {gift.entitled > 1 && ` · ${gift.entitled} regalos`}
              </span>
              {chosen ? (
                <>
                  {gift.options.length > 1 ? (
                    <Select
                      label="Regalo"
                      options={gift.options.map((option) => ({ value: String(option.idproduct), label: `${option.name}${freeOf && !option.hasserial ? ` (hay ${freeOf(option.idproduct)})` : ""}` }))}
                      value={String(chosen.option.idproduct)}
                      onChange={(event) => set(Number(event.target.value))}
                    />
                  ) : (
                    <span className="cart-gift__name">{chosen.option.name}</span>
                  )}
                  {chosen.option.hasserial && (
                    <div className="cart-gift__units">
                      {chosen.units.map((unit) => (
                        <span key={unit.id} className="pos__unit">
                          {unit.serial}
                        </span>
                      ))}
                      <Button variant="outline" icon="barcode" onClick={() => onPickUnits({ gift, option: chosen.option, units: chosen.units })}>
                        {chosen.units.length ? "Cambiar IMEI" : "Elegir IMEI"}
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <span className="cart-gift__name">El cliente no lo quiere.</span>
              )}
            </div>
            <div className="cart-gift__side">
              <span className="cart-gift__price">
                <s>{chosen ? formatCurrency(Number(chosen.option.listprice)) : ""}</s>
                <strong>$0</strong>
              </span>
              {chosen ? (
                <button type="button" className="cart-gift__toggle" onClick={() => set(null)}>
                  Quitar
                </button>
              ) : (
                <button type="button" className="cart-gift__toggle" onClick={() => set(gift.options[0].idproduct)}>
                  Volver a agregar
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

/** Fase 57: las rifas en las que participa la compra. Fase 81: o cuánto le falta para participar (para ofrecerle algo más). */
export const RaffleNotice = ({ raffles }) =>
  raffles?.length > 0 && (
    <ul className="cart-raffles" aria-label="Rifas">
      {raffles.map((raffle, index) => (
        <li key={raffle.idoffer} className="cart-raffle" style={{ "--i": index }}>
          <span className="cart-raffle__icon" aria-hidden="true">
            🎟️
          </span>
          <span className="cart-raffle__body">
            <strong>
              {raffle.chances > 0 ? "Participa" : `Le faltan ${formatCurrency(raffle.missing)} para participar`} en la rifa «{raffle.name}»
            </strong>
            <small>
              {[raffle.prize && `Premio: ${raffle.prize}`, raffle.drawdate && `Sorteo: ${drawDayText(raffle.drawdate)}`].filter(Boolean).join(" · ")}
            </small>
          </span>
          {raffle.chances > 0 && (
            <span className="cart-raffle__chances">
              <strong>{raffle.chances}</strong>
              <small>{raffle.chances === 1 ? "oportunidad" : "oportunidades"}</small>
            </span>
          )}
        </li>
      ))}
    </ul>
  );

/** Resumen de las ofertas aplicadas (para el total). */
export const OffersSummary = ({ offers }) =>
  offers.applied.length > 0 && (
    <div className="cart-offers-summary" role="status">
      <Icon name="sparkles" />
      <span>
        {offers.applied.map((offer) => offer.name).join(" · ")}
        {offers.savings > 0 && (
          <>
            {" "}
            · ahorra <strong>{formatCurrency(offers.savings / 100)}</strong>
          </>
        )}
      </span>
    </div>
  );

/**
 * Fase 78: el avance del cliente en los premios por compras: «4 de 6 compras» con una barra, o «¡Ganó el premio!»
 * (con lo que ahorra, o qué debe llevar para usarlo). Solo sale con un cliente elegido.
 */
export const LoyaltyNotice = ({ loyalty }) =>
  loyalty?.length > 0 && (
    <ul className="cart-loyalty" aria-label="Premios por compras">
      {loyalty.map((entry, index) => {
        const left = Math.max(entry.buycount - entry.purchases, 0);
        const saving = Number(entry.saving);
        const detail = entry.earned
          ? entry.rewardtype === "regalo"
            ? "El regalo va en la venta: cámbialo o quítalo abajo."
            : saving > 0
              ? `Ahorra ${formatCurrency(saving)} en esta compra.`
              : "Para usarlo, lleva productos de esta oferta (si no, queda guardado)."
          : `Le ${left === 1 ? "falta 1 compra" : `faltan ${left} compras`} en los últimos ${entry.windowmonths} ${entry.windowmonths === 1 ? "mes" : "meses"}.`;
        return (
          <li key={entry.idoffer} className={`cart-loyalty__item ${entry.earned ? "cart-loyalty__item--earned" : ""}`.trim()} style={{ "--i": index }}>
            <span className="cart-loyalty__icon" aria-hidden="true">
              {entry.earned ? "🏆" : "⭐"}
            </span>
            <span className="cart-loyalty__body">
              <strong>{entry.earned ? `¡Ganó el premio de «${entry.name}»!` : `«${entry.name}»`}</strong>
              <small>
                {entry.summary} · {detail}
              </small>
              {!entry.earned && (
                <span className="cart-loyalty__bar" role="progressbar" aria-valuemin={0} aria-valuemax={entry.buycount} aria-valuenow={entry.purchases}>
                  <span style={{ "--progress": `${Math.min(entry.purchases / entry.buycount, 1) * 100}%` }} />
                </span>
              )}
            </span>
            <span className="cart-loyalty__count">
              <strong>
                {Math.min(entry.purchases, entry.buycount)}/{entry.buycount}
              </strong>
              <small>compras</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
