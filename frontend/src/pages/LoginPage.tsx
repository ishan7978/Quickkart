import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Banner } from '../components/ui/Banner';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { PhoneAuthForm } from '../components/PhoneAuthForm';
import { AuthMethod, AuthMethodTabs } from '../components/AuthMethodTabs';
import { isApiConfigured } from '../services/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { hasOnboardedLocation } = useLocationContext();

  const [method, setMethod] = useState<AuthMethod>('phone');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const apiReady = isApiConfigured();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(hasOnboardedLocation ? '/dashboard' : '/onboarding/location', {
        replace: true
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="qk-auth-shell qk-animate-in">
      <div className="qk-stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
        <BrandLogo size={54} showText />
        <h1 className="qk-title-lg" style={{ marginTop: 8 }}>
          Welcome back
        </h1>
        <p className="qk-muted">
          Sign in to book rides and see fuel-based fares.
        </p>
      </div>

      {!apiReady && (
        <Banner tone="warning">
          <strong>Backend URL missing:</strong> Set <code>VITE_API_BASE_URL</code> to
          your deployed HTTPS backend to enable live authentication.
        </Banner>
      )}

      {method === 'email' && error && <Banner tone="danger">{error}</Banner>}

      <Card variant="elevated" className="qk-stack">
        <AuthMethodTabs value={method} onChange={(m) => { setMethod(m); setError(null); }} />
        {method === 'phone' && <PhoneAuthForm />}
        {method === 'email' && (
        <form onSubmit={handleSubmit} className="qk-stack">
          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@example.com"
            icon={<Mail size={17} />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            icon={<Lock size={17} />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <div className="qk-between">
            <span className="qk-caption">Protected by JWT &amp; bcrypt</span>
            <Link to="/forgot-password" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            block
            loading={submitting}
            icon={<ArrowRight size={17} />}
          >
            Sign in
          </Button>
        </form>
        )}
      </Card>

      <div className="qk-stack-sm" style={{ textAlign: 'center' }}>
        <p className="qk-muted">
          New to QuickKart?{' '}
          <Link to="/signup" style={{ fontWeight: 600 }}>
            Create account
          </Link>
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/onboarding/location')}
        >
          Continue without account (view integration status)
        </Button>
      </div>
    </div>
  );
};
