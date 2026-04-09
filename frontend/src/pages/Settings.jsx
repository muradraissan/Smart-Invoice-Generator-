/**
 * pages/Settings.jsx
 * ------------------
 * Company profile settings. On first visit, shows a create form.
 * On subsequent visits, pre-fills the existing values for editing.
 *
 * Uses a single PATCH call so only changed fields are sent.
 */

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Building2, CheckCircle } from 'lucide-react'
import { companyApi } from '../api'

export default function Settings() {
    const [hasCompany, setHasCompany] = useState(false)
    const [loading, setLoading] = useState(true)
    const [saved, setSaved] = useState(false)
    const [serverError, setServerError] = useState('')

    const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm()

    useEffect(() => {
        companyApi.get()
            .then(({ data }) => {
                setHasCompany(true)
                reset(data)
            })
            .catch((err) => {
                // 404 means no company yet — that's fine, show a create form
                if (err.response?.status !== 404) {
                    setServerError('Failed to load company profile.')
                }
            })
            .finally(() => setLoading(false))
    }, [reset])

    const onSubmit = async (data) => {
        setServerError('')
        setSaved(false)
        try {
            if (hasCompany) {
                await companyApi.update(data)
            } else {
                await companyApi.create(data)
                setHasCompany(true)
            }
            setSaved(true)
            setTimeout(() => setSaved(false), 3000)
        } catch (err) {
            setServerError(err.response?.data?.detail || 'Failed to save settings.')
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
            </div>
        )
    }

    return (
        <div className="p-8 max-w-2xl mx-auto">

            <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-brand-100 rounded-xl flex items-center justify-center">
                    <Building2 size={20} className="text-brand-600" />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Company settings</h1>
                    <p className="text-gray-500 text-sm">This info appears on your invoices</p>
                </div>
            </div>

            {serverError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-6">
                    {serverError}
                </div>
            )}

            {saved && (
                <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-4 py-3 mb-6 flex items-center gap-2">
                    <CheckCircle size={16} />
                    Settings saved successfully.
                </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

                {/* Business identity */}
                <div className="card p-6 space-y-4">
                    <h2 className="font-semibold text-gray-900">Business identity</h2>

                    <div>
                        <label className="label">Company name *</label>
                        <input className="input" placeholder="Acme Freelance Studio"
                            {...register('name', { required: 'Company name is required' })} />
                        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="label">Email</label>
                            <input type="email" className="input" placeholder="billing@yourcompany.com"
                                {...register('email')} />
                        </div>
                        <div>
                            <label className="label">Phone</label>
                            <input className="input" placeholder="+1 555 000 0000" {...register('phone')} />
                        </div>
                    </div>

                    <div>
                        <label className="label">Tax / VAT ID</label>
                        <input className="input" placeholder="e.g. US12-3456789 or GB123456789"
                            {...register('tax_id')} />
                    </div>

                    <div>
                        <label className="label">Logo URL</label>
                        <input className="input" placeholder="https://yoursite.com/logo.png"
                            {...register('logo_url')} />
                        <p className="text-xs text-gray-400 mt-1">
                            Paste a direct image URL — shown at the top of your PDF invoices.
                        </p>
                    </div>
                </div>

                {/* Address */}
                <div className="card p-6 space-y-4">
                    <h2 className="font-semibold text-gray-900">Address</h2>

                    <div>
                        <label className="label">Street address</label>
                        <input className="input" placeholder="123 Main Street, Suite 4" {...register('address')} />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-1">
                            <label className="label">City</label>
                            <input className="input" {...register('city')} />
                        </div>
                        <div className="col-span-1">
                            <label className="label">Postal code</label>
                            <input className="input" {...register('postal_code')} />
                        </div>
                        <div className="col-span-1">
                            <label className="label">Country</label>
                            <input className="input" {...register('country')} />
                        </div>
                    </div>
                </div>

                {/* Payment info */}
                <div className="card p-6 space-y-4">
                    <h2 className="font-semibold text-gray-900">Payment details</h2>
                    <div>
                        <label className="label">Bank / payment info</label>
                        <textarea
                            className="input resize-none"
                            rows={4}
                            placeholder={'Bank: First National Bank\nAccount name: Acme Studio\nAccount number: 1234567890\nRouting: 021000021'}
                            {...register('bank_details')}
                        />
                        <p className="text-xs text-gray-400 mt-1">Printed at the bottom of your PDF invoices.</p>
                    </div>
                </div>

                {/* Save */}
                <div className="flex justify-end">
                    <button type="submit" disabled={isSubmitting || (!isDirty && hasCompany)} className="btn-primary px-8">
                        {isSubmitting ? 'Saving…' : hasCompany ? 'Save changes' : 'Create profile'}
                    </button>
                </div>

            </form>
        </div>
    )
}