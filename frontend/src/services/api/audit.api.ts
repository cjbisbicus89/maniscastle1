import { ApiResponse, QueryParams } from '@/types/user.types';
import { ActivityLog, AccessLog, DocShare } from '@/types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

// Re-export interfaces for use in other files
export type { ActivityLog, AccessLog, DocShare };

export interface ActivityFilters {
  user?: string;
  operation?: string;
  status?: string;
  doctype?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface AccessFilters {
  user?: string;
  export_type?: string;
  doctype?: string;
  report?: string;
  page?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface ShareFilters {
  user?: string;
  doctype?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface ShareDocumentRequest {
  user?: string;
  share_doctype: string;
  share_name: string;
  read?: boolean;
  write?: boolean;
  share?: boolean;
  submit?: boolean;
  everyone?: boolean;
  notify_by_email?: boolean;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_BFF_URL || 'http://localhost:3000';

class AuditApiService {
  private apiVersion = '/api/v1/audit';

  // Activity Logs
  async getActivityLogs(filters?: ActivityFilters): Promise<ApiResponse<ActivityLog[]>> {
    const searchParams = new URLSearchParams();
    
    if (filters?.user) searchParams.set('user', filters.user);
    if (filters?.operation) searchParams.set('operation', filters.operation);
    if (filters?.status) searchParams.set('status', filters.status);
    if (filters?.doctype) searchParams.set('doctype', filters.doctype);
    if (filters?.date_from) searchParams.set('date_from', filters.date_from);
    if (filters?.date_to) searchParams.set('date_to', filters.date_to);
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<ActivityLog[]>(`${this.apiVersion}/activity${query}`);
  }

  // Access Logs
  async getAccessLogs(filters?: AccessFilters): Promise<ApiResponse<AccessLog[]>> {
    const searchParams = new URLSearchParams();
    
    if (filters?.user) searchParams.set('user', filters.user);
    if (filters?.export_type) searchParams.set('export_type', filters.export_type);
    if (filters?.doctype) searchParams.set('doctype', filters.doctype);
    if (filters?.report) searchParams.set('report', filters.report);
    if (filters?.page) searchParams.set('page', filters.page);
    if (filters?.date_from) searchParams.set('date_from', filters.date_from);
    if (filters?.date_to) searchParams.set('date_to', filters.date_to);
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<AccessLog[]>(`${this.apiVersion}/access${query}`);
  }

  // Document Sharing
  async getSharedDocuments(filters?: ShareFilters): Promise<ApiResponse<DocShare[]>> {
    const searchParams = new URLSearchParams();
    
    if (filters?.user) searchParams.set('user', filters.user);
    if (filters?.doctype) searchParams.set('doctype', filters.doctype);
    if (filters?.date_from) searchParams.set('date_from', filters.date_from);
    if (filters?.date_to) searchParams.set('date_to', filters.date_to);
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<DocShare[]>(`${this.apiVersion}/shares${query}`);
  }

  async shareDocument(data: ShareDocumentRequest): Promise<ApiResponse<DocShare>> {
    return fetchClient<DocShare>(`${this.apiVersion}/share`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async revokeShare(shareName: string): Promise<ApiResponse<void>> {
    return fetchClient<void>(`${this.apiVersion}/share/${encodeURIComponent(shareName)}`, {
      method: 'DELETE',
    });
  }

  // Audit Statistics
  async getAuditStatistics(dateFrom?: string, dateTo?: string): Promise<ApiResponse<{
    totalActivities: number;
    totalAccess: number;
    totalShares: number;
    topUsers: Array<{ user: string; count: number }>;
    topDoctypes: Array<{ doctype: string; count: number }>;
    activitiesByStatus: Record<string, number>;
    accessByType: Record<string, number>;
  }>> {
    const searchParams = new URLSearchParams();
    
    if (dateFrom) searchParams.set('date_from', dateFrom);
    if (dateTo) searchParams.set('date_to', dateTo);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return fetchClient<any>(`${this.apiVersion}/statistics${query}`);
  }
}

export const auditApi = new AuditApiService();
