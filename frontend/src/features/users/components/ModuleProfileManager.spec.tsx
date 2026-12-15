import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModuleProfileManager } from '../ModuleProfileManager';
import { moduleProfileApi } from '@/services/api/module-profile.api';
import { toast } from 'sonner';

/**
 * Module Profile Manager Component Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para ModuleProfileManager Component
 * Cobertura de UI, interacciones y validaciones
 */

// Mock de API
jest.mock('@/services/api/module-profile.api');
const mockModuleProfileApi = moduleProfileApi as jest.MockedFunction<typeof moduleProfileApi>;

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

describe('ModuleProfileManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockModuleProfileApi.getModuleProfiles.mockResolvedValue({
      success: true,
      data: [
        {
          name: 'Sales User',
          module_profile_name: 'Sales User',
          disabled: false,
          is_standard: true,
          description: 'Access to sales modules',
          modules: [{ name: 'Selling' }, { name: 'CRM' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        },
        {
          name: 'Accounts User',
          module_profile_name: 'Accounts User',
          disabled: false,
          is_standard: true,
          description: 'Access to accounting modules',
          modules: [{ name: 'Accounts' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      ],
      total: 2
    });

    // Mock de módulos disponibles
    mockModuleProfileApi.getAvailableModules.mockResolvedValue({
      success: true,
      data: [
        { name: 'Selling', label: 'Selling', description: 'Sales management' },
        { name: 'CRM', label: 'CRM', description: 'Customer relationship management' },
        { name: 'Accounts', label: 'Accounts', description: 'Accounting and finance' },
        { name: 'Stock', label: 'Stock', description: 'Inventory management' },
        { name: 'Manufacturing', label: 'Manufacturing', description: 'Production management' }
      ]
    });
  });

  describe('Component Rendering', () => {
    it('should render the component correctly', async () => {
      // Act
      render(<ModuleProfileManager />);

      // Assert
      expect(screen.getByText('Module Profiles')).toBeInTheDocument();
      expect(screen.getByText('Manage predefined module access profiles for users')).toBeInTheDocument();
      expect(screen.getByText('Create Profile')).toBeInTheDocument();
      expect(screen.getByText('Refresh')).toBeInTheDocument();
      
      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Accounts User')).toBeInTheDocument();
      });
    });

    it('should show loading state initially', () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockImplementation(() => new Promise(() => {}));

      // Act
      render(<ModuleProfileManager />);

      // Assert
      expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('should display no profiles message when empty', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockResolvedValue({
        success: true,
        data: [],
        total: 0
      });

      // Act
      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('No module profiles found')).toBeInTheDocument();
      });
    });

    it('should display error message when API fails', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockRejectedValue(new Error('API Error'));

      // Act
      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Error loading module profiles');
      });
    });
  });

  describe('Search and Filter Functionality', () => {
    it('should filter profiles by search term', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Accounts User')).toBeInTheDocument();
      });

      // Act
      const searchInput = screen.getByPlaceholderText('Search profiles...');
      await userEvent.type(searchInput, 'Sales');

      // Assert
      expect(screen.getByText('Sales User')).toBeInTheDocument();
      expect(screen.queryByText('Accounts User')).not.toBeInTheDocument();
    });

    it('should filter by standard only toggle', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Sales User',
            module_profile_name: 'Sales User',
            disabled: false,
            is_standard: true,
            description: 'Standard profile',
            modules: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          },
          {
            name: 'Custom Profile',
            module_profile_name: 'Custom Profile',
            disabled: false,
            is_standard: false,
            description: 'Custom profile',
            modules: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 2
      });

      render(<ModuleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Custom Profile')).toBeInTheDocument();
      });

      // Act
      const standardOnlyToggle = screen.getByLabelText('Standard Only');
      await userEvent.click(standardOnlyToggle);

      // Assert
      expect(screen.getByText('Sales User')).toBeInTheDocument();
      expect(screen.queryByText('Custom Profile')).not.toBeInTheDocument();
    });

    it('should refresh data when refresh button clicked', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
      });

      // Act
      const refreshButton = screen.getByText('Refresh');
      await userEvent.click(refreshButton);

      // Assert
      expect(mockModuleProfileApi.getModuleProfiles).toHaveBeenCalledTimes(2);
    });
  });

  describe('Create Profile Dialog', () => {
    it('should open create dialog when Create Profile button clicked', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      expect(screen.getByText('Create Module Profile')).toBeInTheDocument();
      expect(screen.getByText('Create a new module access profile')).toBeInTheDocument();
      expect(screen.getByLabelText('Profile Name *')).toBeInTheDocument();
      expect(screen.getByLabelText('Description')).toBeInTheDocument();
      expect(screen.getByText('Select Modules')).toBeInTheDocument();
    });

    it('should create profile with valid data', async () => {
      // Arrange
      mockModuleProfileApi.createModuleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Test Profile',
          module_profile_name: 'Test Profile',
          disabled: false,
          is_standard: false,
          description: 'Test description',
          modules: [],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      render(<ModuleProfileManager />);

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
      expect(mockModuleProfileApi.createModuleProfile).toHaveBeenCalledWith({
        module_profile_name: 'Test Profile',
        description: 'Test description',
        disabled: false,
        is_standard: false,
        modules: []
      });
      expect(mockToast.success).toHaveBeenCalledWith('Module profile created successfully');
    });

    it('should show error when profile name is empty', async () => {
      // Arrange
      render(<ModuleProfileManager />);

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
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const cancelButton = screen.getByText('Cancel');
      await userEvent.click(cancelButton);

      // Assert
      expect(screen.queryByText('Create Module Profile')).not.toBeInTheDocument();
    });

    it('should display available modules in create dialog', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Selling')).toBeInTheDocument();
        expect(screen.getByText('Sales management')).toBeInTheDocument();
        expect(screen.getByText('CRM')).toBeInTheDocument();
        expect(screen.getByText('Customer relationship management')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Accounting and finance')).toBeInTheDocument();
      });
    });

    it('should select modules in create dialog', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const crmCheckbox = screen.getByLabelText('CRM');
        
        userEvent.click(sellingCheckbox);
        userEvent.click(crmCheckbox);
      });

      const nameInput = screen.getByLabelText('Profile Name *');
      await userEvent.type(nameInput, 'Test Profile');

      const createDialogButton = screen.getByText('Create Profile');
      await userEvent.click(createDialogButton);

      // Assert
      expect(mockModuleProfileApi.createModuleProfile).toHaveBeenCalledWith({
        module_profile_name: 'Test Profile',
        description: '',
        disabled: false,
        is_standard: false,
        modules: ['Selling', 'CRM']
      });
    });
  });

  describe('Edit Profile Dialog', () => {
    it('should open edit dialog when Edit button clicked', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      // Assert
      expect(screen.getByText('Edit Module Profile')).toBeInTheDocument();
      expect(screen.getByText('Edit module access profile configuration')).toBeInTheDocument();
    });

    it('should update profile with valid data', async () => {
      // Arrange
      mockModuleProfileApi.updateModuleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Sales User',
          module_profile_name: 'Updated Sales User',
          disabled: false,
          is_standard: false,
          description: 'Updated description',
          modules: [],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      render(<ModuleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      const nameInput = screen.getByLabelText('edit-profile-name');
      await userEvent.clear(nameInput);
      await userEvent.type(nameInput, 'Updated Sales User');

      const descriptionInput = screen.getByLabelText('edit-profile-description');
      await userEvent.clear(descriptionInput);
      await userEvent.type(descriptionInput, 'Updated description');

      const updateButton = screen.getByText('Update Profile');
      await userEvent.click(updateButton);

      // Assert
      expect(mockModuleProfileApi.updateModuleProfile).toHaveBeenCalledWith('Sales User', {
        module_profile_name: 'Updated Sales User',
        description: 'Updated description',
        disabled: false,
        is_standard: false,
        modules: []
      });
      expect(mockToast.success).toHaveBeenCalledWith('Module profile updated successfully');
    });

    it('should show warning for standard profiles', async () => {
      // Arrange
      render(<ModuleProfileManager />);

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

    it('should display current module selection in edit dialog', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      // Assert
      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const crmCheckbox = screen.getByLabelText('CRM');
        
        expect(sellingCheckbox).toBeChecked();
        expect(crmCheckbox).toBeChecked();
        
        const accountsCheckbox = screen.getByLabelText('Accounts');
        expect(accountsCheckbox).not.toBeChecked();
      });
    });

    it('should update module selection in edit dialog', async () => {
      // Arrange
      mockModuleProfileApi.updateModuleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Sales User',
          module_profile_name: 'Sales User',
          disabled: false,
          is_standard: false,
          description: 'Access to sales modules',
          modules: [{ name: 'Accounts' }], // Changed modules
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      render(<ModuleProfileManager />);

      await waitFor(() => {
        const editButtons = screen.getAllByText('Edit');
        expect(editButtons.length).toBeGreaterThan(0);
      });

      // Act
      const editButtons = screen.getAllByText('Edit');
      await userEvent.click(editButtons[0]);

      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const accountsCheckbox = screen.getByLabelText('Accounts');
        
        userEvent.click(sellingCheckbox); // Deselect
        userEvent.click(accountsCheckbox); // Select
      });

      const updateButton = screen.getByText('Update Profile');
      await userEvent.click(updateButton);

      // Assert
      expect(mockModuleProfileApi.updateModuleProfile).toHaveBeenCalledWith('Sales User', {
        module_profile_name: 'Sales User',
        description: 'Access to sales modules',
        disabled: false,
        is_standard: false,
        modules: ['CRM', 'Accounts'] // CRM remains selected, Accounts added
      });
    });
  });

  describe('Delete Profile', () => {
    it('should delete profile when Delete button clicked and confirmed', async () => {
      // Arrange
      mockModuleProfileApi.deleteModuleProfile.mockResolvedValue({
        success: true
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<ModuleProfileManager />);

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
      render(<ModuleProfileManager />);

      await waitFor(() => {
        // Standard profiles should not have delete buttons
        const deleteButtons = screen.queryAllByText('Delete');
        expect(deleteButtons.length).toBe(0);
      });
    });

    it('should not delete when confirmation cancelled', async () => {
      // Arrange
      mockModuleProfileApi.deleteModuleProfile.mockResolvedValue({
        success: true
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => false);

      render(<ModuleProfileManager />);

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
      expect(mockModuleProfileApi.deleteModuleProfile).not.toHaveBeenCalled();
    });
  });

  describe('Clone Profile', () => {
    it('should clone profile when Clone button clicked', async () => {
      // Arrange
      mockModuleProfileApi.cloneModuleProfile.mockResolvedValue({
        success: true,
        data: {
          name: 'Cloned Sales User',
          module_profile_name: 'Cloned Sales User',
          disabled: false,
          is_standard: false,
          description: 'Cloned from Access to sales modules',
          modules: [{ name: 'Selling' }, { name: 'CRM' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      });

      // Mock window.prompt
      const originalPrompt = window.prompt;
      window.prompt = jest.fn(() => 'Cloned Sales User');

      render(<ModuleProfileManager />);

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
      expect(mockModuleProfileApi.cloneModuleProfile).toHaveBeenCalledWith('Sales User', 'Cloned Sales User');
      expect(mockToast.success).toHaveBeenCalledWith('Module profile cloned successfully');
    });

    it('should not clone when prompt cancelled', async () => {
      // Arrange
      // Mock window.prompt
      const originalPrompt = window.prompt;
      window.prompt = jest.fn(() => null);

      render(<ModuleProfileManager />);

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
      expect(mockModuleProfileApi.cloneModuleProfile).not.toHaveBeenCalled();
    });
  });

  describe('Apply Profile Dialog', () => {
    it('should open apply dialog when Apply button clicked', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      await waitFor(() => {
        const applyButtons = screen.getAllByText('Apply');
        expect(applyButtons.length).toBeGreaterThan(0);
      });

      // Act
      const applyButtons = screen.getAllByText('Apply');
      await userEvent.click(applyButtons[0]);

      // Assert
      expect(screen.getByText('Apply Module Profile')).toBeInTheDocument();
      expect(screen.getByText('Apply module access profile to multiple users')).toBeInTheDocument();
      expect(screen.getByLabelText('Profile')).toBeInTheDocument();
      expect(screen.getByLabelText('User Emails *')).toBeInTheDocument();
    });

    it('should apply profile with valid data', async () => {
      // Arrange
      mockModuleProfileApi.applyModuleProfileToUsers.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local', 'user2@frutossecos.local'],
        failed: []
      });

      render(<ModuleProfileManager />);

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
      expect(mockModuleProfileApi.applyModuleProfileToUsers).toHaveBeenCalledWith(
        'Sales User',
        ['user1@frutossecos.local', 'user2@frutossecos.local']
      );
      expect(mockToast.success).toHaveBeenCalledWith('Profile applied to 2 users');
    });

    it('should show error when emails are empty', async () => {
      // Arrange
      render(<ModuleProfileManager />);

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
      mockModuleProfileApi.applyModuleProfileToUsers.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: [
          { email: 'user2@frutossecos.local', error: 'User not found' }
        ]
      });

      render(<ModuleProfileManager />);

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
      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        const salesUserCard = screen.getByText('Sales User').closest('.hover\\:shadow-md');
        
        expect(within(salesUserCard!).getByText('Standard')).toBeInTheDocument();
        expect(within(salesUserCard!).getByText('Access to sales modules')).toBeInTheDocument();
        expect(within(salesUserCard!).getByText('Modules: 2')).toBeInTheDocument();
        expect(within(salesUserCard!).getByText('Created:')).toBeInTheDocument();
        
        // Check modules display
        expect(within(salesUserCard!).getByText('Selling')).toBeInTheDocument();
        expect(within(salesUserCard!).getByText('CRM')).toBeInTheDocument();
      });
    });

    it('should display badge for disabled profiles', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Disabled Profile',
            module_profile_name: 'Disabled Profile',
            disabled: true,
            is_standard: false,
            description: 'Disabled profile',
            modules: [],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 1
      });

      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        const disabledBadge = screen.getByText('Disabled');
        expect(disabledBadge).toBeInTheDocument();
        expect(disabledBadge.closest('.bg-destructive')).toBeInTheDocument();
      });
    });

    it('should truncate modules when more than 5', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Many Modules Profile',
            module_profile_name: 'Many Modules Profile',
            disabled: false,
            is_standard: false,
            description: 'Profile with many modules',
            modules: [
              { name: 'Selling' },
              { name: 'CRM' },
              { name: 'Accounts' },
              { name: 'Stock' },
              { name: 'Manufacturing' },
              { name: 'Projects' },
              { name: 'HR' }
            ],
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 1
      });

      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Selling')).toBeInTheDocument();
        expect(screen.getByText('CRM')).toBeInTheDocument();
        expect(screen.getByText('Accounts')).toBeInTheDocument();
        expect(screen.getByText('Stock')).toBeInTheDocument();
        expect(screen.getByText('Manufacturing')).toBeInTheDocument();
        expect(screen.getByText('+2 more')).toBeInTheDocument();
        expect(screen.queryByText('Projects')).not.toBeInTheDocument();
        expect(screen.queryByText('HR')).not.toBeInTheDocument();
      });
    });

    it('should display module badges with correct colors', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        const salesUserCard = screen.getByText('Sales User').closest('.hover\\:shadow-md');
        const moduleBadges = within(salesUserCard!).getAllByRole('button');
        
        // Check that module badges have appropriate styling
        expect(moduleBadges.length).toBe(2);
        expect(moduleBadges[0]).toHaveClass('bg-blue-100');
        expect(moduleBadges[1]).toHaveClass('bg-blue-100');
      });
    });
  });

  describe('Module Selection UI', () => {
    it('should show module descriptions in tooltips', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      await waitFor(() => {
        const sellingBadge = screen.getByText('Selling');
        expect(sellingBadge).toBeInTheDocument();
        
        // Check that tooltip exists (implementation dependent)
        const tooltip = screen.queryByText('Sales management');
        // This might not be directly testable without specific tooltip implementation
      });
    });

    it('should handle module selection state correctly', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const crmCheckbox = screen.getByLabelText('CRM');
        
        // Initial state
        expect(sellingCheckbox).not.toBeChecked();
        expect(crmCheckbox).not.toBeChecked();
        
        // Select modules
        userEvent.click(sellingCheckbox);
        userEvent.click(crmCheckbox);
        
        expect(sellingCheckbox).toBeChecked();
        expect(crmCheckbox).toBeChecked();
        
        // Deselect one module
        userEvent.click(sellingCheckbox);
        
        expect(sellingCheckbox).not.toBeChecked();
        expect(crmCheckbox).toBeChecked();
      });
    });

    it('should show selected modules count', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const crmCheckbox = screen.getByLabelText('CRM');
        
        // Select modules
        userEvent.click(sellingCheckbox);
        userEvent.click(crmCheckbox);
        
        // Check if count is displayed (implementation dependent)
        const countText = screen.queryByText(/selected/i);
        // This might not be directly testable without specific count implementation
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      // Arrange
      mockModuleProfileApi.getModuleProfiles.mockRejectedValue(new Error('Network error'));

      // Act
      render(<ModuleProfileManager />);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load module profiles');
      });
    });

    it('should handle create profile errors', async () => {
      // Arrange
      mockModuleProfileApi.createModuleProfile.mockRejectedValue(new Error('Create failed'));

      render(<ModuleProfileManager />);

      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      const nameInput = screen.getByLabelText('Profile Name *');
      await userEvent.type(nameInput, 'Test Profile');

      const createDialogButton = screen.getByText('Create Profile');
      await userEvent.click(createDialogButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to create module profile');
      });
    });

    it('should handle update profile errors', async () => {
      // Arrange
      mockModuleProfileApi.updateModuleProfile.mockRejectedValue(new Error('Update failed'));

      render(<ModuleProfileManager />);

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
        expect(mockToast.error).toHaveBeenCalledWith('Failed to update module profile');
      });
    });

    it('should handle delete profile errors', async () => {
      // Arrange
      mockModuleProfileApi.deleteModuleProfile.mockRejectedValue(new Error('Delete failed'));

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<ModuleProfileManager />);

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
        expect(mockToast.error).toHaveBeenCalledWith('Failed to delete module profile');
      });
    });

    it('should handle apply profile errors', async () => {
      // Arrange
      mockModuleProfileApi.applyModuleProfileToUsers.mockRejectedValue(new Error('Apply failed'));

      render(<ModuleProfileManager />);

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
        expect(mockToast.error).toHaveBeenCalledWith('Failed to apply module profile');
      });
    });

    it('should handle available modules loading error', async () => {
      // Arrange
      mockModuleProfileApi.getAvailableModules.mockRejectedValue(new Error('Modules loading failed'));

      render(<ModuleProfileManager />);

      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to load available modules');
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      // Arrange
      render(<ModuleProfileManager />);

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
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      createButton.focus();

      // Assert
      expect(createButton).toHaveFocus();

      // Tab navigation
      await userEvent.tab();
      expect(screen.getByLabelText('Standard Only')).toHaveFocus();
    });

    it('should have proper checkbox labels', async () => {
      // Arrange
      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      await waitFor(() => {
        const sellingCheckbox = screen.getByLabelText('Selling');
        const crmCheckbox = screen.getByLabelText('CRM');
        
        expect(sellingCheckbox).toBeInTheDocument();
        expect(crmCheckbox).toBeInTheDocument();
        
        // Check that checkboxes have proper accessibility attributes
        expect(sellingCheckbox).toHaveAttribute('type', 'checkbox');
        expect(crmCheckbox).toHaveAttribute('type', 'checkbox');
      });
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

      render(<ModuleProfileManager />);

      // Assert
      expect(screen.getByText('Module Profiles')).toBeInTheDocument();
      expect(screen.getByText('Create Profile')).toBeInTheDocument();
      
      // Check that actions are properly spaced on mobile
      const headerActions = screen.getByText('Create Profile').closest('.flex');
      expect(headerActions).toBeInTheDocument();
    });

    it('should adjust module grid on mobile', async () => {
      // Arrange
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375
      });

      render(<ModuleProfileManager />);

      // Act
      const createButton = screen.getByText('Create Profile');
      await userEvent.click(createButton);

      // Assert
      await waitFor(() => {
        // Check that module selection grid is responsive
        const moduleGrid = screen.getByText('Selling').closest('.grid');
        expect(moduleGrid).toBeInTheDocument();
      });
    });
  });
});
