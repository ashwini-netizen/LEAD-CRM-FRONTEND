import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    RotateCcw, Trash2, ArrowLeft, RefreshCw, Search, AlertTriangle, 
    CheckSquare, Square, Clock, Calendar, CheckCircle2, ShieldAlert,
    Filter, HelpCircle, Loader2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import UserHeader from '../components/UserHeader';
import { useDraggableScroll } from '../hooks/useDraggableScroll';

const API_URL = import.meta.env.VITE_API_URL || 'https://monogamy-reforest-boaster.ngrok-free.dev';

const statusColors = {
    'Interested': { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' },
    'Not Interested': { bg: 'rgba(239,68,68,0.12)', color: '#ef4444' },
    'Follow-up': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    'Call Follow-up': { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b' },
    'Meeting Follow-up': { bg: 'rgba(99,102,241,0.15)', color: '#6366f1' },
    'Busy': { bg: 'rgba(100,116,139,0.15)', color: '#64748b' },
    'Hold': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    'Switch Off': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Not Answering': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Not Answered': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Invalid': { bg: 'rgba(239,68,68,0.08)', color: '#ef4444' },
    'Quotation': { bg: 'rgba(16,185,129,0.12)', color: '#10b981' },
    'Quotation Needed': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    'Converted': { bg: 'rgba(16,185,129,0.15)', color: '#059669' },
    'Conversion': { bg: 'rgba(16,185,129,0.15)', color: '#059669' },
    'Paid': { bg: 'rgba(16,185,129,0.15)', color: '#059669' },
};

const formatDateIST = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
        const d = new Date(dateStr.endsWith && dateStr.endsWith('Z') ? dateStr : dateStr + 'Z');
        if (isNaN(d.getTime())) return String(dateStr).split('T')[0];
        return d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Kolkata'
        });
    } catch {
        return String(dateStr).split('T')[0];
    }
};

const formatDateTimeIST = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
        const d = new Date(dateStr.endsWith && dateStr.endsWith('Z') ? dateStr : dateStr + 'Z');
        if (isNaN(d.getTime())) return String(dateStr);
        const datePart = d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Kolkata'
        });
        const timePart = d.toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
            timeZone: 'Asia/Kolkata'
        });
        return `${datePart}, ${timePart}`;
    } catch {
        return String(dateStr);
    }
};

const RecycleBin = ({ user }) => {
    const navigate = useNavigate();
    const isAdmin = user?.role === 'Admin' || user?.Role === 'Admin';
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [retentionFilter, setRetentionFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(25);
    const [selectedLeads, setSelectedLeads] = useState([]);

    // Modal States
    const [modalAction, setModalAction] = useState(null); // 'restore', 'delete', 'clear-expired'
    const [targetLeads, setTargetLeads] = useState([]);
    const [actionLoading, setActionLoading] = useState(false);

    const { ref: tableContainerRef, isDragging, handleMouseDown, handleMouseLeave, handleMouseUp, handleMouseMove } = useDraggableScroll();

    const fetchRecycleBin = async () => {
        setLoading(true);
        setError('');
        try {
            const token = localStorage.getItem('crm_token') || '';
            const res = await fetch(`${API_URL}/api/leads/recycle-bin`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.message || 'Failed to fetch Recycle Bin leads');
            }

            const data = await res.json();
            setLeads(data);
            setSelectedLeads([]);
        } catch (err) {
            console.error('Fetch Recycle Bin Error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRecycleBin();
    }, []);

    // Unique statuses for filter dropdown (Admin)
    const uniqueStatuses = useMemo(() => {
        const set = new Set(leads.map(l => l.Status).filter(Boolean));
        return ['All', ...Array.from(set).sort()];
    }, [leads]);

    // Filter leads based on search and Admin filters
    const filteredLeads = useMemo(() => {
        return leads.filter(l => {
            if (isAdmin && retentionFilter !== 'All') {
                const days = Number(l.DeleteRetentionDays) === 15 ? '15' : '30';
                if (days !== retentionFilter) return false;
            }
            if (isAdmin && statusFilter !== 'All') {
                if (l.Status !== statusFilter) return false;
            }
            if (!search.trim()) return true;
            const term = search.toLowerCase();
            return (
                l.FullName?.toLowerCase().includes(term) ||
                l.CompanyName?.toLowerCase().includes(term) ||
                l.SpecificCompanyName?.toLowerCase().includes(term) ||
                l.AssignedToName?.toLowerCase().includes(term) ||
                (l.Phone && String(l.Phone).includes(term)) ||
                l.Status?.toLowerCase().includes(term) ||
                l.Email?.toLowerCase().includes(term)
            );
        });
    }, [leads, search, isAdmin, retentionFilter, statusFilter]);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, retentionFilter, statusFilter, pageSize]);

    const totalPages = (isAdmin && pageSize !== 'all') ? Math.max(1, Math.ceil(filteredLeads.length / pageSize)) : 1;
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const startIndex = (isAdmin && pageSize !== 'all') ? (safeCurrentPage - 1) * pageSize : 0;
    const endIndex = (isAdmin && pageSize !== 'all') ? Math.min(startIndex + pageSize, filteredLeads.length) : filteredLeads.length;
    const displayedLeads = useMemo(() => {
        if (!isAdmin || pageSize === 'all') return filteredLeads;
        return filteredLeads.slice(startIndex, endIndex);
    }, [filteredLeads, isAdmin, pageSize, startIndex, endIndex]);

    // Statistics counts
    const stats = useMemo(() => {
        const total = leads.length;
        const count15 = leads.filter(l => Number(l.DeleteRetentionDays) === 15).length;
        const count30 = leads.filter(l => Number(l.DeleteRetentionDays) === 30 || !l.DeleteRetentionDays).length;
        const expired = leads.filter(l => Number(l.RemainingDays) <= 0).length;
        return { total, count15, count30, expired };
    }, [leads]);

    // Selection handlers
    const handleSelectAll = () => {
        const targetScope = isAdmin ? displayedLeads : filteredLeads;
        const targetIds = targetScope.map(l => l.LeadID);
        const allSelected = targetIds.length > 0 && targetIds.every(id => selectedLeads.includes(id));
        if (allSelected) {
            setSelectedLeads(prev => prev.filter(id => !targetIds.includes(id)));
        } else {
            setSelectedLeads(prev => Array.from(new Set([...prev, ...targetIds])));
        }
    };

    const handleToggleSelect = (id) => {
        setSelectedLeads(prev => 
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
        );
    };

    // Trigger action modals
    const openRestoreModal = (leadIds) => {
        setTargetLeads(leadIds);
        setModalAction('restore');
    };

    const openDeleteModal = (leadIds) => {
        setTargetLeads(leadIds);
        setModalAction('delete');
    };

    const openClearExpiredModal = () => {
        const expiredIds = leads.filter(l => Number(l.RemainingDays) <= 0).map(l => l.LeadID);
        setTargetLeads(expiredIds);
        setModalAction('clear-expired');
    };

    const closeModal = () => {
        setModalAction(null);
        setTargetLeads([]);
    };

    // Execute Actions
    const handleConfirmAction = async () => {
        if (!modalAction) return;
        setActionLoading(true);

        const token = localStorage.getItem('crm_token') || '';
        try {
            if (modalAction === 'restore') {
                const res = await fetch(`${API_URL}/api/leads/recycle-bin/restore`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ leadIds: targetLeads })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Failed to restore leads');
                toast.success('Restored successfully.', { position: 'top-center' });
            } else if (modalAction === 'delete') {
                const res = await fetch(`${API_URL}/api/leads/recycle-bin/permanent-delete`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ leadIds: targetLeads })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Failed to permanently delete leads');
                toast.success('Deleted successfully.', {
                    position: 'top-center',
                    duration: 3000,
                    style: {
                        fontWeight: '600',
                        fontSize: '0.92rem',
                        padding: '12px 22px',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
                    }
                });
            } else if (modalAction === 'clear-expired') {
                const res = await fetch(`${API_URL}/api/leads/recycle-bin/clear-expired`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    }
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Failed to clear expired records');
                toast.success('Deleted successfully.', {
                    position: 'top-center',
                    duration: 3000,
                    style: {
                        fontWeight: '600',
                        fontSize: '0.92rem',
                        padding: '12px 22px',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
                    }
                });
            }

            closeModal();
            fetchRecycleBin();
        } catch (err) {
            toast.error(err.message, { position: 'top-center' });
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <div style={{ background: '#f8fafc', minHeight: '100vh', width: '100vw', overflowX: 'hidden' }}>
            <UserHeader user={user} title={isAdmin ? "Admin Control Center" : "Team Lead Management"} />

            <div className="page-main-container" style={{ padding: '24px 32px', maxWidth: '1440px', margin: '0 auto' }}>
                {/* Navigation Back button */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="btn-secondary"
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 16px',
                            borderRadius: '10px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            color: '#475569',
                            fontWeight: '600',
                            fontSize: '0.9rem',
                            cursor: 'pointer'
                        }}
                    >
                        <ArrowLeft size={18} /> Back to Dashboard
                    </button>

                    {stats.expired > 0 && (
                        <button
                            onClick={openClearExpiredModal}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '9px 18px',
                                borderRadius: '10px',
                                background: '#fef2f2',
                                border: '1px solid #fecaca',
                                color: '#dc2626',
                                fontWeight: '700',
                                fontSize: '0.88rem',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            <Trash2 size={16} />
                            Clear All Expired ({stats.expired})
                        </button>
                    )}
                </div>

                {/* Section Header */}
                <div style={{
                    background: '#ffffff',
                    padding: '24px 28px',
                    borderRadius: '20px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.05)',
                    marginBottom: '24px'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{
                                width: '52px',
                                height: '52px',
                                borderRadius: '14px',
                                background: '#ecfdf5',
                                border: '1px solid #a7f3d0',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#059669',
                                flexShrink: 0
                            }}>
                                <RotateCcw size={26} />
                            </div>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                                        Recycle Bin
                                    </h1>
                                    <span style={{
                                        background: '#10b981',
                                        color: 'white',
                                        fontSize: '0.72rem',
                                        fontWeight: '800',
                                        padding: '2px 8px',
                                        borderRadius: '8px',
                                        letterSpacing: '0.5px'
                                    }}>
                                        {isAdmin ? 'Admin' : 'Team Lead'}
                                    </span>
                                </div>
                                <p style={{ color: '#64748b', fontSize: '0.92rem', margin: '4px 0 0 0' }}>
                                    View deleted leads, restore records back to the active database, or permanently remove them.
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={fetchRecycleBin}
                            disabled={loading}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '10px 18px',
                                borderRadius: '12px',
                                background: '#f1f5f9',
                                border: '1px solid #cbd5e1',
                                color: '#334155',
                                fontWeight: '600',
                                fontSize: '0.88rem',
                                cursor: loading ? 'not-allowed' : 'pointer'
                            }}
                        >
                            <RefreshCw size={16} className={loading ? 'spin' : ''} />
                            Refresh
                        </button>
                    </div>

                    {/* Stat Cards */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '16px',
                        marginTop: '24px',
                        paddingTop: '20px',
                        borderTop: '1px solid #f1f5f9'
                    }}>
                        <div 
                            style={{
                                padding: '16px 20px',
                                borderRadius: '14px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0'
                            }}
                        >
                            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>
                                Total in Bin
                            </span>
                            <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#0f172a', marginTop: '4px' }}>
                                {stats.total}
                            </div>
                        </div>

                        <div 
                            style={{
                                padding: '16px 20px',
                                borderRadius: '14px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0'
                            }}
                        >
                            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#ca8a04', textTransform: 'uppercase' }}>
                                15 Days Retention
                            </span>
                            <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#854d0e', marginTop: '4px' }}>
                                {stats.count15}
                            </div>
                        </div>

                        <div 
                            style={{
                                padding: '16px 20px',
                                borderRadius: '14px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0'
                            }}
                        >
                            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#2563eb', textTransform: 'uppercase' }}>
                                30 Days Retention
                            </span>
                            <div style={{ fontSize: '1.6rem', fontWeight: '800', color: '#1d4ed8', marginTop: '4px' }}>
                                {stats.count30}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Search Bar & Admin Filters */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '16px',
                    marginBottom: '20px'
                }}>
                    <div style={{
                        position: 'relative',
                        flex: '1 1 320px',
                        maxWidth: '520px'
                    }}>
                        <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                        <input
                            type="text"
                            placeholder={isAdmin ? "Search by name, phone, employee, status..." : "Search by name, company, phone, status..."}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '12px 16px 12px 46px',
                                borderRadius: '12px',
                                border: '1px solid #cbd5e1',
                                background: 'white',
                                fontSize: '0.92rem',
                                color: '#0f172a',
                                outline: 'none',
                                boxSizing: 'border-box'
                            }}
                        />
                    </div>

                    {isAdmin && (
                        <>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                style={{
                                    padding: '12px 16px',
                                    borderRadius: '12px',
                                    border: '1px solid #cbd5e1',
                                    background: 'white',
                                    fontSize: '0.9rem',
                                    fontWeight: '600',
                                    color: '#334155',
                                    cursor: 'pointer',
                                    outline: 'none'
                                }}
                                title="Filter by Lead Status"
                            >
                                {uniqueStatuses.map(st => (
                                    <option key={st} value={st}>
                                        {st === 'All' ? 'All Statuses' : st}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={retentionFilter}
                                onChange={(e) => setRetentionFilter(e.target.value)}
                                style={{
                                    padding: '12px 16px',
                                    borderRadius: '12px',
                                    border: '1px solid #cbd5e1',
                                    background: 'white',
                                    fontSize: '0.9rem',
                                    fontWeight: '600',
                                    color: '#334155',
                                    cursor: 'pointer',
                                    outline: 'none'
                                }}
                                title="Filter by Retention Period"
                            >
                                <option value="All">All Retention</option>
                                <option value="30">30 Days Retention</option>
                                <option value="15">15 Days Retention</option>
                            </select>
                        </>
                    )}
                </div>

                {/* Batch Actions Bar (when leads selected) */}
                {selectedLeads.length > 0 && (
                    <div style={{
                        background: '#0f172a',
                        color: 'white',
                        padding: '12px 24px',
                        borderRadius: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '16px',
                        marginBottom: '20px',
                        flexWrap: 'wrap',
                        boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.25)',
                        animation: 'fadeIn 0.2s ease-out'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontWeight: '700', fontSize: '0.95rem' }}>
                                {selectedLeads.length} lead{selectedLeads.length > 1 ? 's' : ''} selected
                            </span>
                            <button
                                onClick={() => setSelectedLeads([])}
                                style={{
                                    background: 'rgba(255, 255, 255, 0.15)',
                                    color: 'white',
                                    border: 'none',
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    fontSize: '0.8rem',
                                    cursor: 'pointer'
                                }}
                            >
                                Deselect
                            </button>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                            <button
                                onClick={() => openRestoreModal(selectedLeads)}
                                style={{
                                    background: '#10b981',
                                    color: 'white',
                                    border: 'none',
                                    padding: '8px 16px',
                                    borderRadius: '10px',
                                    fontWeight: '700',
                                    fontSize: '0.88rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <RotateCcw size={16} /> Restore Selected
                            </button>
                            <button
                                onClick={() => openDeleteModal(selectedLeads)}
                                style={{
                                    background: '#ef4444',
                                    color: 'white',
                                    border: 'none',
                                    padding: '8px 16px',
                                    borderRadius: '10px',
                                    fontWeight: '700',
                                    fontSize: '0.88rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                <Trash2 size={16} /> Delete Permanently
                            </button>
                        </div>
                    </div>
                )}

                {/* Table Content */}
                <div style={{
                    background: 'white',
                    borderRadius: '20px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.05)',
                    overflow: 'hidden'
                }}>
                    {loading ? (
                        <div style={{ padding: '80px 20px', textAlign: 'center', color: '#64748b' }}>
                            <Loader2 size={36} className="spin" style={{ margin: '0 auto 16px auto', color: '#10b981' }} />
                            <p style={{ fontWeight: '600', fontSize: '1rem', margin: 0 }}>Loading Recycle Bin...</p>
                        </div>
                    ) : error ? (
                        <div style={{ padding: '60px 20px', textAlign: 'center', color: '#ef4444' }}>
                            <AlertTriangle size={36} style={{ margin: '0 auto 12px auto' }} />
                            <p style={{ fontWeight: '700', margin: 0 }}>{error}</p>
                            <button
                                onClick={fetchRecycleBin}
                                style={{
                                    marginTop: '16px',
                                    padding: '8px 16px',
                                    borderRadius: '8px',
                                    background: '#ef4444',
                                    color: 'white',
                                    border: 'none',
                                    cursor: 'pointer',
                                    fontWeight: '600'
                                }}
                            >
                                Try Again
                            </button>
                        </div>
                    ) : filteredLeads.length === 0 ? (
                        <div style={{ padding: '80px 20px', textAlign: 'center', color: '#64748b' }}>
                            <RotateCcw size={48} style={{ margin: '0 auto 16px auto', color: '#94a3b8', strokeWidth: 1.5 }} />
                            <h3 style={{ fontSize: '1.2rem', color: '#1e293b', fontWeight: '700', margin: '0 0 6px 0' }}>
                                Recycle Bin is empty
                            </h3>
                            <p style={{ fontSize: '0.9rem', color: '#64748b', margin: 0 }}>
                                {search 
                                    ? 'No deleted leads match the search criteria.' 
                                    : 'Deleted leads will be stored here before automatic permanent deletion.'}
                            </p>
                        </div>
                    ) : (
                        <div
                            ref={tableContainerRef}
                            onMouseDown={handleMouseDown}
                            onMouseLeave={handleMouseLeave}
                            onMouseUp={handleMouseUp}
                            onMouseMove={handleMouseMove}
                            style={{
                                overflowX: 'auto',
                                cursor: isDragging ? 'grabbing' : 'default',
                                userSelect: isDragging ? 'none' : 'auto'
                            }}
                        >
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: isAdmin ? '1180px' : '1000px' }}>
                                <thead>
                                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                        <th style={{ padding: '16px 20px', width: '40px' }}>
                                            <div
                                                onClick={handleSelectAll}
                                                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                title="Select all"
                                            >
                                                {(isAdmin ? displayedLeads : filteredLeads).length > 0 && (isAdmin ? displayedLeads : filteredLeads).every(l => selectedLeads.includes(l.LeadID)) ? (
                                                    <CheckSquare size={19} color="#10b981" />
                                                ) : (
                                                    <Square size={19} color="#94a3b8" />
                                                )}
                                            </div>
                                        </th>
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            {isAdmin ? 'Lead Name' : 'Lead Details'}
                                        </th>
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            {isAdmin ? 'Phone Number' : 'Contact'}
                                        </th>
                                        {isAdmin && (
                                            <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                Assigned Employee
                                            </th>
                                        )}
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            Status
                                        </th>
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            Deleted Date
                                        </th>
                                        {isAdmin && (
                                            <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                Retention Period
                                            </th>
                                        )}
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            Expiry Date
                                        </th>
                                        <th style={{ padding: '16px 16px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                            Remaining Days
                                        </th>
                                        <th style={{ padding: '16px 20px', fontSize: '0.8rem', fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'center' }}>
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayedLeads.map((lead, idx) => {
                                        const isSelected = selectedLeads.includes(lead.LeadID);
                                        const remaining = Number(lead.RemainingDays);
                                        const isExpired = remaining <= 0;
                                        const statusStyle = statusColors[lead.Status] || { bg: '#f1f5f9', color: '#475569' };

                                        return (
                                            <tr 
                                                key={lead.LeadID}
                                                style={{
                                                    borderBottom: '1px solid #f1f5f9',
                                                    background: isSelected ? '#f0fdf4' : idx % 2 === 0 ? 'white' : '#fafafa',
                                                    transition: 'background 0.15s ease'
                                                }}
                                            >
                                                <td style={{ padding: '16px 20px' }}>
                                                    <div 
                                                        onClick={() => handleToggleSelect(lead.LeadID)}
                                                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                    >
                                                        {isSelected ? (
                                                            <CheckSquare size={19} color="#10b981" />
                                                        ) : (
                                                            <Square size={19} color="#cbd5e1" />
                                                        )}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '16px 16px' }}>
                                                    <div style={{ fontWeight: '700', color: '#0f172a', fontSize: '0.95rem' }}>
                                                        {lead.FullName || 'Unnamed Lead'}
                                                    </div>
                                                    <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '2px' }}>
                                                        {lead.CompanyName || lead.CompanyType || 'No Company'}
                                                    </div>
                                                    {lead.DeletedByName && (
                                                        <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '3px' }}>
                                                            Deleted by: {lead.DeletedByName}
                                                        </div>
                                                    )}
                                                </td>
                                                <td style={{ padding: '16px 16px' }}>
                                                    <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '0.9rem' }}>
                                                        {lead.Phone || 'N/A'}
                                                    </div>
                                                    {lead.Email && (
                                                        <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                                                            {lead.Email}
                                                        </div>
                                                    )}
                                                </td>
                                                {isAdmin && (
                                                    <td style={{ padding: '16px 16px', fontSize: '0.88rem', color: '#334155', fontWeight: '600' }}>
                                                        {lead.AssignedToName || <span style={{ color: '#94a3b8', fontWeight: '500' }}>Unassigned</span>}
                                                    </td>
                                                )}
                                                <td style={{ padding: '16px 16px' }}>
                                                    <span style={{
                                                        display: 'inline-block',
                                                        padding: '4px 10px',
                                                        borderRadius: '20px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: '700',
                                                        background: statusStyle.bg,
                                                        color: statusStyle.color
                                                    }}>
                                                        {lead.Status || 'Active'}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '16px 16px', fontSize: '0.85rem', color: '#334155' }}>
                                                    <div style={{ fontWeight: '600' }}>
                                                        {formatDateIST(lead.DeletedAt)}
                                                    </div>
                                                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                                        {lead.DeletedAt ? formatDateTimeIST(lead.DeletedAt).split(',')[1] : ''}
                                                    </div>
                                                </td>
                                                {isAdmin && (
                                                    <td style={{ padding: '16px 16px' }}>
                                                        <span style={{
                                                            display: 'inline-block',
                                                            padding: '4px 10px',
                                                            borderRadius: '8px',
                                                            fontSize: '0.78rem',
                                                            fontWeight: '700',
                                                            background: Number(lead.DeleteRetentionDays) === 15 ? '#fefce8' : '#eff6ff',
                                                            color: Number(lead.DeleteRetentionDays) === 15 ? '#854d0e' : '#1d4ed8',
                                                            border: Number(lead.DeleteRetentionDays) === 15 ? '1px solid #fef08a' : '1px solid #bfdbfe'
                                                        }}>
                                                            {Number(lead.DeleteRetentionDays) === 15 ? '15 Days' : '30 Days'}
                                                        </span>
                                                    </td>
                                                )}
                                                <td style={{ padding: '16px 16px', fontSize: '0.85rem', color: '#334155' }}>
                                                    <div style={{ fontWeight: '600' }}>
                                                        {formatDateIST(lead.DeleteExpiryDate)}
                                                    </div>
                                                </td>
                                                <td style={{ padding: '16px 16px' }}>
                                                    {isExpired ? (
                                                        <span style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            padding: '4px 10px',
                                                            borderRadius: '8px',
                                                            background: '#fee2e2',
                                                            color: '#b91c1c',
                                                            fontWeight: '800',
                                                            fontSize: '0.75rem'
                                                        }}>
                                                            <AlertTriangle size={13} /> Expired
                                                        </span>
                                                    ) : remaining <= 3 ? (
                                                        <span style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            padding: '4px 10px',
                                                            borderRadius: '8px',
                                                            background: '#fef3c7',
                                                            color: '#b45309',
                                                            fontWeight: '700',
                                                            fontSize: '0.75rem'
                                                        }}>
                                                            <Clock size={13} /> {remaining} {remaining === 1 ? 'day' : 'days'} left
                                                        </span>
                                                    ) : (
                                                        <span style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            padding: '4px 10px',
                                                            borderRadius: '8px',
                                                            background: '#dcfce7',
                                                            color: '#15803d',
                                                            fontWeight: '700',
                                                            fontSize: '0.75rem'
                                                        }}>
                                                            <Clock size={13} /> {remaining} days left
                                                        </span>
                                                    )}
                                                </td>
                                                <td style={{ padding: '16px 20px', textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                                                        <button
                                                            onClick={() => openRestoreModal([lead.LeadID])}
                                                            title="Restore Lead"
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '4px',
                                                                padding: '6px 12px',
                                                                borderRadius: '8px',
                                                                background: '#ecfdf5',
                                                                border: '1px solid #a7f3d0',
                                                                color: '#059669',
                                                                fontWeight: '700',
                                                                fontSize: '0.8rem',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            <RotateCcw size={14} /> Restore
                                                        </button>
                                                        <button
                                                            onClick={() => openDeleteModal([lead.LeadID])}
                                                            title="Delete Permanently"
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '4px',
                                                                padding: '6px 10px',
                                                                borderRadius: '8px',
                                                                background: '#fef2f2',
                                                                border: '1px solid #fecaca',
                                                                color: '#dc2626',
                                                                fontWeight: '700',
                                                                fontSize: '0.8rem',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.15s ease'
                                                            }}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Pagination Controls (Admin) */}
                {isAdmin && filteredLeads.length > 0 && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '16px',
                        padding: '16px 20px',
                        background: 'white',
                        borderRadius: '14px',
                        marginTop: '16px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '500' }}>
                                Showing <strong style={{ color: '#1e293b' }}>{filteredLeads.length === 0 ? 0 : startIndex + 1}</strong> to <strong style={{ color: '#1e293b' }}>{endIndex}</strong> of <strong style={{ color: '#1e293b' }}>{filteredLeads.length}</strong> records
                            </span>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Per page:</span>
                                <select
                                    value={pageSize}
                                    onChange={e => {
                                        const newSize = e.target.value === 'all' ? 'all' : Number(e.target.value);
                                        setPageSize(newSize);
                                        setCurrentPage(1);
                                    }}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #cbd5e1',
                                        background: '#f8fafc',
                                        fontSize: '0.82rem',
                                        fontWeight: '600',
                                        color: '#334155',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                    <option value="all">All</option>
                                </select>
                            </div>
                        </div>

                        {pageSize !== 'all' && totalPages > 1 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(1)}
                                    disabled={safeCurrentPage === 1}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #e2e8f0',
                                        background: safeCurrentPage === 1 ? '#f8fafc' : 'white',
                                        color: safeCurrentPage === 1 ? '#cbd5e1' : '#475569',
                                        cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center'
                                    }}
                                    title="First Page"
                                >
                                    <ChevronsLeft size={16} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={safeCurrentPage === 1}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #e2e8f0',
                                        background: safeCurrentPage === 1 ? '#f8fafc' : 'white',
                                        color: safeCurrentPage === 1 ? '#cbd5e1' : '#475569',
                                        cursor: safeCurrentPage === 1 ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center'
                                    }}
                                    title="Previous Page"
                                >
                                    <ChevronLeft size={16} />
                                </button>

                                {(() => {
                                    const pages = [];
                                    const maxVisible = 5;
                                    let startPage = Math.max(1, safeCurrentPage - Math.floor(maxVisible / 2));
                                    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
                                    if (endPage - startPage + 1 < maxVisible) {
                                        startPage = Math.max(1, endPage - maxVisible + 1);
                                    }
                                    for (let i = startPage; i <= endPage; i++) {
                                        pages.push(
                                            <button
                                                key={i}
                                                type="button"
                                                onClick={() => setCurrentPage(i)}
                                                style={{
                                                    minWidth: '34px',
                                                    height: '34px',
                                                    padding: '0 8px',
                                                    borderRadius: '8px',
                                                    border: safeCurrentPage === i ? '1px solid #10b981' : '1px solid #e2e8f0',
                                                    background: safeCurrentPage === i ? '#10b981' : 'white',
                                                    color: safeCurrentPage === i ? 'white' : '#475569',
                                                    fontWeight: '700',
                                                    fontSize: '0.84rem',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {i}
                                            </button>
                                        );
                                    }
                                    return pages;
                                })()}

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    disabled={safeCurrentPage === totalPages}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #e2e8f0',
                                        background: safeCurrentPage === totalPages ? '#f8fafc' : 'white',
                                        color: safeCurrentPage === totalPages ? '#cbd5e1' : '#475569',
                                        cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center'
                                    }}
                                    title="Next Page"
                                >
                                    <ChevronRight size={16} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(totalPages)}
                                    disabled={safeCurrentPage === totalPages}
                                    style={{
                                        padding: '6px 10px',
                                        borderRadius: '8px',
                                        border: '1px solid #e2e8f0',
                                        background: safeCurrentPage === totalPages ? '#f8fafc' : 'white',
                                        color: safeCurrentPage === totalPages ? '#cbd5e1' : '#475569',
                                        cursor: safeCurrentPage === totalPages ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center'
                                    }}
                                    title="Last Page"
                                >
                                    <ChevronsRight size={16} />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Confirmation Modals */}
            {modalAction && (
                <div style={{
                    position: 'fixed',
                    inset: 0,
                    background: 'rgba(15, 23, 42, 0.65)',
                    backdropFilter: 'blur(4px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 100000,
                    padding: '20px'
                }}>
                    <div style={{
                        background: 'white',
                        padding: '32px',
                        borderRadius: '24px',
                        width: '100%',
                        maxWidth: '440px',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
                        animation: 'fadeIn 0.2s ease-out'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
                            <div style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '50%',
                                background: modalAction === 'restore' ? '#ecfdf5' : '#fee2e2',
                                color: modalAction === 'restore' ? '#059669' : '#dc2626',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                            }}>
                                {modalAction === 'restore' ? (
                                    <RotateCcw size={24} />
                                ) : (
                                    <AlertTriangle size={24} />
                                )}
                            </div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', margin: 0 }}>
                                {modalAction === 'restore' 
                                    ? 'Restore Lead' 
                                    : modalAction === 'clear-expired' 
                                        ? 'Clear Expired Records' 
                                        : 'Permanently Delete'}
                            </h3>
                        </div>

                        <p style={{ color: '#475569', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '24px' }}>
                            {modalAction === 'restore' ? (
                                <>
                                    Are you sure you want to restore <strong>{targetLeads.length} lead{targetLeads.length > 1 ? 's' : ''}</strong> to the active database?
                                </>
                            ) : modalAction === 'clear-expired' ? (
                                <>
                                    Are you sure you want to permanently delete all <strong>{targetLeads.length} expired lead{targetLeads.length > 1 ? 's' : ''}</strong>? This action cannot be undone.
                                </>
                            ) : (
                                <>
                                    Are you sure you want to permanently delete <strong>{targetLeads.length} lead{targetLeads.length > 1 ? 's' : ''}</strong>? This action cannot be undone.
                                </>
                            )}
                        </p>

                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={closeModal}
                                disabled={actionLoading}
                                style={{
                                    background: '#f1f5f9',
                                    color: '#475569',
                                    border: 'none',
                                    padding: '11px 20px',
                                    borderRadius: '12px',
                                    fontWeight: '600',
                                    cursor: actionLoading ? 'not-allowed' : 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmAction}
                                disabled={actionLoading}
                                style={{
                                    background: modalAction === 'restore' ? '#10b981' : '#dc2626',
                                    color: 'white',
                                    border: 'none',
                                    padding: '11px 22px',
                                    borderRadius: '12px',
                                    fontWeight: '700',
                                    cursor: actionLoading ? 'not-allowed' : 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px'
                                }}
                            >
                                {actionLoading ? (
                                    <>
                                        <Loader2 size={16} className="spin" />
                                        Processing...
                                    </>
                                ) : modalAction === 'restore' ? (
                                    <>
                                        <RotateCcw size={16} /> Restore
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={16} /> Delete
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RecycleBin;
