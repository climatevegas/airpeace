import React from 'react';

const Footer = () => (
  <footer className="site-footer" id="contact">
    <div className="footer-grid">
      <div className="footer-col">
        <h4>Explore</h4>
        <ul>
          <li><a href="#book">Book a Flight</a></li>
          <li><a href="#promos">Promos &amp; Deals</a></li>
          <li><a href="#destinations">Destinations</a></li>
          <li><a href="#peace-advantage">Peace Advantage</a></li>
        </ul>
      </div>
      <div className="footer-col">
        <h4>Support</h4>
        <ul>
          <li><a href="#manage">Manage Booking</a></li>
          <li><a href="#checkin">Online Check-In</a></li>
          <li><a href="#baggage">Baggage Allowance</a></li>
          <li><a href="#contact">Contact Us</a></li>
        </ul>
      </div>
      <div className="footer-col">
        <h4>Company</h4>
        <ul>
          <li><a href="#about">About Airpeace</a></li>
          <li><a href="#corporate">Corporate</a></li>
          <li><a href="#careers">Careers</a></li>
          <li><a href="#terms">Terms and Conditions</a></li>
        </ul>
      </div>
      <div className="footer-col">
        <h4>Stay Updated</h4>
        <p className="footer-note">Subscribe for new routes and exclusive promos.</p>
        <form className="newsletter" onSubmit={(e) => e.preventDefault()}>
          <input type="email" placeholder="Email Address" aria-label="Email Address" required />
          <button type="submit" className="btn-subscribe">Subscribe</button>
        </form>
      </div>
    </div>
    <div className="footer-bottom">
      <p>© {new Date().getFullYear()} Airpeace. All rights reserved.</p>
    </div>
  </footer>
);

export default Footer;
