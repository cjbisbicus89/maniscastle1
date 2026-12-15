import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { ModuleProfile, CreateModuleProfileRequest, UpdateModuleProfileRequest } from '@/services/api/module-profile.api';
import { moduleProfileApi } from '@/services/api/module-profile.api';

interface ModuleProfileState {
  // State
  moduleProfiles: ModuleProfile[];
  currentProfile: ModuleProfile | null;
  loading: boolean;
  error: string | null;
  
  // Actions
  fetchModuleProfiles: () => Promise<void>;
  fetchModuleProfile: (name: string) => Promise<void>;
  createModuleProfile: (data: CreateModuleProfileRequest) => Promise<void>;
  updateModuleProfile: (name: string, data: UpdateModuleProfileRequest) => Promise<void>;
  deleteModuleProfile: (name: string) => Promise<void>;
  assignModulesToProfile: (profileName: string, modules: string[]) => Promise<void>;
  clearError: () => void;
  setCurrentProfile: (profile: ModuleProfile | null) => void;
}

export const useModuleProfileStore = create<ModuleProfileState>()(
  devtools(
    (set, get) => ({
      // Initial state
      moduleProfiles: [],
      currentProfile: null,
      loading: false,
      error: null,

      // Actions
      fetchModuleProfiles: async () => {
        set({ loading: true, error: null });
        
        try {
          const response = await moduleProfileApi.getModuleProfiles();
          set({ 
            moduleProfiles: response.data || [], 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch module profiles', 
            loading: false 
          });
        }
      },

      fetchModuleProfile: async (name: string) => {
        set({ loading: true, error: null });
        
        try {
          const response = await moduleProfileApi.getModuleProfile(name);
          set({ 
            currentProfile: response.data, 
            loading: false 
          });
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to fetch module profile', 
            loading: false 
          });
        }
      },

      createModuleProfile: async (data: CreateModuleProfileRequest) => {
        set({ loading: true, error: null });
        
        try {
          const response = await moduleProfileApi.createModuleProfile(data);
          const newProfile = response.data;
          
          set(state => ({ 
            moduleProfiles: [...state.moduleProfiles, newProfile], 
            loading: false 
          }));
          
          return newProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to create module profile', 
            loading: false 
          });
          throw error;
        }
      },

      updateModuleProfile: async (name: string, data: UpdateModuleProfileRequest) => {
        set({ loading: true, error: null });
        
        try {
          const response = await moduleProfileApi.updateModuleProfile(name, data);
          const updatedProfile = response.data;
          
          set(state => ({
            moduleProfiles: state.moduleProfiles.map(profile => 
              profile.name === name ? updatedProfile : profile
            ),
            currentProfile: state.currentProfile?.name === name ? updatedProfile : state.currentProfile,
            loading: false
          }));
          
          return updatedProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to update module profile', 
            loading: false 
          });
          throw error;
        }
      },

      deleteModuleProfile: async (name: string) => {
        set({ loading: true, error: null });
        
        try {
          await moduleProfileApi.deleteModuleProfile(name);
          
          set(state => ({
            moduleProfiles: state.moduleProfiles.filter(profile => profile.name !== name),
            currentProfile: state.currentProfile?.name === name ? null : state.currentProfile,
            loading: false
          }));
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to delete module profile', 
            loading: false 
          });
          throw error;
        }
      },

      assignModulesToProfile: async (profileName: string, modules: string[]) => {
        set({ loading: true, error: null });
        
        try {
          const response = await moduleProfileApi.assignModulesToProfile(profileName, modules);
          const updatedProfile = response.data;
          
          set(state => ({
            moduleProfiles: state.moduleProfiles.map(profile => 
              profile.name === profileName ? updatedProfile : profile
            ),
            currentProfile: state.currentProfile?.name === profileName ? updatedProfile : state.currentProfile,
            loading: false
          }));
          
          return updatedProfile;
        } catch (error: any) {
          set({ 
            error: error.message || 'Failed to assign modules to profile', 
            loading: false 
          });
          throw error;
        }
      },

      clearError: () => set({ error: null }),
      
      setCurrentProfile: (profile: ModuleProfile | null) => set({ currentProfile: profile }),
    }),
    {
      name: 'module-profile-store',
    }
  )
);
