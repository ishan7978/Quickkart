import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, Car, Crosshair, MapPin, Search, User } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Banner } from '../components/ui/Banner';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { reverseGeocodePoint, searchPlaces } from '../services/locationService';
import { looksLikeCoordinates, placeName } from '../utils/place';
import { GeocodeResult } from '../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pickup, destination, setPickup, setDestination, swapLocations } =
    useLocationContext();
  const gps = useGeolocation();

  const [editingField, setEditingField] = useState<'pickup' | 'destination' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  // If a saved location only has coordinates, look up its real name.
  useEffect(() => {
    if (pickup && looksLikeCoordinates(pickup.address)) {
      reverseGeocodePoint(pickup.latitude, pickup.longitude)
        .then((rev) => {
          if (rev.status === 'available' && rev.address) {
            setPickup({ ...pickup, address: rev.address, source: rev.source ?? pickup.source });
          }
        })
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup?.latitude, pickup?.longitude]);

  const handleDetectPickup = async () => {
    const loc = await gps.detectCurrentLocation();
    if (loc) {
      setPickup(loc);
    }
  };

  const openEditor = (field: 'pickup' | 'destination') => {
    setEditingField(field);
    setSearchQuery('');
    setSearchResults([]);
    setSearchNotice(null);
  };

  const handlePlaceSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setSearchNotice(null);
    setSearchResults([]);
    try {
      const res = await searchPlaces(searchQuery.trim());
      if (res.status === 'available' && res.results.length > 0) {
        setSearchResults(res.results);
      } else {
        setSearchNotice(
          res.reason ?? 'No results found. Try a landmark, area or street name.'
        );
      }
    } catch (err) {
      setSearchNotice(
        err instanceof Error ? err.message : 'Location search unavailable.'
      );
    } finally {
      setSearching(false);
    }
  };

  const canCompare = Boolean(pickup && destination);

  return (
    <AppShell
      rightSlot={
        <Button
          variant="secondary"
          size="sm"
          icon={<User size={15} />}
          onClick={() => navigate('/profile')}
        >
          {user ? user.name.split(' ')[0] : 'Profile'}
        </Button>
      }
    >
      <div className="qk-animate-in">
        <p className="qk-caption">QuickKart</p>
        <h1 className="qk-title-xl" style={{ fontSize: '1.75rem' }}>
          Where are you <span className="qk-gradient-text">heading?</span>
        </h1>
      </div>

      {gps.error && <Banner tone="danger">{gps.error}</Banner>}
      {gps.inaccurateWarning && <Banner tone="warning">{gps.inaccurateWarning}</Banner>}

      <Card variant="hero" className="qk-stack qk-animate-in qk-delay-1">
        <div className="qk-between">
          <div style={{ flex: 1 }}>
            <div className="qk-row" style={{ gap: 12 }}>
              <span className="qk-dot-blue" />
              <button
                type="button"
                onClick={() => openEditor('pickup')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  textAlign: 'left',
                  padding: 0,
                  cursor: 'pointer',
                  flex: 1
                }}
              >
                <div className="qk-caption">Pickup location (tap to edit)</div>
                <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                  {pickup ? placeName(pickup) : 'Select pickup location'}
                </div>
              </button>
            </div>

            <div className="qk-route-connector" />

            <div className="qk-row" style={{ gap: 12 }}>
              <span className="qk-dot-cyan" />
              <button
                type="button"
                onClick={() => openEditor('destination')}
                style={{
                  background: 'transparent',
                  border: 'none',
                  textAlign: 'left',
                  padding: 0,
                  cursor: 'pointer',
                  flex: 1
                }}
              >
                <div className="qk-caption">Destination (tap to edit)</div>
                <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                  {destination ? placeName(destination, 'Selected destination') : 'Where to?'}
                </div>
              </button>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            aria-label="Swap pickup and destination"
            onClick={swapLocations}
            disabled={!pickup && !destination}
            icon={<ArrowUpDown size={15} />}
          >
            Swap
          </Button>
        </div>

        <div className="qk-grid-2">
          <Button
            variant="secondary"
            size="sm"
            loading={gps.loading}
            onClick={handleDetectPickup}
            icon={<Crosshair size={15} />}
          >
            Use my location
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!canCompare}
            onClick={() => navigate('/ride')}
            icon={<Car size={15} />}
          >
            Find rides
          </Button>
        </div>

        {!canCompare && (
          <p className="qk-caption">
            Choose a pickup and destination to see fares and book a ride.
          </p>
        )}
      </Card>

      {editingField && (
        <Card variant="elevated" className="qk-stack">
          <div className="qk-between">
            <h2 className="qk-title-md">
              Set {editingField === 'pickup' ? 'pickup' : 'destination'}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setEditingField(null)}>
              Close
            </Button>
          </div>

          <form onSubmit={handlePlaceSearch} className="qk-row">
            <div style={{ flex: 1 }}>
              <Input
                placeholder="Search a place, area or landmark"
                icon={<Search size={16} />}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" loading={searching}>
              Find
            </Button>
          </form>

          {searchNotice && <Banner tone="info">{searchNotice}</Banner>}

          {searchResults.length > 0 && (
            <div className="qk-stack-sm">
              {searchResults.map((place) => (
                <button
                  key={place.placeId}
                  type="button"
                  className="qk-btn qk-btn-secondary qk-btn-block"
                  style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                  onClick={() => {
                    const point = {
                      label: editingField === 'pickup' ? 'Pickup' : 'Destination',
                      address: place.address,
                      latitude: place.latitude,
                      longitude: place.longitude,
                      source: place.source
                    };
                    if (editingField === 'pickup') setPickup(point);
                    if (editingField === 'destination') setDestination(point);
                    setEditingField(null);
                  }}
                >
                  <MapPin size={14} />
                  <span style={{ fontSize: '0.85rem' }}>{placeName(place, place.address)}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
    </AppShell>
  );
};
