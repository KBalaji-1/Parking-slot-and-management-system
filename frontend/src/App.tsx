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

type MapParkingLocation = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  capacity?: string;
  operator?: string;
};

type GeocodedPlace = {
  lat: string;
  lon: string;
  display_name: string;
};

type OpenStreetMapElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

type Reservation = {
  reservationId: number;
  parkingLotName: string;
  parkingLotAddress: string;
  parkingLotCity: string;
  vehiclePlate: string;
  startsAt: string;
  endsAt: string;
  totalAmount: number;
  status: "ACTIVE" | "COMPLETED" | "CANCELLED";
};

type BookingTab = "ACTIVE" | "COMPLETED" | "CANCELLED";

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

function directionsUrl(lot: Pick<ParkingLot, "address" | "city">, origin?: string) {
  const query = new URLSearchParams({
    api: "1",
    destination: `${lot.address}, ${lot.city}`,
    travelmode: "driving",
  });
  if (origin) query.set("origin", origin);
  return `https://www.google.com/maps/dir/?${query}`;
}

function geolocationErrorMessage(error: GeolocationPositionError) {
  switch (error.code) {
    case GeolocationPositionError.PERMISSION_DENIED:
      return "Location access was denied. Allow it in your browser settings, then try directions again.";
    case GeolocationPositionError.POSITION_UNAVAILABLE:
      return "Your current location is unavailable. Check your device's location settings and try again.";
    case GeolocationPositionError.TIMEOUT:
      return "Getting your current location timed out. Check your location settings and try again.";
    default:
      return "Couldn't get your current location. Check your browser's location settings and try again.";
  }
}

function formatBookingDateTime(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function localDateTime(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function App() {
  const [lots, setLots] = useState<ParkingLot[]>([]);
  const [city, setCity] = useState("");
  const [mapParking, setMapParking] = useState<MapParkingLocation[]>([]);
  const [mapSearchError, setMapSearchError] = useState("");
  const [mapSearchLoading, setMapSearchLoading] = useState(false);
  const [searchedPlace, setSearchedPlace] = useState("");
  const [startsAt, setStartsAt] = useState(() => localDateTime(new Date(Math.ceil(Date.now() / 60_000) * 60_000)));
  const [endsAt, setEndsAt] = useState(() => localDateTime(new Date(Math.ceil(Date.now() / 60_000) * 60_000 + 2 * 60 * 60 * 1000)));
  const [selectedLot, setSelectedLot] = useState<ParkingLot | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [reservedLot, setReservedLot] = useState<ParkingLot | null>(null);
  const [successOpen, setSuccessOpen] = useState(false);
  const [bookingsOpen, setBookingsOpen] = useState(false);
  const [bookingSearchPlate, setBookingSearchPlate] = useState("");
  const [myBookings, setMyBookings] = useState<Reservation[]>([]);
  const [bookingTab, setBookingTab] = useState<BookingTab>("ACTIVE");
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [directionsError, setDirectionsError] = useState("");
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

  const visibleBookings = useMemo(
    () => myBookings.filter((booking) => booking.status === bookingTab),
    [bookingTab, myBookings],
  );

  async function searchMapParking(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const place = city.trim();
    if (!place) {
      setMapSearchError("Enter an area, city, or place name to search.");
      return;
    }

    setMapSearchLoading(true);
    setMapSearchError("");
    setMapParking([]);
    setSearchedPlace(place);
    try {
      const geocodeQuery = new URLSearchParams({
        q: place,
        format: "jsonv2",
        limit: "1",
      });
      const geocodeResponse = await fetch(
        `https://nominatim.openstreetmap.org/search?${geocodeQuery}`,
        { headers: { Accept: "application/json" } },
      );
      if (!geocodeResponse.ok) throw new Error("Place search is temporarily unavailable. Please try again.");
      const places = await geocodeResponse.json() as GeocodedPlace[];
      const matchedPlace = places[0];
      if (!matchedPlace) {
        setMapParking([]);
        setMapSearchError(`Couldn't find "${place}". Try a nearby area or city name.`);
        return;
      }

      const latitude = Number(matchedPlace.lat);
      const longitude = Number(matchedPlace.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
          || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        throw new Error("The place search returned invalid coordinates. Try a different search.");
      }
      const overpassQuery = `[out:json][timeout:20];(nwr["amenity"="parking"](around:5000,${latitude},${longitude}););out center tags 60;`;
      const parkingResponse = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams({ data: overpassQuery }),
      });
      if (!parkingResponse.ok) throw new Error("Parking map search is temporarily unavailable. Please try again.");
      const parkingData = await parkingResponse.json() as { elements?: OpenStreetMapElement[] };
      const results = (parkingData.elements ?? []).flatMap((element): MapParkingLocation[] => {
        const point = element.center ?? (
          element.lat !== undefined && element.lon !== undefined
            ? { lat: element.lat, lon: element.lon }
            : null
        );
        if (!point) return [];
        const tags = element.tags ?? {};
        return [{
          id: `${element.type}-${element.id}`,
          name: tags.name ?? tags.operator ?? "Parking facility",
          address: [tags["addr:street"], tags["addr:housenumber"], tags["addr:city"]]
            .filter(Boolean)
            .join(" ") || matchedPlace.display_name,
          latitude: point.lat,
          longitude: point.lon,
          capacity: tags.capacity,
          operator: tags.operator,
        }];
      });
      setMapParking(results);
    } catch (cause) {
      setMapSearchError(cause instanceof Error
        ? cause.message
        : "Parking map search failed. Please try again.");
    } finally {
      setMapSearchLoading(false);
    }
  }

  function openDirections(
    lot: Pick<ParkingLot, "address" | "city">,
    event: React.MouseEvent<HTMLAnchorElement>,
  ) {
    event.preventDefault();
    setDirectionsError("");
    const mapWindow = window.open("about:blank", "_blank");
    if (!mapWindow) {
      setDirectionsError("Allow pop-ups for this site to open Google Maps directions.");
      return;
    }
    mapWindow.opener = null;
    mapWindow.location.replace(directionsUrl(lot));

    if (!navigator.geolocation) {
      setDirectionsError("Your browser doesn't support location access, so directions are showing the parking destination only.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (mapWindow.closed) return;
        mapWindow.location.replace(
          directionsUrl(lot, `${coords.latitude},${coords.longitude}`),
        );
      },
      (cause) => {
        setDirectionsError(geolocationErrorMessage(cause));
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function submitReservation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLot) return;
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
    if (!selectedLot || paymentSubmitting) return;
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
      const completedReservation = await response.json() as Reservation;
      setReservation(completedReservation);
      setReservedLot(selectedLot);
      setSuccessOpen(true);
      setBookingSearchPlate(completedReservation.vehiclePlate);
      setMyBookings((current) => [
        completedReservation,
        ...current.filter((booking) => booking.reservationId !== completedReservation.reservationId),
      ]);
      setBookingTab(completedReservation.status === "COMPLETED" ? "COMPLETED" : "ACTIVE");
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
      const cancelledReservation = await response.json() as Reservation;
      setReservation(cancelledReservation);
      setMyBookings((current) => current.map((booking) =>
        booking.reservationId === cancelledReservation.reservationId ? cancelledReservation : booking));
      const query = new URLSearchParams({ startsAt, endsAt });
      const refreshed = await fetch(`/api/parking-lots?${query}`);
      if (refreshed.ok) setLots(await refreshed.json() as ParkingLot[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    }
  }

  async function loadMyBookings(plate: string) {
    if (!plate.trim()) {
      setBookingsError("Enter the vehicle plate used for the booking.");
      return;
    }
    setBookingsLoading(true);
    setBookingsError("");
    try {
      const query = new URLSearchParams({ vehiclePlate: plate.trim() });
      const response = await fetch(`/api/reservations?${query}`);
      if (!response.ok) throw new Error("Could not load bookings. Please check the vehicle plate and try again.");
      setMyBookings(await response.json() as Reservation[]);
      setBookingSearchPlate(plate.trim().toUpperCase());
    } catch (cause) {
      setBookingsError(cause instanceof Error ? cause.message : "Something went wrong. Please try again.");
    } finally {
      setBookingsLoading(false);
    }
  }

  function openMyBookings() {
    setBookingsOpen(true);
    if (bookingSearchPlate) void loadMyBookings(bookingSearchPlate);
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
        <button className="my-bookings-trigger" onClick={openMyBookings}>My bookings <ArrowRight size={15} /></button>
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

        <form className="search-panel" aria-label="Search parking" onSubmit={(event) => void searchMapParking(event)}>
          <label className="search-field location-field">
            <span className="field-icon"><MapPin size={18} /></span>
            <span className="field-content"><span className="field-label">WHERE</span>
              <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Area, city, or place name" />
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
          <button className="search-button" type="submit" disabled={mapSearchLoading}>
            <Search size={17} /> {mapSearchLoading ? "Searching..." : "Find a spot"}
          </button>
        </form>

        {error && <div className="notice error-notice" role="alert">{error}</div>}
        {mapSearchError && <div className="notice error-notice" role="alert">{mapSearchError}</div>}
        {directionsError && <div className="notice error-notice" role="alert">{directionsError}</div>}
        {reservation && (
          <div className={`notice reservation-notice ${reservation.status === "CANCELLED" ? "cancelled" : ""}`} role="status">
            <Check size={20} />
            <div><b>{reservation.status === "CANCELLED" ? "Reservation cancelled" : reservation.status === "COMPLETED" ? "Parking completed" : "You're all set!"}</b>
              <span>{reservation.status === "CANCELLED" ? "Your space is available again." : `${reservation.parkingLotName} · ${reservation.vehiclePlate} · ${formatInr(reservation.totalAmount)}`}</span>
            </div>
            {reservation.status !== "CANCELLED" && reservedLot && (
              <a className="maps-button" href={directionsUrl(reservedLot)} target="_blank" rel="noreferrer"
                onClick={(event) => openDirections(reservedLot, event)}>
                Directions from your current location <ExternalLink size={14} />
              </a>
            )}
            {reservation.status === "ACTIVE" && <button className="text-button" onClick={cancelReservation}>Cancel booking</button>}
          </div>
        )}

        {successOpen && reservation && reservedLot && (
          <div className="success-overlay">
            <section className="success-modal" role="dialog" aria-modal="true" aria-labelledby="success-title">
              <span className="success-mark"><Check size={26} /></span>
              <div className="eyebrow section-eyebrow">PAYMENT COMPLETE</div>
              <h2 id="success-title">{reservation.status === "COMPLETED" ? "Parking completed" : "Booking confirmed!"}</h2>
              <p className="success-copy">Your demo payment was successful. No real money was charged.</p>
              <div className="success-summary">
                <span>Parking location</span><strong>{reservation.parkingLotName}</strong>
                <span>Vehicle</span><strong>{reservation.vehiclePlate}</strong>
                <span>Amount</span><strong>{formatInr(reservation.totalAmount)}</strong>
              </div>
              {directionsError && <p className="payment-error" role="alert">{directionsError}</p>}
              <a className="search-button success-directions" href={directionsUrl(reservedLot)} target="_blank" rel="noreferrer"
                onClick={(event) => openDirections(reservedLot, event)}>
                Directions from your current location <ExternalLink size={15} />
              </a>
              <button className="search-button success-bookings" onClick={() => {
                setSuccessOpen(false);
                setBookingsOpen(true);
                void loadMyBookings(reservation.vehiclePlate);
              }}>Check my bookings <ArrowRight size={15} /></button>
              <button className="text-button success-done" onClick={() => setSuccessOpen(false)}>Done</button>
            </section>
          </div>
        )}

        {bookingsOpen && (
          <div className="bookings-overlay">
            <section className="bookings-modal" role="dialog" aria-modal="true" aria-labelledby="bookings-title">
              <div className="bookings-heading">
                <div>
                  <div className="eyebrow section-eyebrow">YOUR PARKING</div>
                  <h2 id="bookings-title">My bookings</h2>
                  <p>Look up bookings with the vehicle plate used when reserving.</p>
                </div>
                <button className="close-button" aria-label="Close my bookings" onClick={() => setBookingsOpen(false)}>×</button>
              </div>
              <form className="bookings-search-form" onSubmit={(event) => {
                event.preventDefault();
                void loadMyBookings(bookingSearchPlate);
              }}>
                <label htmlFor="booking-plate">Vehicle plate</label>
                <div>
                  <input
                    id="booking-plate"
                    maxLength={20}
                    value={bookingSearchPlate}
                    onChange={(event) => setBookingSearchPlate(event.target.value)}
                    placeholder="e.g. ABC-123"
                    required
                  />
                  <button className="search-button" type="submit" disabled={bookingsLoading}>
                    {bookingsLoading ? "Checking..." : "Find bookings"}
                  </button>
                </div>
              </form>
              <p className="booking-privacy-note">Demo lookup uses a vehicle plate; add user accounts and authentication before production.</p>
              {directionsError && <p className="bookings-error" role="alert">{directionsError}</p>}
              {bookingsError && <p className="bookings-error" role="alert">{bookingsError}</p>}
              <div className="booking-tabs" role="tablist" aria-label="Booking status">
                {([
                  ["ACTIVE", "Ongoing"],
                  ["COMPLETED", "Completed"],
                  ["CANCELLED", "Cancelled"],
                ] as const).map(([status, label]) => (
                  <button
                    className={bookingTab === status ? "booking-tab selected" : "booking-tab"}
                    key={status}
                    role="tab"
                    aria-selected={bookingTab === status}
                    onClick={() => setBookingTab(status)}
                  >{label} <span>{myBookings.filter((booking) => booking.status === status).length}</span></button>
                ))}
              </div>
              <div className="booking-list" aria-live="polite">
                {bookingsLoading && <p className="booking-empty">Loading your bookings...</p>}
                {!bookingsLoading && !bookingsError && visibleBookings.length === 0 && (
                  <p className="booking-empty">No {bookingTab.toLowerCase()} bookings found for this plate.</p>
                )}
                {!bookingsLoading && visibleBookings.map((booking) => (
                  <article className="booking-item" key={booking.reservationId}>
                    <div className="booking-item-heading">
                      <div><h3>{booking.parkingLotName}</h3><span>{booking.vehiclePlate}</span></div>
                      <span className={`booking-status ${booking.status.toLowerCase()}`}>
                        {booking.status === "ACTIVE" ? "Ongoing" : booking.status.toLowerCase()}
                      </span>
                    </div>
                    <div className="booking-times">
                      <span><b>Arrival</b>{formatBookingDateTime(booking.startsAt)}</span>
                      <span><b>Leaving</b>{formatBookingDateTime(booking.endsAt)}</span>
                    </div>
                    <div className="booking-item-footer">
                      <strong>{formatInr(booking.totalAmount)}</strong>
                      <a
                        href={directionsUrl({ address: booking.parkingLotAddress, city: booking.parkingLotCity })}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => openDirections(
                          { address: booking.parkingLotAddress, city: booking.parkingLotCity }, event)}
                      >Directions from your current location <ExternalLink size={13} /></a>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        <section id="parking" className="results-section">
          <div className="section-heading">
            <div><div className="eyebrow section-eyebrow">YOUR NEXT STOP</div><h2>Parking near {searchedPlace || "you"}</h2>
              <p>{loading ? "Finding available spaces..." : `${visibleLots.length} spots to make your day easier`}</p>
            </div>
            <span className="live-tag"><span /> LIVE AVAILABILITY</span>
          </div>

          {mapParking.length > 0 && (
            <div className="map-results">
              <div className="map-results-heading">
                <h3>More parking locations nearby</h3>
                <span>OpenStreetMap listings · within 5 km · live availability not provided</span>
              </div>
              <div className="map-parking-list">
                {mapParking.map((location) => (
                  <article className="map-parking-item" key={location.id}>
                    <div className="map-parking-icon"><MapPin size={17} /></div>
                    <div className="map-parking-details">
                      <strong>{location.name}</strong>
                      <span>{location.address}</span>
                      {location.operator && location.operator !== location.name && (
                        <small>Operator: {location.operator}</small>
                      )}
                    </div>
                    <div className="map-parking-status">
                      {location.capacity && <small>Listed capacity: {location.capacity}</small>}
                      <span>Live slots unavailable</span>
                    </div>
                    <a
                      className="map-label"
                      href={`https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=18/${location.latitude}/${location.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >View map <ExternalLink size={13} /></a>
                  </article>
                ))}
              </div>
              <p className="map-attribution">Map data © OpenStreetMap contributors. Public map listings are not bookable through ParkEase.</p>
            </div>
          )}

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
                  <a className="lot-address" href={directionsUrl(lot)} target="_blank" rel="noreferrer"
                    onClick={(event) => openDirections(lot, event)}>
                    <MapPin size={14} />{lot.address}, {lot.city}<span className="map-label">Directions from your current location</span>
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
          {!loading && visibleLots.length === 0 && mapParking.length === 0 && (
            <div className="empty-state">
              <MapPin size={24} />
              <b>{searchedPlace ? "No parking listings found nearby" : "No ParkEase parking found"}</b>
              <span>{searchedPlace ? "Try a nearby area or place name." : "Search a city or place to find mapped parking locations."}</span>
            </div>
          )}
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
                  <div className="eyebrow section-eyebrow">DEMO CHECKOUT</div>
                  <h2 id="payment-title">Scan to continue</h2>
                  <p>{selectedLot.name}</p>
                </div>
                <button className="close-button" aria-label="Close payment" onClick={() => setPaymentOpen(false)}>×</button>
              </div>
              <div className="payment-content">
                <div className="qr-card">
                  <QRCodeSVG
                    value={`PARKEASE-DEMO|INR|${estimatePrice(selectedLot.hourlyRate, startsAt, endsAt)?.toFixed(2) ?? "0.00"}|${paymentReference}`}
                    size={200}
                    level="M"
                    title="ParkEase demo payment QR code"
                  />
                </div>
                <div className="payment-details">
                  <span className="payment-label">AMOUNT DUE</span>
                  <strong>{formatInr(estimatePrice(selectedLot.hourlyRate, startsAt, endsAt) ?? 0)}</strong>
                  <span className="payment-caption">Vehicle: {vehiclePlate.trim().toUpperCase()}</span>
                  <span className="payment-caption">Reference: {paymentReference.slice(0, 8).toUpperCase()}</span>
                  <p className="demo-payment-note">Demo only: this QR is not a UPI/payment request and cannot transfer money. Success is simulated. Do not enter real personal or vehicle details in the public demo.</p>
                  {error && <p className="payment-error" role="alert">{error}</p>}
                  <button className="search-button payment-confirm" onClick={confirmDemoPayment} disabled={paymentSubmitting}>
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
