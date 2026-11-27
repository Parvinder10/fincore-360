import React, { useState, useEffect } from 'react';
import { api, User, Loan, Customer, TransactionItem, RepaymentScheduleItem } from './services/api.js';

// Simple SVG Icons
const Icons = {
  Dashboard: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>,
  Customers: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  Loans: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>,
  Repayments: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>,
  Reports: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>,
  Users: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/></svg>,
  AI: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>,
  Defects: () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m8 2 1.88 1.88"/><path d="M14.12 3.88 16 2"/><path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9"/><path d="M6.53 9C4.6 8.8 3 7.1 3 5"/><path d="M6 13H2"/><path d="M3 21c0-2.1 1.7-3.9 3.8-4"/><path d="M20.97 5c0 2.1-1.6 3.8-3.5 4"/><path d="M22 13h-4"/><path d="M17.2 17c2.1.1 3.8 1.9 3.8 4"/></svg>,
  Logout: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>,
};

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'customers' | 'loans' | 'loan-detail' | 'repayments' | 'reports' | 'users' | 'ai'>('dashboard');
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [defectScenario, setDefectScenario] = useState<string | null>(api.getDefectScenario());

  // Check auth session on boot
  useEffect(() => {
    async function checkAuth() {
      if (api.getToken()) {
        try {
          const res = await api.getMe();
          setCurrentUser(res.user);
        } catch {
          api.setToken(null);
        }
      }
      setLoading(false);
    }
    checkAuth();

    const handleUnauthorized = () => {
      setCurrentUser(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const handleDefectChange = (scenario: string | null) => {
    setDefectScenario(scenario);
    api.setDefectScenario(scenario);
  };

  const handleViewLoan = (loanId: string) => {
    setSelectedLoanId(loanId);
    setActiveTab('loan-detail');
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0b1120' }}>
        <p style={{ color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>Loading FINCORE 360 Core Platform...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage onLoginSuccess={(u) => setCurrentUser(u)} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">F</div>
          <div className="brand-text">
            <h1>FINCORE 360</h1>
            <span>QA & Quality Platform</span>
          </div>
        </div>

        <nav className="nav-links">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <Icons.Dashboard /> Dashboard
          </button>
          <button
            className={`nav-item ${activeTab === 'customers' ? 'active' : ''}`}
            onClick={() => setActiveTab('customers')}
          >
            <Icons.Customers /> Customers
          </button>
          <button
            className={`nav-item ${activeTab === 'loans' || activeTab === 'loan-detail' ? 'active' : ''}`}
            onClick={() => setActiveTab('loans')}
          >
            <Icons.Loans /> Loan Portfolio
          </button>
          <button
            className={`nav-item ${activeTab === 'repayments' ? 'active' : ''}`}
            onClick={() => setActiveTab('repayments')}
          >
            <Icons.Repayments /> Repayments & Ledger
          </button>
          <button
            className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`}
            onClick={() => setActiveTab('reports')}
          >
            <Icons.Reports /> Reports & Reconciliation
          </button>
          {currentUser.role === 'ADMIN' && (
            <button
              className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => setActiveTab('users')}
            >
              <Icons.Users /> User Management
            </button>
          )}
          <button
            className={`nav-item ${activeTab === 'ai' ? 'active' : ''}`}
            onClick={() => setActiveTab('ai')}
          >
            <Icons.AI /> AI Insights Oracle
          </button>
        </nav>

        {/* User Card */}
        <div className="user-badge">
          <div className="user-badge-header">{currentUser.name}</div>
          <div style={{ fontSize: '11px', color: '#64748b' }}>{currentUser.organization.name}</div>
          <span className={`user-badge-role role-${currentUser.role}`}>{currentUser.role.replace('_', ' ')}</span>
          <button
            onClick={async () => {
              await api.logout();
              setCurrentUser(null);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '12px',
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            <Icons.Logout /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        {/* Top Header */}
        <header className="topbar">
          <div className="topbar-title">
            {activeTab === 'dashboard' && 'Portfolio Overview & KPI Analytics'}
            {activeTab === 'customers' && 'Customer Relationship Management'}
            {activeTab === 'loans' && 'Loan Portfolio & Origination'}
            {activeTab === 'loan-detail' && 'Loan Facility Details & Schedule'}
            {activeTab === 'repayments' && 'Payment Processing & Financial Ledger'}
            {activeTab === 'reports' && 'Financial Reports & Ledger Reconciliation'}
            {activeTab === 'users' && 'Access Control & User Permissions'}
            {activeTab === 'ai' && 'AI Financial Narrative & Hallucination Oracle'}
          </div>

          {/* Controlled Defect Simulator Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12px', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Icons.Defects /> QA Defect Injection Mode:
            </span>
            <select
              className="select"
              style={{ fontSize: '12px', padding: '4px 8px', borderColor: defectScenario ? '#ef4444' : undefined }}
              value={defectScenario || ''}
              onChange={(e) => handleDefectChange(e.target.value || null)}
            >
              <option value="">Normal (Bug-Free Engine)</option>
              <option value="DEFECT_INCORRECT_EMI">Defect 1: Incorrect Compounding in EMI</option>
              <option value="DEFECT_INCORRECT_ROUNDING">Defect 2: Truncation Rounding Bug</option>
              <option value="DEFECT_DUPLICATE_PAYMENT">Defect 3: Duplicate Repayment Processing</option>
              <option value="DEFECT_BALANCE_NOT_UPDATED">Defect 4: Outstanding Balance Not Reduced</option>
            </select>
          </div>
        </header>

        {/* Page Body */}
        <div className="page-body">
          {defectScenario && (
            <div className="defect-banner">
              <div>
                <strong>Active Defect Injected: </strong>
                <code>{defectScenario}</code> — Automated tests should detect this anomaly immediately!
              </div>
              <button
                className="btn btn-secondary"
                style={{ padding: '4px 8px', fontSize: '11px' }}
                onClick={() => handleDefectChange(null)}
              >
                Reset to Normal
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && <DashboardView onViewLoan={handleViewLoan} />}
          {activeTab === 'customers' && <CustomersView />}
          {activeTab === 'loans' && <LoansView onViewLoan={handleViewLoan} userRole={currentUser.role} />}
          {activeTab === 'loan-detail' && selectedLoanId && (
            <LoanDetailView
              loanId={selectedLoanId}
              onBack={() => setActiveTab('loans')}
              userRole={currentUser.role}
            />
          )}
          {activeTab === 'repayments' && <RepaymentsView />}
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'users' && <UsersView />}
          {activeTab === 'ai' && <AiView />}
        </div>
      </main>
    </div>
  );
}

// -------------------------------------------------------------
// 1. LOGIN PAGE
// -------------------------------------------------------------
function LoginPage({ onLoginSuccess }: { onLoginSuccess: (u: User) => void }) {
  const [email, setEmail] = useState('admin@fincore360.com');
  const [password, setPassword] = useState('Admin@123456');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email, password);
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (roleEmail: string, rolePass: string) => {
    setEmail(roleEmail);
    setPassword(rolePass);
  };

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: '#080d1a' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#111827', border: '1px solid #1f2937', borderRadius: '16px', padding: '36px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <div style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #3b82f6, #10b981)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '20px', color: '#fff' }}>F</div>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#fff' }}>FINCORE 360</h2>
            <p style={{ fontSize: '12px', color: '#9ca3af' }}>Financial Application Quality & Automation Platform</p>
          </div>
        </div>

        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', color: '#f87171', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#9ca3af', marginBottom: '6px', fontWeight: '500' }}>Email Address</label>
            <input
              type="email"
              className="input"
              style={{ width: '100%' }}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#9ca3af', marginBottom: '6px', fontWeight: '500' }}>Password</label>
            <input
              type="password"
              className="input"
              style={{ width: '100%' }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            data-testid="login-submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '12px', marginTop: '8px' }}
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {/* Quick Role Switcher for QA and Evaluators */}
        <div style={{ marginTop: '28px', borderTop: '1px solid #1f2937', paddingTop: '18px' }}>
          <p style={{ fontSize: '11px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px', fontWeight: '600' }}>
            QA Quick Persona Switcher:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              data-testid="quick-admin"
              className="btn btn-secondary"
              style={{ fontSize: '11px', padding: '6px', justifyContent: 'center' }}
              onClick={() => handleQuickLogin('admin@fincore360.com', 'Admin@123456')}
            >
              👑 Admin
            </button>
            <button
              type="button"
              data-testid="quick-officer"
              className="btn btn-secondary"
              style={{ fontSize: '11px', padding: '6px', justifyContent: 'center' }}
              onClick={() => handleQuickLogin('officer@fincore360.com', 'Officer@123456')}
            >
              💼 Loan Officer
            </button>
            <button
              type="button"
              data-testid="quick-auditor"
              className="btn btn-secondary"
              style={{ fontSize: '11px', padding: '6px', justifyContent: 'center' }}
              onClick={() => handleQuickLogin('auditor@fincore360.com', 'Auditor@123456')}
            >
              🔍 Auditor
            </button>
            <button
              type="button"
              data-testid="quick-user"
              className="btn btn-secondary"
              style={{ fontSize: '11px', padding: '6px', justifyContent: 'center' }}
              onClick={() => handleQuickLogin('user@fincore360.com', 'Password@123456')}
            >
              👤 Standard User
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. DASHBOARD VIEW
// -------------------------------------------------------------
function DashboardView({ onViewLoan }: { onViewLoan: (id: string) => void }) {
  const [summary, setSummary] = useState<any>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [sumRes, loansRes] = await Promise.all([
          api.getPortfolioSummary(),
          api.getLoans(),
        ]);
        setSummary(sumRes.summary);
        setLoans(loansRes.data.slice(0, 5));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) return <p style={{ color: '#94a3b8' }}>Loading metrics...</p>;

  return (
    <div>
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Disbursed</span>
          <span className="stat-value">${summary?.totalDisbursed?.toLocaleString()}</span>
          <span className="stat-subtext">Across {summary?.activeLoansCount + summary?.closedLoansCount} disbursed loans</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Outstanding Principal</span>
          <span className="stat-value" style={{ color: '#60a5fa' }}>${summary?.totalOutstandingPrincipal?.toLocaleString()}</span>
          <span className="stat-subtext">Active capital at risk</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Principal Repaid</span>
          <span className="stat-value" style={{ color: '#34d399' }}>${summary?.totalPrincipalCollected?.toLocaleString()}</span>
          <span className="stat-subtext">+${summary?.totalInterestCollected?.toLocaleString()} interest collected</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Default Rate</span>
          <span className="stat-value" style={{ color: summary?.defaultRate > 0 ? '#f87171' : '#34d399' }}>
            {summary?.defaultRate}%
          </span>
          <span className="stat-subtext">{summary?.defaultedLoansCount} non-performing loans</span>
        </div>
      </div>

      {/* Recent Loans */}
      <div className="card-table">
        <div className="card-header">
          <div className="card-title">Recent Loan Originations</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Loan #</th>
              <th>Customer</th>
              <th>Principal</th>
              <th>Rate / Term</th>
              <th>Monthly EMI</th>
              <th>Outstanding</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loans.map((loan) => (
              <tr key={loan.id}>
                <td><code>{loan.loanNumber}</code></td>
                <td>{loan.customer?.firstName} {loan.customer?.lastName}</td>
                <td><strong>${loan.principalAmount.toLocaleString()}</strong></td>
                <td>{loan.annualInterestRate}% / {loan.termMonths}m</td>
                <td>${loan.monthlyEMI.toFixed(2)}</td>
                <td style={{ color: '#60a5fa' }}>${loan.outstandingPrincipal.toFixed(2)}</td>
                <td><span className={`status-badge status-${loan.status}`}>{loan.status}</span></td>
                <td>
                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => onViewLoan(loan.id)}>
                    View Facility
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 3. CUSTOMERS VIEW
// -------------------------------------------------------------
function CustomersView() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    creditScore: 720,
    employmentStatus: 'EMPLOYED',
    annualIncome: 85000,
    kycStatus: 'VERIFIED',
  });

  const loadCustomers = async () => {
    const res = await api.getCustomers(search);
    setCustomers(res.data);
  };

  useEffect(() => {
    loadCustomers();
  }, [search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createCustomer(formData);
    setShowModal(false);
    loadCustomers();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <input
          type="text"
          className="input"
          placeholder="Search customers by name, email, or ID..."
          style={{ width: '360px' }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          + Register Customer
        </button>
      </div>

      <div className="card-table">
        <table>
          <thead>
            <tr>
              <th>Customer #</th>
              <th>Full Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Credit Score</th>
              <th>Income</th>
              <th>KYC Status</th>
              <th>Active Loans</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><code>{c.customerNumber}</code></td>
                <td><strong>{c.firstName} {c.lastName}</strong></td>
                <td>{c.email}</td>
                <td>{c.phone}</td>
                <td>
                  <span style={{
                    color: c.creditScore >= 750 ? '#34d399' : c.creditScore >= 650 ? '#fbbf24' : '#f87171',
                    fontWeight: '700',
                  }}>
                    {c.creditScore}
                  </span>
                </td>
                <td>${c.annualIncome.toLocaleString()}/yr</td>
                <td>
                  <span className={`status-badge status-${c.kycStatus === 'VERIFIED' ? 'ACTIVE' : c.kycStatus === 'REJECTED' ? 'DEFAULTED' : 'PENDING_APPROVAL'}`}>
                    {c.kycStatus}
                  </span>
                </td>
                <td>{c._count?.loans || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Register New Customer</h3>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>First Name</label>
                  <input className="input" style={{ width: '100%' }} required value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Last Name</label>
                  <input className="input" style={{ width: '100%' }} required value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Email</label>
                  <input type="email" className="input" style={{ width: '100%' }} required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Phone</label>
                  <input className="input" style={{ width: '100%' }} required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Credit Score (300-850)</label>
                  <input type="number" min="300" max="850" className="input" style={{ width: '100%' }} required value={formData.creditScore} onChange={(e) => setFormData({ ...formData, creditScore: parseInt(e.target.value) })} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Annual Income ($)</label>
                  <input type="number" min="0" className="input" style={{ width: '100%' }} required value={formData.annualIncome} onChange={(e) => setFormData({ ...formData, annualIncome: parseFloat(e.target.value) })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Customer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 4. LOANS VIEW & ORIGINATION
// -------------------------------------------------------------
function LoansView({ onViewLoan, userRole }: { onViewLoan: (id: string) => void; userRole: string }) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [showOriginateModal, setShowOriginateModal] = useState(false);

  // Origination Form State
  const [customerId, setCustomerId] = useState('');
  const [principalAmount, setPrincipalAmount] = useState<number>(15000);
  const [annualInterestRate, setAnnualInterestRate] = useState<number>(10.0);
  const [termMonths, setTermMonths] = useState<number>(12);
  const [preview, setPreview] = useState<any>(null);

  const loadLoans = async () => {
    const res = await api.getLoans(filterStatus);
    setLoans(res.data);
  };

  useEffect(() => {
    loadLoans();
  }, [filterStatus]);

  useEffect(() => {
    api.getCustomers().then((res) => {
      setCustomers(res.data);
      if (res.data.length > 0 && !customerId) {
        setCustomerId(res.data[0].id);
      }
    });
  }, []);

  // Live Calculation Oracle
  const handleRecalculate = async () => {
    if (principalAmount > 0 && termMonths > 0) {
      try {
        const res = await api.calculateLoan({
          principalAmount,
          annualInterestRate,
          termMonths,
          calculationMethod: 'REDUCING_BALANCE',
        });
        setPreview(res);
      } catch (err) {
        console.error(err);
      }
    }
  };

  useEffect(() => {
    if (showOriginateModal) {
      handleRecalculate();
    }
  }, [principalAmount, annualInterestRate, termMonths, showOriginateModal]);

  const handleOriginateLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createLoan({
      customerId,
      principalAmount,
      annualInterestRate,
      termMonths,
      calculationMethod: 'REDUCING_BALANCE',
    });
    setShowOriginateModal(false);
    loadLoans();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <select className="select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Loan Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="CLOSED">Closed</option>
            <option value="DEFAULTED">Defaulted</option>
          </select>
        </div>
        <button className="btn btn-primary" onClick={() => setShowOriginateModal(true)}>
          + Originate Loan
        </button>
      </div>

      <div className="card-table">
        <table>
          <thead>
            <tr>
              <th>Loan #</th>
              <th>Customer</th>
              <th>Principal</th>
              <th>Interest Rate</th>
              <th>Term</th>
              <th>Monthly EMI</th>
              <th>Outstanding Principal</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loans.map((loan) => (
              <tr key={loan.id}>
                <td><code>{loan.loanNumber}</code></td>
                <td>{loan.customer?.firstName} {loan.customer?.lastName}</td>
                <td><strong>${loan.principalAmount.toLocaleString()}</strong></td>
                <td>{loan.annualInterestRate}%</td>
                <td>{loan.termMonths} Months</td>
                <td>${loan.monthlyEMI.toFixed(2)}</td>
                <td style={{ color: '#60a5fa', fontWeight: '600' }}>${loan.outstandingPrincipal.toFixed(2)}</td>
                <td><span className={`status-badge status-${loan.status}`}>{loan.status}</span></td>
                <td>
                  <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => onViewLoan(loan.id)}>
                    View Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Originate Modal with Financial Engine Preview */}
      {showOriginateModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3>Loan Origination & Amortization Engine</h3>
              <button className="btn btn-secondary" onClick={() => setShowOriginateModal(false)}>✕</button>
            </div>
            <form onSubmit={handleOriginateLoan}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Select Customer</label>
                <select className="select" style={{ width: '100%' }} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customerNumber} - {c.firstName} {c.lastName} (Credit Score: {c.creditScore})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Principal ($)</label>
                  <input type="number" min="500" step="500" className="input" style={{ width: '100%' }} value={principalAmount} onChange={(e) => setPrincipalAmount(parseFloat(e.target.value))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Annual Rate (%)</label>
                  <input type="number" min="0" max="60" step="0.25" className="input" style={{ width: '100%' }} value={annualInterestRate} onChange={(e) => setAnnualInterestRate(parseFloat(e.target.value))} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Term (Months)</label>
                  <input type="number" min="1" max="120" className="input" style={{ width: '100%' }} value={termMonths} onChange={(e) => setTermMonths(parseInt(e.target.value))} />
                </div>
              </div>

              {/* Engine Live Output Preview Box */}
              {preview && (
                <div style={{ background: '#0b1120', border: '1px solid #334155', borderRadius: '10px', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                    Calculation Engine Output Preview
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Monthly EMI</div>
                      <div style={{ fontSize: '20px', fontWeight: '700', color: '#34d399', fontFamily: 'var(--font-mono)' }}>${preview.monthlyEMI.toFixed(2)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Total Interest</div>
                      <div style={{ fontSize: '20px', fontWeight: '700', color: '#f59e0b', fontFamily: 'var(--font-mono)' }}>${preview.totalInterest.toFixed(2)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>Total Repayable</div>
                      <div style={{ fontSize: '20px', fontWeight: '700', color: '#60a5fa', fontFamily: 'var(--font-mono)' }}>${preview.totalPayable.toFixed(2)}</div>
                    </div>
                  </div>
                </div>
              )}

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowOriginateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Originate Facility</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 5. LOAN DETAIL VIEW (Full Amortization & Ledger Breakdown)
// -------------------------------------------------------------
function LoanDetailView({ loanId, onBack, userRole }: { loanId: string; onBack: () => void; userRole: string }) {
  const [loan, setLoan] = useState<Loan | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRepayModal, setShowRepayModal] = useState(false);
  const [repayAmount, setRepayAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [idempotencyKey, setIdempotencyKey] = useState(`IDEMP-${Date.now()}`);

  const loadLoan = async () => {
    try {
      const res = await api.getLoan(loanId);
      setLoan(res.loan);
      setRepayAmount(res.loan.monthlyEMI);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoan();
  }, [loanId]);

  const handleApprove = async () => {
    await api.approveLoan(loanId);
    loadLoan();
  };

  const handleReject = async () => {
    await api.rejectLoan(loanId, 'Credit underwriting review rejected');
    loadLoan();
  };

  const handleRepay = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.processRepayment({
      loanId,
      amount: repayAmount,
      paymentMethod,
      idempotencyKey,
    });
    setShowRepayModal(false);
    loadLoan();
  };

  if (loading || !loan) return <p style={{ color: '#94a3b8' }}>Loading facility details...</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <button className="btn btn-secondary" onClick={onBack}>
          ← Back to Loan Portfolio
        </button>
        <div style={{ display: 'flex', gap: '10px' }}>
          {loan.status === 'PENDING_APPROVAL' && (userRole === 'ADMIN' || userRole === 'LOAN_OFFICER') && (
            <>
              <button className="btn btn-danger" onClick={handleReject}>Reject Facility</button>
              <button className="btn btn-success" onClick={handleApprove}>Approve & Disburse</button>
            </>
          )}
          {loan.status === 'ACTIVE' && (
            <button className="btn btn-primary" onClick={() => setShowRepayModal(true)}>
              Process Repayment
            </button>
          )}
        </div>
      </div>

      {/* Facility Header Card */}
      <div className="stat-card" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: '700' }}>Facility {loan.loanNumber}</h2>
            <p style={{ fontSize: '13px', color: '#94a3b8' }}>
              Borrower: <strong>{loan.customer?.firstName} {loan.customer?.lastName}</strong> ({loan.customer?.customerNumber}) | Credit Score: {loan.customer?.creditScore}
            </p>
          </div>
          <span className={`status-badge status-${loan.status}`} style={{ fontSize: '14px', padding: '6px 12px' }}>
            {loan.status}
          </span>
        </div>
      </div>

      {/* Financial Metrics Breakdown */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Principal Amount</span>
          <span className="stat-value">${loan.principalAmount.toLocaleString()}</span>
          <span className="stat-subtext">Rate: {loan.annualInterestRate}% / {loan.termMonths} Months</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Monthly EMI</span>
          <span className="stat-value" style={{ color: '#34d399' }}>${loan.monthlyEMI.toFixed(2)}</span>
          <span className="stat-subtext">Total Interest: ${loan.totalInterest.toFixed(2)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Outstanding Principal</span>
          <span className="stat-value" style={{ color: '#60a5fa' }}>${loan.outstandingPrincipal.toFixed(2)}</span>
          <span className="stat-subtext">Total Paid: ${loan.totalPaidPrincipal.toFixed(2)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Outstanding Interest</span>
          <span className="stat-value" style={{ color: '#f59e0b' }}>${loan.outstandingInterest.toFixed(2)}</span>
          <span className="stat-subtext">Interest Paid: ${loan.totalPaidInterest.toFixed(2)}</span>
        </div>
      </div>

      {/* Amortization Schedule Table */}
      <div className="card-table">
        <div className="card-header">
          <div className="card-title">Equated Monthly Installment (EMI) Amortization Schedule</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Due Date</th>
              <th>Beginning Balance</th>
              <th>Monthly EMI</th>
              <th>Principal Component</th>
              <th>Interest Component</th>
              <th>Ending Balance</th>
              <th>Paid Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loan.repaymentSchedules?.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.installmentNumber}</strong></td>
                <td>{new Date(item.dueDate).toLocaleDateString()}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>${item.beginningBalance.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '600' }}>${item.emi.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#60a5fa' }}>${item.principalAmount.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#f59e0b' }}>${item.interestAmount.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>${item.endingBalance.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#34d399' }}>${item.paidAmount.toFixed(2)}</td>
                <td><span className={`status-badge status-${item.status}`}>{item.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Transaction History for this facility */}
      <div className="card-table">
        <div className="card-header">
          <div className="card-title">Facility Transaction Audit Ledger</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Transaction #</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Principal Applied</th>
              <th>Interest Applied</th>
              <th>Balance After</th>
              <th>Payment Method</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loan.transactions?.map((t) => (
              <tr key={t.id}>
                <td><code>{t.transactionNumber}</code></td>
                <td>
                  <span className={`status-badge ${t.type === 'DISBURSEMENT' ? 'status-PENDING_APPROVAL' : t.type === 'REVERSAL' ? 'status-DEFAULTED' : 'status-ACTIVE'}`}>
                    {t.type}
                  </span>
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '700' }}>${t.amount.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#60a5fa' }}>${t.principalPortion.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#f59e0b' }}>${t.interestPortion.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>${t.balanceAfter.toFixed(2)}</td>
                <td>{t.paymentMethod}</td>
                <td>{new Date(t.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Repayment Modal */}
      {showRepayModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Process Repayment for {loan.loanNumber}</h3>
              <button className="btn btn-secondary" onClick={() => setShowRepayModal(false)}>✕</button>
            </div>
            <form onSubmit={handleRepay}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Repayment Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  className="input"
                  style={{ width: '100%' }}
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(parseFloat(e.target.value))}
                  required
                />
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                  Standard Monthly EMI: ${loan.monthlyEMI.toFixed(2)} | Outstanding Principal: ${loan.outstandingPrincipal.toFixed(2)}
                </span>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Payment Method</label>
                <select className="select" style={{ width: '100%' }} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="BANK_TRANSFER">Bank Wire / ACH</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="INTERNAL_TRANSFER">Internal Treasury Transfer</option>
                </select>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Idempotency Key (Duplicate Protection)</label>
                <input
                  type="text"
                  className="input"
                  style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  required
                />
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowRepayModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-success">Confirm & Post to Ledger</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 6. REPAYMENTS & LEDGER AUDIT VIEW
// -------------------------------------------------------------
function RepaymentsView() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTx = async () => {
    try {
      const res = await api.getTransactions();
      setTransactions(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTx();
  }, []);

  const handleReverse = async (txId: string) => {
    if (confirm('Are you sure you want to reverse this transaction? A compensating REVERSAL entry will be posted to the ledger.')) {
      await api.reverseRepayment(txId, 'Customer requested chargeback/reversal');
      loadTx();
    }
  };

  return (
    <div>
      <div className="card-table">
        <div className="card-header">
          <div className="card-title">Comprehensive Financial Audit Ledger (Double-Entry Log)</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Txn #</th>
              <th>Idempotency Key</th>
              <th>Type</th>
              <th>Gross Amount</th>
              <th>Principal Portion</th>
              <th>Interest Portion</th>
              <th>Balance After</th>
              <th>Status</th>
              <th>Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id}>
                <td><code>{t.transactionNumber}</code></td>
                <td><code style={{ fontSize: '10px' }}>{t.idempotencyKey || 'N/A'}</code></td>
                <td>
                  <span className={`status-badge ${t.type === 'DISBURSEMENT' ? 'status-PENDING_APPROVAL' : t.type === 'REVERSAL' ? 'status-DEFAULTED' : 'status-ACTIVE'}`}>
                    {t.type}
                  </span>
                </td>
                <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '700' }}>${t.amount.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#60a5fa' }}>${t.principalPortion.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)', color: '#f59e0b' }}>${t.interestPortion.toFixed(2)}</td>
                <td style={{ fontFamily: 'var(--font-mono)' }}>${t.balanceAfter.toFixed(2)}</td>
                <td>
                  {t.isReversed ? (
                    <span className="status-badge status-DEFAULTED">REVERSED</span>
                  ) : (
                    <span className="status-badge status-ACTIVE">SETTLED</span>
                  )}
                </td>
                <td>{new Date(t.createdAt).toLocaleString()}</td>
                <td>
                  {!t.isReversed && (t.type === 'REPAYMENT' || t.type === 'PARTIAL_REPAYMENT') && (
                    <button
                      className="btn btn-danger"
                      style={{ padding: '3px 6px', fontSize: '10px' }}
                      onClick={() => handleReverse(t.id)}
                    >
                      Reverse Tx
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 7. FINANCIAL REPORTS & RECONCILIATION ENGINE VIEW
// -------------------------------------------------------------
function ReportsView() {
  const [recon, setRecon] = useState<any>(null);
  const [delinquencies, setDelinquencies] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    try {
      const [reconRes, delinqRes] = await Promise.all([
        api.getReconciliation(),
        api.getDelinquencies(),
      ]);
      setRecon(reconRes);
      setDelinquencies(delinqRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  if (loading) return <p style={{ color: '#94a3b8' }}>Running reconciliation audit...</p>;

  return (
    <div>
      {/* Ledger Reconciliation Verification Engine Banner */}
      <div style={{
        background: recon?.isBalanced ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.15)',
        border: `1px solid ${recon?.isBalanced ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.4)'}`,
        borderRadius: '12px',
        padding: '24px',
        marginBottom: '28px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{
              display: 'inline-block',
              padding: '4px 8px',
              borderRadius: '4px',
              fontSize: '11px',
              fontWeight: '700',
              background: recon?.isBalanced ? '#10b981' : '#ef4444',
              color: '#fff',
              marginBottom: '8px',
            }}>
              {recon?.status}
            </span>
            <h2 style={{ fontSize: '18px', fontWeight: '700' }}>Double-Entry Ledger Reconciliation Oracle</h2>
            <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
              Formula Verified: <code>{recon?.rule}</code>
            </p>
          </div>
          <button className="btn btn-secondary" onClick={loadReports}>
            Re-run Audit
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginTop: '20px' }}>
          <div style={{ background: '#0f172a', padding: '14px', borderRadius: '8px' }}>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Disbursed (Ledger)</div>
            <div style={{ fontSize: '18px', fontWeight: '700', fontFamily: 'var(--font-mono)' }}>
              ${recon?.ledgerAudit?.totalDisbursedFromLedger?.toLocaleString()}
            </div>
          </div>
          <div style={{ background: '#0f172a', padding: '14px', borderRadius: '8px' }}>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Principal Repaid (Ledger)</div>
            <div style={{ fontSize: '18px', fontWeight: '700', color: '#34d399', fontFamily: 'var(--font-mono)' }}>
              ${recon?.ledgerAudit?.totalPrincipalRepaidFromLedger?.toLocaleString()}
            </div>
          </div>
          <div style={{ background: '#0f172a', padding: '14px', borderRadius: '8px' }}>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Outstanding (Loan Records)</div>
            <div style={{ fontSize: '18px', fontWeight: '700', color: '#60a5fa', fontFamily: 'var(--font-mono)' }}>
              ${recon?.loanMasterRecord?.actualOutstandingFromLoans?.toLocaleString()}
            </div>
          </div>
          <div style={{ background: '#0f172a', padding: '14px', borderRadius: '8px' }}>
            <div style={{ fontSize: '11px', color: '#64748b' }}>Reconciliation Variance</div>
            <div style={{
              fontSize: '18px',
              fontWeight: '700',
              fontFamily: 'var(--font-mono)',
              color: recon?.discrepancy === 0 ? '#34d399' : '#ef4444',
            }}>
              ${recon?.discrepancy?.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Delinquency & Aging Report */}
      <div className="card-table">
        <div className="card-header">
          <div className="card-title">Portfolio Delinquency & Aging Schedule</div>
          <div style={{ fontSize: '12px', color: '#f87171' }}>
            {delinquencies?.totalDelinquenciesCount} Overdue Facilities | Total Overdue: ${delinquencies?.totalOverdueAmount?.toFixed(2)}
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Loan #</th>
              <th>Customer</th>
              <th>Installment #</th>
              <th>Due Date</th>
              <th>EMI Due</th>
              <th>Paid So Far</th>
              <th>Remaining Due</th>
              <th>Days Past Due</th>
              <th>Assessed Late Penalty</th>
            </tr>
          </thead>
          <tbody>
            {delinquencies?.delinquencies?.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', color: '#94a3b8', padding: '24px' }}>
                  No overdue facilities. Portfolio is 100% current.
                </td>
              </tr>
            ) : (
              delinquencies?.delinquencies?.map((d: any) => (
                <tr key={d.scheduleId}>
                  <td><code>{d.loanNumber}</code></td>
                  <td>{d.customerName}</td>
                  <td>Installment #{d.installmentNumber}</td>
                  <td>{d.dueDate}</td>
                  <td>${d.emiDue.toFixed(2)}</td>
                  <td>${d.paidSoFar.toFixed(2)}</td>
                  <td style={{ color: '#f87171', fontWeight: '600' }}>${d.remainingDue.toFixed(2)}</td>
                  <td>
                    <span style={{ color: d.daysPastDue > 30 ? '#ef4444' : '#fbbf24', fontWeight: '700' }}>
                      {d.daysPastDue} Days
                    </span>
                  </td>
                  <td style={{ color: '#fbbf24', fontWeight: '700' }}>${d.assessedPenalty.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 8. USERS & PERMISSIONS VIEW (ADMIN ONLY)
// -------------------------------------------------------------
function UsersView() {
  const [users, setUsers] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'STANDARD_USER',
  });

  const loadUsers = async () => {
    const res = await api.getUsers();
    setUsers(res.data);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createUser(formData);
    setShowModal(false);
    loadUsers();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
        <p style={{ color: '#94a3b8', fontSize: '13px' }}>
          Role-Based Access Control (RBAC): Manage authorized personnel and permissions.
        </p>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          + Add User
        </button>
      </div>

      <div className="card-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Created Date</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong></td>
                <td>{u.email}</td>
                <td><span className={`user-badge-role role-${u.role}`}>{u.role}</span></td>
                <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Create User</h3>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Full Name</label>
                <input className="input" style={{ width: '100%' }} required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
              </div>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Email</label>
                <input type="email" className="input" style={{ width: '100%' }} required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
              </div>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Password</label>
                <input type="password" minLength={6} className="input" style={{ width: '100%' }} required value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} />
              </div>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', marginBottom: '4px' }}>Role</label>
                <select className="select" style={{ width: '100%' }} value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })}>
                  <option value="ADMIN">ADMIN</option>
                  <option value="LOAN_OFFICER">LOAN_OFFICER</option>
                  <option value="AUDITOR">AUDITOR</option>
                  <option value="STANDARD_USER">STANDARD_USER</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create User</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 9. AI FINANCIAL NARRATIVE & VALIDATION ORACLE VIEW
// -------------------------------------------------------------
function AiView() {
  const [summary, setSummary] = useState<any>(null);
  const [validation, setValidation] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [injectHallucination, setInjectHallucination] = useState(false);

  const generateSummary = async (simulateHallucination = false) => {
    setLoading(true);
    setValidation(null);
    try {
      const res = await api.getAiSummary(simulateHallucination);
      setSummary(res);
    } finally {
      setLoading(false);
    }
  };

  const runValidation = async () => {
    if (!summary) return;
    const res = await api.validateAiSummary(summary.claimedData);
    setValidation(res);
  };

  return (
    <div>
      <div className="stat-card" style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '6px' }}>
          AI Financial Narrative Generation & QA Validation Engine
        </h2>
        <p style={{ fontSize: '13px', color: '#94a3b8', marginBottom: '16px' }}>
          Requirement #10: Validates that generative financial summaries match authoritative database balances.
          Detects hallucinated figures, unsupported claims, and interest discrepancies automatically.
        </p>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => generateSummary(false)} disabled={loading}>
            Generate Authoritative Summary
          </button>
          <button
            className="btn btn-danger"
            onClick={() => generateSummary(true)}
            disabled={loading}
          >
            ⚠️ Simulate Hallucinated AI Narrative (QA Test)
          </button>
        </div>
      </div>

      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
          {/* Narrative Card */}
          <div className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span className="stat-label">Generated Narrative</span>
              {summary.hallucinationSimulated && (
                <span className="status-badge status-DEFAULTED">Hallucination Injected</span>
              )}
            </div>
            <pre style={{
              background: '#0b1120',
              padding: '16px',
              borderRadius: '8px',
              color: '#e2e8f0',
              fontFamily: 'inherit',
              whiteSpace: 'pre-wrap',
              fontSize: '13px',
              lineHeight: '1.6',
            }}>
              {summary.summaryText}
            </pre>
            <button className="btn btn-success" style={{ marginTop: '16px', justifyContent: 'center' }} onClick={runValidation}>
              🔍 Run Independent Validation Oracle
            </button>
          </div>

          {/* Validation Result */}
          <div className="stat-card">
            <span className="stat-label">Independent Oracle Verification</span>
            {validation ? (
              <div style={{ marginTop: '12px' }}>
                <div style={{
                  padding: '12px',
                  borderRadius: '8px',
                  background: validation.isValid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  border: `1px solid ${validation.isValid ? '#10b981' : '#ef4444'}`,
                  marginBottom: '16px',
                }}>
                  <div style={{ fontWeight: '700', color: validation.isValid ? '#34d399' : '#f87171' }}>
                    Verdict: {validation.validationResult}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                    {validation.isValid
                      ? 'All cited financial claims correspond exactly to authoritative database ledgers.'
                      : `${validation.anomaliesCount} financial hallucination(s) detected!`}
                  </div>
                </div>

                {validation.anomalies.map((ano: string, idx: number) => (
                  <div key={idx} style={{
                    fontSize: '12px',
                    color: '#f87171',
                    background: '#0b1120',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    marginBottom: '6px',
                  }}>
                    ❌ {ano}
                  </div>
                ))}

                <div style={{ marginTop: '16px', fontSize: '12px', color: '#64748b' }}>
                  Authoritative DB Truth:
                  <br />Disbursed: ${validation.authoritativeTruth.totalDisbursed.toLocaleString()}
                  <br />Outstanding: ${validation.authoritativeTruth.totalOutstanding.toLocaleString()}
                  <br />Interest Collected: ${validation.authoritativeTruth.totalInterestCollected.toLocaleString()}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '13px', color: '#94a3b8', marginTop: '12px' }}>
                Click "Run Independent Validation Oracle" to inspect the narrative against the authoritative database state.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
