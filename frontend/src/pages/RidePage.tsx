import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Fuel, Navigation, RefreshCw, Star, X, Zap } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { RideMap } from '../components/RideMap';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { useLocationContext } from '../context/LocationContext';
import { useRiderSearch } from '../hooks/useRiderSearch';
import { fetchFareQuote } from '../services/rideService';
import { setLatestTrip } from '../services/tripContext';
import { placeName } from '../utils/place';
import { FareOption, FareQuote } from '../types';

const EMOJI: Record<string, string> = {
  'bike-petrol': '🏍️',
  'bike-ev': '🛵',
  'auto-petrol': '🛺',
  'auto-diesel': '🛺',
  'auto-ev': '🛺',
  'cab-petrol': '🚕',
  'cab-diesel': '🚖',
  'cab-ev': '🚘'
};
const rupee = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export const RidePage: React.FC = () => {
  const navigate = useNavigate();
  const { pickup, destination } = useLocationContext();

  const [quote, setQuote] = useState<FareQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>('cab-petrol');

  const loadQuote = useCallback(async () => {
    if (!pickup || !destination) return;
    setLoading(true);
    setError(null);
    try {
      setQuote(await fetchFareQuote({ pickup, destination }));
    } catch (err) {
      setQuote(null);
      setError(err instanceof Error ? err.message : 'Could not calculate the route and fare.');
    } finally {
      setLoading(false);
    }
  }, [pickup, destination]);

  useEffect(() => {
    loadQuote();
  }, [loadQuote]);

  // Share the current trip and fares with the Assistant tab
  useEffect(() => {
    if (!quote || !pickup || !destination) return;
    setLatestTrip({
      pickup: placeName(pickup),
      destination: placeName(destination, 'Selected destination'),
      distanceKm: quote.distanceKm,
      durationMinutes: Math.max(1, Math.round(quote.durationSeconds / 60)),
      options: quote.options.map((o) => ({ name: o.name, fuelType: o.fuelType, fare: o.fare })),
      note: quote.note.slice(0, 400),
      routeSource: quote.routeSource
    });
  }, [quote, pickup, destination]);

  const selected: FareOption | undefined = useMemo(
    () => quote?.options.find((o) => o.id === selectedId) ?? quote?.options[0],
    [quote, selectedId]
  );

  const search = useRiderSearch(
    pickup,
    destination,
    quote?.path ?? null,
    quote?.distanceKm ?? 0,
    selected ? { id: selected.id, fuelType: selected.fuelType } : null
  );
  const booking = search.phase !== 'idle';

  if (!pickup || !destination) {
    return (
      <AppShell title="Book a ride">
        <Card variant="elevated" className="qk-stack">
          <div className="qk-row">
            <AlertTriangle size={20} color="var(--qk-warning)" />
            <h2 className="qk-title-md">Pickup &amp; destination required</h2>
          </div>
          <p className="qk-muted">Choose where you are and where you want to go first.</p>
          <Button block onClick={() => navigate('/dashboard')}>Go to home</Button>
        </Card>
      </AppShell>
    );
  }

  const minutes = quote ? Math.max(1, Math.round(quote.durationSeconds / 60)) : null;

  return (
    <AppShell
      title={
        search.phase === 'idle' ? 'Choose a ride'
          : search.phase === 'searching' ? 'Finding your ride'
          : search.phase === 'found' ? 'Rider on the way'
          : search.phase === 'arrived' ? 'Rider has arrived'
          : search.phase === 'trip' ? 'On trip'
          : 'Trip completed'
      }
      subtitle={quote ? `${quote.distanceKm} km · about ${minutes} min` : 'Calculating route…'}
      rightSlot={
        !booking && (
          <Button variant="secondary" size="sm" loading={loading} onClick={loadQuote} icon={<RefreshCw size={14} />}>
            Refresh
          </Button>
        )
      }
    >
      <Card className="qk-stack-sm">
        <div className="qk-row"><span className="qk-dot-blue" /><span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{placeName(pickup)}</span></div>
        <div className="qk-route-connector" />
        <div className="qk-row"><span className="qk-dot-cyan" /><span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{placeName(destination, 'Selected destination')}</span></div>
      </Card>

      <RideMap
        pickup={pickup}
        destination={destination}
        path={quote?.path ?? null}
        riders={search.riders}
        scanning={search.phase === 'searching'}
        following={search.phase === 'found' || search.phase === 'trip'}
        radiusMeters={search.radius}
        riderEmoji={EMOJI[selected?.id ?? 'cab-petrol']}
        height={booking ? 320 : 260}
      />

      {error && (
        <Banner tone="danger">
          <strong>Could not get the route</strong>
          <div style={{ marginTop: 4 }}>{error}</div>
        </Banner>
      )}

      {search.phase === 'searching' && (
        <Card variant="elevated" className="qk-stack">
          <div className="qk-between">
            <div>
              <h2 className="qk-title-md">{search.message}</h2>
              <p className="qk-caption">{selected?.name} · {selected && rupee(selected.fare)}</p>
            </div>
            <Navigation size={22} color="var(--qk-electric-blue)" />
          </div>
          <div className="qk-finding-bar" aria-hidden="true"><div /></div>
          <Button variant="secondary" block icon={<X size={15} />} onClick={search.cancel}>Cancel request</Button>
        </Card>
      )}

      {(search.phase === 'found' || search.phase === 'arrived' || search.phase === 'trip') && search.rider && selected && (
        <Card variant="hero" className="qk-stack">
          <div className="qk-row" style={{ gap: 8 }}>
            <CheckCircle2 size={20} color="var(--qk-success)" />
            <h2 className="qk-title-md">
              {search.phase === 'found' && `Rider is arriving in ${search.etaMinutes} min`}
              {search.phase === 'arrived' && 'Your rider is at the pickup point'}
              {search.phase === 'trip' &&
                `${search.tripLeftKm.toFixed(1)} km left · about ${Math.max(1, Math.round((search.tripLeftKm / (quote?.distanceKm || 1)) * (minutes ?? 1)))} min`}
            </h2>
          </div>
          <div className="qk-between">
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{search.rider.name}</div>
              <div className="qk-row qk-caption" style={{ gap: 6 }}>
                <Star size={12} /> {search.rider.rating} · {search.rider.trips.toLocaleString('en-IN')} trips
              </div>
            </div>
            <Badge tone="success">{rupee(selected.fare)}</Badge>
          </div>
          <div className="qk-between">
            <div>
              <div style={{ fontWeight: 600 }}>{search.rider.vehicle}</div>
              <div className="qk-caption">{search.rider.plate}</div>
            </div>
            {search.phase !== 'trip' && (
              <div style={{ textAlign: 'right' }}>
                <div className="qk-caption">Share this OTP at pickup</div>
                <div className="qk-otp">{search.rider.otp}</div>
              </div>
            )}
          </div>
          {search.phase === 'arrived' && (
            <Button block onClick={search.startTrip} icon={<Navigation size={15} />}>Rider verified OTP · start trip</Button>
          )}
          {search.phase !== 'trip' && (
            <Button variant="danger" block icon={<X size={15} />} onClick={search.cancel}>Cancel ride</Button>
          )}
        </Card>
      )}

      {search.phase === 'done' && selected && quote && (
        <Card variant="hero" className="qk-stack">
          <div className="qk-row" style={{ gap: 8 }}>
            <CheckCircle2 size={20} color="var(--qk-success)" />
            <h2 className="qk-title-md">You reached {placeName(destination, 'your destination')}</h2>
          </div>
          <div className="qk-between"><span className="qk-caption">Distance</span><span>{quote.distanceKm} km</span></div>
          <div className="qk-between"><span className="qk-caption">Total fare</span><span className="qk-fare">{rupee(selected.fare)}</span></div>
          <Button block onClick={search.cancel}>Done</Button>
        </Card>
      )}

      {!booking && quote && selected && (
        <>
          <Card className="qk-stack-sm">
            <div className="qk-row qk-caption" style={{ gap: 8 }}>
              <Fuel size={14} />
              <span>
                {quote.fuelRates.city} · Petrol ₹{quote.fuelRates.petrolPerLitre}/L · Diesel ₹{quote.fuelRates.dieselPerLitre}/L · EV ₹{quote.fuelRates.evPerKwh}/kWh
                <br />
                {quote.fuelRates.source === 'live' && `Live petrol & diesel rates for ${quote.fuelRates.city} · updated ${quote.fuelRates.asOf}`}
                {quote.fuelRates.source === 'live' && quote.fuelRates.usedDefaultCity && ` · no price listed for ${quote.fuelRates.pickupArea}, using ${quote.fuelRates.city}`}
                {quote.fuelRates.source === 'ai' && `Petrol & diesel looked up on the web by AI · ${quote.fuelRates.asOf}`}
                {quote.fuelRates.source === 'fallback' && `Petrol & diesel rates as last set ${quote.fuelRates.asOf} (live lookup unavailable)`}
                {quote.fuelRates.evSource === 'ai' ? ' · EV rate looked up by AI' : ' · EV: standard public-charger rate'}
              </span>
            </div>
            {quote.routeSource === 'estimated' && (
              <p className="qk-caption">Routing service unreachable: distance is an approximate straight-line estimate, so fares are approximate.</p>
            )}
          </Card>

          <div className="qk-stack-sm" role="radiogroup" aria-label="Ride options">
            {quote.options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={o.id === selected.id}
                className={`qk-option ${o.id === selected.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(o.id)}
              >
                <div className="qk-row" style={{ gap: 12 }}>
                  <span style={{ fontSize: 26 }}>{EMOJI[o.id]}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {o.name} {o.fuelType === 'ev' && <Zap size={13} color="var(--qk-success)" />}
                    </div>
                    <div className="qk-caption">{o.description}</div>
                  </div>
                </div>
                <div className="qk-fare">{rupee(o.fare)}</div>
              </button>
            ))}
          </div>

          <Card className="qk-stack-sm">
            <h3 className="qk-title-md" style={{ fontSize: '0.95rem' }}>How {rupee(selected.fare)} is calculated</h3>
            <div className="qk-between qk-caption"><span>Base fare</span><span>{rupee(selected.breakdown.baseFare)}</span></div>
            <div className="qk-between qk-caption"><span>{selected.energyRateLabel} · {quote.distanceKm} km</span><span>{rupee(Math.round(selected.breakdown.energyCost))}</span></div>
            <div className="qk-between qk-caption"><span>Driver, upkeep &amp; service</span><span>{rupee(Math.round(selected.breakdown.serviceCost))}</span></div>
            <div className="qk-between qk-caption"><span>Travel time · {minutes} min</span><span>{rupee(Math.round(selected.breakdown.timeCost))}</span></div>
            {selected.breakdown.minimumFareApplied && <p className="qk-caption">Minimum fare applied for short trips.</p>}
          </Card>

          <Button block onClick={search.start}>Book {selected.name} · {rupee(selected.fare)}</Button>
        </>
      )}

      {booking && (
        <p className="qk-caption" style={{ textAlign: 'center' }}>
          Workshop demo: rider matching is simulated. Fares are calculated from real road distance and fuel rates.
        </p>
      )}
    </AppShell>
  );
};
