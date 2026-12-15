import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { RoleProfile, CreateRoleProfileRequest, UpdateRoleProfileRequest } from '@/services/api/role-profile.api';
import { roleProfileApi } from '@/services/api/role-profile.api';

interface RoleProfileState {
  // State
  roleProfiles: RoleProfile[];
  currentProfile: RoleProfile | null;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchRoleProfiles: () => Promise<void>;
  fetchRoleProfile: (name: string) => Promise<void>;
  createRoleProfile: (data: CreateRoleProfileRequest) => Promise<void>;
  updateRoleProfile: (name: string, data: UpdateRoleProfileRequest) => Promise<void>;
  deleteRoleProfile: (name: string) => Promise<void>;
  assignRolesToProfile: (profileName: string, roles: string[]) => Promise<void>;
  clearError: () => void;
  setCurrentProfile: (profile: RoleProfile | null) => void;
}

export const useRoleProfileStore = create<RoleProfileState>()(
  devtools(
    (set, get) => ({
      // Initial state
      roleProfiles: [],
      currentProfile: null,
      loading: false,
      error: null,

      // Actions
      fetchRoleProfiles: async () => {
        set({ loading: true, error: null });
        
        try {
          const response = await roleProfileApi.getRoleProfiles();
          set({ 
            roleProfiles: response.data || [], 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch role profiles', 
            loading: false 
          });
        }
      },

      fetchRoleProfile: async (name: string) => {
        set({ loading: true, error: null });
        
        try {
          const response = await roleProfileApi.getRoleProfile(name);
          set({ 
            currentProfile: response.data, 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch role profile', 
            loading: false 
          });
        }
      },

      createRoleProfile: async (data: CreateRoleProfileRequest) => {
        set({ loading: true, error: null });
        
        try {
          const response = await roleProfileApi.createRoleProfile(data);
          const newProfile = response.data;
          
          set(state => ({ 
            roleProfiles: [...state.roleProfiles, newProfile], 
            loading: false 
          }));
          
          return newProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to create role profile', 
            loading: false 
          });
          throw error;
        }
      },

      updateRoleProfile: async (name: string, data: UpdateRoleProfileRequest) => {
        set({ loading: true, error: null });
        
        try {
          const response = await roleProfileApi.updateRoleProfile(name, data);
          const updatedProfile = response.data;
          
          set(state => ({
            roleProfiles: state.roleProfiles.map(profile => 
              profile.name === name ? updatedProfile : profile
            ),
            currentProfile: state.currentProfile?.name === name ? updatedProfile : state.currentProfile,
            loading: false
          }));
          
          return updatedProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to update role profile', 
            loading: false 
          });
          throw error;
        }
      },

      deleteRoleProfile: async (name: string) => {
        set({ loading: true, error: null });
        
        try {
          await roleProfileApi.deleteRoleProfile(name);
          
          set(state => ({
            roleProfiles: state.roleProfiles.filter(profile => profile.name !== name),
            currentProfile: state.currentProfile?.name === name ? null : state.currentProfile,
            loading: false
          }));
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to delete role profile', 
            loading: false 
          });
          throw error;
        }
      },

      assignRolesToProfile: async (profileName: string, roles: string[]) => {
        set({ loading: true, error: null });
        
        try {
          const response = await roleProfileApi.assignRolesToProfile(profileName, roles);
          const updatedProfile = response.data;
          
          set(state => ({
            roleProfiles: state.roleProfiles.map(profile => 
              profile.name === profileName ? updatedProfile : profile
            ),
            currentProfile: state.currentProfile?.name === profileName ? updatedProfile : state.currentProfile,
            loading: false
          }));
          
          return updatedProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to assign roles to profile', 
            loading: false 
          });
          throw error;
        }
      },

      clearError: () => set({ error: null }),
      
      setCurrentProfile: (profile: RoleProfile | null) => set({ currentProfile: profile }),
    }),
    {
      name: 'role-profile-store',
    }
  )
);
