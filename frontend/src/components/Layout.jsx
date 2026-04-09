/**
 * Layout.jsx
 * ----------
 * App shell with sidebar navigation + main content area.
 * All authenticated pages are wrapped in this component via React Router's
 * nested routes (see App.jsx).
 */

import { NavLink, useNavigate, Outlet } from 'react-router-dom'
import {
    LayoutDashboard, FileText, Users, Settings, LogOut, Zap
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/invoices', icon: FileText, label: 'Invoices' },
    { to: '/clients', icon: Users, label: 'Clients' },
    { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Layout() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    const handleLogout = () => {
        logout()
        navigate('/login')
    }

    return (
        <div className="flex h-screen bg-gray-50">

            {/* ── Sidebar ─────────────────────────────────────────── */}
            <aside className="w-60 bg-white border-r border-gray-100 flex flex-col">

                {/* Logo */}
                <div className="px-6 py-5 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
                            <Zap size={16} className="text-white" />
                        </div>
                        <span className="font-semibold text-gray-900 text-sm">InvoiceKit</span>
                    </div>
                </div>

                {/* Nav links */}
                <nav className="flex-1 px-3 py-4 space-y-0.5">
                    {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                 ${isActive
                                    ? 'bg-brand-50 text-brand-600'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                }`
                            }
                        >
                            <Icon size={18} />
                            {label}
                        </NavLink>
                    ))}
                </nav>

                {/* User + logout */}
                <div className="px-3 py-4 border-t border-gray-100">
                    <div className="px-3 py-2 mb-1">
                        <p className="text-sm font-medium text-gray-900 truncate">{user?.full_name}</p>
                        <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm
                       text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
                    >
                        <LogOut size={18} />
                        Sign out
                    </button>
                </div>

            </aside>

            {/* ── Main content ─────────────────────────────────────── */}
            <main className="flex-1 overflow-auto">
                <Outlet />
            </main>

        </div>
    )
}