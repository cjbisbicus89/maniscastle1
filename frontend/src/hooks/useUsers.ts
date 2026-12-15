import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  username?: string;
  userType: 'System User' | 'Website User' | 'System Manager';
  role?: string;
  roles?: Array<{
    role: string;
    role_name?: string;
  }>;
  language?: string;
  timeZone?: string;
  phone?: string;
  mobileNo?: string;
  gender?: 'Male' | 'Female' | 'Other';
  birthDate?: string;
  status?: 'Active' | 'Inactive';
  department?: string;
  designation?: string;
  company?: string;
  created?: string;
  modified?: string;
}

export interface UsersResponse {
  users: User[];
  total: number;
  hasMore: boolean;
}

export const useUsers = () => {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<UsersResponse>({
    queryKey: ['users'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        users: [
          {
            id: 'user-1',
            email: 'admin@frutossecos.local',
            firstName: 'Admin',
            lastName: 'User',
            username: 'admin',
            userType: 'System Manager',
            roles: [{ role: 'Administrator' }],
            status: 'Active'
          }
        ],
        total: 1,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 5, // 5 minutos
  });

  return {
    data: data || { users: [], total: 0, hasMore: false },
    isLoading,
    error,
    refetch,
  };
};
