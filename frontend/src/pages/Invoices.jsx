/**
 * pages/Invoices.jsx
 * ------------------
 * Filterable list of all invoices.
 * Filter tabs (All / Draft / Sent / Paid / Overdue) update the query param
 * sent to the backend, so filtering is done server-side.
 */

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, FileText } from 'lucide-react'
import { invoiceApi } from '../api'
import StatusBadge from '../components/StatusBadge'
import { format } from 'date-fns'

const FILTERS = [
    { label: 'All', value: '' },
    { label: 'Draft', value: 'draft' },
    { label: 'Sent', value: 'sent' },
    { label: 'Paid', value: 'paid' },
    { label: 'Overdue', value: 'overdue' },
]

const fmt = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

export default function Invoices() {
    const [invoices, setInvoices] = useState([])
    const [activeFilter, setActiveFilter] = useState('')
    const [loading, setLoading] = useState(true)
    const navigate = useNavigate()

    useEffect(() => {
        setLoading(true)
        const params = activeFilter ? { status: activeFilter } : {}
        invoiceApi.list(params)
            .then(({ data }) => setInvoices(data))
            .finally(() => setLoading(false))
    }, [activeFilter])

    return (
        <div className="p-8">

            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
                <Link to="/invoices/new" className="btn-primary flex items-center gap-2">
                    <Plus size={16} /> New invoice
                </Link>
            </div>

            {/* Filter tabs */}
            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-6">
                {FILTERS.map(({ label, value }) => (
                    <button
                        key={value}
                        onClick={() => setActiveFilter(value)}
                        className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors
              ${activeFilter === value
                                ? 'bg-white text-gray-900 shadow-sm'
                                : 'text-gray-600 hover:text-gray-900'
                            }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Table */}
            <div className="card overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
                    </div>
                ) : invoices.length === 0 ? (
                    <div className="py-20 text-center">
                        <FileText size={40} className="text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">
                            {activeFilter ? `No ${activeFilter} invoices.` : 'No invoices yet.'}
                        </p>
                        {!activeFilter && (
                            <Link to="/invoices/new" className="btn-primary inline-flex items-center gap-2 mt-4">
                                <Plus size={16} /> Create your first invoice
                            </Link>
                        )}
                    </div>
                ) : (
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50">
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Number</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Client</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Issue date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Due date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {invoices.map((inv) => (
                                <tr
                                    key={inv.id}
                                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                                    onClick={() => navigate(`/invoices/${inv.id}`)}
                                >
                                    <td className="px-6 py-4 text-sm font-medium text-brand-600">{inv.invoice_number}</td>
                                    <td className="px-6 py-4 text-sm text-gray-700">{inv.client?.name || '—'}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">{format(new Date(inv.issue_date), 'MMM d, yyyy')}</td>
                                    <td className="px-6 py-4 text-sm text-gray-500">{format(new Date(inv.due_date), 'MMM d, yyyy')}</td>
                                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{fmt(inv.total)}</td>
                                    <td className="px-6 py-4"><StatusBadge status={inv.status} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

        </div>
    )
}