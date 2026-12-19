import express from 'express';
import helmet from 'helmet';
import cors from 'cors';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import recordRoutes, { patientRecordRouter } from './routes/recordRoutes.js';
import wardRoutes from './routes/wardRoutes.js';
import bedRoutes from './routes/bedRoutes.js';
import admissionRoutes from './routes/admissionRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.send('MediTrack API is running'));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/patients/:id/records', patientRecordRouter);
app.use('/api/patients', patientRoutes);
app.use('/api/records', recordRoutes);
app.use('/api/wards', wardRoutes);
app.use('/api/beds', bedRoutes);
app.use('/api/admissions', admissionRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
