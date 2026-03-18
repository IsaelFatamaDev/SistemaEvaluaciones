import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { Toaster } from 'react-hot-toast';
import { auth } from './config/firebase';

import Login from './pages/Login';
import RoleSelector from './pages/RoleSelector';
import StudentDashboard from './pages/StudentDashboard';
import TutorDashboard from './pages/TutorDashboard';
import DockerEvaluation from './pages/DockerEvaluation';

const TUTOR_EMAILS = [
  'isael.fatama@vallegrande.edu.pe',
];

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      // Reset role when user changes (logout/login)
      if (!currentUser) {
        setSelectedRole(null);
      }
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const normalizedEmail = (user?.email || '').toLowerCase();
  const isTutorEmail = TUTOR_EMAILS.includes(normalizedEmail);

  const getRedirectPath = () => {
    if (!user) return '/';
    if (isTutorEmail && !selectedRole) return '/select-role';
    if (selectedRole === 'tutor') return '/tutor';
    return '/dashboard';
  };

  const ProtectedRoute = ({ children, isTutorOnly = false }) => {
    if (!user) return <Navigate to="/" />;
    if (isTutorOnly && selectedRole !== 'tutor') {
      return <Navigate to={getRedirectPath()} />;
    }
    return children;
  };

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#0f172a',
            color: '#e2e8f0',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: '14px',
            boxShadow: '0 12px 30px rgba(2, 6, 23, 0.45)',
            padding: '12px 14px',
          },
          success: {
            iconTheme: {
              primary: '#14b8a6',
              secondary: '#ecfeff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fee2e2',
            },
          },
        }}
      />
      <Routes>
        <Route
          path="/"
          element={user ? <Navigate to={getRedirectPath()} /> : <Login />}
        />
        <Route
          path="/select-role"
          element={
            user && isTutorEmail && !selectedRole
              ? <RoleSelector user={user} onSelectRole={setSelectedRole} />
              : <Navigate to={getRedirectPath()} />
          }
        />
        <Route
          path="/dashboard"
          element={<ProtectedRoute><StudentDashboard user={user} /></ProtectedRoute>}
        />
        <Route
          path="/tutor"
          element={<ProtectedRoute isTutorOnly={true}><TutorDashboard /></ProtectedRoute>}
        />
        <Route
          path="/evaluations/docker"
          element={<Navigate to="/evaluations/docker-intro" replace />}
        />
        <Route
          path="/evaluations/:activityId"
          element={<ProtectedRoute><DockerEvaluation user={user} /></ProtectedRoute>}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
