import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const EMPTY_FORM = {
  name: '',
  dob: '1995-01-01',
  gender: 'male',
  phone: '',
  bloodGroup: 'O+',
  address: '',
  allergies: '',
};

export default function PatientsPage({ user, notify, onOpenRecords }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [gender, setGender] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const canWrite = user.role === 'admin' || user.role === 'staff';
  const canDelete = user.role === 'admin';
  const canReadRecords = user.role === 'admin' || user.role === 'doctor';

  const load = async (s = search, bg = bloodGroup, g = gender) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: '50' });
      if (s.trim()) qs.set('search', s.trim());
      if (bg) qs.set('bloodGroup', bg);
      if (g) qs.set('gender', g);
      const res = await api.listPatients(qs.toString());
      setPatients(res.data.items);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        dob: form.dob,
        gender: form.gender,
        phone: form.phone,
        bloodGroup: form.bloodGroup,
        address: form.address,
        allergies: form.allergies
          ? form.allergies.split(',').map((x) => x.trim()).filter(Boolean)
          : [],
      };
      const res = await api.createPatient(payload);
      notify('success', `Registered ${res.data.patientId} — ${res.data.name}`);
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Soft-delete patient ${p.patientId} (${p.name})?`)) return;
    try {
      await api.deletePatient(p._id);
      notify('success', `Soft-deleted ${p.patientId}`);
      load();
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Patients ({patients.length})</h2>
          <div className="toolbar">
            <input
              className="input"
              style={{ width: 210 }}
              placeholder="Search name, phone, ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
            <select
              className="select"
              style={{ width: 120 }}
              value={bloodGroup}
              onChange={(e) => {
                setBloodGroup(e.target.value);
                load(search, e.target.value, gender);
              }}
            >
              <option value="">All Blood</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
            <select
              className="select"
              style={{ width: 115 }}
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                load(search, bloodGroup, e.target.value);
              }}
            >
              <option value="">All Gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <button className="btn btn-secondary btn-sm" onClick={() => load()}>
              Search
            </button>
            {canWrite && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowForm((v) => !v)}
              >
                {showForm ? 'Close' : '+ Register Patient'}
              </button>
            )}
          </div>
        </div>

        {showForm && canWrite && (
          <form
            onSubmit={handleCreate}
            style={{
              padding: 16,
              background: '#f8fafc',
              borderRadius: 10,
              border: '1px solid #e2e8f0',
              marginBottom: 18,
            }}
          >
            <div className="form-grid">
              <div className="field">
                <label>Full Name *</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Date of Birth *</label>
                <input
                  className="input"
                  type="date"
                  required
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Gender *</label>
                <select
                  className="select"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Phone *</label>
                <input
                  className="input"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Blood Group</label>
                <select
                  className="select"
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Allergies (comma separated)</label>
                <input
                  className="input"
                  placeholder="Penicillin, Aspirin"
                  value={form.allergies}
                  onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label>Address</label>
              <input
                className="input"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <button className="btn btn-primary" type="submit">
              Save Patient
            </button>
          </form>
        )}

        {loading ? (
          <div className="empty-state">Loading patients...</div>
        ) : patients.length === 0 ? (
          <div className="empty-state">No patients found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Gender</th>
                  <th>Blood</th>
                  <th>Phone</th>
                  <th>Allergies</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p._id}>
                    <td className="mono">{p.patientId}</td>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {p.address || '—'}
                      </div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{p.gender}</td>
                    <td>
                      <span className="badge badge-teal">{p.bloodGroup}</span>
                    </td>
                    <td>{p.phone}</td>
                    <td>{p.allergies?.length ? p.allergies.join(', ') : 'None'}</td>
                    <td>
                      <div className="toolbar">
                        {canReadRecords && (
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => onOpenRecords(p._id)}
                          >
                            Records
                          </button>
                        )}
                        {canDelete && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(p)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
