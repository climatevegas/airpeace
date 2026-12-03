import React, { useState } from 'react';
import { API_BASE, getUserId, apiFetch, setClaimedDiscount, CURRENCIES } from '../api';

const Header = ({ isNewUser, onDiscountClaimed, currency, onCurrencyChange, user, onAuthClick }) => {
  const [loading, setLoading] = useState(false);

  // Handle the claim button click
  const handleClaimDiscount = async () => {
    setLoading(true);
    try {
      // Calls /api/booking/claim-discount (NOT /api/users/...) and sends a
      // userId so the backend knows who claimed.
      const response = await apiFetch(`${API_BASE}/booking/claim-discount`, {
        method: 'POST',
        body: JSON.stringify({ userId: getUserId() }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Error claiming discount');
      }

      const data = await response.json();
      setClaimedDiscount();
      onDiscountClaimed();

      alert(`🎉 ${data.message}`);
    } catch (error) {
      console.error('Error claiming discount:', error);
      alert('❌ Error claiming discount. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Top utility bar — mirrors flyairpeace.com */}
      <div className="topbar">
        <div className="topbar-inner">
          <a href="#peace-advantage">Peace Advantage</a>
          <a href="#terms">Terms and Conditions</a>
          <div className="topbar-right">
            <label className="currency-switch" title="Show prices in your currency">
              <span>Currency</span>
              <select
                aria-label="Display currency"
                value={currency || 'USD'}
                onChange={(e) => onCurrencyChange && onCurrencyChange(e.target.value)}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </label>
            <div className="lang-switch">
              <span className="lang active">EN</span>
              <span className="lang-sep">|</span>
              <span className="lang">PT</span>
            </div>
          </div>
        </div>
      </div>

      <header className="main-header">
        <div className="header-content">
          <a className="logo" href="/">
            <span className="logo-mark">✈</span>
            <span className="logo-text">
              air<strong>peace</strong>
            </span>
          </a>
          <nav>
            <ul className="nav-links">
              <li><a href="#book" className="active">Book Flight</a></li>
              <li><a href="#promos">Promos &amp; Deals</a></li>
              <li><a href="#destinations">Destinations</a></li>
              <li><a href="#peace-advantage">Peace Advantage</a></li>
              <li><a href="#contact">Contact</a></li>
              <li>
                {/* Opens the sign in / create account / my account modal */}
                <button
                  type="button"
                  className="nav-auth"
                  onClick={() => onAuthClick && onAuthClick()}
                  title={user ? 'My account' : 'Sign in or create an account'}
                >
                  👤 {user ? `Hi, ${user.firstName || user.email}` : 'Sign In'}
                </button>
              </li>
            </ul>

            {/* Claim button only shows for first-time visitors */}
            {isNewUser && (
              <button
                className="btn-claim-discount"
                onClick={handleClaimDiscount}
                disabled={loading}
              >
                {loading ? 'Claiming...' : 'Claim 30% OFF'}
              </button>
            )}
          </nav>
        </div>
      </header>
    </>
  );
};

export default Header;
