/**
 * pages/Clients.jsx
 * -----------------
 * Full client CRUD in a single page.
 * The add/edit form slides in as an inline panel rather than a separate page —
 * this keeps the user on the same screen and feels more responsive.
 */

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Plus, Edit2, Trash2, Users, X } from 'lucide-react'
import { clientApi } from '../api'

export default function Clients() {
    const [clients, setClients] = useState([])
    const [loading, setLoading] = useState(true)
    const [editingClient, setEditingClient] = useState(null)  // null = closed, {} = new, {id,...} = edit
    const [serverError, setServerError] = useState('')

    const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()

    const loadClients = () => {
        clientApi.list()
            .then(({ data }) => setClients(data))
            .finally(() => setLoading(false))
    }

    useEffect(() => { loadClients() }, [])

    // Open the form panel for a new or existing client
    const openForm = (client = null) => {
        setServerError('')
        setEditingClient(client || {})
        reset(client ? {
            name: client.name,
            email: client.email || '',
            phone: client.phone || '',
            company_name: client.company_name || '',
            address: client.address || '',
            city: client.city || '',
            country: client.country || '',
            notes: client.notes || '',
        } : { name: '', email: '', phone: '', company_name: '', address: '', city: '', country: '', notes: '' })
    }

    const closeForm = () => setEditingClient(null)

    const onSubmit = async (data) => {
        setServerError('')
        try {
            if (editingClient?.id) {
                await clientApi.update(editingClient.id, data)
            } else {
                await clientApi.create(data)
            }
            loadClients()
            closeForm()
        } catch (err) {
            setServerError(err.response?.data?.detail || 'Failed to save client.')
        }
    }

    const deleteClient = async (client) => {
        if (!confirm(`Delete "${client.name}"? This cannot be undone.`)) return
        try {
            await clientApi.delete(client.id)
            loadClients()
        } catch (err) {
            alert(err.response?.data?.detail || 'Cannot delete this client.')
        }
    }

    return (
        <div className="p-8">

            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
                    <p className="text-gray-500 text-sm mt-0.5">{clients.length} client{clients.length !== 1 ? 's' : ''}</p>
                </div>
                <button onClick={() => openForm()} className="btn-primary flex items-center gap-2">
                    <Plus size={16} /> Add client
                </button>
            </div>

            <div className="flex gap-6">

                {/* Client list */}
                <div className="flex-1">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="animate-spin w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full" />
                        </div>
                    ) : clients.length === 0 ? (
                        <div className="card py-20 text-center">
                            <Users size={40} className="text-gray-300 mx-auto mb-3" />
                            <p className="text-gray-500 text-sm">No clients yet.</p>
                            <button onClick={() => openForm()} className="btn-primary inline-flex items-center gap-2 mt-4">
                                <Plus size={16} /> Add your first client
                            </button>
                        </div>
                    ) : (
                        <div className="card divide-y divide-gray-100 overflow-hidden">
                            {clients.map((client) => (
                                <div key={client.id} className="flex items-center justify-between px-6 py-4 hover:bg-gray-50">
                                    <div>
                                        <p className="font-medium text-gray-900">{client.name}</p>
                                        <p className="text-sm text-gray-500">
                                            {[client.company_name, client.email].filter(Boolean).join(' · ')}
                                        </p>
                                        {(client.city || client.country) && (
                                            <p className="text-xs text-gray-400 mt-0.5">
                                                {[client.city, client.country].filter(Boolean).join(', ')}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => openForm(client)}
                                            className="p-2 text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                                        >
                                            <Edit2 size={16} />
                                        </button>
                                        <button
                                            onClick={() => deleteClient(client)}
                                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Inline form panel */}
                {editingClient !== null && (
                    <div className="w-96 card p-6 h-fit sticky top-8">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="font-semibold text-gray-900">
                                {editingClient.id ? 'Edit client' : 'New client'}
                            </h2>
                            <button onClick={closeForm} className="text-gray-400 hover:text-gray-700">
                                <X size={18} />
                            </button>
                        </div>

                        {serverError && (
                            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2 mb-4">
                                {serverError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div>
                                <label className="label">Name *</label>
                                <input className="input" {...register('name', { required: 'Name is required' })} />
                                {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                            </div>
                            <div>
                                <label className="label">Company</label>
                                <input className="input" placeholder="Acme Inc." {...register('company_name')} />
                            </div>
                            <div>
                                <label className="label">Email</label>
                                <input type="email" className="input" placeholder="client@example.com" {...register('email')} />
                            </div>
                            <div>
                                <label className="label">Phone</label>
                                <input className="input" placeholder="+1 555 000 0000" {...register('phone')} />
                            </div>
                            <div>
                                <label className="label">Address</label>
                                <input className="input" placeholder="123 Main St" {...register('address')} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="label">City</label>
                                    <input className="input" {...register('city')} />
                                </div>
                                <div>
                                    <label className="label">Country</label>
                                    <input className="input" {...register('country')} />
                                </div>
                            </div>
                            <div>
                                <label className="label">Notes</label>
                                <textarea className="input resize-none" rows={2} {...register('notes')} />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={closeForm} className="btn-secondary flex-1">Cancel</button>
                                <button type="submit" disabled={isSubmitting} className="btn-primary flex-1">
                                    {isSubmitting ? 'Saving…' : 'Save client'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

            </div>
        </div>
    )
}