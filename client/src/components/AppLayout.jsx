import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import CartSidebar from './CartSidebar';

export default function AppLayout() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <>
      <div className="bg-shape bg-shape-a" />
      <div className="bg-shape bg-shape-b" />

      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand-mark" aria-hidden="true">
            RP
          </div>
          <div>
            <p className="eyebrow">Smart Retail Commerce</p>
            <h1>Retail Portal Store</h1>
          </div>
        </div>

        <div className="session-box">
          <div className="session-meta">
            <strong>{user ? user.name : 'Guest'}</strong>
            <span>{user ? `${user.role} account` : 'Browse mode'}</span>
          </div>
          {user ? (
            <button className="btn ghost" type="button" onClick={logout}>
              Logout
            </button>
          ) : null}
        </div>
      </header>

      <div className="nav-row">
        <NavLink to="/app" className={({ isActive }) => `chip ${isActive ? 'active' : ''}`}>
          Shop
        </NavLink>
        <NavLink to="/orders" className={({ isActive }) => `chip ${isActive ? 'active' : ''}`}>
          My Orders
        </NavLink>
        {isAdmin ? (
          <NavLink to="/admin" className={({ isActive }) => `chip ${isActive ? 'active' : ''}`}>
            Admin Console
          </NavLink>
        ) : null}
      </div>

      <main className="layout">
        <section className="panel catalog-panel">
          <Outlet />
        </section>
        <CartSidebar />
      </main>
    </>
  );
}
