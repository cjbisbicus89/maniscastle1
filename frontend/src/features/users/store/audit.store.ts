import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { 
  ActivityLog, 
  AccessLog, 
  DocShare, 
  ActivityFilters, 
  AccessFilters, 
  ShareFilters,
  ShareDocumentRequest 
} from '@/services/api/audit.api';
import { auditApi } from '@/services/api/audit.api';

interface AuditState {
  // State
  activityLogs: ActivityLog[];
  accessLogs: AccessLog[];
  sharedDocuments: DocShare[];
  statistics: any;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchActivityLogs: (filters?: ActivityFilters) => Promise<void>;
  fetchAccessLogs: (filters?: AccessFilters) => Promise<void>;
  fetchSharedDocuments: (filters?: ShareFilters) => Promise<void>;
  shareDocument: (data: ShareDocumentRequest) => Promise<void>;
  revokeShare: (shareName: string) => Promise<void>;
  fetchAuditStatistics: (dateFrom?: string, dateTo?: string) => Promise<void>;
  clearError: () => void;
  clearLogs: () => void;
}

export const useAuditStore = create<AuditState>()(
  devtools(
    (set, get) => ({
      // Initial state
      activityLogs: [],
      accessLogs: [],
      sharedDocuments: [],
      statistics: null,
      loading: false,
      error: null,

      // Actions
      fetchActivityLogs: async (filters?: ActivityFilters) => {
        set({ loading: true, error: null });
        
        try {
          const response = await auditApi.getActivityLogs(filters);
          set({ 
            activityLogs: response.data || [], 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch activity logs', 
            loading: false 
          });
        }
      },

      fetchAccessLogs: async (filters?: AccessFilters) => {
        set({ loading: true, error: null });
        
        try {
          const response = await auditApi.getAccessLogs(filters);
          set({ 
            accessLogs: response.data || [], 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch access logs', 
            loading: false 
          });
        }
      },

      fetchSharedDocuments: async (filters?: ShareFilters) => {
        set({ loading: true, error: null });
        
        try {
          const response = await auditApi.getSharedDocuments(filters);
          set({ 
            sharedDocuments: response.data || [], 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch shared documents', 
            loading: false 
          });
        }
      },

      shareDocument: async (data: ShareDocumentRequest) => {
        set({ loading: true, error: null });
        
        try {
          const response = await auditApi.shareDocument(data);
          const newShare = response.data;
          
          set(state => ({ 
            sharedDocuments: [...state.sharedDocuments, newShare], 
            loading: false 
          }));
          
          return newShare;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to share document', 
            loading: false 
          });
          throw error;
        }
      },

      revokeShare: async (shareName: string) => {
        set({ loading: true, error: null });
        
        try {
          await auditApi.revokeShare(shareName);
          
          set(state => ({
            sharedDocuments: state.sharedDocuments.filter(share => share.name !== shareName),
            loading: false
          }));
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to revoke share', 
            loading: false 
          });
          throw error;
        }
      },

      fetchAuditStatistics: async (dateFrom?: string, dateTo?: string) => {
        set({ loading: true, error: null });
        
        try {
          const response = await auditApi.getAuditStatistics(dateFrom, dateTo);
          set({ 
            statistics: response.data, 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch audit statistics', 
            loading: false 
          });
        }
      },

      clearError: () => set({ error: null }),
      
      clearLogs: () => set({ 
        activityLogs: [], 
        accessLogs: [], 
        sharedDocuments: [], 
        statistics: null 
      }),
    }),
    {
      name: 'audit-store',
    }
  )
);
