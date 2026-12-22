import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Banner } from '../components/ui/Banner';
import { requestPasswordReset } from '../services/authService';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not submit reset request right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="qk-auth-shell qk-animate-in">
      <div className="qk-stack-sm" style={{ alignItems: 'center', textAlign: 'center' }}>
        <BrandLogo size={48} showText />
        <h1 className="qk-title-lg" style={{ marginTop: 8 }}>
          Reset password
        </h1>
        <p className="qk-muted">
          Password-reset email delivery is not enabled on this server yet. You can still submit a request, but no reset link will be sent until an email provider is configured.
        </p>
      </div>

      {error && <Banner tone="danger">{error}</Banner>}
      {message && <Banner tone="info">{message}</Banner>}

      <Card variant="elevated">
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

          <Button type="submit" block loading={submitting} icon={<Send size={16} />}>
            Request reset link
          </Button>
        </form>
      </Card>

      <Link
        to="/login"
        className="qk-row"
        style={{ justifyContent: 'center', fontWeight: 600, fontSize: '0.9rem' }}
      >
        <ArrowLeft size={16} /> Back to sign in
      </Link>
    </div>
  );
};
