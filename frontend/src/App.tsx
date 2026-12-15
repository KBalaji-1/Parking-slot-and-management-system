import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, ArrowRight, CarFront, Check, Clock3, ExternalLink, MapPin, Search, ShieldCheck, Zap } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type ParkingLot = {
  id: number;
  name: string;
  address: string;
  city: string;
  hourlyRate: number;
  totalSpaces: number;
  availableSpaces: number;
  accessibleSpaces: number;
  evChargingSpaces: number;
};

type Reservation = {
  reservationId: number;
  parkingLotName: string;
  vehiclePlate: string;
  startsAt: string;
  endsAt: string;
  totalAmount: number;
  status: "ACTIVE" | "CANCELLED";
};

const isLocalhost = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatInr(amount: number) {
  return inrFormatter.format(amount);
}

function estimatePrice(hourlyRate: number, startsAt: string, endsAt: string) {
  const durationSeconds = (Date.parse(`${endsAt}:00Z`) - Date.parse(`${startsAt}:00Z`)) / 1000;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  return Math.max(0.01, Math.round(hourlyRate * durationSeconds / 3600 * 100) / 100);
}

function directionsUrl(lot: ParkingLot) {
  const query = new URLSearchParams({
    api: "1",
    destination: `${lot.address}, ${lot.city}`,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${query}`;
}

function localDateTime(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function App() {
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [city, setCity] = useState("");
  const [startsAt, setStartsAt] = useState(() => localDateTime(new Date(Math.ceil(Date.now() / 60_000) * 60_000)));
  const [endsAt, setEndsAt] = useState(() => localDateTime(new Date(Math.ceil(Date.now() / 60_000) * 60_000 + 2 * 60 * 60 * 1000)));
  const [selectedLot, setSelectedLot] = useState<ParkingLot | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [reservedLot, setReservedLot] = useState<ParkingLot | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ startsAt, endsAt });
    setLoading(true);
    fetch(`/api/parking-lots?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load parking availability. Is the API running?");
        return response.json() as Promise<ParkingLot[]>;
      })
      .then((availableLots) => {
        setLots(availableLots);
        setError("");
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name !== "AbortError") setError(cause.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [startsAt, endsAt]);

  const visibleLots = useMemo(() => {
    const term = city.trim().toLowerCase();
    return lots.filter((lot) => `${lot.name} ${lot.city} ${lot.address}`.toLowerCase().includes(term));
  }, [city, lots]);

  function submitReservation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLot) return;
    if (!isLocalhost) {
      setError("The simulated payment is only available on localhost.");
      return;
    }
    if (estimatePrice(selectedLot.hourlyRate, startsAt, endsAt) === null) {
      setError("Choose an end time later than the arrival time.");
      return;
    }
    setError("");
    setReservation(null);
    setReservedLot(null);
    setPaymentReference(globalThis.crypto.randomUUID());
    setPaymentOpen(true);
  }

  async function confirmDemoPayment() {
    if (!selectedLot || !isLocalhost || paymentSubmitting) return;
    setError("");
    setPaymentSubmitting(true);
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parkingLotId: selectedLot.id,
          customerName,
          vehiclePlate,
          startsAt,
          endsAt,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { message?: string } | null;
        throw new Error(body?.message ?? "Reservation could not be completed. Please try again.");
      }
      setReservation(await response.json() as Reservation);
      setReservedLot(selectedLot);
      setSelectedLot(null);
      setPaymentOpen(false);
      setCustomerName("");
      setVehiclePlate("");
      const query = new URLSearchParams({ startsAt, endsAt });
      const refreshed = await fetch(`/api/parking-lots?${query}`);
      if (refreshed.ok) setLots(await refreshed.json() as ParkingLot[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setPaymentSubmitting(false);
    }
  }

  async function cancelReservation() {
    if (!reservation) return;
    setError("");
    try {
      const response = await fetch(`/api/reservations/${reservation.reservationId}/cancel`, { method: "POST" });
      if (!response.ok) throw new Error("Could not cancel this reservation.");
      setReservation(await response.json() as Reservation);
      const query = new URLSearchParams({ startsAt, endsAt });
      const refreshed = await fetch(`/api/parking-lots?${query}`);
      if (refreshed.ok) setLots(await refreshed.json() as ParkingLot[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="ParkEase home">
          <span className="brand-mark"><CarFront size={21} strokeWidth={2.5} /></span>
          <span>park<span className="brand-light">ease</span></span>
        </a>
        <nav className="top-nav" aria-label="Main navigation">
          <a className="nav-active" href="#parking">Find parking</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <a className="operator-link" href="#parking">For parking operators <ArrowRight size={15} /></a>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> PARKING, MADE SIMPLE</div>
            <h1>Your space.<br /><span>Your city.</span></h1>
            <p>Skip the circling. Find a great spot, know what it costs, and get on with your day.</p>
            <div className="hero-points">
              <span><Check size={15} /> Reserve before you go</span>
              <span><Check size={15} /> No hidden fees</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-sun" />
            <div className="art-building building-one"><i /><i /><i /><i /><i /><i /></div>
            <div className="art-building building-two"><i /><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="art-building building-three"><i /><i /><i /><i /></div>
            <div className="art-road"><div className="road-line" /></div>
            <div className="art-car"><CarFront size={56} strokeWidth={1.5} /></div>
            <div className="art-pin"><MapPin size={20} fill="currentColor" /></div>
          </div>
          <div className="hero-badge"><ShieldCheck size={18} /><span><b>Book with confidence</b><small>Your spot is waiting for you</small></span></div>
        </section>

        <section className="search-panel" aria-label="Search parking">
          <label className="search-field location-field">
            <span className="field-icon"><MapPin size={18} /></span>
            <span className="field-content"><span className="field-label">WHERE</span>
              <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="City, address, or venue" />
            </span>
          </label>
          <label className="search-field">
            <span className="field-icon"><Clock3 size={18} /></span>
            <span className="field-content"><span className="field-label">ARRIVAL</span>
              <input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
            </span>
          </label>
          <label className="search-field">
            <span className="field-icon"><ArrowDownUp size={18} /></span>
            <span className="field-content"><span className="field-label">LEAVING</span>
              <input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
            </span>
          </label>
          <a className="search-button" href="#parking"><Search size={17} /> Find a spot</a>
        </section>

        {error && <div className="notice error-notice" role="alert">{error}</div>}
        {reservation && (
          <div className={`notice reservation-notice ${reservation.status === "CANCELLED" ? "cancelled" : ""}`} role="status">
            <Check size={20} />
            <div><b>{reservation.status === "CANCELLED" ? "Reservation cancelled" : "You're all set!"}</b>
              <span>{reservation.status === "CANCELLED" ? "Your space is available again." : `${reservation.parkingLotName} · ${reservation.vehiclePlate} · ${formatInr(reservation.totalAmount)}`}</span>
            </div>
            {reservation.status === "ACTIVE" && reservedLot && (
              <a className="maps-button" href={directionsUrl(reservedLot)} target="_blank" rel="noreferrer">
                Directions <ExternalLink size={14} />
              </a>
            )}
            {reservation.status === "ACTIVE" && <button className="text-button" onClick={cancelReservation}>Cancel booking</button>}
          </div>
        )}

        <section id="parking" className="results-section">
          <div className="section-heading">
            <div><div className="eyebrow section-eyebrow">YOUR NEXT STOP</div><h2>Parking near you</h2>
              <p>{loading ? "Finding available spaces..." : `${visibleLots.length} spots to make your day easier`}</p>
            </div>
            <span className="live-tag"><span /> LIVE AVAILABILITY</span>
          </div>

          <div className="lot-grid">
            {visibleLots.map((lot, index) => (
              <article className="lot-card" key={lot.id}>
                <div className={`lot-visual lot-visual-${index % 3}`}>
                  <span className="lot-visual-label">{lot.city.toUpperCase()}</span>
                  <span className="lot-initial">{lot.name.slice(0, 1)}</span>
                  <span className="price-pill">{formatInr(lot.hourlyRate)}<small> / hr</small></span>
                </div>
                <div className="lot-info">
                  <div className="lot-title-row"><h3>{lot.name}</h3><span className={`availability ${lot.availableSpaces === 0 ? "full" : ""}`}>
                    {lot.availableSpaces === 0 ? "Full" : `${lot.availableSpaces} spots`}
                  </span></div>
                  <a className="lot-address" href={directionsUrl(lot)} target="_blank" rel="noreferrer">
                    <MapPin size={14} />{lot.address}, {lot.city}<span className="map-label">View map</span>
                  </a>
                  <div className="amenities">
                    <span><CarFront size={14} /> {lot.totalSpaces} spaces</span>
                    <span><Zap size={14} /> {lot.evChargingSpaces} EV</span>
                    <span><ShieldCheck size={14} /> {lot.accessibleSpaces} accessible</span>
                  </div>
                  <button className="reserve-button" disabled={lot.availableSpaces === 0} onClick={() => {
                    setSelectedLot(lot);
                    setReservation(null);
                    setReservedLot(null);
                    setError("");
                  }}>
                    {lot.availableSpaces === 0 ? "No spaces available" : "Reserve a space"} <ArrowRight size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!loading && visibleLots.length === 0 && <div className="empty-state"><MapPin size={24} /><b>No parking found</b><span>Try another city or search term.</span></div>}
        </section>

        {selectedLot && (
          <section className="booking-panel" aria-labelledby="booking-title">
            <div className="booking-heading">
              <div><div className="eyebrow section-eyebrow">ONE LAST STEP</div><h2 id="booking-title">Reserve your spot</h2>
                <p>{selectedLot.name} · {formatInr(selectedLot.hourlyRate)} per hour</p>
              </div>
              <button className="close-button" aria-label="Close reservation form" onClick={() => setSelectedLot(null)}>×</button>
            </div>
            <form className="booking-form" onSubmit={submitReservation}>
              <label>Your name<input required maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="e.g. Alex Morgan" /></label>
              <label>Vehicle plate<input required maxLength={20} value={vehiclePlate} onChange={(event) => setVehiclePlate(event.target.value)} placeholder="e.g. ABC-123" /></label>
              <button className="search-button" type="submit">Continue to payment <ArrowRight size={16} /></button>
            </form>
          </section>
        )}

        {paymentOpen && selectedLot && (
          <div className="payment-overlay">
            <section className="payment-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title">
              <div className="payment-heading">
                <div>
                  <div className="eyebrow section-eyebrow">LOCAL DEMO CHECKOUT</div>
                  <h2 id="payment-title">Scan to continue</h2>
                  <p>{selectedLot.name}</p>
                </div>
                <button className="close-button" aria-label="Close payment" onClick={() => setPaymentOpen(false)}>×</button>
              </div>
              <div className="payment-content">
                <div className="qr-card">
                  <QRCodeSVG
                    value={`PARKEASE-LOCAL-DEMO|INR|${estimatePrice(selectedLot.hourlyRate, startsAt, endsAt)?.toFixed(2) ?? "0.00"}|${paymentReference}`}
                    size={200}
                    level="M"
                    title="ParkEase local demo payment QR code"
                  />
                </div>
                <div className="payment-details">
                  <span className="payment-label">AMOUNT DUE</span>
                  <strong>{formatInr(estimatePrice(selectedLot.hourlyRate, startsAt, endsAt) ?? 0)}</strong>
                  <span className="payment-caption">Vehicle: {vehiclePlate.trim().toUpperCase()}</span>
                  <span className="payment-caption">Reference: {paymentReference.slice(0, 8).toUpperCase()}</span>
                  <p className="demo-payment-note">Demo only: this QR is not a UPI/payment request and cannot transfer money. Payment success is simulated on localhost.</p>
                  {error && <p className="payment-error" role="alert">{error}</p>}
                  <button className="search-button payment-confirm" onClick={confirmDemoPayment} disabled={paymentSubmitting || !isLocalhost}>
                    {paymentSubmitting ? "Confirming..." : "Simulate payment success"} <Check size={16} />
                  </button>
                  <button className="text-button payment-cancel" onClick={() => setPaymentOpen(false)}>Cancel</button>
                </div>
              </div>
            </section>
          </div>
        )}

        <section id="how-it-works" className="how-section">
          <div><span className="step-number">01</span><h3>Pick your place</h3><p>Search by city and choose the time that works for you.</p></div>
          <div><span className="step-number">02</span><h3>See the real price</h3><p>Compare hourly rates and available spaces upfront.</p></div>
          <div><span className="step-number">03</span><h3>Park and go</h3><p>Reserve ahead so your space is ready when you arrive.</p></div>
        </section>
      </main>
      <footer><a className="brand footer-brand" href="/"><span className="brand-mark"><CarFront size={18} /></span><span>park<span className="brand-light">ease</span></span></a><span>Less searching. More living.</span><span>© 2026 ParkEase</span></footer>
    </div>
  );
}

export default App;
