import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminDashboardPage } from './AdminDashboardPage';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminDashboardPage />
  </StrictMode>
);
