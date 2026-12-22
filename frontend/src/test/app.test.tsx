import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { LocationProvider } from '../context/LocationContext';
import { BootSplash } from '../components/BootSplash';
import { LoginPage } from '../pages/LoginPage';
import { LocationOnboardingPage } from '../pages/LocationOnboardingPage';

function renderWithProviders(initialPath: string) {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <LocationProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
              <Route path="/" element={<BootSplash />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/onboarding/location" element={<LocationOnboardingPage />} />
            </Routes>
          </MemoryRouter>
        </LocationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('QuickKart frontend foundation', () => {
  it('renders the animated splash screen branding and honesty notice', () => {
    renderWithProviders('/');
    expect(screen.getByText(/Smart rides, fair fuel-based fares/i)).toBeInTheDocument();
    expect(screen.getByText(/Fares from real distance/i)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /Loading QuickKart/i })).toBeInTheDocument();
  });

  it('offers mobile-number login first, with a send-code button', () => {
    renderWithProviders('/login');
    expect(screen.getByLabelText(/Mobile number/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send code/i })).toBeInTheDocument();
  });

  it('renders login form with accessible email and password fields', () => {
    renderWithProviders('/login');
    fireEvent.click(screen.getByRole('tab', { name: /Email/i }));
    expect(screen.getByLabelText(/Email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign in/i })).toBeInTheDocument();
  });

  it('renders location onboarding with foreground GPS and place search', () => {
    renderWithProviders('/onboarding/location');
    expect(screen.getByText(/Detect Current GPS Location/i)).toBeInTheDocument();
    expect(screen.getByText(/Search for a place/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Use my current location/i })).toBeInTheDocument();
  });
});
