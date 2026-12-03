import React, { useState, useEffect } from 'react';
import Home from './pages/Home';
import Checkout from './pages/Checkout';
import Header from './components/Header';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import { hasClaimedDiscount, setClaimedDiscount, getPreferredCurrency, setPreferredCurrency, getUserId, fetchClaimStatus, clearAuth } from './api';

/**
 * Global state:
 *  - which flight(s) the user selected (Home ⇄ Checkout).
 *    One-way  → a single flight object.
 *    Round trip → { outbound, return, tripType: 'return' }.
 *  - whether the 30% discount was claimed (badge + claim button)
 *  - the signed-in account ({ user } | null) + the auth modal
 * Auth token lives in an HttpOnly cookie — the browser sends it automatically.
 */
const App = () => {
  const [selection, setSelection] = useState(null);
  const [discountClaimed, setDiscountClaimed] = useState(hasClaimedDiscount);
  const [discountLoading, setDiscountLoading] = useState(true);
  const [user, setUser] = useState(null); // signed-in account { userId, firstName, email, ... }
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  // Verify the discount claim with the server — never trust localStorage alone.
  useEffect(() => {
    const verifyClaim = async () => {
      const userId = getUserId();
      const { claimed, source } = await fetchClaimStatus(userId);
      if (claimed && !hasClaimedDiscount()) setClaimedDiscount();
      setDiscountClaimed(claimed);
      setDiscountLoading(false);
    };
    verifyClaim();
  }, []);

  // Load the signed-in user from the server (HttpOnly cookie is sent automatically)
  useEffect(() => {
    const loadUser = async () => {
      try {
        const res = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/auth/me`, {
          credentials: 'include', // sends the HttpOnly cookie
        });
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    };
    loadUser();
  }, []);

  const handleDiscountClaimed = () => setDiscountClaimed(true);
  const handleCurrencyChange = (code) => setCurrency(setPreferredCurrency(code));
  const [currency, setCurrency] = useState(getPreferredCurrency);

  const handleAuthed = (savedUser) => {
    setUser(savedUser);
    setAuthOpen(false);
  };
  const handleSignOut = async () => {
    await clearAuth();
    setUser(null);
    setAuthOpen(false);
  };

  const authModal = (
    <AuthModal
      open={authOpen}
      user={user}
      onClose={() => setAuthOpen(false)}
      onAuthed={handleAuthed}
      onSignOut={handleSignOut}
      isLoading={authLoading}
    />
  );

  if (selection) {
    return (
      <div className="page">
        <Header
          isNewUser={false}
          currency={currency}
          onCurrencyChange={handleCurrencyChange}
          user={user}
          onAuthClick={() => setAuthOpen(true)}
        />
        <main className="container checkout-page">
          <Checkout
            selection={selection}
            onBack={() => setSelection(null)}
            displayCurrency={currency}
            user={user || null}
            onSignIn={() => setAuthOpen(true)}
            onSignOut={handleSignOut}
          />
        </main>
        <Footer />
        {authModal}
      </div>
    );
  }

  return (
    <div className="page">
      <Header
        isNewUser={!discountClaimed && !authLoading}
        onDiscountClaimed={handleDiscountClaimed}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        user={user}
        onAuthClick={() => setAuthOpen(true)}
      />
      <Home discountClaimed={discountClaimed} onSelectFlight={setSelection} currency={currency} />
      <Footer />
      {authModal}
    </div>
  );
};

export default App;
