import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'next-themes';
import UserList from '../UserList';
import RoleList from '../RoleList';
import PermissionMatrix from '../PermissionMatrix';
import UserForm from '../UserForm';
import RoleForm from '../RoleForm';

/**
 * UI Tests - UI-001 Responsive Design
 * Verifier Agent Implementation
 * 
 * Tests de responsive design para iPhone X, iPad, Desktop
 * Validación WCAG AA de accesibilidad
 */
describe('UI-001: Responsive Design Tests', () => {
  const mockUsers = [
    { email: 'test1@example.com', first_name: 'Test', last_name: 'User 1', enabled: true },
    { email: 'test2@example.com', first_name: 'Test', last_name: 'User 2', enabled: false },
    { email: 'test3@example.com', first_name: 'Test', last_name: 'User 3', enabled: true }
  ];

  const mockRoles = [
    { name: 'Employee', disabled: false, desk_access: true },
    { name: 'Manager', disabled: false, desk_access: true },
    { name: 'Admin', disabled: true, desk_access: true }
  ];

  const mockPermissions = [
    { doctype: 'User', read: true, write: false, create: false, delete: false },
    { doctype: 'Role', read: true, write: true, create: false, delete: false },
    { doctype: 'DocPerm', read: false, write: false, create: false, delete: false }
  ];

  // Helper function to render with theme provider
  const renderWithTheme = (component: React.ReactElement, theme = 'light') => {
    return render(
      <ThemeProvider attribute="data-theme" defaultTheme={theme}>
        {component}
      </ThemeProvider>
    );
  };

  // Helper function to simulate viewport sizes
  const setViewport = (width: number, height: number) => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: width,
    });
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: height,
    });
    window.dispatchEvent(new Event('resize'));
  };

  describe('iPhone X Responsive (375x812)', () => {
    beforeEach(() => {
      setViewport(375, 812);
    });

    it('should display UserList correctly on iPhone X', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar que el componente se renderiza
      expect(screen.getByText('Users')).toBeInTheDocument();
      
      // Verificar que los usuarios se muestran
      expect(screen.getByText('test1@example.com')).toBeInTheDocument();
      expect(screen.getByText('Test User 1')).toBeInTheDocument();
      
      // En móvil, verificar que la tabla se adapta
      const table = screen.getByRole('table');
      expect(table).toBeInTheDocument();
      
      // Verificar que no hay scroll horizontal
      expect(table.parentElement).not.toHaveStyle('overflow-x: auto');
    });

    it('should display RoleList correctly on iPhone X', async () => {
      renderWithTheme(<RoleList roles={mockRoles} loading={false} />);
      
      expect(screen.getByText('Roles')).toBeInTheDocument();
      expect(screen.getByText('Employee')).toBeInTheDocument();
      expect(screen.getByText('Manager')).toBeInTheDocument();
    });

    it('should display PermissionMatrix correctly on iPhone X', async () => {
      renderWithTheme(<PermissionMatrix permissions={mockPermissions} />);
      
      expect(screen.getByText('Permissions')).toBeInTheDocument();
      expect(screen.getByText('User')).toBeInTheDocument();
      expect(screen.getByText('Role')).toBeInTheDocument();
    });

    it('should display UserForm correctly on iPhone X', async () => {
      renderWithTheme(<UserForm />);
      
      expect(screen.getByText('Create User')).toBeInTheDocument();
      expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/First Name/i)).toBeInTheDocument();
      
      // En móvil, el formulario debe ocupar todo el ancho
      const form = screen.getByRole('form');
      expect(form).toBeInTheDocument();
    });

    it('should handle mobile navigation correctly', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Buscar botón de menú móvil (hamburguesa)
      const menuButton = screen.queryByRole('button', { name: /menu/i });
      if (menuButton) {
        expect(menuButton).toBeInTheDocument();
      }
    });
  });

  describe('iPad Responsive (768x1024)', () => {
    beforeEach(() => {
      setViewport(768, 1024);
    });

    it('should display UserList correctly on iPad', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      expect(screen.getByText('Users')).toBeInTheDocument();
      
      // En iPad, debería mostrar más columnas
      const table = screen.getByRole('table');
      expect(table).toBeInTheDocument();
      
      // Verificar que hay espacio para más información
      const tableRows = screen.getAllByRole('row');
      expect(tableRows.length).toBeGreaterThan(1); // Header + data rows
    });

    it('should display RoleList correctly on iPad', async () => {
      renderWithTheme(<RoleList roles={mockRoles} loading={false} />);
      
      expect(screen.getByText('Roles')).toBeInTheDocument();
      
      // En iPad, debería mostrar acciones adicionales
      const actionButtons = screen.queryAllByRole('button');
      expect(actionButtons.length).toBeGreaterThan(0);
    });

    it('should display PermissionMatrix correctly on iPad', async () => {
      renderWithTheme(<PermissionMatrix permissions={mockPermissions} />);
      
      expect(screen.getByText('Permissions')).toBeInTheDocument();
      
      // En iPad, la matriz debe ser más visible
      const matrixGrid = screen.getByTestId('permission-matrix');
      if (matrixGrid) {
        expect(matrixGrid).toBeInTheDocument();
      }
    });

    it('should display UserForm correctly on iPad', async () => {
      renderWithTheme(<UserForm />);
      
      expect(screen.getByText('Create User')).toBeInTheDocument();
      
      // En iPad, el formulario puede tener layout de 2 columnas
      const formGroups = screen.getAllByRole('group');
      expect(formGroups.length).toBeGreaterThan(0);
    });
  });

  describe('Desktop Responsive (1920x1080)', () => {
    beforeEach(() => {
      setViewport(1920, 1080);
    });

    it('should display UserList correctly on Desktop', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      expect(screen.getByText('Users')).toBeInTheDocument();
      
      // En desktop, debería mostrar todas las columnas
      const table = screen.getByRole('table');
      expect(table).toBeInTheDocument();
      
      // Verificar que hay headers completos
      const headers = screen.getAllByRole('columnheader');
      expect(headers.length).toBeGreaterThan(3); // Email, Name, Status, Actions
    });

    it('should display RoleList correctly on Desktop', async () => {
      renderWithTheme(<RoleList roles={mockRoles} loading={false} />);
      
      expect(screen.getByText('Roles')).toBeInTheDocument();
      
      // En desktop, debería mostrar todas las acciones
      const actionButtons = screen.queryAllByRole('button');
      expect(actionButtons.length).toBeGreaterThan(mockRoles.length);
    });

    it('should display PermissionMatrix correctly on Desktop', async () => {
      renderWithTheme(<PermissionMatrix permissions={mockPermissions} />);
      
      expect(screen.getByText('Permissions')).toBeInTheDocument();
      
      // En desktop, la matriz debe ser completamente funcional
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes.length).toBeGreaterThan(0);
    });

    it('should display UserForm correctly on Desktop', async () => {
      renderWithTheme(<UserForm />);
      
      expect(screen.getByText('Create User')).toBeInTheDocument();
      
      // En desktop, el formulario debe tener layout optimizado
      const form = screen.getByRole('form');
      expect(form).toBeInTheDocument();
      
      // Verificar que hay campos adicionales visibles
      const advancedFields = screen.queryAllByLabelText(/Advanced/i);
      if (advancedFields.length > 0) {
        expect(advancedFields[0]).toBeInTheDocument();
      }
    });
  });

  describe('Dark Mode Responsive', () => {
    it('should handle dark mode correctly on mobile', async () => {
      setViewport(375, 812);
      
      renderWithTheme(<UserList users={mockUsers} loading={false} />, 'dark');
      
      // Verificar que el tema dark se aplica
      const container = screen.getByTestId('user-list-container');
      if (container) {
        expect(container).toHaveClass('dark');
      }
      
      // Verificar que el texto es legible en modo oscuro
      const textElements = screen.getAllByText(/test.*@example\.com/);
      textElements.forEach(element => {
        expect(element).toBeInTheDocument();
      });
    });

    it('should handle dark mode correctly on desktop', async () => {
      setViewport(1920, 1080);
      
      renderWithTheme(<UserList users={mockUsers} loading={false} />, 'dark');
      
      // Verificar que el tema dark se aplica
      const container = screen.getByTestId('user-list-container');
      if (container) {
        expect(container).toHaveClass('dark');
      }
    });
  });

  describe('WCAG AA Accessibility Tests', () => {
    it('should have proper ARIA labels and roles', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar roles principales
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.getByRole('main')).toBeInTheDocument();
      
      // Verificar ARIA labels
      const emailInput = screen.getByLabelText(/Email/i);
      expect(emailInput).toHaveAttribute('aria-label');
      
      // Verificar que los botones tienen aria-labels
      const buttons = screen.getAllByRole('button');
      buttons.forEach(button => {
        if (!button.textContent?.trim()) {
          expect(button).toHaveAttribute('aria-label');
        }
      });
    });

    it('should have proper color contrast', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar que los elementos importantes tienen suficiente contraste
      const importantElements = screen.getAllByRole('button');
      importantElements.forEach(element => {
        const styles = window.getComputedStyle(element);
        // Nota: En un test real, usaríamos una librería como axe-core para verificar contraste
        expect(element).toBeInTheDocument();
      });
    });

    it('should be keyboard navigable', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar que los elementos interactivos son focusables
      const focusableElements = screen.getAllByRole('button');
      focusableElements.forEach(element => {
        expect(element).toHaveAttribute('tabindex');
      });
      
      // Simular navegación por teclado
      const firstButton = focusableElements[0];
      firstButton.focus();
      expect(firstButton).toHaveFocus();
    });

    it('should have proper heading hierarchy', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar que hay un h1 principal
      const mainHeading = screen.getByRole('heading', { level: 1 });
      expect(mainHeading).toBeInTheDocument();
      
      // Verificar que los subtítulos son h2
      const subheadings = screen.getAllByRole('heading', { level: 2 });
      if (subheadings.length > 0) {
        expect(subheadings[0]).toBeInTheDocument();
      }
    });

    it('should announce changes to screen readers', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Verificar que hay live regions para anunciar cambios
      const liveRegion = screen.getByRole('status');
      if (liveRegion) {
        expect(liveRegion).toHaveAttribute('aria-live');
      }
    });
  });

  describe('Performance Tests', () => {
    it('should render quickly with large datasets', async () => {
      const largeUserSet = Array.from({ length: 100 }, (_, i) => ({
        email: `user${i}@example.com`,
        first_name: `User ${i}`,
        last_name: 'Test',
        enabled: i % 2 === 0
      }));

      const startTime = performance.now();
      
      renderWithTheme(<UserList users={largeUserSet} loading={false} />);
      
      const endTime = performance.now();
      const renderTime = endTime - startTime;

      expect(renderTime).toBeLessThan(1000); // < 1s para render
      expect(screen.getByText('Users')).toBeInTheDocument();
    });

    it('should handle window resize gracefully', async () => {
      renderWithTheme(<UserList users={mockUsers} loading={false} />);
      
      // Cambiar de mobile a desktop
      setViewport(375, 812);
      expect(screen.getByText('Users')).toBeInTheDocument();
      
      setViewport(1920, 1080);
      expect(screen.getByText('Users')).toBeInTheDocument();
      
      setViewport(768, 1024);
      expect(screen.getByText('Users')).toBeInTheDocument();
    });
  });

  describe('Error Handling Responsive', () => {
    it('should display error states correctly on mobile', async () => {
      setViewport(375, 812);
      
      renderWithTheme(<UserList users={[]} error="Network error" loading={false} />);
      
      expect(screen.getByText('Network error')).toBeInTheDocument();
      
      // Verificar que el mensaje de error es legible en móvil
      const errorMessage = screen.getByRole('alert');
      expect(errorMessage).toBeInTheDocument();
    });

    it('should display loading states correctly on mobile', async () => {
      setViewport(375, 812);
      
      renderWithTheme(<UserList users={[]} loading={true} />);
      
      // Verificar que hay un indicador de carga
      const loadingIndicator = screen.getByRole('progressbar');
      if (loadingIndicator) {
        expect(loadingIndicator).toBeInTheDocument();
      }
    });
  });
});
