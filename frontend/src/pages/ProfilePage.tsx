import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, MapPin, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLocationContext } from '../context/LocationContext';
import {
  createSavedLocation,
  deleteSavedLocation,
  listSavedLocations
} from '../services/locationService';
import { getApiBaseUrl, isApiHttpsConfigured } from '../services/api';
import { SavedLocation, ThemePreference } from '../types';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { preference, resolvedTheme, setPreference } = useTheme();
  const { pickup, setPickup } = useLocationContext();

  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [locError, setLocError] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [savingLoc, setSavingLoc] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    listSavedLocations()
      .then((res) => setSavedLocations(res.locations))
      .catch((err) =>
        setLocError(err instanceof Error ? err.message : 'Unable to load saved places.')
      );
  }, [isAuthenticated]);

  const handleSaveCurrentPickup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pickup || !newLabel.trim()) return;
    setSavingLoc(true);
    setLocError(null);
    try {
      const { location } = await createSavedLocation({
        label: newLabel.trim(),
        address: pickup.address,
        latitude: pickup.latitude,
        longitude: pickup.longitude,
        source: pickup.source
      });
      setSavedLocations((prev) => [location, ...prev]);
      setNewLabel('');
    } catch (err) {
      setLocError(err instanceof Error ? err.message : 'Could not save location.');
    } finally {
      setSavingLoc(false);
    }
  };

  const handleDeleteLocation = async (id: string) => {
    try {
      await deleteSavedLocation(id);
      setSavedLocations((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setLocError(err instanceof Error ? err.message : 'Could not delete location.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: React.ReactNode;
  }> = [
    { value: 'system', label: 'System', icon: <Monitor size={15} /> },
    { value: 'light', label: 'Light', icon: <Sun size={15} /> },
    { value: 'dark', label: 'Dark', icon: <Moon size={15} /> }
  ];

  const apiBase = getApiBaseUrl();

  return (
    <AppShell title="Profile & Settings" subtitle="Theme, saved places & security">
      <Card variant="hero" className="qk-stack-sm">
        <div className="qk-between">
          <div>
            <h2 className="qk-title-md">{user ? user.name : 'Guest Session'}</h2>
            <p className="qk-caption">
              {user ? (user.email ?? user.phone ?? '') : 'Sign in to sync saved locations & history'}
            </p>
          </div>
          <Badge tone={isAuthenticated ? 'success' : 'info'}>
            {isAuthenticated ? 'Authenticated' : 'Guest'}
          </Badge>
        </div>

        {isAuthenticated ? (
          <Button
            variant="danger"
            size="sm"
            icon={<LogOut size={15} />}
            onClick={handleLogout}
          >
            Sign out
          </Button>
        ) : (
          <Button size="sm" onClick={() => navigate('/login')}>
            Sign in / Create account
          </Button>
        )}
      </Card>

      <Card variant="elevated" className="qk-stack-sm">
        <div className="qk-between">
          <h2 className="qk-title-md">Appearance</h2>
          <span className="qk-caption">Active: {resolvedTheme}</span>
        </div>
        <p className="qk-caption">
          Defaults to your Android system light/dark theme automatically.
        </p>
        <div className="qk-row" style={{ gap: 8 }}>
          {themeOptions.map((opt) => (
            <Button
              key={opt.value}
              variant={preference === opt.value ? 'primary' : 'secondary'}
              size="sm"
              style={{ flex: 1 }}
              icon={opt.icon}
              onClick={() => setPreference(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </Card>

      <Card variant="elevated" className="qk-stack-sm">
        <h2 className="qk-title-md">Saved Locations</h2>
        {locError && <Banner tone="warning">{locError}</Banner>}

        {!isAuthenticated ? (
          <p className="qk-caption">Sign in to store favorite pickup points.</p>
        ) : (
          <>
            {pickup && (
              <form onSubmit={handleSaveCurrentPickup} className="qk-row">
                <div style={{ flex: 1 }}>
                  <Input
                    placeholder="Label current pickup (e.g. Home)"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm" loading={savingLoc}>
                  Save
                </Button>
              </form>
            )}

            {savedLocations.length === 0 ? (
              <p className="qk-caption">No saved locations yet.</p>
            ) : (
              savedLocations.map((loc) => (
                <div key={loc.id} className="qk-between" style={{ padding: '6px 0' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPickup({
                        label: loc.label,
                        address: loc.address,
                        latitude: loc.latitude,
                        longitude: loc.longitude,
                        source: loc.source
                      });
                      navigate('/dashboard');
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      textAlign: 'left',
                      padding: 0,
                      cursor: 'pointer',
                      flex: 1
                    }}
                  >
                    <div className="qk-row" style={{ gap: 6, fontWeight: 600 }}>
                      <MapPin size={14} color="var(--qk-cyan)" />
                      {loc.label}
                    </div>
                    <div className="qk-caption">{loc.address}</div>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${loc.label}`}
                    icon={<Trash2 size={14} />}
                    onClick={() => handleDeleteLocation(loc.id)}
                  >
                    Delete
                  </Button>
                </div>
              ))
            )}
          </>
        )}
      </Card>

      <Card className="qk-stack-sm">
        <div className="qk-between">
          <h2 className="qk-title-md">Backend Connection</h2>
          <Badge tone={isApiHttpsConfigured() ? 'success' : 'warning'}>
            {isApiHttpsConfigured() ? 'HTTPS Ready' : 'Not HTTPS'}
          </Badge>
        </div>
        <p className="qk-caption">
          Endpoint: <code>{apiBase || 'Not configured (VITE_API_BASE_URL)'}</code>
        </p>
        <p className="qk-caption">
          Android builds must connect to a publicly hosted HTTPS backend (e.g. Render),
          never localhost or private LAN IPs.
        </p>
      </Card>
    </AppShell>
  );
};
