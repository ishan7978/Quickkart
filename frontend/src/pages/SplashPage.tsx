import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';

/**
 * Root route redirector. The visual animated splash overlay is rendered globally
 * by <BootSplash /> inside App.tsx on every full page load/refresh.
 */
export const SplashPage: React.FC = () => {
  const navigate = useNavigate();
  const { loading, isAuthenticated } = useAuth();
  const { hasOnboardedLocation, loading: locationLoading } = useLocationContext();

  useEffect(() => {
    if (loading || locationLoading) return;
    if (isAuthenticated) {
      navigate(hasOnboardedLocation ? '/dashboard' : '/onboarding/location', {
        replace: true
      });
    } else {
      navigate('/login', { replace: true });
    }
  }, [loading, locationLoading, isAuthenticated, hasOnboardedLocation, navigate]);

  return null;
};
