import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const STATUS_BADGE = {
  available: 'badge-green',
  occupied: 'badge-blue',
  maintenance: 'badge-amber',
};

export default function BedsPage({ user, notify }) {
  const [beds, setBeds] = useState([]);
  const [wards, setWards] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const isAdmin = user.role === 'admin';

  const load = async (st = statusFilter, tp = typeFilter) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (st) qs.set('status', st);
      if (tp) qs.set('type', tp);
      const [bedsRes, wardsRes] = await Promise.all([
        api.listBeds(qs.toString()),
        api.listWards(),
      ]);
      setBeds(bedsRes.data.items);
      setWards(wardsRes.data.items);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleMaintenance = async (bed) => {
    const next = bed.status === 'maintenance' ? 'available' : 'maintenance';
    try {
      await api.updateBedStatus(bed._id, next);
      notify('success', `${bed.bedNumber} set to ${next}`);
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">Wards & Beds ({beds.length})</h2>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {wards.map((w) => w.name).join(' · ')}
          </div>
        </div>
        <div className="toolbar">
          <select
            className="select"
            style={{ width: 140 }}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              load(e.target.value, typeFilter);
            }}
          >
            <option value="">All Status</option>
            <option value="available">Available</option>
            <option value="occupied">Occupied</option>
            <option value="maintenance">Maintenance</option>
          </select>
          <select
            className="select"
            style={{ width: 130 }}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              load(statusFilter, e.target.value);
            }}
          >
            <option value="">All Types</option>
            <option value="general">General</option>
            <option value="cabin">Cabin</option>
            <option value="icu">ICU</option>
          </select>
          <button className="btn btn-secondary btn-sm" onClick={() => load()}>
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading beds...</div>
      ) : (
        <div className="bed-grid">
          {beds.map((bed) => (
            <div key={bed._id} className={`bed-tile ${bed.status}`}>
              <div className="bed-num">
                <span>{bed.bedNumber}</span>
                <span className={`badge ${STATUS_BADGE[bed.status] || 'badge-gray'}`}>
                  {bed.status}
                </span>
              </div>
              <div className="bed-meta">{bed.ward?.name || 'Ward'}</div>
              <div className="bed-meta" style={{ textTransform: 'capitalize' }}>
                {bed.type} · <strong>{bed.pricePerDay}/day</strong>
              </div>
              {isAdmin && bed.status !== 'occupied' && (
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 6 }}
                  onClick={() => toggleMaintenance(bed)}
                >
                  {bed.status === 'maintenance' ? 'Set Available' : 'Set Maintenance'}
                </button>
              )}
              {isAdmin && bed.status === 'occupied' && (
                <div className="bed-meta" style={{ marginTop: 6, color: '#2563eb' }}>
                  Locked while occupied
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
