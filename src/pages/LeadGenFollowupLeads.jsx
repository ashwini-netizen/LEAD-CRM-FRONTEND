import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader, RefreshCw, Eye, Search, Calendar, Clock, UserPlus, Phone, ArrowLeft, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import UserHeader from '../components/UserHeader';
import { stripEmojis } from '../utils/stringUtils';
import { formatCleanTime } from '../utils/notificationSync';
import AssignModal from '../components/AssignModal';
import { useDraggableScroll } from '../hooks/useDraggableScroll';

const statusColors = {
    'Interested': { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' },
    'Not Interested': { bg: 'rgba(239,68,68,0.12)', color: '#f87171' },
    'Follow-up': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    'Call Follow-up': { bg: 'rgba(245,158,11,0.15)', color: '#f59e0b' },
    'meetingFollowup': { bg: 'rgba(99,102,241,0.15)', color: '#6366f1' },
    'Busy': { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8' },
    'Hold': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
    'Switch Off': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Speaking with Someone Else': { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' },
    'Speaking to Someone Else': { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' },
    'Incoming Not Available': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Incoming Call Not Available': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Not Answering': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Not Answered': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Processing': { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' },
    'Out of Service': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Invalid': { bg: 'rgba(239,68,68,0.08)', color: '#ef4444' },
    'not available': { bg: 'rgba(100,116,139,0.12)', color: '#64748b' },
    'Quotation': { bg: 'rgba(16,185,129,0.12)', color: '#10b981' },
    'Quotation Needed': { bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
};

const getLeadDateYMD = (dateVal) => {
    if (!dateVal) return '';
    if (typeof dateVal === 'string') {
        const trimmed = dateVal.trim();
        const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            const y = match[1], m = match[2], d = match[3];
            if (trimmed.length === 10 || trimmed.includes('T00:00:00')) {
                return `${y}-${m}-${d}`;
            }
        }
    }
    try {
        const d = new Date(dateVal);
        if (!isNaN(d.getTime())) {
            return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(d);
        }
    } catch {}
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatFollowupDate = (dateVal) => {
    if (!dateVal) return 'N/A';
    const ymd = getLeadDateYMD(dateVal);
    if (!ymd) return 'N/A';
    const parts = ymd.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return 'N/A';
};

const API_URL = import.meta.env.VITE_API_URL || 'https://monogamy-reforest-boaster.ngrok-free.dev';

const LeadGenFollowupLeads = ({ user }) => {
    const navigate = useNavigate();
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [dateFilter, setDateFilter] = useState('');
    const [selectingLead, setSelectingLead] = useState(null);

    const { ref: tableContainerRef, isDragging, handleMouseDown, handleMouseLeave, handleMouseUp, handleMouseMove } = useDraggableScroll();
    
    // History Modal states
    const [showHistory, setShowHistory] = useState(false);
    const [historyLogs, setHistoryLogs] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyDate, setHistoryDate] = useState('');
    const [totalCallsServer, setTotalCallsServer] = useState(0);

    const onAssign = (leadId, execId, execName, execRole) => {
        setLeads(prev => prev.map(l => l.LeadID === leadId ? { ...l, AssignedTo: execId, AssignedToName: execName, AssignedToRole: execRole } : l));
    };

    const fetchTotalCalls = async () => {
        console.log('[DEBUG] Fetching total calls for user:', user?.id || user?.UserID);
        try {
            const res = await fetch(`${API_URL}/api/leads/stats/total-calls`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('crm_token') || ''}` }
            });
            if (res.ok) {
                const data = await res.json();
                console.log('[DEBUG] Total calls received:', data.totalCalls);
                setTotalCallsServer(data.totalCalls);
            } else {
                console.error('[DEBUG] Failed to fetch total calls:', await res.text());
            }
        } catch (err) { console.error(err); }
    };

    const fetchHistoryLogs = async (date = '') => {
        console.log('[DEBUG] Fetching history logs for date:', date || 'all');
        setHistoryLoading(true);
        try {
            const url = date ? `${API_URL}/api/leads/call-history?date=${date}` : `${API_URL}/api/leads/call-history`;
            const res = await fetch(url, {
                headers: { Authorization: `Bearer ${localStorage.getItem('crm_token') || ''}` }
            });
            if (res.ok) {
                const logs = await res.json();
                console.log('[DEBUG] History logs received:', logs.length);
                setHistoryLogs(logs);
            } else {
                console.error('[DEBUG] Failed to fetch history:', await res.text());
            }
        } catch (err) { console.error(err); }
        finally { setHistoryLoading(false); }
    };

    const fetchLeadGenFollowups = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`${API_URL}/api/leads/status/Call Follow-up?type=lead-gen`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('crm_token') || ''}` }
            });
            if (!res.ok) throw new Error('Failed to fetch lead gen follow-ups');
            const data = await res.json();
            setLeads(data);
            fetchTotalCalls();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchLeadGenFollowups();
    }, []);

    const filtered = leads.filter(l => {
        const s = search.toLowerCase();
        const matchesSearch = l.FullName?.toLowerCase().includes(s) ||
            (l.Phone && String(l.Phone).toLowerCase().includes(s)) ||
            (l.Address && l.Address.toLowerCase().includes(s)) ||
            l.CompanyName?.toLowerCase().includes(s) ||
            l.ServiceInterested?.toLowerCase().includes(s);

        let matchesDate = true;
        if (dateFilter) {
            const followupDateStr = getLeadDateYMD(l.FollowupDate);
            matchesDate = followupDateStr === dateFilter;
        }

        return matchesSearch && matchesDate;
    });

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);

    useEffect(() => {
        setCurrentPage(1);
    }, [search, dateFilter]);

    const effectivePageSize = pageSize === 'all' ? (filtered.length || 1) : Number(pageSize);
    const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));
    const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
    const startIndex = (safeCurrentPage - 1) * effectivePageSize;
    const endIndex = Math.min(startIndex + effectivePageSize, filtered.length);
    const paginatedLeads = useMemo(() => {
        return pageSize === 'all' ? filtered : filtered.slice(startIndex, endIndex);
    }, [filtered, pageSize, startIndex, endIndex]);

    return (
        <div style={{ background: '#f8fafc', minHeight: '100vh', width: '100vw', overflowX: 'hidden' }}>
            <UserHeader user={user} title="Pre-Meeting Nurturing" />

            <div className="page-main-container">
                <button 
                    onClick={() => navigate('/dashboard')} 
                    className="btn-secondary" 
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '20px', width: 'fit-content' }}
                >
                    <ArrowLeft size={18} /> Back to Dashboard
                </button>
                <header className="responsive-header">
                    <div>
                        <h1 style={{ color: '#1e293b', marginBottom: '4px', borderLeft: '6px solid #6366f1', paddingLeft: '20px' }}>Lead Gen Follow-up</h1>
                        <p style={{ color: '#64748b', fontSize: '0.9rem', paddingLeft: '26px' }}>Initial follow-ups set during lead creation (Pre-meeting).</p>
                    </div>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <span style={{ background: 'white', padding: '10px 20px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', color: '#10b981' }}>
                            {leads.length} Leads to Nurture
                        </span>
                        <button 
                            onClick={() => navigate('/leads/call-history')}
                            style={{ background: 'white', padding: '10px 20px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '600', color: '#6366f1', cursor: 'pointer', transition: 'all 0.2s' }}
                            onMouseOver={e => e.currentTarget.style.background = '#f1f5f9'}
                            onMouseOut={e => e.currentTarget.style.background = 'white'}
                        >
                            <Phone size={16} /> {totalCallsServer} Total Calls
                        </button>
                        <button onClick={fetchLeadGenFollowups} style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer' }}>
                            <RefreshCw size={16} />
                        </button>
                    </div>
                </header>

                <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '30px' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                        <Search size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                        <input
                            className="search-input"
                            placeholder="Search by name, phone, company, or service..."
                            value={search}
                            onChange={e => setSearch(stripEmojis(e.target.value))}
                            autoComplete="off"
                        />
                    </div>
                    <div style={{ position: 'relative', minWidth: '200px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ position: 'relative', flex: 1 }}>
                            <Calendar size={16} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', pointerEvents: 'none' }} />
                            <input
                                type="date"
                                className="input-field"
                                style={{ width: '100%', boxSizing: 'border-box', paddingLeft: '44px', cursor: 'pointer', background: 'white', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}
                                value={dateFilter}
                                onChange={e => setDateFilter(e.target.value)}
                            />
                        </div>
                        {dateFilter && (
                            <button
                                type="button"
                                onClick={() => setDateFilter('')}
                                style={{
                                    background: '#f1f5f9',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    padding: '9px 12px',
                                    fontSize: '0.82rem',
                                    fontWeight: '700',
                                    color: '#64748b',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    whiteSpace: 'nowrap',
                                    transition: 'all 0.15s ease'
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = '#e2e8f0'; e.currentTarget.style.color = '#1e293b'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#64748b'; }}
                                title="Clear date filter"
                            >
                                <X size={14} /> Clear
                            </button>
                        )}
                    </div>
                </div>

                <div 
                    ref={tableContainerRef}
                    className="glass-card lead-gen-table-container" 
                    style={{ padding: '0', cursor: isDragging ? 'grabbing' : 'grab' }}
                    onMouseDown={handleMouseDown}
                    onMouseLeave={handleMouseLeave}
                    onMouseUp={handleMouseUp}
                    onMouseMove={handleMouseMove}
                >
                    {loading ? (
                        <div style={{ padding: '80px', textAlign: 'center', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
                            <Loader size={24} style={{ animation: 'spin 1s linear infinite' }} /> Loading...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div style={{ padding: '80px', textAlign: 'center' }}>
                            <p style={{ color: '#94a3b8' }}>
                                {dateFilter ? `No follow-up leads found for ${dateFilter.split('-').reverse().join('/')}.` : 'No initial follow-up leads found.'}
                            </p>
                        </div>
                    ) : (
                        <table className="lead-gen-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', userSelect: isDragging ? 'none' : 'auto' }}>
                            <thead>
                                <tr style={{ background: '#f1f5f9', color: '#1e293b', fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: '800', borderBottom: '2px solid #e2e8f0' }}>
                                    <th className="col-sno">S.No</th>
                                    <th className="col-name">Lead Name</th>
                                    <th className="col-location">Location</th>
                                    <th className="col-date">Follow-up Date</th>
                                    <th className="col-time">Preferred Time</th>
                                    <th className="col-company">Company</th>
                                    <th className="col-status">Status</th>
                                    <th className="col-assignment">Assignment</th>
                                    <th className="col-actions">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedLeads.map((lead, index) => (
                                    <tr 
                                        key={lead.LeadID} 
                                        style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                                        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.03)'; }}
                                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                        <td className="col-sno" style={{ textAlign: 'center', color: '#64748b', fontSize: '0.85rem', fontWeight: '600' }}>
                                            {startIndex + index + 1}
                                        </td>
                                        <td className="col-name" style={{ fontWeight: '800', color: '#0f172a' }}>
                                            <div className="lead-gen-cell-text" style={{ fontWeight: '800', color: '#0f172a', fontSize: '0.92rem' }}>
                                                {lead.FullName}
                                            </div>
                                        </td>
                                        <td className="col-location" style={{ color: '#475569', fontSize: '0.85rem' }}>
                                            <div className="lead-gen-cell-text" style={{ color: '#475569', fontSize: '0.85rem', fontWeight: '500' }}>
                                                {lead.Address || 'N/A'}
                                            </div>
                                        </td>
                                        <td className="col-date" style={{ color: '#1e293b', fontWeight: '700' }}>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                                <Calendar size={14} color="#10b981" />
                                                {formatFollowupDate(lead.FollowupDate)}
                                            </div>
                                        </td>
                                        <td className="col-time" style={{ color: '#1e293b', fontWeight: '700' }}>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                                <Clock size={14} color="#6366f1" />
                                                {formatCleanTime(lead.FollowupTime) || 'N/A'}
                                            </div>
                                        </td>
                                        <td className="col-company" style={{ color: '#1e293b', fontWeight: '800' }}>
                                            <div className="lead-gen-cell-text" style={{ color: '#1e293b', fontWeight: '800', fontSize: '0.88rem' }}>
                                                {lead.CompanyName || 'N/A'}
                                            </div>
                                        </td>
                                        <td className="col-status">
                                            {(() => {
                                                const sc = statusColors[lead.Status] || { bg: 'rgba(99,102,241,0.12)', color: '#6366f1' };
                                                return (
                                                    <span style={{ 
                                                        padding: '6px 12px', 
                                                        background: sc.bg, 
                                                        color: sc.color, 
                                                        borderRadius: '20px', 
                                                        fontSize: '0.75rem', 
                                                        fontWeight: '800',
                                                        textTransform: 'capitalize',
                                                        whiteSpace: 'nowrap'
                                                    }}>
                                                        {lead.Status}
                                                    </span>
                                                );
                                            })()}
                                        </td>
                                        <td className="col-assignment">
                                            {lead.AssignedTo ? (
                                                <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight: '600', padding: '4px 10px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '20px' }}>Assigned</span>
                                            ) : (
                                                <span style={{ color: '#f59e0b', fontSize: '0.85rem', fontWeight: '600', padding: '4px 10px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '20px' }}>Pending</span>
                                            )}
                                        </td>
                                        <td className="col-actions">
                                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap' }}>
                                                {user?.role === 'Team Lead' && (
                                                    <button
                                                        onClick={() => setSelectingLead(lead)}
                                                        disabled={!!lead.AssignedTo}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            gap: '6px',
                                                            background: '#6366f1',
                                                            color: 'white',
                                                            border: 'none',
                                                            padding: '8px 12px',
                                                            borderRadius: '8px',
                                                            fontWeight: '700',
                                                            fontSize: '0.84rem',
                                                            cursor: lead.AssignedTo ? 'not-allowed' : 'pointer',
                                                            opacity: lead.AssignedTo ? 0.5 : 1,
                                                            whiteSpace: 'nowrap',
                                                            flexShrink: 0
                                                        }}
                                                    >
                                                        <UserPlus size={14} /> Assign
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => navigate(`/leads/call-manage/${lead.LeadID}`, { state: { from: '/leads/lead-gen-followup', label: 'Lead Gen Follow-ups' } })}
                                                    disabled={user?.role === 'Team Lead' && !!lead.AssignedTo}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        gap: '6px',
                                                        background: 'rgba(16,185,129,0.1)',
                                                        color: '#10b981',
                                                        border: '1px solid rgba(16,185,129,0.2)',
                                                        padding: '8px 12px',
                                                        borderRadius: '8px',
                                                        fontWeight: '700',
                                                        fontSize: '0.84rem',
                                                        cursor: (user?.role === 'Team Lead' && !!lead.AssignedTo) ? 'not-allowed' : 'pointer',
                                                        opacity: (user?.role === 'Team Lead' && !!lead.AssignedTo) ? 0.5 : 1,
                                                        whiteSpace: 'nowrap',
                                                        flexShrink: 0
                                                    }}
                                                >
                                                    <Eye size={14} /> Manage
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Pagination Controls */}
                {filtered.length > 0 && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '16px',
                        padding: '16px 20px',
                        background: 'white',
                        borderRadius: '12px',
                        marginTop: '16px',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}>
                        {/* Left side: Showing X-Y of Z */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '500' }}>
                                Showing <strong style={{ color: '#1e293b' }}>{filtered.length === 0 ? 0 : startIndex + 1}</strong> to <strong style={{ color: '#1e293b' }}>{endIndex}</strong> of <strong style={{ color: '#1e293b' }}>{filtered.length}</strong> records
                            </span>

                            {/* Rows per page selector */}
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
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                    <option value={200}>200</option>
                                    <option value={500}>500</option>
                                    <option value="all">All</option>
                                </select>
                            </div>
                        </div>

                        {/* Right side: Page navigation */}
                        {pageSize !== 'all' && totalPages > 1 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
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
                                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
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
                                    const maxButtons = 5;
                                    let startP = Math.max(1, safeCurrentPage - 2);
                                    let endP = Math.min(totalPages, startP + maxButtons - 1);
                                    if (endP - startP + 1 < maxButtons) {
                                        startP = Math.max(1, endP - maxButtons + 1);
                                    }

                                    if (startP > 1) {
                                        pages.push(
                                            <button
                                                key={1}
                                                type="button"
                                                onClick={() => setCurrentPage(1)}
                                                style={{
                                                    minWidth: '32px',
                                                    height: '32px',
                                                    borderRadius: '8px',
                                                    border: '1px solid #e2e8f0',
                                                    background: 'white',
                                                    color: '#475569',
                                                    cursor: 'pointer',
                                                    fontSize: '0.82rem',
                                                    fontWeight: '600'
                                                }}
                                            >
                                                1
                                            </button>
                                        );
                                        if (startP > 2) {
                                            pages.push(<span key="dots-start" style={{ padding: '0 4px', color: '#94a3b8' }}>...</span>);
                                        }
                                    }

                                    for (let p = startP; p <= endP; p++) {
                                        const isActive = p === safeCurrentPage;
                                        pages.push(
                                            <button
                                                key={p}
                                                type="button"
                                                onClick={() => setCurrentPage(p)}
                                                style={{
                                                    minWidth: '32px',
                                                    height: '32px',
                                                    borderRadius: '8px',
                                                    border: `1px solid ${isActive ? '#6366f1' : '#e2e8f0'}`,
                                                    background: isActive ? '#6366f1' : 'white',
                                                    color: isActive ? 'white' : '#475569',
                                                    cursor: 'pointer',
                                                    fontSize: '0.82rem',
                                                    fontWeight: isActive ? '700' : '600',
                                                    boxShadow: isActive ? '0 2px 6px rgba(99,102,241,0.25)' : 'none'
                                                }}
                                            >
                                                {p}
                                            </button>
                                        );
                                    }

                                    if (endP < totalPages) {
                                        if (endP < totalPages - 1) {
                                            pages.push(<span key="dots-end" style={{ padding: '0 4px', color: '#94a3b8' }}>...</span>);
                                        }
                                        pages.push(
                                            <button
                                                key={totalPages}
                                                type="button"
                                                onClick={() => setCurrentPage(totalPages)}
                                                style={{
                                                    minWidth: '32px',
                                                    height: '32px',
                                                    borderRadius: '8px',
                                                    border: '1px solid #e2e8f0',
                                                    background: 'white',
                                                    color: '#475569',
                                                    cursor: 'pointer',
                                                    fontSize: '0.82rem',
                                                    fontWeight: '600'
                                                }}
                                            >
                                                {totalPages}
                                            </button>
                                        );
                                    }

                                    return pages;
                                })()}

                                <button
                                    type="button"
                                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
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

            {selectingLead && (
                <AssignModal
                    lead={selectingLead}
                    onClose={() => setSelectingLead(null)}
                    onAssign={onAssign}
                />
            )}
        </div>
    );
};
export default LeadGenFollowupLeads;
