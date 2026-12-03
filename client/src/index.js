import React from 'react';
import ReactDOM from 'react-dom/client';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import App from './App';
import './styles.css';

// 💡 Stripe Publishable Key lives in client/.env as REACT_APP_STRIPE_PUBLISHABLE_KEY
const publishableKey = process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY;

if (!publishableKey) {
  console.warn('No REACT_APP_STRIPE_PUBLISHABLE_KEY found — Stripe will be in demo mode.');
}

const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Elements stripe={stripePromise}>
      <App />
    </Elements>
  </React.StrictMode>
);
