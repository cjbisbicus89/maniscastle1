import { useQuery } from '@tanstack/react-query';

export interface Department {
  name: string;
  department_name: string;
  is_group?: boolean;
  parent_department?: string;
  company?: string;
  disabled?: boolean;
}

export interface DepartmentsResponse {
  departments: Department[];
  total: number;
  hasMore: boolean;
}

export const useDepartments = () => {
  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<DepartmentsResponse>({
    queryKey: ['departments'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        departments: [
          {
            name: 'Administration',
            department_name: 'Administration',
            is_group: false,
            company: 'Frutos Secos S.A.'
          },
          {
            name: 'Operations',
            department_name: 'Operations',
            is_group: false,
            company: 'Frutos Secos S.A.'
          }
        ],
        total: 2,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 10, // 10 minutos
  });

  return {
    data: data || { departments: [], total: 0, hasMore: false },
    isLoading,
    error,
    refetch,
  };
};
