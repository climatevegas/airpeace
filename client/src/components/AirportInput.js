import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE } from '../api';

/**
 * Airport/city autocomplete — type 2+ letters (city, airport name, country or
 * IATA code) and pick a suggestion, exactly like airline booking widgets.
 * Free-typed 3-letter codes (e.g. "LOS") are also accepted.
 */
const AirportInput = ({ label, value, onChange, placeholder = 'City or airport' }) => {
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);
  const debounceRef = useRef(null);

  // Keep the input in sync when the parent resets the form (e.g. swap button)
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  // Close the dropdown on outside click
  useEffect(() => {
    const onClickAway = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickAway);
    return () => document.removeEventListener('mousedown', onClickAway);
  }, []);

  const fetchSuggestions = useCallback(async (q) => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    try {
      const { data } = await axios.get(`${API_BASE}/flights/airports`, { params: { q } });
      setResults(data.airports || []);
      setOpen(true);
      setActive(-1);
    } catch {
      setResults([]);
    }
  }, []);

  const handleChange = (e) => {
    const raw = e.target.value;
    // Allow typing words (city names) AND 3-letter codes
    const next = raw.length <= 3 ? raw.toUpperCase() : raw;
    setQuery(next);
    onChange(next); // parent always receives what was typed (code or text)
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(next), 250);
  };

  const handleSelect = (airport) => {
    onChange(airport.code); // search uses the IATA code
    setQuery(`${airport.city} (${airport.code})`);
    setResults([]);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      handleSelect(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="booking-field autocomplete" ref={boxRef}>
      <label htmlFor={`airport-${label}`}>{label}</label>
      <input
        id={`airport-${label}`}
        className="booking-input"
        value={query}
        onChange={handleChange}
        onFocus={() => results.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        required
      />
      {open && results.length > 0 && (
        <ul className="ac-list" role="listbox">
          {results.map((a, i) => (
            <li
              key={`${a.code}-${a.name}`}
              className={`ac-item ${i === active ? 'active' : ''}`}
              onClick={() => handleSelect(a)}
            >
              <span className="ac-code">{a.code}</span>
              <span className="ac-city">{a.city}</span>
              <span className="ac-name">
                {a.name}
                {a.country ? ` · ${a.country}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AirportInput;
