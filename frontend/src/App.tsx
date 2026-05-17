import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Layout from './components/Layout'
import FormList from './pages/FormList'
import FormDesigner from './pages/FormDesigner'
import SubmissionList from './pages/SubmissionList'
import SubmissionDetail from './pages/SubmissionDetail'
import FormSettings from './pages/FormSettings'
import Dashboard from './pages/Dashboard'
import ApprovalFlowDesigner from './pages/ApprovalFlowDesigner'
import ApprovalWorkbench from './pages/ApprovalWorkbench'
import WebhookConfig from './pages/WebhookConfig'
import VersionHistory from './pages/VersionHistory'
import TemplateMarket from './pages/TemplateMarket'

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = localStorage.getItem('token')
  if (!token) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function App() {
  return (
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
        <Route index element={<Navigate to="/forms" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="forms" element={<FormList />} />
        <Route path="forms/new" element={<FormDesigner />} />
        <Route path="forms/:id/edit" element={<FormDesigner />} />
        <Route path="forms/:id/submissions" element={<SubmissionList />} />
        <Route path="forms/:id/submissions/:submissionId" element={<SubmissionDetail />} />
        <Route path="forms/:id/settings" element={<FormSettings />} />
        <Route path="forms/:id/approval-flow" element={<ApprovalFlowDesigner />} />
        <Route path="forms/:id/webhooks" element={<WebhookConfig />} />
        <Route path="forms/:id/versions" element={<VersionHistory />} />
        <Route path="approvals" element={<ApprovalWorkbench />} />
        <Route path="templates" element={<TemplateMarket />} />
      </Route>
    </Routes>
  )
}

export default App
