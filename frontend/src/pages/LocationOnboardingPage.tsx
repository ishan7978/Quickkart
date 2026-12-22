import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crosshair, MapPin, Navigation, Search } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Banner } from '../components/ui/Banner';
import { useGeolocation } from '../hooks/useGeolocation';
import { useLocationContext } from '../context/LocationContext';
import { searchPlaces } from '../services/locationService';
import { placeName } from '../utils/place';
import { GeocodeResult } from '../types';

export const LocationOnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { setPickup, markLocationOnboarded } = useLocationContext();
  const gps = useGeolocation();

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const [results, setResults] = useState<GeocodeResult[]>([]);

  const handleUseGps = async () => {
    const detected = await gps.detectCurrentLocation();
    if (detected) {
      setPickup(detected);
      markLocationOnboarded();
      navigate('/dashboard');
    }
  };

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 2) return;

    setSearching(true);
    setSearchMessage(null);
    setResults([]);
    try {
      const res = await searchPlaces(query.trim());
      if (res.status === 'available' && res.results.length > 0) {
        setResults(res.results);
      } else {
        setSearchMessage(
          res.reason ?? 'No matching places found. Try a landmark, area or street name.'
        );
      }
    } catch (err) {
      setSearchMessage(
        err instanceof Error
          ? err.message
          : 'Place search is unavailable right now. Please try again.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSelectPlace = (place: GeocodeResult) => {
    setPickup({
      label: 'Selected Pickup',
      address: place.address,
      latitude: place.latitude,
      longitude: place.longitude,
      source: place.source
    });
    markLocationOnboarded();
    navigate('/dashboard');
  };

  return (
    <div className="qk-auth-shell qk-animate-in" style={{ justifyContent: 'flex-start' }}>
      <div className="qk-between">
        <BrandLogo size={38} showText />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            markLocationOnboarded();
            navigate('/dashboard');
          }}
        >
          Skip for now
        </Button>
      </div>

      <div className="qk-stack-sm">
        <h1 className="qk-title-lg">Choose your pickup location</h1>
        <p className="qk-muted">
          QuickKart requests <strong>foreground-only</strong> location access only when
          you ask to detect GPS, or you can search and select manually.
        </p>
      </div>

      <Card variant="hero" className="qk-stack">
        <div className="qk-row">
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              background: 'var(--qk-primary)',
              color: 'var(--qk-on-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Crosshair size={21} />
          </div>
          <div>
            <h2 className="qk-title-md">Detect Current GPS Location</h2>
            <p className="qk-caption">Uses explicit Android foreground permission</p>
          </div>
        </div>

        {gps.error && <Banner tone="danger">{gps.error}</Banner>}
        {gps.inaccurateWarning && <Banner tone="warning">{gps.inaccurateWarning}</Banner>}

        <Button
          block
          loading={gps.loading}
          onClick={handleUseGps}
          icon={<Navigation size={16} />}
        >
          Use my current location
        </Button>
      </Card>

      <Card variant="elevated" className="qk-stack">
        <div className="qk-row">
          <MapPin size={19} color="var(--qk-cyan)" />
          <div>
            <h2 className="qk-title-md">Search for a place</h2>
            <p className="qk-caption">
              Type a landmark, area or street name
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="qk-row">
          <div style={{ flex: 1 }}>
            <Input
              aria-label="Search pickup address"
              placeholder="Search landmark or street..."
              icon={<Search size={16} />}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" loading={searching}>
            Search
          </Button>
        </form>

        {searchMessage && <Banner tone="info">{searchMessage}</Banner>}

        {results.length > 0 && (
          <div className="qk-stack-sm">
            {results.map((item) => (
              <button
                key={item.placeId}
                type="button"
                className="qk-btn qk-btn-secondary qk-btn-block"
                style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                onClick={() => handleSelectPlace(item)}
              >
                <MapPin size={15} />
                <span style={{ fontSize: '0.86rem' }}>{placeName(item, item.address)}</span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
