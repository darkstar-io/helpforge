import { useAuth } from '../contexts/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div>
      <h2 style={{ marginBottom: 8, fontSize: 22, fontWeight: 600 }}>Dashboard</h2>
      <p style={{ color: 'var(--color-text-muted)' }}>
        Welcome back{user?.email ? `, ${user.email}` : ''}.
      </p>
    </div>
  );
}
