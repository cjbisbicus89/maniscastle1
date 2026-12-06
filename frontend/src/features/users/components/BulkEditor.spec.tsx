import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BulkEditor } from '../BulkEditor';
import { bulkOperationsApi } from '@/services/api/bulk-operations.api';
import { toast } from 'sonner';

/**
 * Bulk Editor Component Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para BulkEditor Component
 * Cobertura de UI, interacciones y validaciones
 */

// Mock de API
jest.mock('@/services/api/bulk-operations.api');
const mockBulkOperationsApi = bulkOperationsApi as jest.MockedFunction<typeof bulkOperationsApi>;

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

// Mock de File API
global.FileReader = jest.fn();
global.File = jest.fn();

describe('BulkEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock de datos iniciales
    mockBulkOperationsApi.getUsers.mockResolvedValue({
      success: true,
      data: [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          full_name: 'John Doe',
          enabled: true,
          user_type: 'System User',
          roles: [{ role: 'Sales User' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        },
        {
          name: 'user2@frutossecos.local',
          email: 'user2@frutossecos.local',
          first_name: 'Jane',
          last_name: 'Smith',
          full_name: 'Jane Smith',
          enabled: false,
          user_type: 'Website User',
          roles: [{ role: 'Accounts User' }],
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        }
      ],
      total: 2
    });

    mockBulkOperationsApi.getRoles.mockResolvedValue({
      success: true,
      data: [
        {
          name: 'Sales User',
          disabled: false,
          desk_access: true,
          is_custom: false,
          creation: '2024-01-01T00:00:00Z',
          modified: '2024-01-01T00:00:00Z'
        },
        {
          name: 'Accounts User',
          disabled: false,
          desk_access: true,
          is_custom: false,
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
      render(<BulkEditor />);

      // Assert
      expect(screen.getByText('Bulk Editor')).toBeInTheDocument();
      expect(screen.getByText('Perform bulk operations on users and roles')).toBeInTheDocument();
      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Roles')).toBeInTheDocument();
      expect(screen.getByText('Import/Export')).toBeInTheDocument();
      
      await waitFor(() => {
        expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Accounts User')).toBeInTheDocument();
      });
    });

    it('should show loading state initially', () => {
      // Arrange
      mockBulkOperationsApi.getUsers.mockImplementation(() => new Promise(() => {}));
      mockBulkOperationsApi.getRoles.mockImplementation(() => new Promise(() => {}));

      // Act
      render(<BulkEditor />);

      // Assert
      expect(screen.getAllByRole('status')).toHaveLength(2); // Users and Roles loading
    });

    it('should display empty state when no users', async () => {
      // Arrange
      mockBulkOperationsApi.getUsers.mockResolvedValue({
        success: true,
        data: [],
        total: 0
      });

      // Act
      render(<BulkEditor />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('No users found')).toBeInTheDocument();
      });
    });

    it('should display error message when API fails', async () => {
      // Arrange
      mockBulkOperationsApi.getUsers.mockRejectedValue(new Error('API Error'));
      mockBulkOperationsApi.getRoles.mockRejectedValue(new Error('API Error'));

      // Act
      render(<BulkEditor />);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Error loading users');
        expect(mockToast.error).toHaveBeenCalledWith('Error loading roles');
      });
    });
  });

  describe('Tab Navigation', () => {
    it('should switch between tabs correctly', async () => {
      // Arrange
      render(<BulkEditor />);

      // Assert initial state
      expect(screen.getByText('Users')).toHaveClass('border-b-2');
      expect(screen.getByText('Roles')).not.toHaveClass('border-b-2');
      expect(screen.getByText('Import/Export')).not.toHaveClass('border-b-2');

      // Act - Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      // Assert
      expect(screen.getByText('Users')).not.toHaveClass('border-b-2');
      expect(screen.getByText('Roles')).toHaveClass('border-b-2');
      expect(screen.getByText('Import/Export')).not.toHaveClass('border-b-2');

      // Act - Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Assert
      expect(screen.getByText('Users')).not.toHaveClass('border-b-2');
      expect(screen.getByText('Roles')).not.toHaveClass('border-b-2');
      expect(screen.getByText('Import/Export')).toHaveClass('border-b-2');
    });
  });

  describe('Users Tab', () => {
    it('should display users list correctly', async () => {
      // Act
      render(<BulkEditor />);

      // Assert
      await waitFor(() => {
        const user1Row = screen.getByText('user1@frutossecos.local').closest('tr');
        const user2Row = screen.getByText('user2@frutossecos.local').closest('tr');
        
        // Check user 1
        expect(within(user1Row!).getByText('John Doe')).toBeInTheDocument();
        expect(within(user1Row!).getByText('System User')).toBeInTheDocument();
        expect(within(user1Row!).getByText('Sales User')).toBeInTheDocument();
        expect(within(user1Row!).getByText('Active')).toBeInTheDocument();
        
        // Check user 2
        expect(within(user2Row!).getByText('Jane Smith')).toBeInTheDocument();
        expect(within(user2Row!).getByText('Website User')).toBeInTheDocument();
        expect(within(user2Row!).getByText('Accounts User')).toBeInTheDocument();
        expect(within(user2Row!).getByText('Inactive')).toBeInTheDocument();
      });
    });

    it('should filter users by search term', async () => {
      // Arrange
      render(<BulkEditor />);

      await waitFor(() => {
        expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local')).toBeInTheDocument();
      });

      // Act
      const searchInput = screen.getByPlaceholderText('Search users...');
      await userEvent.type(searchInput, 'John');

      // Assert
      expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
      expect(screen.queryByText('user2@frutossecos.local')).not.toBeInTheDocument();
    });

    it('should filter users by status', async () => {
      // Arrange
      render(<BulkEditor />);

      await waitFor(() => {
        expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local')).toBeInTheDocument();
      });

      // Act
      const statusFilter = screen.getByLabelText('Filter by status');
      await userEvent.click(statusFilter);
      await userEvent.click(screen.getByText('Active'));

      // Assert
      expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
      expect(screen.queryByText('user2@frutossecos.local')).not.toBeInTheDocument();
    });

    it('should select users with checkboxes', async () => {
      // Arrange
      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        const user2Checkbox = screen.getByLabelText('Select user2@frutossecos.local');
        
        // Act
        userEvent.click(user1Checkbox);
        userEvent.click(user2Checkbox);
        
        // Assert
        expect(user1Checkbox).toBeChecked();
        expect(user2Checkbox).toBeChecked();
        
        // Check bulk actions are enabled
        expect(screen.getByText('Enable Selected')).toBeInTheDocument();
        expect(screen.getByText('Disable Selected')).toBeInTheDocument();
        expect(screen.getByText('Delete Selected')).toBeInTheDocument();
      });
    });

    it('should select all users with master checkbox', async () => {
      // Arrange
      render(<BulkEditor />);

      await waitFor(() => {
        const masterCheckbox = screen.getByLabelText('Select all users');
        
        // Act
        userEvent.click(masterCheckbox);
        
        // Assert
        expect(masterCheckbox).toBeChecked();
        
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        const user2Checkbox = screen.getByLabelText('Select user2@frutossecos.local');
        expect(user1Checkbox).toBeChecked();
        expect(user2Checkbox).toBeChecked();
      });
    });

    it('should perform bulk enable operation', async () => {
      // Arrange
      mockBulkOperationsApi.bulkToggleUserStatus.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: []
      });

      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        userEvent.click(user1Checkbox);
      });

      // Act
      const enableButton = screen.getByText('Enable Selected');
      await userEvent.click(enableButton);

      // Assert
      expect(mockBulkOperationsApi.bulkToggleUserStatus).toHaveBeenCalledWith(
        ['user1@frutossecos.local'],
        true
      );
      expect(mockToast.success).toHaveBeenCalledWith('1 users enabled successfully');
    });

    it('should perform bulk disable operation', async () => {
      // Arrange
      mockBulkOperationsApi.bulkToggleUserStatus.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: []
      });

      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        userEvent.click(user1Checkbox);
      });

      // Act
      const disableButton = screen.getByText('Disable Selected');
      await userEvent.click(disableButton);

      // Assert
      expect(mockBulkOperationsApi.bulkToggleUserStatus).toHaveBeenCalledWith(
        ['user1@frutossecos.local'],
        false
      );
      expect(mockToast.success).toHaveBeenCalledWith('1 users disabled successfully');
    });

    it('should perform bulk delete operation', async () => {
      // Arrange
      mockBulkOperationsApi.bulkDeleteUsers.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: []
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        userEvent.click(user1Checkbox);
      });

      // Act
      const deleteButton = screen.getByText('Delete Selected');
      await userEvent.click(deleteButton);

      // Restore original confirm
      window.confirm = originalConfirm;

      // Assert
      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete 1 selected users?');
      expect(mockBulkOperationsApi.bulkDeleteUsers).toHaveBeenCalledWith(['user1@frutossecos.local']);
      expect(mockToast.success).toHaveBeenCalledWith('1 users deleted successfully');
    });

    it('should show error when no users selected for bulk operation', async () => {
      // Arrange
      render(<BulkEditor />);

      await waitFor(() => {
        const enableButton = screen.getByText('Enable Selected');
        
        // Act
        userEvent.click(enableButton);
        
        // Assert
        expect(mockToast.error).toHaveBeenCalledWith('No users selected');
      });
    });

    it('should show warning when some users fail in bulk operation', async () => {
      // Arrange
      mockBulkOperationsApi.bulkToggleUserStatus.mockResolvedValue({
        success: true,
        successful: ['user1@frutossecos.local'],
        failed: [{ email: 'user2@frutossecos.local', error: 'User not found' }]
      });

      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        const user2Checkbox = screen.getByLabelText('Select user2@frutossecos.local');
        
        userEvent.click(user1Checkbox);
        userEvent.click(user2Checkbox);
      });

      // Act
      const enableButton = screen.getByText('Enable Selected');
      await userEvent.click(enableButton);

      // Assert
      expect(mockToast.success).toHaveBeenCalledWith('1 users enabled successfully');
      expect(mockToast.warning).toHaveBeenCalledWith('1 users failed to enable');
    });
  });

  describe('Roles Tab', () => {
    it('should display roles list correctly', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      // Assert
      await waitFor(() => {
        const salesUserRow = screen.getByText('Sales User').closest('tr');
        const accountsUserRow = screen.getByText('Accounts User').closest('tr');
        
        // Check Sales User
        expect(within(salesUserRow!).getByText('Active')).toBeInTheDocument();
        expect(within(salesUserRow!).getByText('Yes')).toBeInTheDocument();
        expect(within(salesUserRow!).getByText('No')).toBeInTheDocument();
        
        // Check Accounts User
        expect(within(accountsUserRow!).getByText('Active')).toBeInTheDocument();
        expect(within(accountsUserRow!).getByText('Yes')).toBeInTheDocument();
        expect(within(accountsUserRow!).getByText('No')).toBeInTheDocument();
      });
    });

    it('should filter roles by search term', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Accounts User')).toBeInTheDocument();
      });

      // Act
      const searchInput = screen.getByPlaceholderText('Search roles...');
      await userEvent.type(searchInput, 'Sales');

      // Assert
      expect(screen.getByText('Sales User')).toBeInTheDocument();
      expect(screen.queryByText('Accounts User')).not.toBeInTheDocument();
    });

    it('should filter roles by status', async () => {
      // Arrange
      mockBulkOperationsApi.getRoles.mockResolvedValue({
        success: true,
        data: [
          {
            name: 'Sales User',
            disabled: false,
            desk_access: true,
            is_custom: false,
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          },
          {
            name: 'Disabled Role',
            disabled: true,
            desk_access: true,
            is_custom: false,
            creation: '2024-01-01T00:00:00Z',
            modified: '2024-01-01T00:00:00Z'
          }
        ],
        total: 2
      });

      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Disabled Role')).toBeInTheDocument();
      });

      // Act
      const statusFilter = screen.getByLabelText('Filter by status');
      await userEvent.click(statusFilter);
      await userEvent.click(screen.getByText('Active'));

      // Assert
      expect(screen.getByText('Sales User')).toBeInTheDocument();
      expect(screen.queryByText('Disabled Role')).not.toBeInTheDocument();
    });

    it('should select roles with checkboxes', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        const salesUserCheckbox = screen.getByLabelText('Select Sales User');
        const accountsUserCheckbox = screen.getByLabelText('Select Accounts User');
        
        // Act
        userEvent.click(salesUserCheckbox);
        userEvent.click(accountsUserCheckbox);
        
        // Assert
        expect(salesUserCheckbox).toBeChecked();
        expect(accountsUserCheckbox).toBeChecked();
        
        // Check bulk actions are enabled
        expect(screen.getByText('Enable Selected')).toBeInTheDocument();
        expect(screen.getByText('Disable Selected')).toBeInTheDocument();
        expect(screen.getByText('Delete Selected')).toBeInTheDocument();
      });
    });

    it('should perform bulk enable operation on roles', async () => {
      // Arrange
      mockBulkOperationsApi.bulkUpdateRoleStatus.mockResolvedValue({
        success: true,
        successful: ['Sales User'],
        failed: []
      });

      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        const salesUserCheckbox = screen.getByLabelText('Select Sales User');
        userEvent.click(salesUserCheckbox);
      });

      // Act
      const enableButton = screen.getByText('Enable Selected');
      await userEvent.click(enableButton);

      // Assert
      expect(mockBulkOperationsApi.bulkUpdateRoleStatus).toHaveBeenCalledWith(
        ['Sales User'],
        false // Enable (disabled = false)
      );
      expect(mockToast.success).toHaveBeenCalledWith('1 roles enabled successfully');
    });

    it('should perform bulk disable operation on roles', async () => {
      // Arrange
      mockBulkOperationsApi.bulkUpdateRoleStatus.mockResolvedValue({
        success: true,
        successful: ['Sales User'],
        failed: []
      });

      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        const salesUserCheckbox = screen.getByLabelText('Select Sales User');
        userEvent.click(salesUserCheckbox);
      });

      // Act
      const disableButton = screen.getByText('Disable Selected');
      await userEvent.click(disableButton);

      // Assert
      expect(mockBulkOperationsApi.bulkUpdateRoleStatus).toHaveBeenCalledWith(
        ['Sales User'],
        true // Disable (disabled = true)
      );
      expect(mockToast.success).toHaveBeenCalledWith('1 roles disabled successfully');
    });

    it('should perform bulk delete operation on roles', async () => {
      // Arrange
      mockBulkOperationsApi.bulkDeleteRoles.mockResolvedValue({
        success: true,
        successful: ['Sales User'],
        failed: []
      });

      // Mock window.confirm
      const originalConfirm = window.confirm;
      window.confirm = jest.fn(() => true);

      render(<BulkEditor />);

      // Switch to Roles tab
      await userEvent.click(screen.getByText('Roles'));

      await waitFor(() => {
        const salesUserCheckbox = screen.getByLabelText('Select Sales User');
        userEvent.click(salesUserCheckbox);
      });

      // Act
      const deleteButton = screen.getByText('Delete Selected');
      await userEvent.click(deleteButton);

      // Restore original confirm
      window.confirm = originalConfirm;

      // Assert
      expect(window.confirm).toHaveBeenCalledWith('Are you sure you want to delete 1 selected roles?');
      expect(mockBulkOperationsApi.bulkDeleteRoles).toHaveBeenCalledWith(['Sales User']);
      expect(mockToast.success).toHaveBeenCalledWith('1 roles deleted successfully');
    });
  });

  describe('Import/Export Tab', () => {
    it('should display import/export options correctly', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Assert
      expect(screen.getByText('Import Users')).toBeInTheDocument();
      expect(screen.getByText('Import Roles')).toBeInTheDocument();
      expect(screen.getByText('Export Users')).toBeInTheDocument();
      expect(screen.getByText('Export Roles')).toBeInTheDocument();
      expect(screen.getByText('Export Permissions')).toBeInTheDocument();
    });

    it('should open export dialog when Export Users clicked', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Act
      const exportUsersButton = screen.getByText('Export Users');
      await userEvent.click(exportUsersButton);

      // Assert
      expect(screen.getByText('Export Users')).toBeInTheDocument();
      expect(screen.getByText('Export users data in CSV or Excel format')).toBeInTheDocument();
      expect(screen.getByLabelText('Format')).toBeInTheDocument();
      expect(screen.getByText('CSV')).toBeInTheDocument();
      expect(screen.getByText('Excel')).toBeInTheDocument();
    });

    it('should export users to CSV successfully', async () => {
      // Arrange
      mockBulkOperationsApi.exportUsers.mockResolvedValue({
        success: true,
        data: new Blob(['csv,data'], { type: 'text/csv' }),
        filename: 'users_export_2024-01-01.csv',
        mimeType: 'text/csv',
        size: 1024
      });

      // Mock URL.createObjectURL and download
      const mockCreateObjectURL = jest.fn(() => 'mock-url');
      global.URL.createObjectURL = mockCreateObjectURL;
      const mockRevokeObjectURL = jest.fn();
      global.URL.revokeObjectURL = mockRevokeObjectURL;

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const exportUsersButton = screen.getByText('Export Users');
        userEvent.click(exportUsersButton);
      });

      // Act
      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Assert
      expect(mockBulkOperationsApi.exportUsers).toHaveBeenCalledWith('csv', expect.any(Object));
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockToast.success).toHaveBeenCalledWith('Users exported successfully');
    });

    it('should open import dialog when Import Users clicked', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Act
      const importUsersButton = screen.getByText('Import Users');
      await userEvent.click(importUsersButton);

      // Assert
      expect(screen.getByText('Import Users')).toBeInTheDocument();
      expect(screen.getByText('Import users from CSV or Excel file')).toBeInTheDocument();
      expect(screen.getByText('Choose File')).toBeInTheDocument();
      expect(screen.getByText('Preview')).toBeInTheDocument();
      expect(screen.getByText('Import')).toBeInTheDocument();
    });

    it('should handle file selection for import', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Create a mock file
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');

      // Act
      await userEvent.upload(fileInput, file);

      // Assert
      expect(screen.getByText('test.csv')).toBeInTheDocument();
      expect(screen.getByText('Preview')).not.toBeDisabled();
    });

    it('should preview import data', async () => {
      // Arrange
      mockBulkOperationsApi.previewUserImport.mockResolvedValue({
        totalRecords: 2,
        validRecords: 2,
        invalidRecords: 0,
        duplicates: [],
        errors: [],
        warnings: [],
        estimatedTime: 4,
        sampleData: [
          {
            email: 'user1@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          },
          {
            email: 'user2@frutossecos.local',
            first_name: 'Jane',
            last_name: 'Smith'
          }
        ]
      });

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Create and upload file
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Preview')).toBeInTheDocument();
        expect(screen.getByText('Total Records: 2')).toBeInTheDocument();
        expect(screen.getByText('Valid Records: 2')).toBeInTheDocument();
        expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local')).toBeInTheDocument();
      });
    });

    it('should import users successfully', async () => {
      // Arrange
      mockBulkOperationsApi.importUsers.mockResolvedValue({
        success: true,
        successful: [
          { email: 'user1@frutossecos.local', action: 'created' },
          { email: 'user2@frutossecos.local', action: 'updated' }
        ],
        failed: [],
        warnings: [],
        startTime: '2024-01-01T00:00:00Z',
        endTime: '2024-01-01T00:00:05Z',
        duration: 5
      });

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Create and upload file
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Preview first
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      await waitFor(() => {
        // Close preview dialog
        const closeButton = screen.getByText('Close');
        userEvent.click(closeButton);
      });

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      expect(mockBulkOperationsApi.importUsers).toHaveBeenCalledWith(
        expect.any(File),
        'csv',
        expect.any(Object)
      );
      expect(mockToast.success).toHaveBeenCalledWith('Users imported successfully');
    });

    it('should show error when no file selected for import', async () => {
      // Arrange
      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      expect(mockToast.error).toHaveBeenCalledWith('Please select a file to import');
    });

    it('should show import results with errors', async () => {
      // Arrange
      mockBulkOperationsApi.importUsers.mockResolvedValue({
        success: true,
        successful: [{ email: 'user1@frutossecos.local', action: 'created' }],
        failed: [
          { email: 'user2@frutossecos.local', error: 'Invalid email format' },
          { email: 'user3@frutossecos.local', error: 'User already exists' }
        ],
        warnings: ['user1@frutossecos.local already exists, updated'],
        startTime: '2024-01-01T00:00:00Z',
        endTime: '2024-01-01T00:00:05Z',
        duration: 5
      });

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Create and upload file
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Results')).toBeInTheDocument();
        expect(screen.getByText('Successful: 1')).toBeInTheDocument();
        expect(screen.getByText('Failed: 2')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local - Invalid email format')).toBeInTheDocument();
        expect(screen.getByText('user3@frutossecos.local - User already exists')).toBeInTheDocument();
        expect(screen.getByText('user1@frutossecos.local already exists, updated')).toBeInTheDocument();
      });
    });

    it('should handle import roles functionality', async () => {
      // Arrange
      mockBulkOperationsApi.previewRoleImport.mockResolvedValue({
        totalRecords: 1,
        validRecords: 1,
        invalidRecords: 0,
        duplicates: [],
        errors: [],
        warnings: [],
        estimatedTime: 2,
        sampleData: [
          {
            name: 'Test Role',
            disabled: false,
            desk_access: true
          }
        ]
      });

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Act
      const importRolesButton = screen.getByText('Import Roles');
      await userEvent.click(importRolesButton);

      // Assert
      expect(screen.getByText('Import Roles')).toBeInTheDocument();
      expect(screen.getByText('Import roles from CSV or Excel file')).toBeInTheDocument();
    });

    it('should handle export permissions functionality', async () => {
      // Arrange
      mockBulkOperationsApi.exportPermissions.mockResolvedValue({
        success: true,
        data: new Blob(['permissions,data'], { type: 'text/csv' }),
        filename: 'permissions_export_2024-01-01.csv',
        mimeType: 'text/csv',
        size: 2048
      });

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      // Act
      const exportPermissionsButton = screen.getByText('Export Permissions');
      await userEvent.click(exportPermissionsButton);

      // Assert
      expect(screen.getByText('Export Permissions')).toBeInTheDocument();
      expect(screen.getByText('Export permissions data in CSV format')).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('should handle bulk operation errors gracefully', async () => {
      // Arrange
      mockBulkOperationsApi.bulkToggleUserStatus.mockRejectedValue(new Error('Bulk operation failed'));

      render(<BulkEditor />);

      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        userEvent.click(user1Checkbox);
      });

      // Act
      const enableButton = screen.getByText('Enable Selected');
      await userEvent.click(enableButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to enable users');
      });
    });

    it('should handle export errors gracefully', async () => {
      // Arrange
      mockBulkOperationsApi.exportUsers.mockRejectedValue(new Error('Export failed'));

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const exportUsersButton = screen.getByText('Export Users');
        userEvent.click(exportUsersButton);
      });

      // Act
      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to export users');
      });
    });

    it('should handle import errors gracefully', async () => {
      // Arrange
      mockBulkOperationsApi.importUsers.mockRejectedValue(new Error('Import failed'));

      render(<BulkEditor />);

      // Switch to Import/Export tab
      await userEvent.click(screen.getByText('Import/Export'));

      await waitFor(() => {
        const importUsersButton = screen.getByText('Import Users');
        userEvent.click(importUsersButton);
      });

      // Create and upload file
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to import users');
      });
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      // Arrange
      render(<BulkEditor />);

      // Assert
      expect(screen.getByLabelText('Search users...')).toBeInTheDocument();
      expect(screen.getByLabelText('Filter by status')).toBeInTheDocument();
      expect(screen.getByLabelText('Search roles...')).toBeInTheDocument();
      
      await waitFor(() => {
        const user1Checkbox = screen.getByLabelText('Select user1@frutossecos.local');
        expect(user1Checkbox).toBeInTheDocument();
      });
    });

    it('should be keyboard navigable', async () => {
      // Arrange
      render(<BulkEditor />);

      // Act
      const usersTab = screen.getByText('Users');
      usersTab.focus();

      // Assert
      expect(usersTab).toHaveFocus();

      // Tab navigation
      await userEvent.tab();
      expect(screen.getByText('Roles')).toHaveFocus();
    });

    it('should have proper table headers', async () => {
      // Arrange
      render(<BulkEditor />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Email')).toBeInTheDocument();
        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('User Type')).toBeInTheDocument();
        expect(screen.getByText('Roles')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Actions')).toBeInTheDocument();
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

      render(<BulkEditor />);

      // Assert
      expect(screen.getByText('Bulk Editor')).toBeInTheDocument();
      expect(screen.getByText('Users')).toBeInTheDocument();
      expect(screen.getByText('Roles')).toBeInTheDocument();
      expect(screen.getByText('Import/Export')).toBeInTheDocument();
    });

    it('should adjust table layout on mobile', async () => {
      // Arrange
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375
      });

      render(<BulkEditor />);

      // Assert
      await waitFor(() => {
        const table = screen.getByRole('table');
        expect(table).toBeInTheDocument();
        // Check that table has responsive classes
        expect(table.closest('.overflow-x-auto')).toBeInTheDocument();
      });
    });
  });
});
