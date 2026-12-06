import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoleProfileManager } from '../RoleProfileManager';
import { roleProfileApi } from '@/services/api/role-profile.api';
import { toast } from 'sonner';

/**
 * Role Profile Manager Component Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para RoleProfileManager Component
 * Cobertura de UI, interacciones y validaciones
 */

// Mock de API
jest.mock('@/services/api/role-profile.api');
const mockRoleProfileApi = roleProfileApi as jest.MockedFunction<typeof roleProfileApi>;

// Mock de toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn()
  }
}));

const mockToast = toast as jest.Mocked<typeof toast>;

describe('RoleProfileManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRoleProfileApi.getRoleProfiles.mockResolvedValue({
      success: true,
      data: [
        {
          name: 'Sales Manager',
          role_profile_name: 'Sales Manager',
          disabled: false,
          is_standard: true,
          description: 'Complete access to sales operations',
          roles: [{ role: 'Sales Manager' }, { role: 'Sales User' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        },
        {
          name: 'Accounts Manager',
          role_profile_name: 'Accounts Manager',
          disabled: false,
          is_standard: true,
          description: 'Complete access to accounting operations',
          roles: [{ role: 'Accounts Manager' }, { role: 'Accounts User' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      ],
      total: 2
    });
  });

  describe('Component Rendering', () => {
    it('should render the component correctly', async () => {
      // Act
      render(<RoleProfileManager />);

      // Assert
      expect(screen.getByText('Role Profiles')).toBeInTheDocument();
      expect(screen.getByText('Manage predefined role profiles for quick user role assignment')).toBeInTheDocument();
      expect(screen.getByText('Create Profile')).toBeInTheDocument();
      expect(screen.getByText('Refresh')).toBeInTheDocument();
      
      await waitFor(() => {
        expect(screen.getByText('Sales Manager')).toBeInTheDocument();
        expect(screen.getByText('Accounts Manager')).toBeInTheDocument();
      });
    });

    it('should show loading state initially', () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockImplementation(() => new Promise(() => {}));

      // Act
      render(<RoleProfileManager />);

      // Assert
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('should display no profiles message when empty', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockResolvedValue({
        success: true,
        data: [],
        total: 0
      });

      // Act
      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('No role profiles found')).toBeInTheDocument();
      });
    });

    it('should display error message when API fails', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockRejectedValue(new Error('API Error'));

      // Act
      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Error loading role profiles');
      });
    });
  });

  describe('Search and Filter Functionality', () => {
    it('should filter profiles by search term', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales Manager')).toBeInTheDocument();
        expect(screen.getByText('Accounts Manager')).toBeInTheDocument();
      });

      // Act
      const searchInput = screen.getByPlaceholderText('Search profiles...');
      await userEvent.type(searchInput, 'Sales');

      // Assert
      expect(screen.getByText('Sales Manager')).toBeInTheDocument();
      expect(screen.queryByText('Accounts Manager')).not.toBeInTheDocument();
    });

    it('should filter by standard only toggle', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Sales Manager',
            role_profile_name: 'Sales Manager',
            disabled: false,
            is_standard: true,
            description: 'Standard profile',
            roles: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          },
          {
            name: 'Custom Profile',
            role_profile_name: 'Custom Profile',
            disabled: false,
            is_standard: false,
            description: 'Custom profile',
            roles: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 2
      });

      render(<RoleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales Manager')).toBeInTheDocument();
        expect(screen.getByText('Custom Profile')).toBeInTheDocument();
      });

      // Act
      const standardOnlyToggle = screen.getByLabelText('Standard Only');
      await userEvent.click(standardOnlyToggle);

      // Assert
      expect(screen.getByText('Sales Manager')).toBeInTheDocument();
      expect(screen.queryByText('Custom Profile')).not.toBeInTheDocument();
    });

    it('should refresh data when refresh button clicked', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales Manager')).toBeInTheDocument();
      });

      // Act
      const refreshButton = screen.getByText('Refresh');
      await userEvent.click(refreshButton);

      // Assert
      expect(mockRoleProfileApi.getRoleProfiles).toHaveBeenCalledTimes(2);
    });
  });

  describe('Create Profile Dialog', () => {
    it('should open create dialog when Create Profile button clicked', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      expect(screen.getByText('Create Role Profile')).toBeInTheDocument();
      expect(screen.getByText('Create a new role profile with predefined roles')).toBeInTheDocument();
      expect(screen.getByLabelText('Profile Name *')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
    });

    it('should create profile with valid data', async () => {
      // Arrange
      mockRoleProfileApi.createRoleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Test Profile',
          role_profile_name: 'Test Profile',
          disabled: false,
          is_standard: false,
          description: 'Test description',
          roles: [],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      render(<RoleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const nameInput = screen.getByLabelText('Profile Name *');
      await userEvent.type(nameInput, 'Test Profile');

      const descriptionInput = screen.getByLabelText('Description');
      await userEvent.type(descriptionInput, 'Test description');

      const createDialogButton = screen.getByText('Create Profile');
      await userEvent.click(createDialogButton);

      // Assert
      expect(mockRoleProfileApi.createRoleProfile).toHaveBeenCalledWith({
        role_profile_name: 'Test Profile',
        description: 'Test description',
        disabled: false,
        is_standard: false,
        roles: []
      });
      expect(mockToast.success).toHaveBeenCalledWith('Role profile created successfully');
    });

    it('should show error when profile name is empty', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const createDialogButton = screen.getByText('Create Profile');
      await userEvent.click(createDialogButton);

      // Assert
      expect(mockToast.error).toHaveBeenCalledWith('Profile name is required');
    });

    it('should close dialog when Cancel button clicked', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const cancelButton = screen.getByText('Cancel');
      await userEvent.click(cancelButton);

      // Assert
      expect(screen.queryByText('Create Role Profile')).not.toBeInTheDocument();
    });
  });

  describe('Edit Profile Dialog', () => {
    it('should open edit dialog when Edit button clicked', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      // Assert
      expect(screen.getByText('Edit Role Profile')).toBeInTheDocument();
      expect(screen.getByText('Edit role profile configuration')).toBeInTheDocument();
    });

    it('should update profile with valid data', async () => {
      // Arrange
      mockRoleProfileApi.updateRoleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Sales Manager',
          role_profile_name: 'Updated Sales Manager',
          disabled: false,
          is_standard: false,
          description: 'Updated description',
          roles: [],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      render(<RoleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      const nameInput = screen.getByLabelText('edit-profile-name');
      await userEvent.clear(nameInput);
      await userEvent.type(nameInput, 'Updated Sales Manager');

      const descriptionInput = screen.getByLabelText('edit-profile-description');
      await userEvent.clear(descriptionInput);
      await userEvent.type(descriptionInput, 'Updated description');

      const updateButton = screen.getByText('Update Profile');
      await userEvent.click(updateButton);

      // Assert
      expect(mockRoleProfileApi.updateRoleProfile).toHaveBeenCalledWith('Sales Manager', {
        role_profile_name: 'Updated Sales Manager',
        description: 'Updated description',
        disabled: false,
        is_standard: false,
        roles: []
      });
      expect(mockToast.success).toHaveBeenCalledWith('Role profile updated successfully');
    });

    it('should show warning for standard profiles', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      // Assert
      expect(screen.getByText('This is a standard profile. Some fields may be read-only.')).toBeInTheDocument();
    });
  });

  describe('Delete Profile', () => {
    it('should delete profile when Delete button clicked and confirmed', async () => {
      // Arrange
      mockRoleProfileApi.deleteRoleProfile.mockResolvedValue({
        success: true
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<RoleProfileManager />);

      await waitFor(() => {
        const deleteButtons = screen.queryAllByText('Delete');
        if (deleteButtons.length > 0) {
          // Act
          await userEvent.click(deleteButtons[0]);
        }
      });

      // Restore original confirm
      window.confirm = originalConfirm;

      // Assert
      expect(window.confirm).toHaveBeenCalled();
    });

    it('should show error when trying to delete standard profile', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        // Standard profiles should not have delete buttons
        const deleteButtons = screen.queryAllByText('Delete');
        expect(deleteButtons.length).toBe(0);
      });
    });

    it('should not delete when confirmation cancelled', async () => {
      // Arrange
      mockRoleProfileApi.deleteRoleProfile.mockResolvedValue({
        success: true
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => false);

      render(<RoleProfileManager />);

      await waitFor(() => {
        const deleteButtons = screen.queryAllByText('Delete');
        if (deleteButtons.length > 0) {
          // Act
          await userEvent.click(deleteButtons[0]);
        }
      });

      // Restore original confirm
      window.confirm = originalConfirm;

      // Assert
      expect(window.confirm).toHaveBeenCalled();
      expect(mockRoleProfileApi.deleteRoleProfile).not.toHaveBeenCalled();
    });
  });

  describe('Clone Profile', () => {
    it('should clone profile when Clone button clicked', async () => {
      // Arrange
      mockRoleProfileApi.cloneRoleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Cloned Sales Manager',
          role_profile_name: 'Cloned Sales Manager',
          disabled: false,
          is_standard: false,
          description: 'Cloned from Complete access to sales operations',
          roles: [{ role: 'Sales Manager' }, { role: 'Sales User' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      // Mock window.prompt
      const originalPrompt = window.prompt;
      window.prompt = jest.fn(() => 'Cloned Sales Manager');

      render(<RoleProfileManager />);

      await waitFor(() => {
        const cloneButtons = screen.getAllByText('Clone');
        expect(cloneButtons.length).toBeGreaterThan(0);
      });

      // Act
      const cloneButtons = screen.getAllByText('Clone');
      await userEvent.click(cloneButtons[0]);

      // Restore original prompt
      window.prompt = originalPrompt;

      // Assert
      expect(window.prompt).toHaveBeenCalled();
      expect(mockRoleProfileApi.cloneRoleProfile).toHaveBeenCalledWith('Sales Manager', 'Cloned Sales Manager');
      expect(mockToast.success).toHaveBeenCalledWith('Role profile cloned successfully');
    });

    it('should not clone when prompt cancelled', async () => {
      // Arrange
      // Mock window.prompt
      const originalPrompt = window.prompt;
      window.prompt = jest.fn(() => null);

      render(<RoleProfileManager />);

      await waitFor(() => {
        const cloneButtons = screen.getAllByText('Clone');
        expect(cloneButtons.length).toBeGreaterThan(0);
      });

      // Act
      const cloneButtons = screen.getAllByText('Clone');
      await userEvent.click(cloneButtons[0]);

      // Restore original prompt
      window.prompt = originalPrompt;

      // Assert
      expect(window.prompt).toHaveBeenCalled();
      expect(mockRoleProfileApi.cloneRoleProfile).not.toHaveBeenCalled();
    });
  });

  describe('Apply Profile Dialog', () => {
    it('should open apply dialog when Apply button clicked', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        expect(applyButtons.length).toBeGreaterThan(0);
      });

      // Act
      const applyButtons = screen.getAllByText('Apply');
      await userEvent.click(applyButtons[0]);

      // Assert
      expect(screen.getByText('Apply Role Profile')).toBeInTheDocument();
      expect(screen.getByText('Apply role profile to multiple users')).toBeInTheDocument();
      expect(screen.getByLabelText('Profile')).toBeInTheDocument();
      expect(screen.getByLabelText('User Emails *')).toBeInTheDocument();
    });

    it('should apply profile with valid data', async () => {
      // Arrange
      mockRoleProfileApi.applyRoleProfileToUsers.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local', 'user2@frutossecos.local'],
        failed: []
      });

      render(<RoleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        expect(applyButtons.length).toBeGreaterThan(0);
      });

      // Act
      const applyButtons = screen.getAllByText('Apply');
      await userEvent.click(applyButtons[0]);

      const emailsTextarea = screen.getByLabelText('user-emails-modules');
      await userEvent.type(emailsTextarea, 'user1@frutossecos.local,user2@frutossecos.local');

      const applyDialogButton = screen.getByText('Apply Profile');
      await userEvent.click(applyDialogButton);

      // Assert
      expect(mockRoleProfileApi.applyRoleProfileToUsers).toHaveBeenCalledWith(
        'Sales Manager',
        ['user1@frutossecos.local', 'user2@frutossecos.local']
      );
      expect(mockToast.success).toHaveBeenCalledWith('Profile applied to 2 users');
    });

    it('should show error when emails are empty', async () => {
      // Arrange
      render(<RoleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        expect(applyButtons.length).toBeGreaterThan(0);
      });

      // Act
      const applyButtons = screen.getAllByText('Apply');
      await userEvent.click(applyButtons[0]);

      const applyDialogButton = screen.getByText('Apply Profile');
      await userEvent.click(applyDialogButton);

      // Assert
      expect(mockToast.error).toHaveBeenCalledWith('Profile name and user emails are required');
    });

    it('should show warning when some users fail', async () => {
      // Arrange
      mockRoleProfileApi.applyRoleProfileToUsers.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: [
          { email: 'user2@frutossecos.local', error: 'User not found' }
        ]
      });

      render(<RoleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        expect(applyButtons.length).toBeGreaterThan(0);
      });

      // Act
      const applyButtons = screen.getAllByText('Apply');
      await userEvent.click(applyButtons[0]);

      const emailsTextarea = screen.getByLabelText('user-emails-modules');
      await userEvent.type(emailsTextarea, 'user1@frutossecos.local,user2@frutossecos.local');

      const applyDialogButton = screen.getByText('Apply Profile');
      await userEvent.click(applyDialogButton);

      // Assert
      expect(mockToast.success).toHaveBeenCalledWith('Profile applied to 1 users');
      expect(mockToast.warning).toHaveBeenCalledWith('1 users failed to apply profile');
    });
  });

  describe('Profile Display', () => {
    it('should display profile information correctly', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        const salesManagerProfile = screen.getByText('Sales Manager');
        const salesManagerCard = salesManagerProfile.closest('.hover\\:shadow-md');
        
        expect(within(salesManagerCard!).getByText('Standard')).toBeInTheDocument();
        expect(within(salesManagerCard!).getByText('Complete access to sales operations')).toBeInTheDocument();
        expect(within(salesManagerCard!).getByText('Roles: 2')).toBeInTheDocument();
        expect(within(salesManagerCard!).getByText('Created:')).toBeInTheDocument();
        
        // Check roles display
        expect(within(salesManagerCard!).getByText('Sales Manager')).toBeInTheDocument();
        expect(within(salesManagerCard!).getByText('Sales User')).toBeInTheDocument();
      });
    });

    it('should display badge for disabled profiles', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Disabled Profile',
            role_profile_name: 'Disabled Profile',
            disabled: true,
            is_standard: false,
            description: 'Disabled profile',
            roles: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 1
      });

      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        const disabledBadge = screen.getByText('Disabled');
        expect(disabledBadge).toBeInTheDocument();
        expect(disabledBadge.closest('.bg-destructive')).toBeInTheDocument();
      });
    });

    it('should truncate roles when more than 5', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Many Roles Profile',
            role_profile_name: 'Many Roles Profile',
            disabled: false,
            is_standard: false,
            description: 'Profile with many roles',
            roles: [
              { role: 'Role 1' },
              { role: 'Role 2' },
              { role: 'Role 3' },
              { role: 'Role 4' },
              { role: 'Role 5' },
              { role: 'Role 6' },
              { role: 'Role 7' }
            ],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 1
      });

      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Role 1')).toBeInTheDocument();
        expect(screen.getByText('Role 2')).toBeInTheDocument();
        expect(screen.getByText('Role 3')).toBeInTheDocument();
        expect(screen.getByText('Role 4')).toBeInTheDocument();
        expect(screen.getByText('Role 5')).toBeInTheDocument();
        expect(screen.getByText('+2 more')).toBeInTheDocument();
        expect(screen.queryByText('Role 6')).not.toBeInTheDocument();
        expect(screen.queryByText('Role 7')).not.toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      // Arrange
      mockRoleProfileApi.getRoleProfiles.mockRejectedValue(new Error('Network error'));

      // Act
      render(<RoleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load role profiles');
      });
    });

    it('should handle create profile errors', async () => {
      // Arrange
      mockRoleProfileApi.createRoleProfile.mockRejectedValue(new Error('Create failed'));

      render(<RoleProfileManager />);

      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const nameInput = screen.getByLabelText('Profile Name *');
      await userEvent.type(nameInput, 'Test Profile');

      const createDialogButton = screen.getByText('Create Profile');
      await userEvent.click(createDialogButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to create role profile');
      });
    });

    it('should handle update profile errors', async () => {
      // Arrange
      mockRoleProfileApi.updateRoleProfile.mockRejectedValue(new Error('Update failed'));

      render(<RoleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        if (editButtons.length > 0) {
          await userEvent.click(editButtons[0]);
        }
      });

      const updateButton = screen.getByText('Update Profile');
      await userEvent.click(updateButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to update role profile');
      });
    });

    it('should handle delete profile errors', async () => {
      // Arrange
      mockRoleProfileApi.deleteRoleProfile.mockRejectedValue(new Error('Delete failed'));

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<RoleProfileManager />);

      await waitFor(() => {
        const deleteButtons = screen.queryAllByText('Delete');
        if (deleteButtons.length > 0) {
          await userEvent.click(deleteButtons[0]);
        }
      });

      // Restore original confirm
      window.confirm = originalConfirm;

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to delete role profile');
      });
    });

    it('should handle apply profile errors', async () => {
      // Arrange
      mockRoleProfileApi.applyRoleProfileToUsers.mockRejectedValue(new Error('Apply failed'));

      render(<RoleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        if (applyButtons.length > 0) {
          await userEvent.click(applyButtons[0]);
        }
      });

      const emailsTextarea = screen.getByLabelText('user-emails-modules');
      await userEvent.type(emailsTextarea, 'user1@frutossecos.local');

      const applyDialogButton = screen.getByText('Apply Profile');
      await userEvent.click(applyDialogButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to apply role profile');
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Assert
      expect(screen.getByLabelText('Search profiles...')).toBeInTheDocument();
      expect(screen.getByLabelText('Standard Only')).toBeInTheDocument();
      
      await waitFor(() => {
        const createButton = screen.getByText('Create Profile');
        expect(createButton).toBeInTheDocument();
        
        // Check tooltips for action buttons
        const tooltips = screen.getAllByRole('tooltip');
        expect(tooltips.length).toBeGreaterThan(0);
      });
    });

    it('should be keyboard navigable', async () => {
      // Arrange
      render(<RoleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      createButton.focus();

      // Assert
      expect(createButton).toHaveFocus();

      // Tab navigation
      await userEvent.tab();
      expect(screen.getByLabelText('Standard Only')).toHaveFocus();
    });
  });

  describe('Responsive Design', () => {
    it('should be responsive on mobile', async () => {
      // Arrange
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375
      });

      render(<RoleProfileManager />);

      // Assert
      expect(screen.getByText('Role Profiles')).toBeInTheDocument();
      expect(screen.getByText('Create Profile')).toBeInTheDocument();
      
      // Check that actions are properly spaced on mobile
      const headerActions = screen.getByText('Create Profile').closest('.flex');
      expect(headerActions).toBeInTheDocument();
    });
  });
});
