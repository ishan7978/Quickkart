import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User, UserPlus } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Banner } from '../components/ui/Banner';
import { PhoneAuthForm } from '../components/PhoneAuthForm';
import { AuthMethod, AuthMethodTabs } from '../components/AuthMethodTabs';
import { useAuth } from '../context/AuthContext';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [method, setMethod] = useState<AuthMethod>('phone');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }

    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/onboarding/location', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create account. Please try again.'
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
          Create your account
        </h1>
        <p className="qk-muted">
          Save pickup points, book rides and personalize theme settings.
        </p>
      </div>

      {method === 'email' && error && <Banner tone="danger">{error}</Banner>}

      <Card variant="elevated" className="qk-stack">
        <AuthMethodTabs value={method} onChange={(m) => { setMethod(m); setError(null); }} />
        {method === 'phone' && <PhoneAuthForm askNameFirst />}
        {method === 'email' && (
        <form onSubmit={handleSubmit} className="qk-stack">
          <Input
            label="Full name"
            type="text"
            name="name"
            autoComplete="name"
            placeholder="Ishan Sharma"
            icon={<User size={17} />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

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
            autoComplete="new-password"
            placeholder="At least 8 chars, letter + number"
            icon={<Lock size={17} />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            block
            loading={submitting}
            icon={<UserPlus size={17} />}
          >
            Create account
          </Button>
        </form>
        )}
      </Card>

      <p className="qk-muted" style={{ textAlign: 'center' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ fontWeight: 600 }}>
          Sign in
        </Link>
      </p>
    </div>
  );
};
