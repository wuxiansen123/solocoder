import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, Toast } from 'antd-mobile';
import zhCN from 'antd-mobile/es/locales/zh-CN';
import Login from './pages/Login';
import Home from './pages/Home';
import CourseList from './pages/CourseList';
import CourseDetail from './pages/CourseDetail';
import LearningCenter from './pages/LearningCenter';
import UserCenter from './pages/UserCenter';
import DiscussionList from './pages/DiscussionList';
import LiveList from './pages/LiveList';
import Assignments from './pages/Assignments';
import Evaluation from './pages/Evaluation';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    setIsLoggedIn(!!token);
  }, []);

  return (
    <ConfigProvider locale={zhCN}>
      <Toast />
      <Router>
        <Routes>
          <Route path="/login" element={<Login onLogin={() => setIsLoggedIn(true)} />} />
          <Route
            path="/"
            element={
              isLoggedIn ? (
                <Home />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          >
            <Route index element={<Navigate to="/learning" replace />} />
            <Route path="courses" element={<CourseList />} />
            <Route path="course/:id" element={<CourseDetail />} />
            <Route path="learning" element={<LearningCenter />} />
            <Route path="user" element={<UserCenter />} />
            <Route path="course/:courseId/discussions" element={<DiscussionList />} />
            <Route path="course/:courseId/live" element={<LiveList />} />
            <Route path="course/:courseId/assignments" element={<Assignments />} />
            <Route path="course/:courseId/evaluation" element={<Evaluation />} />
          </Route>
        </Routes>
      </Router>
    </ConfigProvider>
  );
}

export default App;
