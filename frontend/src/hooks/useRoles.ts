import { useQuery } from '@tanstack/react-query';

export interface Role {
  name: string;
  role_name: string;
  description?: string;
  disabled?: boolean;
  is_custom?: boolean;
  desk_access?: boolean;
  is_standard?: boolean;
}

export interface RolesResponse {
  roles: Role[];
  total: number;
  hasMore: boolean;
}

export const useRoles = () => {
  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<RolesResponse>({
    queryKey: ['roles'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        roles: [
          {
            name: 'Administrator',
            role_name: 'Administrator',
            description: 'System Administrator',
            desk_access: true,
            is_standard: true
          },
          {
            name: 'System Manager',
            role_name: 'System Manager',
            description: 'System Manager Role',
            desk_access: true,
            is_standard: true
          }
        ],
        total: 2,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 10, // 10 minutos
  });

  return {
    data: data || { roles: [], total: 0, hasMore: false },
    isLoading,
    error,
    refetch,
  };
};
