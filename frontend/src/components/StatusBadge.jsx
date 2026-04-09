/**
 * StatusBadge.jsx
 * ---------------
 * Colored pill that displays an invoice's status.
 * Used on both the dashboard table and the invoice detail page.
 */

const STATUS_STYLES = {
    draft: 'bg-gray-100 text-gray-600',
    sent: 'bg-blue-50 text-blue-700',
    paid: 'bg-green-50 text-green-700',
    overdue: 'bg-red-50 text-red-700',
}

const STATUS_LABELS = {
    draft: 'Draft',
    sent: 'Sent',
    paid: 'Paid',
    overdue: 'Overdue',
}

export default function StatusBadge({ status }) {
    const styles = STATUS_STYLES[status] || 'bg-gray-100 text-gray-600'
    const label = STATUS_LABELS[status] || status

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles}`}>
            {label}
        </span>
    )
}