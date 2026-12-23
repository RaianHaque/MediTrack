import React, { useState } from 'react';
import { api, setSession } from '../api.js';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@meditrack.com', password: 'Admin@123' },
  { label: 'Doctor', email: 'doctor@meditrack.com', password: 'Doctor@123' },
  { label: 'Staff', email: 'staff@meditrack.com', password: 'Staff@123' },
];

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('admin@meditrack.com');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setSession(res.data.token, res.data.user);
      onLogin(res.data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="brand-mark">
          <div className="brand-icon">M+</div>
          <div className="brand-title">MediTrack</div>
        </div>
        <p className="brand-sub">
          Hospital portal for patient records, bed capacity, admissions, and billing.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="demo-roles">
          <div className="demo-roles-label">Quick fill seeded accounts</div>
          <div className="demo-grid">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.label}
                type="button"
                className="demo-btn"
                onClick={() => {
                  setEmail(acct.email);
                  setPassword(acct.password);
                  setError('');
                }}
              >
                {acct.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
