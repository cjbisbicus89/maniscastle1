import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { AdvancedValidationService } from '../services/advanced-validation.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { User, Role, ValidationResult } from '../interfaces/user-interfaces';

/**
 * Advanced Validation Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para AdvancedValidationService
 * Cobertura de validaciones VR-009 a VR-034
 */
describe('AdvancedValidationService', () => {
  let service: AdvancedValidationService;
  let eventBus: EventBusService;
  let cacheService: CacheService;
  let configService: ConfigService;

  const mockErpNextClient = {
    get: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    call: jest.fn(),
    count: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        AdvancedValidationService,
        EventBusService,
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
          'CACHE_TTL': 3600,
          'REDIS_HOST': 'localhost',
          'REDIS_PORT': 6379,
        };
        return config[key];
      }),
    })
    .compile();

    service = module.get<AdvancedValidationService>(AdvancedValidationService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateUserCreation', () => {
    it('should validate user creation successfully with valid data', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: ['Sales User'],
        block_modules: [],
        phone: '555-1234',
        mobile_no: '555-5678',
        gender: 'Male',
        birth_date: '1990-01-01',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: false,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User'
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicate phone
      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.rules).toHaveLength(7); // VR-009 to VR-015
      expect(result.rules.every(rule => rule.passed)).toBe(true);
      expect(result.rules.map(r => r.rule)).toEqual([
        'VR-009', 'VR-010', 'VR-011', 'VR-012', 'VR-013', 'VR-014', 'VR-015'
      ]);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_validation_completed',
        payload: expect.objectContaining({
          validation_result: result
        })
      });
    });

    it('should fail validation with weak password (VR-009)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'weak', // Too short, no uppercase, no numbers, no special chars
        user_type: 'System User'
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(5); // All password rules fail
      expect(result.errors.map(e => e.rule)).toEqual([
        'VR-009', 'VR-009', 'VR-009', 'VR-009', 'VR-009'
      ]);
      expect(result.errors.every(e => e.field === 'password')).toBe(true);
      expect(result.errors.map(e => e.message)).toEqual([
        'Password must be at least 8 characters long',
        'Password must contain at least one uppercase letter',
        'Password must contain at least one lowercase letter',
        'Password must contain at least one number',
        'Password must contain at least one special character'
      ]);
      
      const passwordRule = result.rules.find(r => r.rule === 'VR-009');
      expect(passwordRule.passed).toBe(false);
    });

    it('should warn about non-corporate email (VR-010)', async () => {
      // Arrange
      const userData = {
        email: 'user@gmail.com', // Non-corporate domain
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User'
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-010');
      expect(result.warnings[0].field).toBe('email');
      expect(result.warnings[0].message).toBe('Email domain gmail.com is not in corporate domain list');
      expect(result.warnings[0].severity).toBe('warning');
    });

    it('should fail validation with too many simultaneous sessions (VR-011)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        simultaneous_sessions: 10 // More than max (5)
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-011');
      expect(result.errors[0].field).toBe('simultaneous_sessions');
      expect(result.errors[0].message).toBe('Maximum 5 simultaneous sessions allowed');
      expect(result.errors[0].severity).toBe('error');
      
      const sessionRule = result.rules.find(r => r.rule === 'VR-011');
      expect(sessionRule.passed).toBe(false);
    });

    it('should fail validation with invalid IP format (VR-012)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        restrict_ip: 'invalid-ip-format'
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-012');
      expect(result.errors[0].field).toBe('restrict_ip');
      expect(result.errors[0].message).toBe('Invalid IP format: invalid-ip-format');
      expect(result.errors[0].severity).toBe('error');
    });

    it('should fail validation with invalid time format (VR-013)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        login_after: '25:00', // Invalid time
        login_before: '17:00'
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-013');
      expect(result.errors[0].field).toBe('login_after');
      expect(result.errors[0].message).toBe('Invalid login_after time format. Use HH:MM');
    });

    it('should fail validation with login_after after login_before (VR-013)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        login_after: '17:00',
        login_before: '09:00' // Before login_after
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-013');
      expect(result.errors[0].field).toBe('login_hours');
      expect(result.errors[0].message).toBe('login_after must be before login_before');
    });

    it('should fail validation with user under minimum age (VR-014)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        birth_date: '2010-01-01' // Too young (less than 18)
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-014');
      expect(result.errors[0].field).toBe('birth_date');
      expect(result.errors[0].message).toBe('Minimum age requirement is 18');
    });

    it('should fail validation with duplicate phone number (VR-015)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        phone: '555-1234' // Duplicate phone
      };

      mockErpNextClient.get.mockResolvedValue({
        data: [{ email: 'existing@frutossecos.local' }] // Phone already exists
      });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-015');
      expect(result.errors[0].field).toBe('phone');
      expect(result.errors[0].message).toBe('Phone number 555-1234 is already in use');
    });

    it('should fail validation with incompatible role and user type (VR-021)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'Website User', // Website user with System roles
        roles: ['Sales User', 'Sales Manager'], // System roles
        hasRole: [
          { role: 'Sales User', parent: 'valid@frutossecos.local', parenttype: 'User' },
          { role: 'Sales Manager', parent: 'valid@frutossecos.local', parenttype: 'User' }
        ]
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(2); // Both roles are incompatible
      expect(result.errors.every(e => e.rule === 'VR-021')).toBe(true);
      expect(result.errors.every(e => e.field === 'roles')).toBe(true);
      expect(result.errors.map(e => e.message)).toEqual([
        'Role Sales User is not compatible with user type Website User',
        'Role Sales Manager is not compatible with user type Website User'
      ]);
    });

    it('should warn about module-role inconsistency (VR-022)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        roles: ['Sales User'],
        block_modules: ['Selling'], // Blocking module that role has permissions on
        hasRole: [{ role: 'Sales User', parent: 'valid@frutossecos.local', parenttype: 'User' }]
      };

      const salesUserRole = {
        name: 'Sales User',
        disabled: 0,
        desk_access: 1,
        is_custom: 0,
        permissions: [
          {
            parent: 'Selling',
            role: 'Sales User',
            permlevel: 0,
            read: 1,
            write: 1,
            create: 1,
            delete: 0,
            submit: 1,
            cancel: 1,
            amend: 0,
            print: 1,
            email: 1,
            report: 1,
            import: 0,
            export: 0,
            share: 0,
            set_user_permissions: 0,
            if_owner: 0
          }
        ]
      };

      mockErpNextClient.get.mockResolvedValue({ data: salesUserRole });
      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-022');
      expect(result.warnings[0].field).toBe('block_modules');
      expect(result.warnings[0].message).toBe('Module Selling is blocked but role Sales User has permissions on it');
    });

    it('should warn about incompatible profiles (VR-023)', async () => {
      // Arrange
      const userData = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        password: 'SecurePass123!',
        user_type: 'System User',
        role_profile_name: 'Sales Manager',
        module_profile: 'Accounts' // Incompatible profiles
      };

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateUserCreation(userData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-023');
      expect(result.warnings[0].field).toBe('profiles');
      expect(result.warnings[0].message).toBe('Role profile Sales Manager may not be compatible with module profile Accounts');
    });
  });

  describe('validateUserUpdate', () => {
    it('should validate user update successfully', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        first_name: 'Updated',
        last_name: 'Name'
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should warn about critical field changes (VR-024)', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        user_type: 'Website User', // Critical field change
        enabled: false
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warnings
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(2); // Two critical fields changed
      expect(result.warnings.map(w => w.rule)).toEqual(['VR-024', 'VR-024']);
      expect(result.warnings.map(w => w.field)).toEqual(['user_type', 'enabled']);
      expect(result.warnings.every(w => w.message === 'Critical field user_type is being changed')).toBe(true);
    });

    it('should warn about privilege degradation (VR-025)', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        roles: ['Sales User'] // Reducing from 3 roles to 1
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [
          { role: 'Sales Manager', parent: email, parenttype: 'User' },
          { role: 'Sales User', parent: email, parenttype: 'User' },
          { role: 'Accounts User', parent: email, parenttype: 'User' }
        ],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-025');
      expect(result.warnings[0].field).toBe('roles');
      expect(result.warnings[0].message).toBe('User roles are being reduced (privilege degradation)');
    });

    it('should warn about security setting changes (VR-026)', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        two_factor_auth: true,
        restrict_ip: '192.168.1.1',
        simultaneous_sessions: 5
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warnings
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(3); // Three security fields changed
      expect(result.warnings.map(w => w.rule)).toEqual(['VR-026', 'VR-026', 'VR-026']);
      expect(result.warnings.map(w => w.field)).toEqual(['two_factor_auth', 'restrict_ip', 'simultaneous_sessions']);
    });

    it('should fail validation with empty first name (VR-027)', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        first_name: '', // Empty first name
        last_name: 'Doe'
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-027');
      expect(result.errors[0].field).toBe('first_name');
      expect(result.errors[0].message).toBe('First name cannot be empty');
    });

    it('should fail validation with invalid email format (VR-027)', async () => {
      // Arrange
      const email = 'existing@frutossecos.local';
      const updateData = {
        email: 'invalid-email' // Invalid email format
      };

      const currentUser = {
        name: email,
        email: email,
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: currentUser });

      // Act
      const result = await service.validateUserUpdate(email, updateData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-027');
      expect(result.errors[0].field).toBe('email');
      expect(result.errors[0].message).toBe('Invalid email format');
    });

    it('should throw error when user not found', async () => {
      // Arrange
      const email = 'nonexistent@frutossecos.local';
      const updateData = {
        first_name: 'Updated'
      };

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act & Assert
      await expect(service.validateUserUpdate(email, updateData)).rejects.toThrow('User nonexistent@frutossecos.local not found');
    });
  });

  describe('validateUserDeletion', () => {
    it('should validate user deletion successfully', async () => {
      // Arrange
      const email = 'regular@frutossecos.local';

      const user = {
        name: email,
        email: email,
        first_name: 'Regular',
        last_name: 'User',
        full_name: 'Regular User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No active documents
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // Not last administrator

      // Act
      const result = await service.validateUserDeletion(email);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail validation for critical user (VR-016)', async () => {
      // Arrange
      const email = 'administrator'; // Critical user

      const user = {
        name: email,
        email: email,
        first_name: 'Administrator',
        last_name: '',
        full_name: 'Administrator',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });

      // Act
      const result = await service.validateUserDeletion(email);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-016');
      expect(result.errors[0].field).toBe('email');
      expect(result.errors[0].message).toBe('Cannot delete critical system user');
      expect(result.errors[0].severity).toBe('error');
    });

    it('should fail validation for user with active documents (VR-028)', async () => {
      // Arrange
      const email = 'user@frutossecos.local';

      const user = {
        name: email,
        email: email,
        first_name: 'User',
        last_name: 'With',
        full_name: 'User With',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });
      mockErpNextClient.get.mockResolvedValue({
        data: [{ name: 'SO-2024-001' }] // Active documents
      });

      // Act
      const result = await service.validateUserDeletion(email);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-028');
      expect(result.errors[0].field).toBe('active_documents');
      expect(result.errors[0].message).toBe('User has active documents and cannot be deleted');
    });

    it('should fail validation for last administrator (VR-029)', async () => {
      // Arrange
      const email = 'admin@frutossecos.local';

      const user = {
        name: email,
        email: email,
        first_name: 'Admin',
        last_name: 'User',
        full_name: 'Admin User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No active documents
      mockErpNextClient.get.mockResolvedValue({
        data: [{ parent: email }] // Last administrator
      });

      // Act
      const result = await service.validateUserDeletion(email);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-029');
      expect(result.errors[0].field).toBe('last_administrator');
      expect(result.errors[0].message).toBe('Cannot delete the last system administrator');
    });

    it('should warn about user dependencies (VR-030)', async () => {
      // Arrange
      const email = 'user@frutossecos.local';

      const user = {
        name: email,
        email: email,
        first_name: 'User',
        last_name: 'With',
        full_name: 'User With',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No active documents
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // Not last administrator

      jest.spyOn(service as any, 'checkUserDependencies').mockResolvedValue(['dependency1', 'dependency2']);

      // Act
      const result = await service.validateUserDeletion(email);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-030');
      expect(result.warnings[0].field).toBe('dependencies');
      expect(result.warnings[0].message).toBe('User has 2 dependencies that will be affected');
    });

    it('should throw error when user not found', async () => {
      // Arrange
      const email = 'nonexistent@frutossecos.local';

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act & Assert
      await expect(service.validateUserDeletion(email)).rejects.toThrow('User nonexistent@frutossecos.local not found');
    });
  });

  describe('validateRoleCreation', () => {
    it('should validate role creation successfully with valid data', async () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [
          {
            doctype: 'Customer',
            read: true,
            write: true,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: false,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: ['Manufacturing']
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.rules).toHaveLength(4); // VR-017 to VR-020
      expect(result.rules.every(rule => rule.passed)).toBe(true);
      expect(result.rules.map(r => r.rule)).toEqual([
        'VR-017', 'VR-018', 'VR-019', 'VR-020'
      ]);
    });

    it('should fail validation for restricted role name (VR-017)', async () => {
      // Arrange
      const roleData = {
        name: 'Administrator', // Restricted name
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-017');
      expect(result.errors[0].field).toBe('name');
      expect(result.errors[0].message).toBe('Cannot create custom role with name Administrator');
      
      const hierarchyRule = result.rules.find(r => r.rule === 'VR-017');
      expect(hierarchyRule.passed).toBe(false);
    });

    it('should warn about role without desk access (VR-018)', async () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: false, // No desk access
        is_custom: true,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-018');
      expect(result.warnings[0].message).toBe('Role without desk access may have limited functionality');
    });

    it('should warn about permission conflicts (VR-019)', async () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [
          {
            doctype: 'Customer',
            read: true,
            write: true,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: true,
            email: false,
            report: true,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          },
          {
            doctype: 'Customer',
            read: false, // Conflict: same doctype with different read permission
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: false,
            email: false,
            report: false,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: []
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-019');
      expect(result.warnings[0].message).toBe('Permission conflicts detected: Customer');
      
      const conflictRule = result.rules.find(r => r.rule === 'VR-019');
      expect(conflictRule.passed).toBe(false);
    });

    it('should warn about critical module access without 2FA (VR-020)', async () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false, // No 2FA
        permissions: [
          {
            doctype: 'User', // Critical module
            read: true,
            write: false,
            create: false,
            delete: false,
            submit: false,
            cancel: false,
            amend: false,
            print: false,
            email: false,
            report: false,
            import: false,
            export: false,
            share: false,
            set_user_permissions: false,
            if_owner: false
          }
        ],
        blocked_modules: []
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-020');
      expect(result.warnings[0].message).toBe('Access to critical module User requires 2FA');
      expect(result.warnings[0].field).toBe('two_factor_auth');
    });

    it('should warn about UI consistency issues (VR-031)', async () => {
      // Arrange
      const roleData = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: '',
        search_bar: false, // No search bar with desk access
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.validateRoleCreation(roleData);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-031');
      expect(result.warnings[0].message).toBe('Desk access without search bar may affect user experience');
    });
  });

  describe('validateRoleAssignment', () => {
    it('should validate role assignment successfully', async () => {
      // Arrange
      const userEmail = 'user@frutossecos.local';
      const roleNames = ['Sales User', 'Accounts User'];

      const user = {
        name: userEmail,
        email: userEmail,
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });

      // Act
      const result = await service.validateRoleAssignment(userEmail, roleNames);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should fail validation for role conflicts (VR-032)', async () => {
      // Arrange
      const userEmail = 'user@frutossecos.local';
      const roleNames = ['Sales User', 'Sales Manager']; // Conflicting roles

      const user = {
        name: userEmail,
        email: userEmail,
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });

      // Act
      const result = await service.validateRoleAssignment(userEmail, roleNames);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-032');
      expect(result.warnings[0].field).toBe('roles');
      expect(result.warnings[0].message).toBe('Conflicting roles: Sales User and Sales Manager');
    });

    it('should fail validation for too many roles (VR-033)', async () => {
      // Arrange
      const userEmail = 'user@frutossecos.local';
      const roleNames = [
        'Sales User', 'Sales Manager', 'Accounts User', 'Accounts Manager',
        'Stock User', 'Stock Manager', 'HR User', 'HR Manager',
        'Projects User', 'Projects Manager', 'Manufacturing User'
      ]; // More than max (10)

      const user = {
        name: userEmail,
        email: userEmail,
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });

      // Act
      const result = await service.validateRoleAssignment(userEmail, roleNames);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('VR-033');
      expect(result.errors[0].field).toBe('roles');
      expect(result.errors[0].message).toBe('Maximum 10 roles allowed per user');
    });

    it('should warn about segregation of duties (VR-034)', async () => {
      // Arrange
      const userEmail = 'user@frutossecos.local';
      const roleNames = ['Accounts Manager', 'Sales Manager']; // Incompatible roles

      const user = {
        name: userEmail,
        email: userEmail,
        first_name: 'Test',
        last_name: 'User',
        full_name: 'Test User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: user });

      // Act
      const result = await service.validateRoleAssignment(userEmail, roleNames);

      // Assert
      expect(result.valid).toBe(true); // Still valid, just warning
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].rule).toBe('VR-034');
      expect(result.warnings[0].field).toBe('roles');
      expect(result.warnings[0].message).toBe('Segregation of duties warning: Financial and sales roles should be segregated');
    });

    it('should throw error when user not found', async () => {
      // Arrange
      const userEmail = 'nonexistent@frutossecos.local';
      const roleNames = ['Sales User'];

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act & Assert
      await expect(service.validateRoleAssignment(userEmail, roleNames)).rejects.toThrow('User nonexistent@frutossecos.local not found');
    });
  });

  describe('validateBusinessRules', () => {
    it('should validate business rules successfully', async () => {
      // Arrange
      const entity = 'user';
      const data = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe'
      };
      const rules = ['rule1', 'rule2'];

      jest.spyOn(service as any, 'executeBusinessRule').mockResolvedValue(undefined);

      // Act
      const result = await service.validateBusinessRules(entity, data, rules);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(service['executeBusinessRule']).toHaveBeenCalledTimes(2);
      expect(service['executeBusinessRule']).toHaveBeenCalledWith('rule1', 'user', data, expect.any(Object));
      expect(service['executeBusinessRule']).toHaveBeenCalledWith('rule2', 'user', data, expect.any(Object));
    });

    it('should handle business rule execution errors', async () => {
      // Arrange
      const entity = 'user';
      const data = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe'
      };
      const rules = ['rule1', 'rule2'];

      jest.spyOn(service as any, 'executeBusinessRule')
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Rule execution failed'));

      // Act
      const result = await service.validateBusinessRules(entity, data, rules);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rule).toBe('rule2');
      expect(result.errors[0].error).toBe('Rule execution failed');
    });
  });

  describe('validateCompliance', () => {
    it('should validate compliance successfully', async () => {
      // Arrange
      const entity = 'user';
      const data = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe'
      };
      const regulations = ['GDPR', 'SOX'];

      jest.spyOn(service as any, 'executeComplianceCheck').mockResolvedValue(undefined);

      // Act
      const result = await service.validateCompliance(entity, data, regulations);

      // Assert
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(service['executeComplianceCheck']).toHaveBeenCalledTimes(2);
      expect(service['executeComplianceCheck']).toHaveBeenCalledWith('GDPR', 'user', data, expect.any(Object));
      expect(service['executeComplianceCheck']).toHaveBeenCalledWith('SOX', 'user', data, expect.any(Object));
    });

    it('should handle compliance check errors', async () => {
      // Arrange
      const entity = 'user';
      const data = {
        email: 'valid@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe'
      };
      const regulations = ['GDPR', 'SOX'];

      jest.spyOn(service as any, 'executeComplianceCheck')
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Compliance check failed'));

      // Act
      const result = await service.validateCompliance(entity, data, regulations);

      // Assert
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].regulation).toBe('SOX');
      expect(result.errors[0].error).toBe('Compliance check failed');
    });
  });

  describe('detectPermissionConflicts', () => {
    it('should detect permission conflicts correctly', () => {
      // Arrange
      const permissions = [
        {
          parent: 'Customer',
          role: 'Test Role',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        },
        {
          parent: 'Customer',
          role: 'Test Role',
          permlevel: 0,
          read: 0, // Conflict: same doctype, different read permission
          write: 1,
          create: 1,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        }
      ];

      // Act
      const result = (service as any).detectPermissionConflicts(permissions);

      // Assert
      expect(result).toEqual(['Customer']);
    });

    it('should return empty array for no conflicts', () => {
      // Arrange
      const permissions = [
        {
          parent: 'Customer',
          role: 'Test Role',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        },
        {
          parent: 'Sales Order',
          role: 'Test Role',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        }
      ];

      // Act
      const result = (service as any).detectPermissionConflicts(permissions);

      // Assert
      expect(result).toEqual([]);
    });

    it('should handle empty permissions array', () => {
      // Arrange
      const permissions = [];

      // Act
      const result = (service as any).detectPermissionConflicts(permissions);

      // Assert
      expect(result).toEqual([]);
    });
  });

  describe('isValidEmail', () => {
    it('should validate email correctly', () => {
      // Arrange & Act & Assert
      expect((service as any).isValidEmail('valid@frutossecos.local')).toBe(true);
      expect((service as any).isValidEmail('user.name+tag@domain.co.uk')).toBe(true);
      expect((service as any).isValidEmail('invalid-email')).toBe(false);
      expect((service as any).isValidEmail('@domain.com')).toBe(false);
      expect((service as any).isValidEmail('user@')).toBe(false);
      expect((service as any).isValidEmail('')).toBe(false);
    });
  });

  describe('transformErpNextUser', () => {
    it('should transform ERPNext user data correctly', () => {
      // Arrange
      const erpUser = {
        name: 'user@frutossecos.local',
        email: 'user@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '555-1234',
        mobile_no: '555-5678',
        gender: 'Male',
        birth_date: '1990-01-01',
        bio: 'Test bio',
        location: 'Test location',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      // Act
      const result = (service as any).transformErpNextUser(erpUser);

      // Assert
      expect(result.email).toBe('user@frutossecos.local');
      expect(result.first_name).toBe('John');
      expect(result.last_name).toBe('Doe');
      expect(result.full_name).toBe('John Doe');
      expect(result.enabled).toBe(true);
      expect(result.user_type).toBe('System User');
      expect(result.two_factor_auth).toBe(false);
      expect(result.phone).toBe('555-1234');
      expect(result.mobile_no).toBe('555-5678');
      expect(result.gender).toBe('Male');
      expect(result.birth_date).toBe('1990-01-01');
      expect(result.bio).toBe('Test bio');
      expect(result.location).toBe('Test location');
      expect(result.simultaneous_sessions).toBe(1);
      expect(result.restrict_ip).toBe('');
      expect(result.login_after).toBe('');
      expect(result.login_before).toBe('');
      expect(result.bypass_restrict_ip_check_if_2fa).toBe(false);
      expect(result.role_profile_name).toBe('Sales User');
      expect(result.module_profile).toBe('Sales User');
      expect(Array.isArray(result.roles)).toBe(true);
      expect(Array.isArray(result.user_emails)).toBe(true);
      expect(Array.isArray(result.social_logins)).toBe(true);
      expect(Array.isArray(result.user_permissions)).toBe(true);
      expect(Array.isArray(result.block_modules)).toBe(true);
    });

    it('should handle missing fields with defaults', () => {
      // Arrange
      const erpUser = {
        name: 'user@frutossecos.local',
        email: 'user@frutossecos.local',
        first_name: 'John',
        last_name: '',
        full_name: 'John',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: null,
        user_emails: null,
        social_logins: null,
        user_permissions: null,
        block_modules: null,
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      // Act
      const result = (service as any).transformErpNextUser(erpUser);

      // Assert
      expect(result.email).toBe('user@frutossecos.local');
      expect(result.first_name).toBe('John');
      expect(result.last_name).toBe('');
      expect(result.full_name).toBe('John');
      expect(result.enabled).toBe(true);
      expect(result.user_type).toBe('System User');
      expect(result.two_factor_auth).toBe(false);
      expect(result.roles).toEqual([]);
      expect(result.user_emails).toEqual([]);
      expect(result.social_logins).toEqual([]);
      expect(result.user_permissions).toEqual([]);
      expect(result.block_modules).toEqual([]);
    });
  });

  describe('transformErpNextRole', () => {
    it('should transform ERPNext role data correctly', () => {
      // Arrange
      const erpRole = {
        name: 'Test Role',
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: 'example.com',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 1,
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      // Act
      const result = (service as any).transformErpNextRole(erpRole);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(result.restrict_to_domain).toBe('example.com');
      expect(result.search_bar).toBe(true);
      expect(result.notifications).toBe(true);
      expect(result.list_sidebar).toBe(true);
      expect(result.bulk_actions).toBe(true);
      expect(result.view_switcher).toBe(true);
      expect(result.form_sidebar).toBe(true);
      expect(result.two_factor_auth).toBe(true);
      expect(Array.isArray(result.permissions)).toBe(true);
      expect(Array.isArray(result.blocked_modules)).toBe(true);
    });

    it('should handle missing fields with defaults', () => {
      // Arrange
      const erpRole = {
        name: 'Test Role',
        disabled: 0,
        desk_access: 1,
        is_custom: 0,
        restrict_to_domain: '',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0,
        permissions: null,
        blocked_modules: null,
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      // Act
      const result = (service as any).transformErpNextRole(erpRole);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(false);
      expect(result.restrict_to_domain).toBe('');
      expect(result.search_bar).toBe(true);
      expect(result.notifications).toBe(true);
      expect(result.list_sidebar).toBe(true);
      expect(result.bulk_actions).toBe(true);
      expect(result.view_switcher).toBe(true);
      expect(result.form_sidebar).toBe(true);
      expect(result.two_factor_auth).toBe(false);
      expect(result.permissions).toEqual([]);
      expect(result.blocked_modules).toEqual([]);
    });
  });
});
