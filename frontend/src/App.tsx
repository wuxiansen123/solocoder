import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import Login from './pages/Login';
import AppList from './pages/AppList';
import ConfigPage from './pages/ConfigPage';
import ReleasePage from './pages/ReleasePage';
import AuditLogPage from './pages/AuditLogPage';
import TemplatePage from './pages/TemplatePage';
import DriftPage from './pages/DriftPage';
import DependencyPage from './pages/DependencyPage';
import SyncPage from './pages/SyncPage';
import Layout from './components/Layout';
import { useAuthStore } from './store';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
};

const App: React.FC = () => {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/apps" replace />} />
            <Route path="apps" element={<AppList />} />
            <Route path="apps/:appId/envs/:envId/configs" element={<ConfigPage />} />
            <Route path="apps/:appId/envs/:envId/releases" element={<ReleasePage />} />
            <Route path="templates" element={<TemplatePage />} />
            <Route path="drifts" element={<DriftPage />} />
            <Route path="dependencies" element={<DependencyPage />} />
            <Route path="sync" element={<SyncPage />} />
            <Route path="audit-logs" element={<AuditLogPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
};

export default App;
