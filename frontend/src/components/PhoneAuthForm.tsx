import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Phone, User as UserIcon } from 'lucide-react';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { Banner } from './ui/Banner';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { requestPhoneOtp, OtpRequestResult } from '../services/authService';

/**
 * Uber-style mobile login: enter number -> 6-digit code -> (new users: name) -> signed in.
 * Used on both the Login and Signup pages; a number that has no account yet is signed up automatically.
 */
export const PhoneAuthForm: React.FC<{ askNameFirst?: boolean }> = ({ askNameFirst = false }) => {
  const navigate = useNavigate();
  const { loginWithPhone } = useAuth();
  const { hasOnboardedLocation } = useLocationContext();

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [otp, setOtp] = useState<OtpRequestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await requestPhoneOtp(phone.trim());
      setOtp(res);
      setCode('');
      setStep('code');
      setCooldown(res.resendInSeconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onSendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (askNameFirst && name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    void sendCode();
  };

  const onVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return;
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code.');
      return;
    }
    if ((otp.isNewUser || askNameFirst) && name.trim().length < 2) {
      setError('Please enter your name to finish signing up.');
      return;
    }
    setBusy(true);
    try {
      const { isNewUser } = await loginWithPhone(otp.phone, code, name.trim() || undefined);
      navigate(isNewUser || !hasOnboardedLocation ? '/onboarding/location' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'phone') {
    return (
      <form onSubmit={onSendCode} className="qk-stack">
        {error && <Banner tone="danger">{error}</Banner>}
        {askNameFirst && (
          <Input
            label="Full name"
            name="name"
            autoComplete="name"
            placeholder="Ishan Sharma"
            icon={<UserIcon size={17} />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        )}
        <Input
          label="Mobile number"
          type="tel"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          icon={<Phone size={17} />}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
        />
        <Button type="submit" block loading={busy} icon={<ArrowRight size={17} />}>
          Send code
        </Button>
        <p className="qk-caption" style={{ textAlign: 'center' }}>
          We will text you a 6-digit code. New number? We will create your account.
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={onVerify} className="qk-stack">
      {error && <Banner tone="danger">{error}</Banner>}
      {otp?.demoCode ? (
        <Banner tone="warning">
          <strong>Demo mode:</strong> no SMS is sent. Your code is <strong>{otp.demoCode}</strong>.
        </Banner>
      ) : (
        <p className="qk-muted">Enter the code we sent to {otp?.phone}.</p>
      )}
      <Input
        label="6-digit code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="123456"
        icon={<KeyRound size={17} />}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        required
      />
      {otp?.isNewUser && !askNameFirst && (
        <Input
          label="Your name"
          name="name"
          autoComplete="name"
          placeholder="Ishan Sharma"
          icon={<UserIcon size={17} />}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      )}
      <Button type="submit" block loading={busy} icon={<ArrowRight size={17} />}>
        Verify &amp; continue
      </Button>
      <div className="qk-between">
        <Button type="button" variant="ghost" size="sm" onClick={() => { setStep('phone'); setError(null); }}>
          Change number
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={cooldown > 0 || busy} onClick={() => void sendCode()}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </Button>
      </div>
    </form>
  );
};
