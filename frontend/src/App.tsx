import { useCallback, useEffect, useState, type SyntheticEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  LogOut,
  Moon,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import {
  vaultxApi,
  type AccountResponse,
  type AuthResponse,
  type TransactionResponse,
} from './api/vaultxApi';
import { AnimatedBalance } from './components/AnimatedBalance';
import {
  CARD_THEMES,
  VaultCard3D,
  type CardTheme,
} from './components/VaultCard3D';
import './App.css';

const TOKEN_STORAGE_KEY = 'vaultx_jwt_token';
const MODE_STORAGE_KEY = 'vaultx_color_mode';

type AuthTab = 'login' | 'register';
type ActionTab = 'deposit' | 'withdraw' | 'transfer';
type ColorMode = 'dark' | 'light';

const THEME_KEYS: CardTheme[] = ['obsidian', 'cobalt', 'amber'];

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export default function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [colorMode, setColorMode] = useState<ColorMode>(() =>
    localStorage.getItem(MODE_STORAGE_KEY) === 'light' ? 'light' : 'dark',
  );
  const [authTab, setAuthTab] = useState<AuthTab>('login');
  const [actionTab, setActionTab] = useState<ActionTab>('deposit');
  const [cardTheme, setCardTheme] = useState<CardTheme>('obsidian');
  const [spinKey, setSpinKey] = useState(0);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [transactions, setTransactions] = useState<TransactionResponse[]>([]);

  const [recipientAccount, setRecipientAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.mode = colorMode;
    document.documentElement.style.colorScheme = colorMode;
    localStorage.setItem(MODE_STORAGE_KEY, colorMode);
  }, [colorMode]);

  const toggleColorMode = () => {
    setColorMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleSelectTheme = (next: CardTheme) => {
    setCardTheme(next);
    setSpinKey((k) => k + 1);
  };

  const loadDashboard = useCallback(async (authToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const [acc, history] = await Promise.all([
        vaultxApi.getMyAccount(authToken),
        vaultxApi.getMyTransactions(authToken),
      ]);
      setAccount(acc);
      setTransactions(history);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load account data.';
      if (message.includes('401') || message.includes('403')) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setAccount(null);
        setTransactions([]);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadDashboard(token);
    }
  }, [token, loadDashboard]);

  const handleAuthSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      let res: AuthResponse;
      if (authTab === 'register') {
        res = await vaultxApi.register({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        });
        setNotice(`Account ${res.accountNumber} opened for ${res.fullName}.`);
      } else {
        res = await vaultxApi.login({
          email: email.trim(),
          password,
        });
        setNotice(`Welcome back, ${res.fullName}.`);
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBankingSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token) return;

    const numericAmount = Number.parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }

    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (actionTab === 'deposit') {
        await vaultxApi.deposit(token, {
          amount: numericAmount,
          description: description.trim() || 'Deposit',
        });
        setNotice(`Deposited ${formatCurrency(numericAmount)} successfully.`);
      } else if (actionTab === 'withdraw') {
        await vaultxApi.withdraw(token, {
          amount: numericAmount,
          description: description.trim() || 'Withdrawal',
        });
        setNotice(`Withdrew ${formatCurrency(numericAmount)} successfully.`);
      } else {
        if (!recipientAccount.trim()) {
          setError('Enter a 16-digit recipient account number.');
          setSubmitting(false);
          return;
        }
        await vaultxApi.transfer(token, {
          toAccountNumber: recipientAccount.trim(),
          amount: numericAmount,
          description: description.trim() || 'Transfer',
        });
        setNotice(
          `Transferred ${formatCurrency(numericAmount)} to ${recipientAccount.trim()}.`,
        );
      }

      setAmount('');
      setDescription('');
      setRecipientAccount('');
      setSpinKey((k) => k + 1);
      await loadDashboard(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = async () => {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy account number.');
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setAccount(null);
    setTransactions([]);
    setNotice(null);
    setError(null);
  };

  const modeToggleButton = (
    <button
      type="button"
      className="secondary-btn mode-toggle-btn"
      onClick={toggleColorMode}
      aria-label={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
    >
      {colorMode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      <span>{colorMode === 'dark' ? 'Light' : 'Dark'}</span>
    </button>
  );

  if (!token) {
    return (
      <div
        className="stage-backdrop"
        data-theme={cardTheme}
        data-mode={colorMode}
      >
        <div className="floating-mode-bar">{modeToggleButton}</div>

        <div className="auth-showcase">
          <motion.div
            className="auth-hero-pane"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="brand-badge">
              <ShieldCheck size={14} /> VAULTX CORE ENGINE
            </span>
            <h1 className="hero-title">
              Precision banking,
              <br />
              forged in metal.
            </h1>
            <p className="muted hero-copy">
              ACID-serialized SQL Server ledger, JWT security, and real-time
              multi-account settlement.
            </p>

            <VaultCard3D
              theme={cardTheme}
              accountNumber="4920881034017729"
              ownerName={fullName.trim() || 'VAULTX MEMBER'}
              status="READY"
              spinKey={spinKey}
              onFlip={() => setSpinKey((k) => k + 1)}
            />

            <div className="theme-switcher">
              <span className="muted small">Finish:</span>
              {THEME_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`theme-pill ${cardTheme === key ? 'active' : ''}`}
                  onClick={() => handleSelectTheme(key)}
                >
                  <span
                    className="theme-dot"
                    style={{ background: CARD_THEMES[key].swatch }}
                  />
                  {CARD_THEMES[key].label}
                </button>
              ))}
            </div>
          </motion.div>

          <motion.section
            className="auth-card glass-panel"
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="tab-group" role="tablist">
              {(['login', 'register'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`tab-btn ${authTab === tab ? 'active' : ''}`}
                  onClick={() => {
                    setAuthTab(tab);
                    setError(null);
                  }}
                >
                  {authTab === tab && (
                    <motion.span
                      layoutId="authTabPill"
                      className="tab-active-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="tab-label">
                    {tab === 'login' ? 'Sign In' : 'Open Account'}
                  </span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="auth-error"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="alert error"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleAuthSubmit} className="form-stack">
              {authTab === 'register' && (
                <label className="field">
                  <span>Full Name</span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Shreshtha Kumar"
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
                  minLength={6}
                  required
                />
              </label>

              <motion.button
                type="submit"
                className="primary-btn btn-3d"
                disabled={submitting}
                whileTap={{ scale: 0.985 }}
              >
                {submitting
                  ? 'Please wait...'
                  : authTab === 'login'
                    ? 'Enter VaultX Portal'
                    : 'Create VaultX Account'}
              </motion.button>
            </form>
          </motion.section>
        </div>
      </div>
    );
  }

  return (
    <div
      className="stage-backdrop"
      data-theme={cardTheme}
      data-mode={colorMode}
    >
      <div className="vaultx-shell">
        <header className="topbar glass-panel">
          <div className="brand-row">
            <span className="brand-badge">
              <ShieldCheck size={14} /> VAULTX
            </span>
            <div>
              <div className="topbar-title">Core Banking</div>
              {account && (
                <div className="muted small">
                  {account.ownerName} &bull; {account.ownerEmail}
                </div>
              )}
            </div>
          </div>

          <div className="header-actions">
            <div className="theme-dots-bar" aria-label="Card Finish">
              {THEME_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  title={`${CARD_THEMES[key].label} Finish`}
                  className={`theme-swatch-btn ${cardTheme === key ? 'active' : ''}`}
                  style={{ background: CARD_THEMES[key].swatch }}
                  onClick={() => handleSelectTheme(key)}
                />
              ))}
            </div>

            {modeToggleButton}

            <button
              type="button"
              className="secondary-btn"
              onClick={() => void loadDashboard(token)}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? 'spin-icon' : ''} />
              {loading ? 'Syncing' : 'Refresh'}
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={handleSignOut}
            >
              <LogOut size={15} />
              Sign Out
            </button>
          </div>
        </header>

        <AnimatePresence>
          {notice && (
            <motion.div
              key="notice"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="alert success"
            >
              {notice}
            </motion.div>
          )}
          {error && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="alert error"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <motion.section
          className="hero-stage glass-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="hero-hud">
            <div className="hud-top">
              <span className="status-pill-live">
                {account?.status ?? 'ACTIVE'}
              </span>
              <span className="muted small">
                {CARD_THEMES[cardTheme].tier}
              </span>
            </div>

            <div className="balance-readout">
              <div className="muted small balance-label">AVAILABLE BALANCE</div>
              <div className="balance-figure">
                <AnimatedBalance value={account?.balance ?? 0} />
              </div>
            </div>

            <div className="hud-meta">
              <div>
                <div className="muted small">Account Number</div>
                <div className="account-copy-row">
                  <span className="mono account-number-text">
                    {account?.accountNumber ?? '----------------'}
                  </span>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={handleCopyAccount}
                    disabled={!account}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <div className="muted small">Opened</div>
                <div className="small opened-text">
                  {account?.createdAt ? formatTimestamp(account.createdAt) : '—'}
                </div>
              </div>
            </div>

            <div className="theme-switcher">
              {THEME_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`theme-pill ${cardTheme === key ? 'active' : ''}`}
                  onClick={() => handleSelectTheme(key)}
                >
                  <span
                    className="theme-dot"
                    style={{ background: CARD_THEMES[key].swatch }}
                  />
                  {CARD_THEMES[key].label}
                </button>
              ))}
              <button
                type="button"
                className="theme-pill"
                onClick={() => setSpinKey((k) => k + 1)}
              >
                <RotateCw size={13} />
                Flip
              </button>
            </div>
          </div>

          <div className="hero-canvas-col">
            <VaultCard3D
              theme={cardTheme}
              accountNumber={account?.accountNumber ?? '0000000000000000'}
              ownerName={account?.ownerName ?? 'VAULTX MEMBER'}
              status={account?.status ?? 'ACTIVE'}
              spinKey={spinKey}
              onFlip={() => setSpinKey((k) => k + 1)}
              compact
            />
          </div>
        </motion.section>

        <div className="workspace-grid">
          <motion.section
            className="action-card glass-panel"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
          >
            <div className="tab-group" role="tablist">
              {(
                [
                  { id: 'deposit', label: 'Deposit', Icon: ArrowDownLeft },
                  { id: 'withdraw', label: 'Withdraw', Icon: ArrowUpRight },
                  { id: 'transfer', label: 'Transfer', Icon: ArrowLeftRight },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`tab-btn ${actionTab === id ? 'active' : ''}`}
                  onClick={() => {
                    setActionTab(id);
                    setError(null);
                  }}
                >
                  {actionTab === id && (
                    <motion.span
                      layoutId="actionTabPill"
                      className="tab-active-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="tab-label">
                    <Icon size={14} /> {label}
                  </span>
                </button>
              ))}
            </div>

            <form onSubmit={handleBankingSubmit} className="form-stack">
              {actionTab === 'transfer' && (
                <label className="field">
                  <span>Recipient Account Number</span>
                  <input
                    type="text"
                    className="mono"
                    value={recipientAccount}
                    onChange={(e) => setRecipientAccount(e.target.value)}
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
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </label>

              <label className="field">
                <span>Note / Description (optional)</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    actionTab === 'transfer'
                      ? 'e.g. Rent or settlement'
                      : actionTab === 'withdraw'
                        ? 'e.g. Cash'
                        : 'e.g. Salary or savings'
                  }
                />
              </label>

              <motion.button
                type="submit"
                className="primary-btn btn-3d"
                disabled={submitting}
                whileTap={{ scale: 0.985 }}
              >
                {submitting
                  ? 'Processing...'
                  : actionTab === 'deposit'
                    ? 'Submit Deposit'
                    : actionTab === 'withdraw'
                      ? 'Submit Withdrawal'
                      : 'Send Transfer'}
              </motion.button>
            </form>
          </motion.section>

          <motion.section
            className="ledger-card glass-panel"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14 }}
          >
            <div className="ledger-header">
              <h2>Transaction Ledger</h2>
              <span className="muted small">
                {transactions.length}{' '}
                {transactions.length === 1 ? 'record' : 'records'}
              </span>
            </div>

            {transactions.length === 0 ? (
              <p className="muted empty-ledger">
                No transactions yet. Execute a Deposit, Withdrawal, or Transfer
                to populate the ACID ledger.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="ledger-table">
                  <thead>
                    <tr>
                      <th>REFERENCE</th>
                      <th>TYPE</th>
                      <th>COUNTERPARTY</th>
                      <th>DESCRIPTION</th>
                      <th>DATE</th>
                      <th style={{ textAlign: 'right' }}>AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx, idx) => {
                      const isCredit =
                        tx.type === 'DEPOSIT' ||
                        (tx.type === 'TRANSFER' &&
                          account?.accountNumber === tx.toAccount);

                      const counterparty =
                        tx.type === 'DEPOSIT'
                          ? tx.fromAccount
                          : tx.type === 'WITHDRAWAL'
                            ? tx.toAccount
                            : isCredit
                              ? tx.fromAccount
                              : tx.toAccount;

                      return (
                        <motion.tr
                          key={tx.referenceId}
                          className="ledger-row-3d"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.28,
                            delay: Math.min(idx * 0.03, 0.3),
                          }}
                        >
                          <td className="mono">{tx.referenceId}</td>
                          <td>
                            <span
                              className={`type-pill ${tx.type.toLowerCase()}`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="mono">{counterparty}</td>
                          <td>{tx.description || '—'}</td>
                          <td className="muted small">
                            {formatTimestamp(tx.timestamp)}
                          </td>
                          <td
                            className={`mono ${isCredit ? 'amount-credit' : 'amount-debit'}`}
                            style={{ textAlign: 'right', fontWeight: 700 }}
                          >
                            {isCredit ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </motion.section>
        </div>
      </div>
    </div>
  );
}