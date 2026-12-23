import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function DashboardPage({ notify }) {
  const [beds, setBeds] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [bedsRes, statsRes] = await Promise.all([
        api.getDashboardBeds(),
        api.getDashboardStats(),
      ]);
      setBeds(bedsRes.data);
      setStats(statsRes.data);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return <div className="card">Loading dashboard...</div>;
  }

  return (
    <>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Beds</div>
          <div className="stat-value">{beds?.total ?? 0}</div>
          <div className="stat-hint">
            {beds?.available ?? 0} available · {beds?.maintenance ?? 0} maintenance
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Bed Occupancy</div>
          <div className="stat-value">{beds?.occupancyPercent ?? 0}%</div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${beds?.occupancyPercent ?? 0}%` }} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Currently Admitted</div>
          <div className="stat-value">{stats?.currentlyAdmitted ?? 0}</div>
          <div className="stat-hint">Today: {stats?.admissionsToday ?? 0} admitted</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Discharges Today</div>
          <div className="stat-value">{stats?.dischargesToday ?? 0}</div>
          <div className="stat-hint">Avg stay: {stats?.averageLengthOfStay ?? 0} days</div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Occupancy by Bed Type</h2>
            <button className="btn btn-secondary btn-sm" onClick={load}>
              Refresh
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Total</th>
                  <th>Occupied</th>
                  <th>Available</th>
                  <th>Maint.</th>
                  <th>Occupancy</th>
                </tr>
              </thead>
              <tbody>
                {(beds?.byType || []).map((row) => (
                  <tr key={row.type}>
                    <td>
                      <span className="badge badge-teal">{row.type}</span>
                    </td>
                    <td>{row.total}</td>
                    <td>{row.occupied}</td>
                    <td>{row.available}</td>
                    <td>{row.maintenance}</td>
                    <td>{row.occupancyPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Occupancy by Ward</h2>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ward</th>
                  <th>Total</th>
                  <th>Occupied</th>
                  <th>Available</th>
                  <th>Occupancy</th>
                </tr>
              </thead>
              <tbody>
                {(beds?.byWard || []).map((row) => (
                  <tr key={row.wardId}>
                    <td>
                      <strong>{row.wardName}</strong>
                    </td>
                    <td>{row.total}</td>
                    <td>{row.occupied}</td>
                    <td>{row.available}</td>
                    <td>{row.occupancyPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
