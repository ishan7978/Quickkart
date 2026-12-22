import React, { useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { isApiConfigured } from '../services/api';
import { fetchProvidersStatus } from '../services/rideService';

const MIN_SPLASH_MS = 2400;
const EXIT_TRANSITION_MS = 360;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function getStageLabel(percent: number): string {
  if (percent < 32) return 'Initializing QuickKart';
  if (percent < 66) return 'Checking secure session';
  if (percent < 98) return 'Verifying provider availability';
  return 'Ready';
}

interface BootSplashProps {
  onComplete?: () => void;
}

/**
 * Full-screen GPU-composited splash overlay mounted once per full page load/refresh.
 * Plays on EVERY browser refresh regardless of current route, without re-triggering
 * during normal in-app navigation.
 */
export const BootSplash: React.FC<BootSplashProps> = ({ onComplete }) => {
  const { loading: authLoading } = useAuth();

  const [stageLabel, setStageLabel] = useState('Initializing QuickKart');
  const [minTimeDone, setMinTimeDone] = useState(false);
  const [providersChecked, setProvidersChecked] = useState(!isApiConfigured());
  const [exiting, setExiting] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const barFillRef = useRef<HTMLDivElement | null>(null);
  const barTrackRef = useRef<HTMLDivElement | null>(null);
  const pctRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef(0);
  const stageRef = useRef('Initializing QuickKart');

  const authLoadingRef = useRef(authLoading);
  authLoadingRef.current = authLoading;

  const providersCheckedRef = useRef(providersChecked);
  providersCheckedRef.current = providersChecked;

  const applyProgress = (value: number) => {
    if (value <= progressRef.current) return;
    progressRef.current = value;

    const fraction = Math.min(Math.max(value / 100, 0), 1);
    if (barFillRef.current) {
      barFillRef.current.style.transform = `scaleX(${fraction})`;
    }
    if (barTrackRef.current) {
      barTrackRef.current.setAttribute('aria-valuenow', String(Math.round(value)));
    }
    if (pctRef.current) {
      pctRef.current.textContent = `${Math.round(value)}%`;
    }

    const nextStage = getStageLabel(value);
    if (nextStage !== stageRef.current) {
      stageRef.current = nextStage;
      setStageLabel(nextStage);
    }
  };

  // Non-blocking backend readiness ping so startup reflects real availability.
  useEffect(() => {
    if (!isApiConfigured()) {
      setProvidersChecked(true);
      return;
    }

    let active = true;
    const timeoutId = window.setTimeout(() => {
      if (active) setProvidersChecked(true);
    }, 2000);

    fetchProvidersStatus()
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (active) setProvidersChecked(true);
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, []);

  // Direct DOM + GPU transform animation loop (locked 60fps, zero React re-renders per frame).
  useEffect(() => {
    let rafId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const ratio = Math.min(elapsed / MIN_SPLASH_MS, 1);
      const eased = easeOutCubic(ratio);
      const stillLoading = authLoadingRef.current || !providersCheckedRef.current;

      const target = stillLoading ? Math.min(eased * 92, 92) : eased * 100;
      applyProgress(target);

      if (ratio >= 1) {
        setMinTimeDone(true);
        if (!stillLoading) {
          applyProgress(100);
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Once minimum duration + real checks finish, lock at 100% and fade out smoothly.
  useEffect(() => {
    if (!minTimeDone || authLoading || !providersChecked) return;

    applyProgress(100);

    const beginExitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 160);

    const unmountTimer = window.setTimeout(() => {
      setDismissed(true);
      onComplete?.();
    }, 160 + EXIT_TRANSITION_MS);

    return () => {
      window.clearTimeout(beginExitTimer);
      window.clearTimeout(unmountTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minTimeDone, authLoading, providersChecked]);

  if (dismissed) {
    return null;
  }

  return (
    <div
      className={`qk-splash ${exiting ? 'qk-splash-exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
    >
      <div className="qk-splash-backdrop" aria-hidden="true">
        <div className="qk-splash-grid" />
        <div className="qk-splash-aura qk-splash-aura-1" />
        <div className="qk-splash-aura qk-splash-aura-2" />
      </div>

      <div aria-hidden="true" style={{ height: 12 }} />

      <div className="qk-splash-center">
        <div className="qk-splash-stage">
          <div className="qk-splash-pulse" aria-hidden="true" />
          <div className="qk-splash-pulse qk-splash-pulse-2" aria-hidden="true" />
          <div className="qk-splash-orbit" aria-hidden="true">
            <span className="qk-splash-bead" />
          </div>
          <div className="qk-splash-orbit-inner" aria-hidden="true" />
          <div className="qk-splash-ring">
            <BrandLogo size={64} />
          </div>
        </div>

        <div className="qk-stack-sm" style={{ alignItems: 'center' }}>
          <h1 className="qk-splash-wordmark">
            Quick<span className="qk-sheen-text">Kart</span>
          </h1>
          <p className="qk-splash-tagline">
            Smart rides, fair fuel-based fares
          </p>
        </div>

        <div className="qk-splash-loader">
          <div
            ref={barTrackRef}
            className="qk-splash-bar"
            role="progressbar"
            aria-label="Loading QuickKart"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
          >
            <div ref={barFillRef} className="qk-splash-bar-fill" />
          </div>
          <div className="qk-splash-meta">
            <span>{stageLabel}</span>
            <span ref={pctRef} className="qk-splash-percent">
              0%
            </span>
          </div>
        </div>
      </div>

      <div className="qk-splash-footer">
        <span className="qk-splash-dot" aria-hidden="true" />
        <span>Fares from real distance &amp; fuel rates</span>
      </div>
    </div>
  );
};
