import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImportExportWizard } from '../ImportExportWizard';
import { importExportApi } from '@/services/api/import-export.api';
import { toast } from 'sonner';

/**
 * Import Export Wizard Component Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para ImportExportWizard Component
 * Cobertura de UI, interacciones y validaciones
 */

// Mock de API
jest.mock('@/services/api/import-export.api');
const mockImportExportApi = importExportApi as jest.MockedFunction<typeof importExportApi>;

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

describe('ImportExportWizard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Component Rendering', () => {
    it('should render the wizard correctly', () => {
      // Act
      render(<ImportExportWizard />);

      // Assert
      expect(screen.getByText('Import/Export Wizard')).toBeInTheDocument();
      expect(screen.getByText('Guided wizard for importing and exporting user data')).toBeInTheDocument();
      expect(screen.getByText('Start Wizard')).toBeInTheDocument();
    });

    it('should open wizard when Start Wizard button clicked', async () => {
      // Act
      render(<ImportExportWizard />);
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert
      expect(screen.getByText('Import/Export Wizard')).toBeInTheDocument();
      expect(screen.getByText('Choose Operation')).toBeInTheDocument();
      expect(screen.getByText('Import')).toBeInTheDocument();
      expect(screen.getByText('Export')).toBeInTheDocument();
    });

    it('should close wizard when Cancel button clicked', async () => {
      // Arrange
      render(<ImportExportWizard />);
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Act
      const cancelButton = screen.getByText('Cancel');
      await userEvent.click(cancelButton);

      // Assert
      expect(screen.queryByText('Import/Export Wizard')).not.toBeInTheDocument();
    });
  });

  describe('Wizard Navigation', () => {
    it('should navigate through wizard steps correctly', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Step 1: Choose Import
      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      // Step 2: Choose Entity
      await waitFor(() => {
        expect(screen.getByText('Choose Entity')).toBeInTheDocument();
        expect(screen.getByText('Users')).toBeInTheDocument();
        expect(screen.getByText('Roles')).toBeInTheDocument();
        expect(screen.getByText('Permissions')).toBeInTheDocument();
      });

      const usersOption = screen.getByText('Users');
      await userEvent.click(usersOption);

      // Step 3: File Selection
      await waitFor(() => {
        expect(screen.getByText('File Selection')).toBeInTheDocument();
        expect(screen.getByText('Choose File')).toBeInTheDocument();
        expect(screen.getByText('Supported formats: CSV, Excel')).toBeInTheDocument();
      });

      // Step 4: Options
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      await waitFor(() => {
        expect(screen.getByText('Import Options')).toBeInTheDocument();
        expect(screen.getByText('Skip existing records')).toBeInTheDocument();
        expect(screen.getByText('Update existing records')).toBeInTheDocument();
        expect(screen.getByText('Send welcome emails')).toBeInTheDocument();
      });

      // Step 5: Preview
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      await waitFor(() => {
        expect(screen.getByText('Preview')).toBeInTheDocument();
        expect(screen.getByText('Review data before importing')).toBeInTheDocument();
      });

      // Step 6: Results
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      await waitFor(() => {
        expect(screen.getByText('Import Results')).toBeInTheDocument();
        expect(screen.getByText('Import completed successfully')).toBeInTheDocument();
      });
    });

    it('should go back to previous step', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard and go to step 2
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      await waitFor(() => {
        const backButton = screen.getByText('Back');
        await userEvent.click(backButton);

        // Assert - should be back to entity selection
        expect(screen.getByText('Choose Entity')).toBeInTheDocument();
      });
    });

    it('should show progress indicator', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert
      expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
  });

  describe('Import Users Flow', () => {
    it('should handle file selection correctly', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Navigate to file selection step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Act
      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Assert
      expect(screen.getByText('test.csv')).toBeInTheDocument();
      expect(screen.getByText('File size:')).toBeInTheDocument();
      expect(screen.getByText('Next')).not.toBeDisabled();
    });

    it('should show error for unsupported file format', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Navigate to file selection step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Act
      const file = new File(['data'], 'test.txt', { type: 'text/plain' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      // Assert
      expect(mockToast.error).toHaveBeenCalledWith('Unsupported file format. Please use CSV or Excel files.');
    });

    it('should handle import options correctly', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Navigate to options step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      await waitFor(() => {
        const skipExistingCheckbox = screen.getByLabelText('Skip existing records');
        const updateExistingCheckbox = screen.getByLabelText('Update existing records');
        const sendWelcomeCheckbox = screen.getByLabelText('Send welcome emails');
        
        userEvent.click(skipExistingCheckbox);
        userEvent.click(sendWelcomeCheckbox);
        
        // Assert
        expect(skipExistingCheckbox).toBeChecked();
        expect(updateExistingCheckbox).not.toBeChecked();
        expect(sendWelcomeCheckbox).toBeChecked();
      });
    });

    it('should preview import data correctly', async () => {
      // Arrange
      mockImportExportApi.previewUserImport.mockResolvedValue({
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
            last_name: 'Doe',
            user_type: 'System User',
            enabled: true
          },
          {
            email: 'user2@frutossecos.local',
            first_name: 'Jane',
            last_name: 'Smith',
            user_type: 'System User',
            enabled: true
          }
        ]
      });

      render(<ImportExportWizard />);
      
      // Navigate to preview step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Preview')).toBeInTheDocument();
        expect(screen.getByText('Total Records: 2')).toBeInTheDocument();
        expect(screen.getByText('Valid Records: 2')).toBeInTheDocument();
        expect(screen.getByText('Estimated Time: 4 seconds')).toBeInTheDocument();
        
        // Check sample data
        expect(screen.getByText('user1@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local')).toBeInTheDocument();
        expect(screen.getByText('Jane Smith')).toBeInTheDocument();
      });
    });

    it('should show preview errors correctly', async () => {
      // Arrange
      mockImportExportApi.previewUserImport.mockResolvedValue({
        totalRecords: 2,
        validRecords: 1,
        invalidRecords: 1,
        duplicates: [],
        errors: [
          { index: 1, field: 'email', error: 'Invalid email format' }
        ],
        warnings: [],
        estimatedTime: 4,
        sampleData: [
          {
            email: 'user1@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe',
            user_type: 'System User',
            enabled: true
          }
        ]
      });

      render(<ImportExportWizard />);
      
      // Navigate to preview step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Preview')).toBeInTheDocument();
        expect(screen.getByText('Valid Records: 1')).toBeInTheDocument();
        expect(screen.getByText('Invalid Records: 1')).toBeInTheDocument();
        expect(screen.getByText('Row 2: Invalid email format')).toBeInTheDocument();
        expect(screen.getByText('Import')).toBeDisabled(); // Should be disabled due to errors
      });
    });

    it('should execute import successfully', async () => {
      // Arrange
      mockImportExportApi.importUsers.mockResolvedValue({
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

      render(<ImportExportWizard />);
      
      // Navigate to import step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Results')).toBeInTheDocument();
        expect(screen.getByText('Import completed successfully')).toBeInTheDocument();
        expect(screen.getByText('Successful: 2')).toBeInTheDocument();
        expect(screen.getByText('Failed: 0')).toBeInTheDocument();
        expect(screen.getByText('Duration: 5 seconds')).toBeInTheDocument();
        expect(screen.getByText('user1@frutossecos.local - Created')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local - Updated')).toBeInTheDocument();
        expect(mockToast.success).toHaveBeenCalledWith('Users imported successfully');
      });
    });

    it('should show import errors correctly', async () => {
      // Arrange
      mockImportExportApi.importUsers.mockResolvedValue({
        success: true,
        successful: [{ email: 'user1@frutossecos.local', action: 'created' }],
        failed: [
          { email: 'user2@frutossecos.local', error: 'User already exists' },
          { email: 'user3@frutossecos.local', error: 'Invalid email format' }
        ],
        warnings: ['user1@frutossecos.local already exists, updated'],
        startTime: '2024-01-01T00:00:00Z',
        endTime: '2024-01-01T00:00:05Z',
        duration: 5
      });

      render(<ImportExportWizard />);
      
      // Navigate to import step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Results')).toBeInTheDocument();
        expect(screen.getByText('Import completed with warnings')).toBeInTheDocument();
        expect(screen.getByText('Successful: 1')).toBeInTheDocument();
        expect(screen.getByText('Failed: 2')).toBeInTheDocument();
        expect(screen.getByText('user2@frutossecos.local - User already exists')).toBeInTheDocument();
        expect(screen.getByText('user3@frutossecos.local - Invalid email format')).toBeInTheDocument();
        expect(screen.getByText('user1@frutossecos.local already exists, updated')).toBeInTheDocument();
        expect(mockToast.warning).toHaveBeenCalledWith('Import completed with warnings');
      });
    });
  });

  describe('Export Users Flow', () => {
    it('should handle export options correctly', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Navigate to export options
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Act
      await waitFor(() => {
        expect(screen.getByText('Export Options')).toBeInTheDocument();
        expect(screen.getByText('Format')).toBeInTheDocument();
        expect(screen.getByText('CSV')).toBeInTheDocument();
        expect(screen.getByText('Excel')).toBeInTheDocument();
        expect(screen.getByText('Filters')).toBeInTheDocument();
        expect(screen.getByText('Include Roles')).toBeInTheDocument();
        expect(screen.getByText('Include Custom Fields')).toBeInTheDocument();
        
        // Select format
        const csvOption = screen.getByText('CSV');
        userEvent.click(csvOption);
        
        // Select filters
        const enabledFilter = screen.getByLabelText('Enabled only');
        userEvent.click(enabledFilter);
        
        // Select includes
        const includeRolesCheckbox = screen.getByLabelText('Include Roles');
        userEvent.click(includeRolesCheckbox);
        
        // Assert
        expect(csvOption).toBeChecked();
        expect(enabledFilter).toBeChecked();
        expect(includeRolesCheckbox).toBeChecked();
      });
    });

    it('should execute export successfully', async () => {
      // Arrange
      mockImportExportApi.exportUsers.mockResolvedValue({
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

      render(<ImportExportWizard />);
      
      // Navigate to export options
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Act
      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Export Results')).toBeInTheDocument();
        expect(screen.getByText('Export completed successfully')).toBeInTheDocument();
        expect(screen.getByText('Filename: users_export_2024-01-01.csv')).toBeInTheDocument();
        expect(screen.getByText('Size: 1.0 KB')).toBeInTheDocument();
        expect(screen.getByText('Format: CSV')).toBeInTheDocument();
        expect(screen.getByText('Download')).toBeInTheDocument();
        expect(mockToast.success).toHaveBeenCalledWith('Users exported successfully');
      });
    });

    it('should handle export download', async () => {
      // Arrange
      mockImportExportApi.exportUsers.mockResolvedValue({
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

      render(<ImportExportWizard />);
      
      // Navigate to export results
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Act
      await waitFor(() => {
        const downloadButton = screen.getByText('Download');
        userEvent.click(downloadButton);
      });

      // Assert
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockRevokeObjectURL).toHaveBeenCalled();
    });
  });

  describe('Import Roles Flow', () => {
    it('should handle roles import correctly', async () => {
      // Arrange
      mockImportExportApi.previewRoleImport.mockResolvedValue({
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
            desk_access: true,
            is_custom: true
          }
        ]
      });

      render(<ImportExportWizard />);
      
      // Navigate to roles import
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const rolesOption = screen.getByText('Roles');
        await userEvent.click(rolesOption);
      });

      const file = new File(['csv,data'], 'roles.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Preview')).toBeInTheDocument();
        expect(screen.getByText('Test Role')).toBeInTheDocument();
        expect(screen.getByText('Active')).toBeInTheDocument();
        expect(screen.getByText('Yes')).toBeInTheDocument();
        expect(screen.getByText('Custom')).toBeInTheDocument();
      });
    });
  });

  describe('Export Roles Flow', () => {
    it('should handle roles export correctly', async () => {
      // Arrange
      mockImportExportApi.exportRoles.mockResolvedValue({
        success: true,
        data: new Blob(['csv,data'], { type: 'text/csv' }),
        filename: 'roles_export_2024-01-01.csv',
        mimeType: 'text/csv',
        size: 512
      });

      render(<ImportExportWizard />);
      
      // Navigate to roles export
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const rolesOption = screen.getByText('Roles');
        await userEvent.click(rolesOption);
      });

      // Act
      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Export Results')).toBeInTheDocument();
        expect(screen.getByText('Filename: roles_export_2024-01-01.csv')).toBeInTheDocument();
        expect(screen.getByText('Size: 0.5 KB')).toBeInTheDocument();
        expect(mockToast.success).toHaveBeenCalledWith('Roles exported successfully');
      });
    });
  });

  describe('Import Permissions Flow', () => {
    it('should handle permissions import correctly', async () => {
      // Arrange
      mockImportExportApi.previewPermissionImport.mockResolvedValue({
        totalRecords: 2,
        validRecords: 2,
        invalidRecords: 0,
        duplicates: [],
        errors: [],
        warnings: [],
        estimatedTime: 3,
        sampleData: [
          {
            doctype: 'Customer',
            role: 'Sales User',
            read: true,
            write: true,
            create: false,
            delete: false
          },
          {
            doctype: 'Sales Order',
            role: 'Sales Manager',
            read: true,
            write: true,
            create: true,
            delete: true
          }
        ]
      });

      render(<ImportExportWizard />);
      
      // Navigate to permissions import
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const permissionsOption = screen.getByText('Permissions');
        await userEvent.click(permissionsOption);
      });

      const file = new File(['csv,data'], 'permissions.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Import Preview')).toBeInTheDocument();
        expect(screen.getByText('Customer')).toBeInTheDocument();
        expect(screen.getByText('Sales User')).toBeInTheDocument();
        expect(screen.getByText('Sales Order')).toBeInTheDocument();
        expect(screen.getByText('Sales Manager')).toBeInTheDocument();
      });
    });
  });

  describe('Export Permissions Flow', () => {
    it('should handle permissions export correctly', async () => {
      // Arrange
      mockImportExportApi.exportPermissions.mockResolvedValue({
        success: true,
        data: new Blob(['csv,data'], { type: 'text/csv' }),
        filename: 'permissions_export_2024-01-01.csv',
        mimeType: 'text/csv',
        size: 2048
      });

      render(<ImportExportWizard />);
      
      // Navigate to permissions export
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const permissionsOption = screen.getByText('Permissions');
        await userEvent.click(permissionsOption);
      });

      // Act
      const csvOption = screen.getByText('CSV');
      await userEvent.click(csvOption);

      const exportButton = screen.getByText('Export');
      await userEvent.click(exportButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Export Results')).toBeInTheDocument();
        expect(screen.getByText('Filename: permissions_export_2024-01-01.csv')).toBeInTheDocument();
        expect(screen.getByText('Size: 2.0 KB')).toBeInTheDocument();
        expect(mockToast.success).toHaveBeenCalledWith('Permissions exported successfully');
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle API errors gracefully', async () => {
      // Arrange
      mockImportExportApi.previewUserImport.mockRejectedValue(new Error('API Error'));

      render(<ImportExportWizard />);
      
      // Navigate to preview step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      // Act
      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to preview import data');
      });
    });

    it('should handle import execution errors', async () => {
      // Arrange
      mockImportExportApi.importUsers.mockRejectedValue(new Error('Import failed'));

      render(<ImportExportWizard />);
      
      // Navigate to import step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      const file = new File(['csv,data'], 'test.csv', { type: 'text/csv' });
      const fileInput = screen.getByLabelText('Choose File');
      await userEvent.upload(fileInput, file);

      const nextButton = screen.getByText('Next');
      await userEvent.click(nextButton);

      const previewButton = screen.getByText('Preview');
      await userEvent.click(previewButton);

      // Act
      const importButton = screen.getByText('Import');
      await userEvent.click(importButton);

      // Assert
      await waitFor(() => {
        expect(mockToast.error).toHaveBeenCalledWith('Failed to import users');
      });
    });

    it('should handle export errors gracefully', async () => {
      // Arrange
      mockImportExportApi.exportUsers.mockRejectedValue(new Error('Export failed'));

      render(<ImportExportWizard />);
      
      // Navigate to export step
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const exportOption = screen.getByText('Export');
      await userEvent.click(exportOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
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
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert
      expect(screen.getByLabelText('Import')).toBeInTheDocument();
      expect(screen.getByLabelText('Export')).toBeInTheDocument();
      
      await waitFor(() => {
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
      });
    });

    it('should be keyboard navigable', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Act
      const importOption = screen.getByText('Import');
      importOption.focus();

      // Assert
      expect(importOption).toHaveFocus();

      // Tab navigation
      await userEvent.tab();
      expect(screen.getByText('Export')).toHaveFocus();
    });

    it('should have proper form labels', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Navigate to file selection
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Assert
      expect(screen.getByLabelText('Choose File')).toBeInTheDocument();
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

      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert
      expect(screen.getByText('Import/Export Wizard')).toBeInTheDocument();
      expect(screen.getByText('Import')).toBeInTheDocument();
      expect(screen.getByText('Export')).toBeInTheDocument();
    });

    it('should adjust wizard layout on mobile', async () => {
      // Arrange
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375
      });

      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert
      const wizardContent = screen.getByText('Import/Export Wizard').closest('.max-w-4xl');
      expect(wizardContent).toBeInTheDocument();
    });
  });

  describe('Wizard State Management', () => {
    it('should reset wizard state when closed and reopened', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard and navigate through steps
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      await waitFor(() => {
        const usersOption = screen.getByText('Users');
        await userEvent.click(usersOption);
      });

      // Close wizard
      const cancelButton = screen.getByText('Cancel');
      await userEvent.click(cancelButton);

      // Reopen wizard
      await userEvent.click(startButton);

      // Assert - should be back to first step
      expect(screen.getByText('Choose Operation')).toBeInTheDocument();
    });

    it('should maintain step validation correctly', async () => {
      // Arrange
      render(<ImportExportWizard />);
      
      // Start wizard
      const startButton = screen.getByText('Start Wizard');
      await userEvent.click(startButton);

      // Assert - Next button should be disabled until operation is selected
      expect(screen.getByText('Next')).toBeDisabled();

      // Act - Select operation
      const importOption = screen.getByText('Import');
      await userEvent.click(importOption);

      // Assert - Next button should be enabled
      expect(screen.getByText('Next')).not.toBeDisabled();
    });
  });
});
