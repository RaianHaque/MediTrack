import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const EMPTY_RX = { medicine: '', dose: '', frequency: '', days: 5 };

export default function RecordsPage({ user, initialPatientId, notify }) {
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(initialPatientId || '');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [vitals, setVitals] = useState({ bp: '120/80', pulse: 78, temp: 36.8, spo2: 98 });
  const [rxList, setRxList] = useState([{ ...EMPTY_RX }]);
  const [notes, setNotes] = useState('');

  const allowed = user.role === 'doctor' || user.role === 'admin';

  useEffect(() => {
    if (!allowed) return;
    api
      .listPatients('limit=100')
      .then((res) => {
        setPatients(res.data.items);
        if (!selectedPatient && res.data.items.length) {
          setSelectedPatient(res.data.items[0]._id);
        }
      })
      .catch((err) => notify('error', err.message));
  }, [allowed]);

  const loadRecords = async (pid = selectedPatient) => {
    if (!pid || !allowed) return;
    setLoading(true);
    try {
      const res = await api.listPatientRecords(pid);
      setRecords(res.data.items);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedPatient) loadRecords(selectedPatient);
  }, [selectedPatient]);

  if (!allowed) {
    return (
      <div className="card">
        <div className="alert alert-info" style={{ marginBottom: 0 }}>
          <strong>403 Restricted:</strong> Medical records can only be viewed or created by{' '}
          <strong>doctor</strong> and <strong>admin</strong> accounts. Your current role is{' '}
          <strong>{user.role}</strong>.
        </div>
      </div>
    );
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const prescription = rxList
        .filter((r) => r.medicine.trim() && r.dose.trim() && r.frequency.trim())
        .map((r) => ({ ...r, days: Number(r.days) || 1 }));

      await api.createRecord(selectedPatient, {
        symptoms,
        diagnosis,
        vitals: {
          bp: vitals.bp,
          pulse: Number(vitals.pulse),
          temp: Number(vitals.temp),
          spo2: Number(vitals.spo2),
        },
        prescription,
        notes,
      });

      notify('success', 'Medical record saved (audit log recorded).');
      setSymptoms('');
      setDiagnosis('');
      setNotes('');
      setRxList([{ ...EMPTY_RX }]);
      loadRecords();
    } catch (err) {
      notify('error', err.message);
    }
  };

  return (
    <>
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Patient Medical Records</h2>
          <select
            className="select"
            style={{ width: 260 }}
            value={selectedPatient}
            onChange={(e) => setSelectedPatient(e.target.value)}
          >
            {patients.map((p) => (
              <option key={p._id} value={p._id}>
                {p.patientId} — {p.name}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={handleCreate}
          style={{
            padding: 16,
            background: '#f8fafc',
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            marginBottom: 20,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 12 }}>New Medical Record</div>
          <div className="form-grid">
            <div className="field">
              <label>Symptoms *</label>
              <input
                className="input"
                required
                placeholder="Fever and cough"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Diagnosis *</label>
              <input
                className="input"
                required
                placeholder="Acute bronchitis"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label>BP</label>
              <input
                className="input"
                value={vitals.bp}
                onChange={(e) => setVitals({ ...vitals, bp: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Pulse</label>
              <input
                className="input"
                type="number"
                value={vitals.pulse}
                onChange={(e) => setVitals({ ...vitals, pulse: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Temp (°C)</label>
              <input
                className="input"
                type="number"
                step="0.1"
                value={vitals.temp}
                onChange={(e) => setVitals({ ...vitals, temp: e.target.value })}
              />
            </div>
            <div className="field">
              <label>SpO2 (%)</label>
              <input
                className="input"
                type="number"
                value={vitals.spo2}
                onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Prescription</label>
            {rxList.map((rx, idx) => (
              <div className="rx-row" key={idx}>
                <input
                  className="input"
                  placeholder="Medicine"
                  value={rx.medicine}
                  onChange={(e) => {
                    const next = [...rxList];
                    next[idx] = { ...rx, medicine: e.target.value };
                    setRxList(next);
                  }}
                />
                <input
                  className="input"
                  placeholder="Dose"
                  value={rx.dose}
                  onChange={(e) => {
                    const next = [...rxList];
                    next[idx] = { ...rx, dose: e.target.value };
                    setRxList(next);
                  }}
                />
                <input
                  className="input"
                  placeholder="Frequency"
                  value={rx.frequency}
                  onChange={(e) => {
                    const next = [...rxList];
                    next[idx] = { ...rx, frequency: e.target.value };
                    setRxList(next);
                  }}
                />
                <input
                  className="input"
                  type="number"
                  min="1"
                  placeholder="Days"
                  value={rx.days}
                  onChange={(e) => {
                    const next = [...rxList];
                    next[idx] = { ...rx, days: e.target.value };
                    setRxList(next);
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setRxList(rxList.filter((_, i) => i !== idx))}
                  disabled={rxList.length === 1}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => setRxList([...rxList, { ...EMPTY_RX }])}
            >
              + Add Medicine
            </button>
          </div>

          <div className="field">
            <label>Notes</label>
            <textarea
              className="textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button className="btn btn-primary" type="submit" disabled={!selectedPatient}>
            Save Record
          </button>
        </form>

        {loading ? (
          <div className="empty-state">Loading records...</div>
        ) : records.length === 0 ? (
          <div className="empty-state">No medical records for this patient yet.</div>
        ) : (
          records.map((rec) => (
            <div className="record-card" key={rec._id}>
              <div className="card-header" style={{ marginBottom: 8 }}>
                <div>
                  <strong>{rec.diagnosis}</strong>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    Symptoms: {rec.symptoms}
                  </div>
                </div>
                <span className="badge badge-teal">
                  {rec.doctor?.name || 'Doctor'}
                </span>
              </div>
              {rec.vitals && (
                <div className="vitals-row">
                  <span className="vital-pill">BP: {rec.vitals.bp || '—'}</span>
                  <span className="vital-pill">Pulse: {rec.vitals.pulse ?? '—'}</span>
                  <span className="vital-pill">Temp: {rec.vitals.temp ?? '—'}°C</span>
                  <span className="vital-pill">SpO2: {rec.vitals.spo2 ?? '—'}%</span>
                </div>
              )}
              {rec.prescription?.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {rec.prescription.map((rx, i) => (
                    <div key={i} style={{ fontSize: 12 }}>
                      • <strong>{rx.medicine}</strong> — {rx.dose}, {rx.frequency} ({rx.days} days)
                    </div>
                  ))}
                </div>
              )}
              {rec.notes && (
                <div style={{ marginTop: 8, fontSize: 12, color: '#475569' }}>
                  Notes: {rec.notes}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </>
  );
}
