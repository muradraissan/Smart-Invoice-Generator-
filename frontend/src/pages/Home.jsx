import { useAuth } from '../context/AuthContext'

export default function Home() {
  const { user } = useAuth()

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-3xl font-semibold text-slate-900">Welcome back</h1>
      <p className="mt-4 text-slate-600">
        {user?.full_name ? `Logged in as ${user.full_name}` : `Logged in as ${user?.email}`}
      </p>
      <div className="mt-8 rounded-2xl bg-slate-50 p-6">
        <p className="text-slate-700">This is your dashboard placeholder. Your auth flow is working.</p>
      </div>
    </div>
  )
}
