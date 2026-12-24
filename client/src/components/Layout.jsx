import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NAV, ROLE_LABEL, titleFor } from '../config/nav';


const linkClass = ({ isActive }) =>
  `block whitespace-nowrap rounded-lg px-3 py-2.5 text-sm ${
    isActive ? 'bg-white font-semibold text-gray-900' : 'text-slate-300 hover:bg-navy-hover hover:text-white'
  }`;

export default function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  return (
    <div className="grid min-h-screen grid-cols-1 md:grid-cols-[226px_1fr]">
      <aside className="flex flex-col gap-3 bg-navy px-3 py-4 text-white md:sticky md:top-0 md:h-screen md:py-6">
        <p className="px-3 text-xl font-semibold md:pb-4">SpiderForms</p>
        <nav className="flex flex-1 gap-1 overflow-x-auto md:flex-col">
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex gap-1 md:flex-col">
          <NavLink to="/account" className={linkClass}>Account</NavLink>
          <button onClick={logout} className="rounded-lg px-3 py-2.5 text-left text-sm text-slate-400 hover:bg-navy-hover hover:text-white">
            Log out
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 md:px-8">
          <h1 className="text-lg font-semibold">{titleFor(pathname, user.role)}</h1>
          <span className="text-sm text-gray-500">{user.name} · {ROLE_LABEL[user.role]}</span>
        </header>
        <main className="p-4 md:p-8">
          <Outlet /> {/* the current page appears here */}
        </main>
      </div>
    </div>
  );
}