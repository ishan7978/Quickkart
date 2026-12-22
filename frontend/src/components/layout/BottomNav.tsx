import React from 'react';
import { NavLink } from 'react-router-dom';
import { Car, Home, MessageCircle, User } from 'lucide-react';

const navItems = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/ride', label: 'Ride', icon: Car },
  { to: '/assistant', label: 'Assistant', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: User }
];

export const BottomNav: React.FC = () => (
  <nav className="qk-bottom-nav" aria-label="Primary navigation">
    <div className="qk-bottom-nav-inner">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `qk-nav-item ${isActive ? 'active' : ''}`}
          >
            {({ isActive }) => (
              <>
                <Icon size={24} strokeWidth={isActive ? 2.6 : 1.9} />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </div>
  </nav>
);
