import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import DataSources from './pages/DataSources';
import SyncTasks from './pages/SyncTasks';
import TaskDetail from './pages/TaskDetail';
import AlertRules from './pages/AlertRules';
import DeadLetter from './pages/DeadLetter';
import DataConsistencyPage from './pages/DataConsistency';
import SlaManagementPage from './pages/SLAManagement';

const App: React.FC = () => {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/data-sources" element={<DataSources />} />
        <Route path="/sync-tasks" element={<SyncTasks />} />
        <Route path="/sync-tasks/:id" element={<TaskDetail />} />
        <Route path="/sync-tasks/:taskId/consistency" element={<DataConsistencyPage />} />
        <Route path="/sync-tasks/:taskId/sla" element={<SlaManagementPage />} />
        <Route path="/alert-rules" element={<AlertRules />} />
        <Route path="/dead-letter" element={<DeadLetter />} />
      </Routes>
    </Layout>
  );
};

export default App;
