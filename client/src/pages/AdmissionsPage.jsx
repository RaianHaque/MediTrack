import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function AdmissionsPage({ user, notify }) {
  const [admissions, setAdmissions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({ patientId: '', bedId: '', doctorId: '', reason: '' });
  const [transferTarget, setTransferTarget] = useState({});
  const [loading, setLoading] = useState(true);

  const canManage = user.role === 'admin' || user.role === 'staff';

  const load = async (st = statusFilter) => {
    setLoading(true);
    try {
      const [admRes, patRes, bedRes, docRes] = await Promise.all([
        api.listAdmissions(st ? `status=${st}` : ''),
        api.listPatients('limit=100'),
        api.listBeds('status=available'),
        api.listDoctors(),
      ]);
      setAdmissions(admRes.data.items);
      setPatients(patRes.data.items);
      setAvailableBeds(bedRes.data.items);
      setDoctors(docRes.data.items);

      setForm((prev) => ({
        ...prev,
        patientId: prev.patientId || patRes.data.items[0]?._id || '',
        bedId: bedRes.data.items.some((b) => b._id === prev.bedId)
          ? prev.bedId
          : bedRes.data.items[0]?._id || '',
        doctorId: prev.doctorId || docRes.data.items[0]?._id || '',
      }));
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdmit = async (e) => {
    e.preventDefault();
    try {
      await api.admit(form);
      notify('success', 'Patient admitted and bed occupied atomically.');
      setForm((prev) => ({ ...prev, reason: '' }));
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleTransfer = async (adm) => {
    const newBedId = transferTarget[adm._id] || availableBeds[0]?._id;
    if (!newBedId) return notify('error', 'No available bed to transfer to.');
    try {
      await api.transfer(adm._id, newBedId);
      notify('success', 'Patient transferred to new bed.');
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDischarge = async (adm) => {
    const summary = window.prompt('Discharge summary:', 'Patient stable and discharged');
    if (summary === null) return;
    try {
      const res = await api.discharge(adm._id, summary);
      notify(
        'success',
        `Discharged ${adm.patient?.name || ''} · ${res.data.days} day(s) · Total Bill: ${res.data.totalBill}`
      );
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <>
      {canManage && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Admit Patient</h2>
            <span className="badge badge-green">{availableBeds.length} beds free</span>
          </div>
          <form onSubmit={handleAdmit}>
            <div className="form-grid">
              <div className="field">
                <label>Patient</label>
                <select
                  className="select"
                  required
                  value={form.patientId}
                  onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                >
                  {patients.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.patientId} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Available Bed</label>
                <select
                  className="select"
                  required
                  value={form.bedId}
                  onChange={(e) => setForm({ ...form, bedId: e.target.value })}
                >
                  {availableBeds.length === 0 ? (
                    <option value="">No beds available</option>
                  ) : (
                    availableBeds.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.bedNumber} ({b.type} · {b.pricePerDay}/day)
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="field">
                <label>Doctor</label>
                <select
                  className="select"
                  required
                  value={form.doctorId}
                  onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                >
                  {doctors.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name} ({d.specialization || 'Doctor'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Reason *</label>
                <input
                  className="input"
                  required
                  placeholder="Chest pain monitoring"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </div>
            </div>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={!availableBeds.length}
            >
              Admit Patient
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Admissions ({admissions.length})</h2>
          <div className="toolbar">
            <select
              className="select"
              style={{ width: 140 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                load(e.target.value);
              }}
            >
              <option value="">All Status</option>
              <option value="admitted">Admitted</option>
              <option value="discharged">Discharged</option>
            </select>
            <button className="btn btn-secondary btn-sm" onClick={() => load()}>
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Loading admissions...</div>
        ) : admissions.length === 0 ? (
          <div className="empty-state">No admissions yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Status</th>
                  <th>Bed Stays</th>
                  <th>Bill</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {admissions.map((adm) => {
                  const currentStay = adm.bedStays?.[adm.bedStays.length - 1];
                  return (
                    <tr key={adm._id}>
                      <td>
                        <strong>{adm.patient?.name || 'Unknown'}</strong>
                        <div className="mono" style={{ color: '#64748b' }}>
                          {adm.patient?.patientId}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>{adm.reason}</div>
                      </td>
                      <td>{adm.doctor?.name || '—'}</td>
                      <td>
                        <span
                          className={`badge ${
                            adm.status === 'admitted' ? 'badge-blue' : 'badge-gray'
                          }`}
                        >
                          {adm.status}
                        </span>
                      </td>
                      <td>
                        {adm.bedStays?.map((s, idx) => (
                          <div key={idx} style={{ fontSize: 12 }}>
                            <strong>{s.bed?.bedNumber || 'Bed'}</strong> ({s.pricePerDay}/day)
                            {s.to ? ' · closed' : ' · current'}
                          </div>
                        ))}
                        {!currentStay && '—'}
                      </td>
                      <td>
                        {adm.status === 'discharged' ? (
                          <>
                            <strong>{adm.totalBill}</strong>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {adm.days} day(s)
                            </div>
                          </>
                        ) : (
                          <span style={{ color: '#64748b' }}>Pending</span>
                        )}
                      </td>
                      {canManage && (
                        <td>
                          {adm.status === 'admitted' ? (
                            <div className="toolbar">
                              <select
                                className="select"
                                style={{ width: 130, padding: '5px 8px', fontSize: 12 }}
                                value={transferTarget[adm._id] || availableBeds[0]?._id || ''}
                                onChange={(e) =>
                                  setTransferTarget({
                                    ...transferTarget,
                                    [adm._id]: e.target.value,
                                  })
                                }
                              >
                                {availableBeds.map((b) => (
                                  <option key={b._id} value={b._id}>
                                    {b.bedNumber} ({b.pricePerDay})
                                  </option>
                                ))}
                              </select>
                              <button
                                className="btn btn-secondary btn-sm"
                                disabled={!availableBeds.length}
                                onClick={() => handleTransfer(adm)}
                              >
                                Transfer
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDischarge(adm)}
                              >
                                Discharge
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                              {adm.dischargeSummary || 'Discharged'}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
