import { apiClient } from '@/lib/api/client';

export type EmailProviderType = 'gmail' | 'smtp' | 'resend';
export type EmailDeliveryMode = 'immediate' | 'digest';
export type EmailModuleKey =
  | 'compras'
  | 'produccion'
  | 'inventario'
  | 'ventas'
  | 'calidad'
  | 'auditoria';

export interface EmailModuleRule {
  enabled: boolean;
  mode: EmailDeliveryMode;
  recipients: string[];
}

export type EmailModulesConfig = Record<EmailModuleKey, EmailModuleRule>;

export interface EmailManagerConfig {
  enabled: boolean;
  provider: EmailProviderType;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasPassword: boolean;
  hasResendKey: boolean;
  fromName: string;
  fromEmail: string;
  digestIntervalMinutes: number;
  modules: EmailModulesConfig;
  updatedAt?: string;
}

export interface EmailLogItem {
  id: string;
  module: string;
  eventKey: string;
  recipient: string;
  subject: string;
  summaryText: string;
  mode: string;
  status: 'QUEUED' | 'SENT' | 'MOCKED' | 'FAILED';
  errorMessage: string | null;
  providerMessageId: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface EmailLogsResponse {
  success: boolean;
  data: EmailLogItem[];
  total: number;
  page: number;
  limit: number;
  stats: {
    sent: number;
    queued: number;
    failed: number;
    mocked: number;
  };
}

export const emailManagerService = {
  async getConfig(): Promise<EmailManagerConfig> {
    const res = await apiClient.get<{ success: boolean; data: EmailManagerConfig }>('/email/config');
    return res.data.data;
  },

  async updateConfig(
    payload: Partial<EmailManagerConfig> & { smtpPass?: string },
  ): Promise<EmailManagerConfig> {
    const res = await apiClient.put<{ success: boolean; data: EmailManagerConfig }>(
      '/email/config',
      payload,
    );
    return res.data.data;
  },

  async getLogs(params?: {
    module?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<EmailLogsResponse> {
    const res = await apiClient.get<EmailLogsResponse>('/email/logs', { params });
    return res.data;
  },

  async sendTest(to: string): Promise<{
    success: boolean;
    status: string;
    delivered: boolean;
    message: string;
  }> {
    const res = await apiClient.post('/email/test', { to });
    return res.data;
  },

  async dispatchQueue(): Promise<{
    processedItems: number;
    emailsDispatched: number;
    failed: number;
  }> {
    const res = await apiClient.post<{
      success: boolean;
      data: { processedItems: number; emailsDispatched: number; failed: number };
    }>('/email/dispatch-queue');
    return res.data.data;
  },

  async retryLog(id: string): Promise<{ success: boolean; status: string; errorMessage?: string }> {
    const res = await apiClient.post(`/email/logs/${encodeURIComponent(id)}/retry`);
    return res.data;
  },

  async runFefoStockAlert(params?: {
    expiryDays?: number;
    lowStockThreshold?: number;
  }): Promise<{
    success: boolean;
    expiringBatchesCount: number;
    lowStockCount: number;
    emailsSent: number;
    message: string;
  }> {
    const res = await apiClient.post('/email/alerts/fefo-stock', params || {});
    return res.data;
  },
};
