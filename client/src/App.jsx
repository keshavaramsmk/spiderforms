import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { HOME } from './config/nav';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Account from './pages/Account';
import ComingSoon from './pages/ComingSoon';
import Offices from './pages/admin/Offices';
import FormBuilder from './pages/office/FormBuilder';
import MyForms from './pages/office/MyForms';
import AvailableForms from './pages/student/AvailableForms';
import Dashboard from './pages/student/Dashboard';
import FillForm from './pages/student/FillForm';
import MyApplications from './pages/student/MyApplications';
import ApplicationDetail from './pages/ApplicationDetail';
import OfficeDashboard from './pages/office/Dashboard';
import Pending from './pages/office/Pending';
import Analytics from './pages/Analytics';
import Submissions from './pages/office/Submissions';


function Landing() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={user ? HOME[user.role] : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/account" element={<Account />} />

          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/forms" element={<AvailableForms />} />
            <Route path="/forms/:id" element={<FillForm />} />
            <Route path="/applications" element={<MyApplications />} />
          </Route>
          <Route element={<ProtectedRoute roles={['student', 'office']} />}>
            <Route path="/applications/:id" element={<ApplicationDetail />} />
          </Route>

          <Route element={<ProtectedRoute roles={['office']} />}>
            <Route path="/office" element={<OfficeDashboard />} />
            <Route path="/office/forms/new" element={<FormBuilder />} />
            <Route path="/office/forms" element={<MyForms />} />
            <Route path="/office/forms/:id/submissions" element={<Submissions />} />
            <Route path="/office/pending" element={<Pending />} />
            <Route path="/office/analytics" element={<Analytics />} />
          </Route>

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/offices" element={<Offices />} />
            <Route path="/admin/analytics" element={<Analytics />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Landing />} />
    </Routes>
  );
}