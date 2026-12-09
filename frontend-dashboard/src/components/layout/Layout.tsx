import { useEffect, useState } from 'react';
import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import Sidebar from './Sidebar';

export default function Layout() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [showLoginToast, setShowLoginToast] = useState(false);

  useEffect(() => {
    const state = location.state as { loginSuccess?: boolean } | null;
    if (state?.loginSuccess) {
      setShowLoginToast(true);
      // Hapus state agar toast tidak muncul lagi saat refresh/navigasi ulang
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  useEffect(() => {
    if (!showLoginToast) return;
    const timer = setTimeout(() => setShowLoginToast(false), 3500);
    return () => clearTimeout(timer);
  }, [showLoginToast]);

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Memuat...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="app-main" id="main-content">
        {showLoginToast && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              top: 20,
              right: 24,
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              backgroundColor: '#16a34a',
              color: '#ffffff',
              padding: '12px 16px',
              borderRadius: 12,
              boxShadow: '0 10px 25px rgba(22, 163, 74, 0.28)',
              fontSize: 14,
              fontWeight: 500,
              maxWidth: 380,
            }}
          >
            <CheckCircle2 size={20} />
            <span style={{ flex: 1 }}>
              Login berhasil! Selamat datang, {user.name}.
            </span>
            <button
              type="button"
              onClick={() => setShowLoginToast(false)}
              aria-label="Tutup notifikasi"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: 2,
                display: 'flex',
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
