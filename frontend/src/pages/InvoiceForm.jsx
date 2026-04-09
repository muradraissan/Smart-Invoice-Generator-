/**
 * pages/InvoiceForm.jsx
 * ---------------------
 * Used for both CREATE (/invoices/new) and EDIT (/invoices/:id/edit).
 *
 * Key features:
 *  - Dynamic line items: add/remove rows, each with qty × price = amount
 *  - Live totals: subtotal, tax, and grand total recalculate on every keystroke
 *  - Client selector: dropdown populated from the user's client list
 *  - react-hook-form manages all field state and validation
 */

import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { Plus, Trash2, ArrowLeft } from 'lucide-react'
import { invoiceApi, clientApi } from '../api'
import { format } from 'date-fns'

// ── Currency display helper ────────────────────────────────────────────────────
const fmt = (n) => isNaN(n) ? '$0.00' : `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// ── Live totals calculator ────────────────────────────────────────────────────
function useLiveTotals(control) {
    const items = useWatch({ control, name: 'items' })
    const taxRate = useWatch({ control, name: 'tax_rate' })
    const discountAmount = useWatch({ control, name: 'discount_amount' })

    const subtotal = (items || []).reduce((sum, item) => {
        const qty = parseFloat(item?.quantity) || 0
        const price = parseFloat(item?.unit_price) || 0
        return sum + qty * price
    }, 0)

    const taxAmount = subtotal * (parseFloat(taxRate) || 0) / 100
    const discountNum = parseFloat(discountAmount) || 0
    const total = Math.max(subtotal + taxAmount - discountNum, 0)

    return { subtotal, taxAmount, total }
}

// ── Empty line item template ───────────────────────────────────────────────────
const EMPTY_ITEM = { description: '', quantity: '1', unit_price: '' }

export default function InvoiceForm() {
    const { id } = useParams()           // Present when editing an existing invoice
    const isEdit = Boolean(id)
    const navigate = useNavigate()

    const [clients, setClients] = useState([])
    const [serverError, setServerError] = useState('')
    const [loadingData, setLoadingData] = useState(isEdit)

    const today = format(new Date(), 'yyyy-MM-dd')
    const in30days = format(new Date(Date.now() + 30 * 86400000), 'yyyy-MM-dd')

    const {
        register,
        control,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        defaultValues: {
            client_id: '',
            issue_date: today,
            due_date: in30days,
            tax_rate: '0',
            discount_amount: '0',
            currency: 'USD',
            payment_terms: 'Net 30',
            notes: '',
            items: [EMPTY_ITEM],
        },
    })

    // useFieldArray manages the dynamic list of line items
    const { fields, append, remove } = useFieldArray({ control, name: 'items' })

    // Live recalculation without submitting
    const { subtotal, taxAmount, total } = useLiveTotals(control)

    // ── Load clients and (if editing) existing invoice data ──────────────────────
    useEffect(() => {
        const loadClients = clientApi.list()
        const loadInvoice = isEdit ? invoiceApi.get(id) : Promise.resolve(null)

        Promise.all([loadClients, loadInvoice])
            .then(([clientsRes, invoiceRes]) => {
                setClients(clientsRes.data)

                if (invoiceRes) {
                    const inv = invoiceRes.data
                    reset({
                        client_id: String(inv.client_id),
                        issue_date: format(new Date(inv.issue_date), 'yyyy-MM-dd'),
                        due_date: format(new Date(inv.due_date), 'yyyy-MM-dd'),
                        tax_rate: String(inv.tax_rate),
                        discount_amount: String(inv.discount_amount),
                        currency: inv.currency,
                        payment_terms: inv.payment_terms || '',
                        notes: inv.notes || '',
                        items: inv.items.map((item) => ({
                            description: item.description,
                            quantity: String(item.quantity),
                            unit_price: String(item.unit_price),
                        })),
                    })
                }
            })
            .catch(() => setServerError('Failed to load data.'))
            .finally(() => setLoadingData(false))
    }, [id, isEdit, reset])

    // ── Form submit ───────────────────────────────────────────────────────────────
    const onSubmit = async (data) => {
        setServerError('')
        const payload = {
            client_id: parseInt(data.client_id),
            issue_date: new Date(data.issue_date).toISOString(),
            due_date: new Date(data.due_date).toISOString(),
            tax_rate: parseFloat(data.tax_rate) || 0,
            discount_amount: parseFloat(data.discount_amount) || 0,
            currency: data.currency,
            payment_terms: data.payment_terms,
            notes: data.notes,
            items: data.items.map((item) => ({
                description: item.description,
                quantity: parseFloat(item.quantity),
                unit_price: parseFloat(item.unit_price),
            })),
        }

        try {
            if (isEdit) {
                await invoiceApi.update(id, payload)
                navigate(`/invoices/${id}`)
            } else {
                const { data: created } = await invoiceApi.create(payload)
                navigate(`/invoices/${created.id}`)
            }
        } catch (err) {
            setServerError(err.response?.data?.detail || 'Failed to save invoice.')
        }
    }

    if (loadingData) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
            </div>
        )
    }

    return (
        <div className="p-8 max-w-4xl mx-auto">

            {/* Header */}
            <div className="flex items-center gap-4 mb-8">
                <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-900">
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-bold text-gray-900">
                    {isEdit ? 'Edit invoice' : 'New invoice'}
                </h1>
            </div>

            {serverError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-6">
                    {serverError}
                </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

                {/* ── Invoice metadata ──────────────────────────────── */}
                <div className="card p-6">
                    <h2 className="font-semibold text-gray-900 mb-4">Invoice details</h2>
                    <div className="grid grid-cols-2 gap-4">

                        <div className="col-span-2">
                            <label className="label">Client *</label>
                            <select
                                className="input"
                                {...register('client_id', { required: 'Please select a client' })}
                            >
                                <option value="">Select a client…</option>
                                {clients.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.company_name ? ` — ${c.company_name}` : ''}
                                    </option>
                                ))}
                            </select>
                            {errors.client_id && <p className="text-red-500 text-xs mt-1">{errors.client_id.message}</p>}
                            {clients.length === 0 && (
                                <p className="text-amber-600 text-xs mt-1">
                                    No clients yet.{' '}
                                    <a href="/clients" className="underline">Add a client first</a>.
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="label">Issue date *</label>
                            <input type="date" className="input" {...register('issue_date', { required: true })} />
                        </div>

                        <div>
                            <label className="label">Due date *</label>
                            <input type="date" className="input" {...register('due_date', { required: true })} />
                        </div>

                        <div>
                            <label className="label">Currency</label>
                            <select className="input" {...register('currency')}>
                                {['USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD'].map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="label">Payment terms</label>
                            <input className="input" placeholder="e.g. Net 30" {...register('payment_terms')} />
                        </div>

                    </div>
                </div>

                {/* ── Line items ─────────────────────────────────────── */}
                <div className="card p-6">
                    <h2 className="font-semibold text-gray-900 mb-4">Line items</h2>

                    {/* Table header */}
                    <div className="grid grid-cols-12 gap-2 mb-2 text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <div className="col-span-6">Description</div>
                        <div className="col-span-2 text-right">Qty</div>
                        <div className="col-span-3 text-right">Unit price</div>
                        <div className="col-span-1" />
                    </div>

                    {/* Item rows */}
                    <div className="space-y-2">
                        {fields.map((field, index) => (
                            <LineItemRow
                                key={field.id}
                                index={index}
                                register={register}
                                control={control}
                                onRemove={() => remove(index)}
                                canRemove={fields.length > 1}
                                errors={errors}
                            />
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={() => append(EMPTY_ITEM)}
                        className="mt-3 flex items-center gap-2 text-sm text-brand-600 hover:text-brand-700 font-medium"
                    >
                        <Plus size={16} /> Add line item
                    </button>
                </div>

                {/* ── Totals + notes ─────────────────────────────────── */}
                <div className="grid grid-cols-2 gap-6">

                    {/* Notes */}
                    <div className="card p-6">
                        <h2 className="font-semibold text-gray-900 mb-4">Notes</h2>
                        <textarea
                            className="input resize-none"
                            rows={4}
                            placeholder="Thank you for your business!"
                            {...register('notes')}
                        />
                    </div>

                    {/* Totals */}
                    <div className="card p-6">
                        <h2 className="font-semibold text-gray-900 mb-4">Totals</h2>

                        <div className="space-y-3">
                            <div className="flex justify-between text-sm text-gray-600">
                                <span>Subtotal</span>
                                <span>{fmt(subtotal)}</span>
                            </div>

                            <div className="flex items-center justify-between gap-4">
                                <label className="text-sm text-gray-600 whitespace-nowrap">Tax (%)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    className="input w-24 text-right"
                                    {...register('tax_rate')}
                                />
                            </div>
                            {taxAmount > 0 && (
                                <div className="flex justify-between text-sm text-gray-500">
                                    <span>Tax amount</span>
                                    <span>{fmt(taxAmount)}</span>
                                </div>
                            )}

                            <div className="flex items-center justify-between gap-4">
                                <label className="text-sm text-gray-600 whitespace-nowrap">Discount ($)</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="input w-24 text-right"
                                    {...register('discount_amount')}
                                />
                            </div>

                            <div className="border-t border-gray-200 pt-3 flex justify-between font-bold text-gray-900">
                                <span>Total</span>
                                <span className="text-brand-600 text-lg">{fmt(total)}</span>
                            </div>
                        </div>
                    </div>

                </div>

                {/* ── Submit ─────────────────────────────────────────── */}
                <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
                        Cancel
                    </button>
                    <button type="submit" disabled={isSubmitting} className="btn-primary">
                        {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create invoice'}
                    </button>
                </div>

            </form>
        </div>
    )
}

// ── Line item row component ────────────────────────────────────────────────────
function LineItemRow({ index, register, control, onRemove, canRemove, errors }) {
    const qty = useWatch({ control, name: `items.${index}.quantity` })
    const price = useWatch({ control, name: `items.${index}.unit_price` })
    const amount = (parseFloat(qty) || 0) * (parseFloat(price) || 0)

    return (
        <div className="grid grid-cols-12 gap-2 items-start">
            <div className="col-span-6">
                <input
                    className="input"
                    placeholder="Description of service or product"
                    {...register(`items.${index}.description`, { required: 'Required' })}
                />
                {errors?.items?.[index]?.description && (
                    <p className="text-red-500 text-xs mt-0.5">{errors.items[index].description.message}</p>
                )}
            </div>

            <div className="col-span-2">
                <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input text-right"
                    placeholder="1"
                    {...register(`items.${index}.quantity`, {
                        required: 'Required',
                        min: { value: 0.01, message: '> 0' },
                    })}
                />
            </div>

            <div className="col-span-3">
                <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input text-right"
                    placeholder="0.00"
                    {...register(`items.${index}.unit_price`, {
                        required: 'Required',
                        min: { value: 0.01, message: '> 0' },
                    })}
                />
                {/* Live amount preview */}
                {amount > 0 && (
                    <p className="text-xs text-gray-400 text-right mt-0.5">
                        = ${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                )}
            </div>

            <div className="col-span-1 flex justify-center pt-2">
                {canRemove && (
                    <button
                        type="button"
                        onClick={onRemove}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                    >
                        <Trash2 size={16} />
                    </button>
                )}
            </div>
        </div>
    )
}