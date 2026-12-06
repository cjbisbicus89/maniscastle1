import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UserEventHandlers } from '../handlers/user-event.handlers';
import { EventBusService } from '../../events/event-bus.service';
import { UserManagementService } from '../services/user-management.service';
import { RoleManagementService } from '../services/role-management.service';
import { PermissionManagementService } from '../services/permission-management.service';
import { CacheService } from '../services/cache.service';
import { UserEvent, RoleEvent, PermissionEvent } from '../interfaces/user-interfaces';

/**
 * User Event Handlers Tests - Sprint 1 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para UserEventHandlers
 * Cobertura de automatizaciones y eventos reactivos
 */
describe('UserEventHandlers', () => {
  let service: UserEventHandlers;
  let eventBus: EventBusService;
  let userService: UserManagementService;
  let roleService: RoleManagementService;
  let permissionService: PermissionManagementService;
  let cacheService: CacheService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserEventHandlers,
        EventBusService,
        UserManagementService,
        RoleManagementService,
        PermissionManagementService,
        CacheService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        const config = {
          'ERPNEXT_API_URL': 'http://localhost:8000',
          'NATS_URL': 'nats://localhost:4222',
        };
        return config[key];
      }),
    })
    .compile();

    service = module.get<UserEventHandlers>(UserEventHandlers);
    eventBus = module.get<EventBusService>(EventBusService);
    userService = module.get<UserManagementService>(UserManagementService);
    roleService = module.get<RoleManagementService>(RoleManagementService);
    permissionService = module.get<PermissionManagementService>(PermissionManagementService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('User Event Handling', () => {
    describe('user_created', () => {
      it('should handle user created event successfully', async () => {
        const userEvent: UserEvent = {
          type: 'user_created',
          payload: {
            user: {
              name: 'newuser@frutossecos.local',
              email: 'newuser@frutossecos.local',
              first_name: 'New',
              last_name: 'User',
              full_name: 'New User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [{ role: 'Sales User', parent: 'newuser@frutossecos.local', parenttype: 'User' }],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        // Mock de dependencias
        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'sendWelcomeEmail').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'assignDefaultRoles').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'notifyExternalSystems').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Verificar que se llamaron las acciones correctas
        expect(cacheService.delete).toHaveBeenCalledWith('users:list');
        expect(service['sendWelcomeEmail']).toHaveBeenCalledWith(userEvent.payload.user);
        expect(service['assignDefaultRoles']).toHaveBeenCalledWith(userEvent.payload.user);
        expect(service['logActivity']).toHaveBeenCalledWith(
          'User Created',
          'User newuser@frutossecos.local was created',
          'admin@frutossecos.local'
        );
        expect(service['notifyExternalSystems']).toHaveBeenCalledWith('user_created', userEvent.payload.user);
      });

      it('should handle user created event with disabled user', async () => {
        const userEvent: UserEvent = {
          type: 'user_created',
          payload: {
            user: {
              name: 'disabled@frutossecos.local',
              email: 'disabled@frutossecos.local',
              first_name: 'Disabled',
              last_name: 'User',
              full_name: 'Disabled User',
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'sendWelcomeEmail').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'assignDefaultRoles').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'notifyExternalSystems').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // No debe enviar welcome email si está deshabilitado
        expect(service['sendWelcomeEmail']).not.toHaveBeenCalled();
      });
    });

    describe('user_updated', () => {
      it('should handle user updated event successfully', async () => {
        const userEvent: UserEvent = {
          type: 'user_updated',
          payload: {
            user: {
              name: 'updated@frutossecos.local',
              email: 'updated@frutossecos.local',
              first_name: 'Updated',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [{ role: 'Sales Manager', parent: 'updated@frutossecos.local', parenttype: 'User' }],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Verificar invalidación de caché
        expect(cacheService.delete).toHaveBeenCalledWith('user:updated@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('users:list');
        expect(cacheService.delete).toHaveBeenCalledWith('permissions:updated@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:updated@frutossecos.local');

        expect(service['logActivity']).toHaveBeenCalledWith(
          'User Updated',
          'User updated@frutossecos.local was updated',
          'admin@frutossecos.local'
        );
      });

      it('should handle user updated event with role changes', async () => {
        const userEvent: UserEvent = {
          type: 'user_updated',
          payload: {
            user: {
              name: 'rolechanged@frutossecos.local',
              email: 'rolechanged@frutossecos.local',
              first_name: 'Role Changed',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [{ role: 'New Role', parent: 'rolechanged@frutossecos.local', parenttype: 'User' }],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Debe invalidar caché de permisos específicamente
        expect(cacheService.delete).toHaveBeenCalledWith('permissions:rolechanged@frutossecos.local');
      });

      it('should handle user updated event with module blocking changes', async () => {
        const userEvent: UserEvent = {
          type: 'user_updated',
          payload: {
            user: {
              name: 'blocked@frutossecos.local',
              email: 'blocked@frutossecos.local',
              first_name: 'Blocked',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [{ module: 'Stock', parent: 'blocked@frutossecos.local', parenttype: 'User' }],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Debe invalidar caché de menú
        expect(cacheService.delete).toHaveBeenCalledWith('menu:blocked@frutossecos.local');
      });
    });

    describe('user_enabled', () => {
      it('should handle user enabled event successfully', async () => {
        const userEvent: UserEvent = {
          type: 'user_enabled',
          payload: {
            user: {
              name: 'enabled@frutossecos.local',
              email: 'enabled@frutossecos.local',
              first_name: 'Enabled',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'sendReactivationEmail').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Verificar acciones específicas de habilitación
        expect(cacheService.delete).toHaveBeenCalledWith('auth:enabled@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('permissions:enabled@frutossecos.local');
        expect(service['sendReactivationEmail']).toHaveBeenCalledWith(userEvent.payload.user);
        expect(service['logActivity']).toHaveBeenCalledWith(
          'User Enabled',
          'User enabled@frutossecos.local was enabled',
          'admin@frutossecos.local'
        );
      });
    });

    describe('user_disabled', () => {
      it('should handle user disabled event successfully', async () => {
        const userEvent: UserEvent = {
          type: 'user_disabled',
          payload: {
            user: {
              name: 'disabled@frutossecos.local',
              email: 'disabled@frutossecos.local',
              first_name: 'Disabled',
              last_name: 'User',
              full_name: 'Disabled User',
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'invalidateAllSessions').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'sendDeactivationEmail').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Verificar acciones específicas de deshabilitación
        expect(cacheService.delete).toHaveBeenCalledWith('auth:disabled@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('permissions:disabled@frutossecos.local');
        expect(service['invalidateAllSessions']).toHaveBeenCalledWith('disabled@frutossecos.local');
        expect(service['sendDeactivationEmail']).toHaveBeenCalledWith(userEvent.payload.user);
        expect(service['logActivity']).toHaveBeenCalledWith(
          'User Disabled',
          'User disabled@frutossecos.local was disabled',
          'admin@frutossecos.local'
        );
      });
    });

    describe('user_deleted', () => {
      it('should handle user deleted event successfully', async () => {
        const userEvent: UserEvent = {
          type: 'user_deleted',
          payload: {
            user: {
              name: 'deleted@frutossecos.local',
              email: 'deleted@frutossecos.local',
              first_name: 'Deleted',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'invalidateAllSessions').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'notifyExternalSystems').mockResolvedValue(undefined);

        await (service as any).handleUserEvent(userEvent);

        // Verificar limpieza completa de caché
        expect(cacheService.delete).toHaveBeenCalledWith('user:deleted@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('auth:deleted@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('permissions:deleted@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:deleted@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('users:list');
        expect(service['invalidateAllSessions']).toHaveBeenCalledWith('deleted@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'User Deleted',
          'User deleted@frutossecos.local was deleted',
          'admin@frutossecos.local'
        );
        expect(service['notifyExternalSystems']).toHaveBeenCalledWith('user_deleted', userEvent.payload.user);
      });
    });

    describe('unknown user event', () => {
      it('should handle unknown user event gracefully', async () => {
        const userEvent: UserEvent = {
          type: 'unknown_event' as any,
          payload: {
            user: {
              name: 'test@frutossecos.local',
              email: 'test@frutossecos.local',
              first_name: 'Test',
              last_name: 'User',
              full_name: 'Updated User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        // Espiar el logger para verificar warning
        const loggerSpy = jest.spyOn(service['logger'], 'warn');

        await (service as any).handleUserEvent(userEvent);

        expect(loggerSpy).toHaveBeenCalledWith('Unknown user event type: unknown_event');
      });
    });
  });

  describe('Role Event Handling', () => {
    describe('role_created', () => {
      it('should handle role created event successfully', async () => {
        const roleEvent: RoleEvent = {
          type: 'role_created',
          payload: {
            role: {
              name: 'New Role',
              disabled: false,
              desk_access: true,
              is_custom: true,
              permissions: [],
              blocked_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00'
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleRoleEvent(roleEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('roles:list');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Role Created',
          'Role New Role was created',
          'admin@frutossecos.local'
        );
      });
    });

    describe('role_updated', () => {
      it('should handle role updated event successfully', async () => {
        const roleEvent: RoleEvent = {
          type: 'role_updated',
          payload: {
            role: {
              name: 'Updated Role',
              disabled: false,
              desk_access: true,
              is_custom: true,
              permissions: [
                {
                  parent: 'Sales Order',
                  role: 'Updated Role',
                  read: true,
                  write: true,
                  create: true,
                  delete: false
                }
              ],
              blocked_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00'
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'recalculateUserPermissionsForRole').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleRoleEvent(roleEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('roles:list');
        expect(cacheService.delete).toHaveBeenCalledWith('role:Updated Role');
        expect(service['recalculateUserPermissionsForRole']).toHaveBeenCalledWith('Updated Role');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Role Updated',
          'Role Updated Role was updated',
          'admin@frutossecos.local'
        );
      });
    });

    describe('role_deleted', () => {
      it('should handle role deleted event successfully', async () => {
        const roleEvent: RoleEvent = {
          type: 'role_deleted',
          payload: {
            role: {
              name: 'Deleted Role',
              disabled: false,
              desk_access: true,
              is_custom: true,
              permissions: [],
              blocked_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00'
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'invalidatePermissionsForRole').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleRoleEvent(roleEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('roles:list');
        expect(service['invalidatePermissionsForRole']).toHaveBeenCalledWith('Deleted Role');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Role Deleted',
          'Role Deleted Role was deleted',
          'admin@frutossecos.local'
        );
      });
    });

    describe('role_assigned', () => {
      it('should handle role assigned event successfully', async () => {
        const roleEvent: RoleEvent = {
          type: 'role_assigned',
          payload: {
            user: 'test@frutossecos.local',
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleRoleEvent(roleEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('permissions:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('user_roles:test@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Role Assigned',
          'Role assigned to test@frutossecos.local',
          'admin@frutossecos.local'
        );
      });
    });

    describe('role_removed', () => {
      it('should handle role removed event successfully', async () => {
        const roleEvent: RoleEvent = {
          type: 'role_removed',
          payload: {
            user: 'test@frutossecos.local',
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'ensureUserHasDefaultRole').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handleRoleEvent(roleEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('permissions:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('user_roles:test@frutossecos.local');
        expect(service['ensureUserHasDefaultRole']).toHaveBeenCalledWith('test@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Role Removed',
          'Role removed from test@frutossecos.local',
          'admin@frutossecos.local'
        );
      });
    });
  });

  describe('Permission Event Handling', () => {
    describe('permission_granted', () => {
      it('should handle permission granted event successfully', async () => {
        const permissionEvent: PermissionEvent = {
          type: 'permission_granted',
          payload: {
            target_type: 'user',
            target_name: 'test@frutossecos.local',
            doctype: 'Sales Order',
            permissions: ['read', 'write'],
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handlePermissionEvent(permissionEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('permissions:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:test@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Permission Granted',
          'Permission granted on Sales Order',
          'admin@frutossecos.local'
        );
      });

      it('should handle permission granted for role', async () => {
        const permissionEvent: PermissionEvent = {
          type: 'permission_granted',
          payload: {
            target_type: 'role',
            target_name: 'Sales Manager',
            doctype: 'Customer',
            permissions: ['read', 'write'],
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(service as any, 'invalidatePermissionsForRole').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handlePermissionEvent(permissionEvent);

        expect(service['invalidatePermissionsForRole']).toHaveBeenCalledWith('Sales Manager');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Permission Granted',
          'Permission granted on Customer',
          'admin@frutossecos.local'
        );
      });
    });

    describe('permission_revoked', () => {
      it('should handle permission revoked event successfully', async () => {
        const permissionEvent: PermissionEvent = {
          type: 'permission_revoked',
          payload: {
            target_type: 'user',
            target_name: 'test@frutossecos.local',
            doctype: 'User',
            permissions: ['delete'],
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'invalidateAllSessions').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handlePermissionEvent(permissionEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('permissions:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:test@frutossecos.local');
        expect(service['invalidateAllSessions']).toHaveBeenCalledWith('test@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Permission Revoked',
          'Permission revoked on User',
          'admin@frutossecos.local'
        );
      });

      it('should handle permission revoked for critical permission', async () => {
        const permissionEvent: PermissionEvent = {
          type: 'permission_revoked',
          payload: {
            target_type: 'user',
            target_name: 'test@frutossecos.local',
            doctype: 'User', // Permiso crítico
            permissions: ['delete'],
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'invalidateAllSessions').mockResolvedValue(undefined);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handlePermissionEvent(permissionEvent);

        // Para permisos críticos, debe invalidar sesiones
        expect(service['invalidateAllSessions']).toHaveBeenCalledWith('test@frutossecos.local');
      });
    });

    describe('permission_updated', () => {
      it('should handle permission updated event successfully', async () => {
        const permissionEvent: PermissionEvent = {
          type: 'permission_updated',
          payload: {
            target_type: 'user',
            target_name: 'test@frutossecos.local',
            doctype: 'multiple',
            permissions: ['read', 'write', 'delete'],
            timestamp: new Date().toISOString(),
            triggered_by: 'admin@frutossecos.local'
          }
        };

        jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
        jest.spyOn(service as any, 'logActivity').mockResolvedValue(undefined);

        await (service as any).handlePermissionEvent(permissionEvent);

        expect(cacheService.delete).toHaveBeenCalledWith('permissions:test@frutossecos.local');
        expect(cacheService.delete).toHaveBeenCalledWith('menu:test@frutossecos.local');
        expect(service['logActivity']).toHaveBeenCalledWith(
          'Permission Updated',
          'Permissions updated',
          'admin@frutossecos.local'
        );
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle errors in user event processing gracefully', async () => {
      const userEvent: UserEvent = {
        type: 'user_created',
        payload: {
          user: {
            name: 'error@frutossecos.local',
            email: 'error@frutossecos.local',
            first_name: 'Error',
            last_name: 'User',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'admin@frutossecos.local'
        }
      };

      // Mock de error en cache
      jest.spyOn(cacheService, 'delete').mockRejectedValue(new Error('Cache error'));
      jest.spyOn(service['logger'], 'error').mockImplementation(() => {});

      await (service as any).handleUserEvent(userEvent);

      // No debe lanzar error, debe manejarlo gracefulmente
      expect(service['logger'].error).toHaveBeenCalled();
    });

    it('should handle errors in role event processing gracefully', async () => {
      const roleEvent: RoleEvent = {
        type: 'role_created',
        payload: {
          role: {
            name: 'Error Role',
            disabled: false,
            desk_access: true,
            is_custom: true,
            permissions: [],
            blocked_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00'
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'admin@frutossecos.local'
        }
      };

      // Mock de error
      jest.spyOn(cacheService, 'delete').mockRejectedValue(new Error('Cache error'));
      jest.spyOn(service['logger'], 'error').mockImplementation(() => {});

      await (service as any).handleRoleEvent(roleEvent);

      expect(service['logger'].error).toHaveBeenCalled();
    });

    it('should handle errors in permission event processing gracefully', async () => {
      const permissionEvent: PermissionEvent = {
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: 'error@frutossecos.local',
          doctype: 'Error Doctype',
          permissions: ['read'],
          timestamp: new Date().toISOString(),
          triggered_by: 'admin@frutossecos.local'
        }
      };

      // Mock de error
      jest.spyOn(cacheService, 'delete').mockRejectedValue(new Error('Cache error'));
      jest.spyOn(service['logger'], 'error').mockImplementation(() => {});

      await (service as any).handlePermissionEvent(permissionEvent);

      expect(service['logger'].error).toHaveBeenCalled();
    });
  });

  describe('Helper Methods', () => {
    it('should identify critical permissions correctly', () => {
      const criticalDoctypes = ['User', 'Role', 'User Permission', 'DocPerm'];
      
      criticalDoctypes.forEach(doctype => {
        const isCritical = (service as any).isCriticalPermission(doctype);
        expect(isCritical).toBe(true);
      });

      const nonCriticalDoctypes = ['Sales Order', 'Customer', 'Item'];
      
      nonCriticalDoctypes.forEach(doctype => {
        const isCritical = (service as any).isCriticalPermission(doctype);
        expect(isCritical).toBe(false);
      });
    });
  });
});
