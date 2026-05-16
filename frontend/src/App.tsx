import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Courses from './pages/Courses';
import TrainingPlans from './pages/TrainingPlans';
import Exams from './pages/Exams';
import Certificates from './pages/Certificates';
import Learning from './pages/Learning';
import ExamTaking from './pages/ExamTaking';
import Layout from './components/Layout';
import Discussions from './pages/Discussions';
import DiscussionDetail from './pages/DiscussionDetail';
import Assignments from './pages/Assignments';
import LiveSessions from './pages/LiveSessions';
import SkillMatrixPage from './pages/SkillMatrix';
import TrainingEvaluationPage from './pages/TrainingEvaluation';

function App() {
  const token = localStorage.getItem('token');

  return (
    <ConfigProvider locale={zhCN}>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              token ? (
                <Layout />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="courses" element={<Courses />} />
            <Route path="training-plans" element={<TrainingPlans />} />
            <Route path="exams" element={<Exams />} />
            <Route path="certificates" element={<Certificates />} />
            <Route path="learning/:planId" element={<Learning />} />
            <Route path="exam/:examId" element={<ExamTaking />} />
            <Route path="course/:courseId/discussions" element={<Discussions />} />
            <Route path="discussions/:id" element={<DiscussionDetail />} />
            <Route path="course/:courseId/assignments" element={<Assignments />} />
            <Route path="course/:courseId/live" element={<LiveSessions />} />
            <Route path="course/:courseId/evaluations" element={<TrainingEvaluationPage />} />
            <Route path="skills" element={<SkillMatrixPage />} />
          </Route>
        </Routes>
      </Router>
    </ConfigProvider>
  );
}

export default App;
