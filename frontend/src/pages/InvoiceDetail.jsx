/**
 * pages/InvoiceDetail.jsx
 * -----------------------
 * Full view of a single invoice with:
 *  - All line items and computed totals
 *  - Status update buttons (mark sent, mark paid)
 *  - PDF download button
 *  - Edit and delete actions
 */

import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
    ArrowLeft, Download, Edit2, Trash2,
    Send, CheckCircle, AlertCircle
} from 'lucide-react'
import { invoiceApi } from '../api'
import StatusBadge from '../components/StatusBadge'
import { format } from 'date-fns'

const fmt = (n, currency = 'USD') => {
    const symbols = { USD: '$', EUR: '€', GBP: '£', AED: 'د.إ' }
    const sym = symbols[currency] || currency + ' '
    return `${sym}${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
}

export default function InvoiceDetail() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [invoice, setInvoice] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        invoiceApi.get(id)
            .then(({ data }) => setInvoice(data))
            .catch(() => setError('Invoice not found.'))
            .finally(() => setLoading(false))
    }, [id])

    const updateStatus = async (newStatus) => {
        try {
            const { data } = await invoiceApi.updateStatus(id, newStatus)
            setInvoice(data)
        } catch {
            alert('Failed to update status.')
        }
    }

    const deleteInvoice = async () => {
        if (!confirm('Delete this invoice? This cannot be undone.')) return
        try {
            await invoiceApi.delete(id)
            navigate('/invoices')
        } catch (err) {
            alert(err.response?.data?.detail || 'Cannot delete this invoice.')
        }
    }

    const downloadPdf = () => {
        // Open PDF URL in new tab — browser triggers download via Content-Disposition header
        window.open(invoiceApi.pdfUrl(id), '_blank')
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
            </div>
        )
    }

    if (error || !invoice) {
        return (
            <div className="p-8 text-center">
                <p className="text-gray-500">{error || 'Invoice not found.'}</p>
                <Link to="/invoices" className="text-brand-600 text-sm mt-2 inline-block hover:underline">
                    Back to invoices
                </Link>
            </div>
        )
    }

    const { client, items, currency } = invoice

    return (
        <div className="p-8 max-w-4xl mx-auto">

            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900">
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-bold text-gray-900">{invoice.invoice_number}</h1>
                            <StatusBadge status={invoice.status} />
                        </div>
                        <p className="text-sm text-gray-500 mt-0.5">
                            Issued {format(new Date(invoice.issue_date), 'MMMM d, yyyy')}
                        </p>
                    </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-2">
                    {invoice.status === 'draft' && (
                        <button
                            onClick={() => updateStatus('sent')}
                            className="btn-secondary flex items-center gap-2 text-sm"
                        >
                            <Send size={15} /> Mark as sent
                        </button>
                    )}
                    {invoice.status === 'sent' && (
                        <button
                            onClick={() => updateStatus('paid')}
                            className="flex items-center gap-2 text-sm bg-green-600 hover:bg-green-700 text-white font-medium px-4 py-2 rounded-lg transition-colors"
                        >
                            <CheckCircle size={15} /> Mark as paid
                        </button>
                    )}
                    {invoice.status === 'sent' && (
                        <button
                            onClick={() => updateStatus('overdue')}
                            className="btn-secondary flex items-center gap-2 text-sm text-amber-700"
                        >
                            <AlertCircle size={15} /> Mark overdue
                        </button>
                    )}

                    <button onClick={downloadPdf} className="btn-secondary flex items-center gap-2 text-sm">
                        <Download size={15} /> PDF
                    </button>

                    {invoice.status === 'draft' && (
                        <Link
                            to={`/invoices/${id}/edit`}
                            className="btn-secondary flex items-center gap-2 text-sm"
                        >
                            <Edit2 size={15} /> Edit
                        </Link>
                    )}

                    {invoice.status === 'draft' && (
                        <button onClick={deleteInvoice} className="btn-danger flex items-center gap-2 text-sm">
                            <Trash2 size={15} /> Delete
                        </button>
                    )}
                </div>
            </div>

            {/* Invoice card */}
            <div className="card p-8 space-y-8">

                {/* From / To */}
                <div className="grid grid-cols-2 gap-8">
                    <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Bill to</p>
                        {client ? (
                            <>
                                <p className="font-semibold text-gray-900">{client.name}</p>
                                {client.company_name && <p className="text-sm text-gray-600">{client.company_name}</p>}
                                {client.email && <p className="text-sm text-gray-500">{client.email}</p>}
                                {client.address && <p className="text-sm text-gray-500">{client.address}</p>}
                                {(client.city || client.country) && (
                                    <p className="text-sm text-gray-500">
                                        {[client.city, client.country].filter(Boolean).join(', ')}
                                    </p>
                                )}
                            </>
                        ) : (
                            <p className="text-gray-400 text-sm">No client data</p>
                        )}
                    </div>

                    <div className="text-right space-y-3">
                        <div>
                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Due date</p>
                            <p className="font-medium text-gray-900">{format(new Date(invoice.due_date), 'MMMM d, yyyy')}</p>
                        </div>
                        {invoice.payment_terms && (
                            <div>
                                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Terms</p>
                                <p className="text-sm text-gray-700">{invoice.payment_terms}</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Line items */}
                <div>
                    <table className="w-full">
                        <thead>
                            <tr className="border-b-2 border-gray-100">
                                <th className="pb-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Description</th>
                                <th className="pb-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Qty</th>
                                <th className="pb-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Unit price</th>
                                <th className="pb-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {items.map((item) => (
                                <tr key={item.id}>
                                    <td className="py-3 text-sm text-gray-800">{item.description}</td>
                                    <td className="py-3 text-sm text-gray-500 text-right">{item.quantity}</td>
                                    <td className="py-3 text-sm text-gray-500 text-right">{fmt(item.unit_price, currency)}</td>
                                    <td className="py-3 text-sm font-medium text-gray-900 text-right">{fmt(item.amount, currency)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Totals */}
                <div className="flex justify-end">
                    <div className="w-64 space-y-2">
                        <div className="flex justify-between text-sm text-gray-600">
                            <span>Subtotal</span>
                            <span>{fmt(invoice.subtotal, currency)}</span>
                        </div>
                        {parseFloat(invoice.tax_rate) > 0 && (
                            <div className="flex justify-between text-sm text-gray-600">
                                <span>Tax ({invoice.tax_rate}%)</span>
                                <span>{fmt(invoice.tax_amount, currency)}</span>
                            </div>
                        )}
                        {parseFloat(invoice.discount_amount) > 0 && (
                            <div className="flex justify-between text-sm text-green-700">
                                <span>Discount</span>
                                <span>− {fmt(invoice.discount_amount, currency)}</span>
                            </div>
                        )}
                        <div className="border-t border-gray-200 pt-2 flex justify-between font-bold text-gray-900">
                            <span>Total</span>
                            <span className="text-brand-600 text-lg">{fmt(invoice.total, currency)}</span>
                        </div>
                    </div>
                </div>

                {/* Notes */}
                {invoice.notes && (
                    <div className="bg-gray-50 rounded-lg p-4 border-l-4 border-brand-600">
                        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Notes</p>
                        <p className="text-sm text-gray-700 whitespace-pre-line">{invoice.notes}</p>
                    </div>
                )}

            </div>
        </div>
    )
}