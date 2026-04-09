/**
 * pages/Dashboard.jsx
 * -------------------
 * The main landing page after login. Shows:
 *  - 4 stat cards (revenue, outstanding, invoice count, draft count)
 *  - Recent invoices table with status badges and quick-action buttons
 *
 * Data fetching strategy: both the summary and invoice list load in parallel
 * using Promise.all, so the page doesn't waterfall two sequential requests.
 */

import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, TrendingUp, Clock, FileText, DollarSign } from 'lucide-react'
import { invoiceApi } from '../api'
import StatusBadge from '../components/StatusBadge'
import { format } from 'date-fns'

// ── Stat card ──────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, color }) {
    return (
        <div className="card p-6 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
                <Icon size={22} className="text-white" />
            </div>
            <div>
                <p className="text-sm text-gray-500">{label}</p>
                <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
        </div>
    )
}

// ── Currency formatter ─────────────────────────────────────────────────────────
const fmt = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

export default function Dashboard() {
    const [summary, setSummary] = useState(null)
    const [invoices, setInvoices] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const navigate = useNavigate()

    const load = useCallback(async () => {
        setLoading(true)
        try {
            // Parallel fetch — faster than sequential
            const [summaryRes, invoicesRes] = await Promise.all([
                invoiceApi.summary(),
                invoiceApi.list(),
            ])
            setSummary(summaryRes.data)
            setInvoices(invoicesRes.data)
        } catch {
            setError('Failed to load dashboard data.')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    // Mark invoice as paid directly from the dashboard row
    const markPaid = async (id, e) => {
        e.stopPropagation()
        try {
            await invoiceApi.updateStatus(id, 'paid')
            load()  // Refresh stats + list
        } catch {
            alert('Failed to update status.')
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
            </div>
        )
    }

    const breakdown = summary?.status_breakdown || {}

    return (
        <div className="p-8">

            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                    <p className="text-gray-500 text-sm mt-0.5">Here's what's happening with your invoices</p>
                </div>
                <Link to="/invoices/new" className="btn-primary flex items-center gap-2">
                    <Plus size={16} /> New invoice
                </Link>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-6">
                    {error}
                </div>
            )}

            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard
                    label="Total revenue"
                    value={fmt(summary?.total_revenue || 0)}
                    icon={DollarSign}
                    color="bg-green-500"
                />
                <StatCard
                    label="Outstanding"
                    value={fmt(summary?.outstanding || 0)}
                    icon={Clock}
                    color="bg-amber-500"
                />
                <StatCard
                    label="Total invoices"
                    value={summary?.invoice_count || 0}
                    icon={FileText}
                    color="bg-brand-600"
                />
                <StatCard
                    label="Drafts"
                    value={breakdown.draft || 0}
                    icon={TrendingUp}
                    color="bg-gray-400"
                />
            </div>

            {/* Recent invoices table */}
            <div className="card overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900">Recent invoices</h2>
                    <Link to="/invoices" className="text-sm text-brand-600 hover:underline">
                        View all
                    </Link>
                </div>

                {invoices.length === 0 ? (
                    <div className="px-6 py-16 text-center">
                        <FileText size={40} className="text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">No invoices yet.</p>
                        <Link to="/invoices/new" className="btn-primary inline-flex items-center gap-2 mt-4">
                            <Plus size={16} /> Create your first invoice
                        </Link>
                    </div>
                ) : (
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 text-left">
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Number</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Client</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Due date</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {invoices.slice(0, 10).map((inv) => (
                                <tr
                                    key={inv.id}
                                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                                    onClick={() => navigate(`/invoices/${inv.id}`)}
                                >
                                    <td className="px-6 py-4 text-sm font-medium text-brand-600">{inv.invoice_number}</td>
                                    <td className="px-6 py-4 text-sm text-gray-700">{inv.client?.name || '—'}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                        {format(new Date(inv.due_date), 'MMM d, yyyy')}
                                    </td>
                                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{fmt(inv.total)}</td>
                                    <td className="px-6 py-4"><StatusBadge status={inv.status} /></td>
                                    <td className="px-6 py-4">
                                        {inv.status === 'sent' && (
                                            <button
                                                onClick={(e) => markPaid(inv.id, e)}
                                                className="text-xs text-green-700 bg-green-50 hover:bg-green-100 px-2 py-1 rounded-md transition-colors"
                                            >
                                                Mark paid
                                            </button>
                                        )}
                                        {inv.status === 'draft' && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); navigate(`/invoices/${inv.id}/edit`) }}
                                                className="text-xs text-gray-600 bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded-md transition-colors"
                                            >
                                                Edit
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

        </div>
    )
}