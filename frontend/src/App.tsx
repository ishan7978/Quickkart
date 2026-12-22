import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { BootSplash } from './components/BootSplash';
import { SplashPage } from './pages/SplashPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LocationOnboardingPage } from './pages/LocationOnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { RidePage } from './pages/RidePage';
import { AssistantPage } from './pages/AssistantPage';
import { ProfilePage } from './pages/ProfilePage';

export const App: React.FC = () => (
  <ThemeProvider>
    <AuthProvider>
      <LocationProvider>
        <BrowserRouter>
          <BootSplash />
          <Routes>
            <Route path="/" element={<SplashPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/onboarding/location" element={<LocationOnboardingPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/ride" element={<RidePage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/compare" element={<Navigate to="/ride" replace />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LocationProvider>
    </AuthProvider>
  </ThemeProvider>
);

export default App;
