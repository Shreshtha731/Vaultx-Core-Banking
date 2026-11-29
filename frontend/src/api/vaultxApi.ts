export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  email: string;
  fullName: string;
  role: string;
  accountNumber: string;
  balance: number;
}

export interface AccountResponse {
  accountNumber: string;
  ownerName: string;
  ownerEmail: string;
  balance: number;
  status: string;
  createdAt: string;
}

export interface AmountRequest {
  amount: number;
  description?: string;
}

export interface TransferRequest {
  toAccountNumber: string;
  amount: number;
  description?: string;
}

export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER';

export interface TransactionResponse {
  referenceId: string;
  fromAccount: string;
  toAccount: string;
  amount: number;
  type: TransactionType;
  description: string;
  timestamp: string;
}

interface ApiErrorBody {
  message?: string;
  error?: string;
  errors?: Record<string, string>;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || '';

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiErrorBody;
    if (data.errors && Object.keys(data.errors).length > 0) {
      const details = Object.values(data.errors).join('; ');
      return data.message ? `${data.message}: ${details}` : details;
    }
    if (data.message) {
      return data.message;
    }
    if (data.error) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON error body
  }
  return `Request failed (${response.status} ${response.statusText})`;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const vaultxApi = {
  register(payload: RegisterRequest): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: LoginRequest): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMyAccount(token: string): Promise<AccountResponse> {
    return request<AccountResponse>('/api/accounts/me', { method: 'GET' }, token);
  },

  deposit(token: string, payload: AmountRequest): Promise<TransactionResponse> {
    return request<TransactionResponse>(
      '/api/accounts/deposit',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  withdraw(token: string, payload: AmountRequest): Promise<TransactionResponse> {
    return request<TransactionResponse>(
      '/api/accounts/withdraw',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  transfer(token: string, payload: TransferRequest): Promise<TransactionResponse> {
    return request<TransactionResponse>(
      '/api/accounts/transfer',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  getMyTransactions(token: string): Promise<TransactionResponse[]> {
    return request<TransactionResponse[]>('/api/transactions', { method: 'GET' }, token);
  },
};