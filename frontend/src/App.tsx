import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  vaultxApi,
  type AccountResponse,
  type AuthResponse,
  type TransactionResponse,
} from './api/vaultxApi';
import './App.css';

const TOKEN_STORAGE_KEY = 'vaultx_jwt_token';

type AuthTab = 'login' | 'register';
type ActionTab = 'deposit' | 'withdraw' | 'transfer';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function isAuthFailure(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('unauthorized') ||
    msg.includes('jwt') ||
    msg.includes('expired')
  );
}

export function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [authTab, setAuthTab] = useState<AuthTab>('login');

  // Auth form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Account & Ledger state
  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [transactions, setTransactions] = useState<TransactionResponse[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  // Banking action form fields
  const [actionTab, setActionTab] = useState<ActionTab>('deposit');
  const [amountInput, setAmountInput] = useState('');
  const [descriptionInput, setDescriptionInput] = useState('');
  const [recipientAccountInput, setRecipientAccountInput] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Feedback banners
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleLogout = useCallback((reason?: string) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setAccount(null);
    setTransactions([]);
    setSuccessMessage(null);
    if (reason) {
      setErrorMessage(reason);
    }
  }, []);

  const loadDashboardData = useCallback(
    async (jwt: string) => {
      setLoadingDashboard(true);
      try {
        const [accData, txData] = await Promise.all([
          vaultxApi.getMyAccount(jwt),
          vaultxApi.getMyTransactions(jwt),
        ]);
        setAccount(accData);
        setTransactions(txData);
      } catch (err) {
        if (isAuthFailure(err)) {
          handleLogout('Session expired or unauthorized. Please sign in again.');
          return;
        }
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to load account data'
        );
      } finally {
        setLoadingDashboard(false);
      }
    },
    [handleLogout]
  );

  useEffect(() => {
    if (token) {
      void loadDashboardData(token);
    }
  }, [token, loadDashboardData]);

  function applyAuthSession(auth: AuthResponse, message: string) {
    localStorage.setItem(TOKEN_STORAGE_KEY, auth.token);
    setToken(auth.token);
    setAccount({
      accountNumber: auth.accountNumber,
      ownerName: auth.fullName,
      ownerEmail: auth.email,
      balance: auth.balance,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    });
    setPassword('');
    setErrorMessage(null);
    setSuccessMessage(message);
  }

  async function handleAuthSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Email and password are required.');
      return;
    }
    if (authTab === 'register' && !fullName.trim()) {
      setErrorMessage('Full name is required to open an account.');
      return;
    }

    setAuthSubmitting(true);
    try {
      if (authTab === 'register') {
        const res = await vaultxApi.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        applyAuthSession(
          res,
          `Account ${res.accountNumber} opened for ${res.fullName}.`
        );
      } else {
        const res = await vaultxApi.login({
          email: email.trim(),
          password,
        });
        applyAuthSession(res, `Welcome back, ${res.fullName}.`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Authentication failed'
      );
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleActionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!token) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Enter a valid positive amount.');
      return;
    }

    const cleanRecipient = recipientAccountInput.trim();
    if (actionTab === 'transfer') {
      if (!cleanRecipient) {
        setErrorMessage('Recipient account number is required for transfers.');
        return;
      }
      if (account && cleanRecipient === account.accountNumber) {
        setErrorMessage('Cannot transfer funds to your own account.');
        return;
      }
    }

    const payloadDesc = descriptionInput.trim() || undefined;

    setActionSubmitting(true);
    try {
      let tx: TransactionResponse;
      if (actionTab === 'deposit') {
        tx = await vaultxApi.deposit(token, {
          amount: parsedAmount,
          description: payloadDesc,
        });
        setSuccessMessage(
          `Deposited ${formatCurrency(tx.amount)} (Ref: ${tx.referenceId}).`
        );
      } else if (actionTab === 'withdraw') {
        tx = await vaultxApi.withdraw(token, {
          amount: parsedAmount,
          description: payloadDesc,
        });
        setSuccessMessage(
          `Withdrew ${formatCurrency(tx.amount)} (Ref: ${tx.referenceId}).`
        );
      } else {
        tx = await vaultxApi.transfer(token, {
          toAccountNumber: cleanRecipient,
          amount: parsedAmount,
          description: payloadDesc,
        });
        setSuccessMessage(
          `Transferred ${formatCurrency(tx.amount)} to ${tx.toAccount} (Ref: ${tx.referenceId}).`
        );
      }

      setAmountInput('');
      setDescriptionInput('');
      if (actionTab === 'transfer') {
        setRecipientAccountInput('');
      }
      await loadDashboardData(token);
    } catch (err) {
      if (isAuthFailure(err)) {
        handleLogout('Session expired or unauthorized. Please sign in again.');
        return;
      }
      setErrorMessage(
        err instanceof Error ? err.message : 'Transaction could not be completed'
      );
    } finally {
      setActionSubmitting(false);
    }
  }

  async function handleCopyAccountNumber() {
    if (!account?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 1800);
    } catch {
      setCopiedAccount(false);
    }
  }

  if (!token) {
    return (
      <div className="vaultx-shell auth-layout">
        <div className="auth-card">
          <div className="brand-header">
            <span className="brand-badge">VAULTX CORE</span>
            <h1>Core Banking Portal</h1>
            <p className="muted">
              ACID-backed accounts, instant transfers, and real-time ledger.
            </p>
          </div>

          <div className="segmented-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'login'}
              className={authTab === 'login' ? 'tab active' : 'tab'}
              onClick={() => {
                setAuthTab('login');
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'register'}
              className={authTab === 'register' ? 'tab active' : 'tab'}
              onClick={() => {
                setAuthTab('register');
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
            >
              Open Account
            </button>
          </div>

          {errorMessage && (
            <div className="banner banner-error" role="alert">
              {errorMessage}
            </div>
          )}
          {successMessage && (
            <div className="banner banner-success" role="status">
              {successMessage}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="form-stack">
            {authTab === 'register' && (
              <label className="field">
                <span>Full Name</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Shreshtha Kumar"
                  autoComplete="name"
                  required
                />
              </label>
            )}

            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@vaultx.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete={
                  authTab === 'login' ? 'current-password' : 'new-password'
                }
                required
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={authSubmitting}
            >
              {authSubmitting
                ? authTab === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : authTab === 'login'
                  ? 'Sign In'
                  : 'Create VaultX Account'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const currentAccNum = account?.accountNumber ?? '';

  return (
    <div className="vaultx-shell">
      <header className="topbar">
        <div className="brand-inline">
          <span className="brand-badge">VAULTX</span>
          <div>
            <strong>Core Banking</strong>
            <span className="muted small">
              {account ? `${account.ownerName} • ${account.ownerEmail}` : ''}
            </span>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setErrorMessage(null);
              void loadDashboardData(token);
            }}
            disabled={loadingDashboard}
          >
            {loadingDashboard ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleLogout()}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="dashboard-grid">
        {errorMessage && (
          <div className="banner banner-error span-all" role="alert">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="banner banner-success span-all" role="status">
            {successMessage}
          </div>
        )}

        <section className="panel balance-panel">
          <div className="panel-head">
            <span className="eyebrow">Available Balance</span>
            <span
              className={`status-pill ${
                account?.status === 'ACTIVE' ? 'status-active' : 'status-warn'
              }`}
            >
              {account?.status ?? 'LOADING'}
            </span>
          </div>

          <div className="balance-amount">
            {account ? formatCurrency(account.balance) : '—'}
          </div>

          <div className="account-meta">
            <div>
              <span className="muted small">Account Number</span>
              <div className="mono-row">
                <code className="account-num">
                  {account?.accountNumber ?? 'Loading...'}
                </code>
                {account?.accountNumber && (
                  <button
                    type="button"
                    className="btn-inline"
                    onClick={handleCopyAccountNumber}
                  >
                    {copiedAccount ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
            </div>
            {account?.createdAt && (
              <div>
                <span className="muted small">Opened</span>
                <div className="small">{formatTimestamp(account.createdAt)}</div>
              </div>
            )}
          </div>
        </section>

        <section className="panel action-panel">
          <div className="segmented-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'deposit'}
              className={actionTab === 'deposit' ? 'tab active' : 'tab'}
              onClick={() => {
                setActionTab('deposit');
                setErrorMessage(null);
              }}
            >
              Deposit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'withdraw'}
              className={actionTab === 'withdraw' ? 'tab active' : 'tab'}
              onClick={() => {
                setActionTab('withdraw');
                setErrorMessage(null);
              }}
            >
              Withdraw
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={actionTab === 'transfer'}
              className={actionTab === 'transfer' ? 'tab active' : 'tab'}
              onClick={() => {
                setActionTab('transfer');
                setErrorMessage(null);
              }}
            >
              Transfer
            </button>
          </div>

          <form onSubmit={handleActionSubmit} className="form-stack">
            {actionTab === 'transfer' && (
              <label className="field">
                <span>Recipient Account Number</span>
                <input
                  type="text"
                  value={recipientAccountInput}
                  onChange={(e) => setRecipientAccountInput(e.target.value)}
                  placeholder="16-digit target account number"
                  required
                />
              </label>
            )}

            <label className="field">
              <span>Amount</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0.00"
                required
              />
            </label>

            <label className="field">
              <span>Note / Description (optional)</span>
              <input
                type="text"
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                placeholder={
                  actionTab === 'deposit'
                    ? 'e.g. Initial funding'
                    : actionTab === 'withdraw'
                      ? 'e.g. Cash withdrawal'
                      : 'e.g. Rent or settlement'
                }
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={actionSubmitting}
            >
              {actionSubmitting
                ? 'Processing...'
                : actionTab === 'deposit'
                  ? 'Submit Deposit'
                  : actionTab === 'withdraw'
                    ? 'Submit Withdrawal'
                    : 'Send Transfer'}
            </button>
          </form>
        </section>

        <section className="panel ledger-panel span-all">
          <div className="panel-head">
            <div>
              <h2>Transaction Ledger</h2>
              <p className="muted small">
                {transactions.length}{' '}
                {transactions.length === 1 ? 'record' : 'records'}
              </p>
            </div>
          </div>

          {transactions.length === 0 ? (
            <div className="empty-state">
              No transactions yet. Use Deposit, Withdraw, or Transfer to record
              activity.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Type</th>
                    <th>Counterparty</th>
                    <th>Description</th>
                    <th>Date</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => {
                    const isIncoming =
                      tx.type === 'DEPOSIT' ||
                      (tx.type === 'TRANSFER' && tx.toAccount === currentAccNum);
                    const counterparty =
                      tx.type === 'DEPOSIT'
                        ? tx.fromAccount
                        : tx.type === 'WITHDRAWAL'
                          ? tx.toAccount
                          : tx.fromAccount === currentAccNum
                            ? `To ${tx.toAccount}`
                            : `From ${tx.fromAccount}`;

                    return (
                      <tr key={tx.referenceId}>
                        <td className="mono">{tx.referenceId}</td>
                        <td>
                          <span className={`tx-badge tx-${tx.type.toLowerCase()}`}>
                            {tx.type}
                          </span>
                        </td>
                        <td className="mono small">{counterparty}</td>
                        <td>{tx.description}</td>
                        <td className="small muted">
                          {formatTimestamp(tx.timestamp)}
                        </td>
                        <td
                          className={`num mono amount-cell ${
                            isIncoming ? 'amt-in' : 'amt-out'
                          }`}
                        >
                          {isIncoming ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;