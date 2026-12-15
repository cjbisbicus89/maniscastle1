// User Management Types - ERP Frutos Secos con Branding
// Basado en investigación exhaustiva de ERPNext v15.33.0

// Colores corporativos para branding
export const FRUTOS_SECOS_COLORS = {
  primary: '#4CAF50',
  primaryLight: '#66BB6A',
  secondary: '#8D6E63',
  secondaryLight: '#A1887F',
  accent: '#FF9800',
  accentLight: '#FFB74D',
  neutral: '#9E9E9E',
  neutralLight: '#BDBDBD',
  background: '#FAFAFA',
  backgroundLight: '#F5F5F5',
  border: '#BDBDBD',
  success: '#4CAF50',
  warning: '#FF9800',
  error: '#F44336',
  info: '#2196F3'
} as const;

// Estados visuales con branding
export interface BrandedStatus {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon?: string;
}

// Estados predefinidos con colores Frutos Secos
export const USER_STATUSES: Record<string, BrandedStatus> = {
  active: {
    label: 'Activo',
    color: FRUTOS_SECOS_COLORS.primary,
    bgColor: '#E8F5E8',
    borderColor: FRUTOS_SECOS_COLORS.primary,
    icon: '✓'
  },
  inactive: {
    label: 'Inactivo',
    color: FRUTOS_SECOS_COLORS.neutral,
    bgColor: '#F5F5F5',
    borderColor: FRUTOS_SECOS_COLORS.neutral,
    icon: '✗'
  },
  pending: {
    label: 'Pendiente',
    color: FRUTOS_SECOS_COLORS.accent,
    bgColor: '#FFF3E0',
    borderColor: FRUTOS_SECOS_COLORS.accent,
    icon: '⏳'
  }
};

// User Types con branding visual
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName?: string;
  fullName: string;
  username?: string;
  userType: 'System User' | 'Website User' | 'System Manager';
  isActive: boolean;
  roleProfileName?: string;
  moduleProfile?: string;
  userImage?: string;
  language?: string;
  timeZone?: string;
  phone?: string;
  mobileNo?: string;
  gender?: 'Male' | 'Female' | 'Other';
  birthDate?: string;
  bio?: string;
  location?: string;
  simultaneousSessions?: number;
  restrictIp?: string;
  loginAfter?: string;
  loginBefore?: string;
  bypassRestrictIpCheckIf2fa?: boolean;
  lastActive?: string;
  lastLogin?: string;
  lastIp?: string;
  roles: HasRole[];
  userEmails: UserEmail[];
  socialLogins: UserSocialLogin[];
  userPermissions: UserPermission[];
  creation: string;
  modified: string;
  
  // Propiedades de branding
  avatarUrl?: string;
  displayName: string;
  statusBadge: BrandedStatus;
  roleBadges: string[];
}

export interface HasRole {
  name: string;
  role: string;
  parent: string;
  parenttype: string;
}

export interface UserEmail {
  name: string;
  emailAccount?: string;
  emailId: string;
  awaitingPassword: boolean;
  usedOauth: boolean;
  enableOutgoing: boolean;
}

export interface UserSocialLogin {
  name: string;
  provider: string;
  username: string;
  userid: string;
}

export interface UserPermission {
  name: string;
  user: string;
  allow: string;
  forValue?: string;
  applicableFor?: string;
  isDefault: boolean;
  hideDescendants: boolean;
}

// Role Types con branding
export interface Role {
  name: string;
  disabled: boolean;
  deskAccess: boolean;
  isCustom: boolean;
  restrictToDomain?: string;
  searchBar: boolean;
  notifications: boolean;
  listSidebar: boolean;
  bulkActions: boolean;
  viewSwitcher: boolean;
  formSidebar: boolean;
  twoFactorAuth: boolean;
  permissions: DocPerm[];
  blockedModules: BlockModule[];
  
  // Propiedades de branding
  displayName: string;
  userCount: number;
  statusBadge: BrandedStatus;
  permissionsSummary: {
    read: number;
    write: number;
    create: number;
    delete: number;
  };
}

export interface DocPerm {
  parent: string;
  role: string;
  permlevel: number;
  read: boolean;
  write: boolean;
  create: boolean;
  delete: boolean;
  submit: boolean;
  cancel: boolean;
  amend: boolean;
  print: boolean;
  email: boolean;
  report: boolean;
  import: boolean;
  export: boolean;
  share: boolean;
  setUserPermissions: boolean;
  ifOwner: boolean;
}

export interface BlockModule {
  name: string;
  parent: string;
  module: string;
  parenttype: string;
}

// Profile Types con branding
export interface RoleProfile {
  name: string;
  roles: HasRole[];
  userCount: number;
  description?: string;
  isDefault: boolean;
}

export interface ModuleProfile {
  name: string;
  modules: ModuleProfileItem[];
  userCount: number;
  description?: string;
  isDefault: boolean;
}

export interface ModuleProfileItem {
  name: string;
  module: string;
  parenttype: string;
}

export interface UserType {
  name: string;
  isStandard: boolean;
  role?: string;
  userCount: number;
  description?: string;
  icon?: string;
}

// Audit Types con branding
export interface ActivityLog {
  name: string;
  user?: string;
  operation: string;
  subject: string;
  status?: string;
  referenceDoctype?: string;
  referenceName?: string;
  creation: string;
  
  // Propiedades de branding
  operationIcon: string;
  operationColor: string;
  userDisplayName?: string;
  relativeTime: string;
}

export interface AccessLog {
  name: string;
  user?: string;
  exportType?: string;
  referenceDoctype?: string;
  reportName?: string;
  page?: string;
  method?: string;
  creation: string;
  
  // Propiedades de branding
  methodIcon: string;
  methodColor: string;
  userDisplayName?: string;
  relativeTime: string;
}

export interface DocShare {
  name: string;
  user?: string;
  shareDoctype: string;
  shareName: string;
  read: boolean;
  write: boolean;
  share: boolean;
  submit: boolean;
  everyone: boolean;
  notifyByEmail: boolean;
  
  // Propiedades de branding
  sharedWithDisplayName?: string;
  documentTitle?: string;
  permissionBadges: string[];
  relativeTime: string;
}

// Filter Types con branding
export interface UserFilters {
  enabled?: boolean;
  userType?: string;
  roleProfile?: string;
  lastLoginAfter?: string;
  lastLoginBefore?: string;
  lastActiveAfter?: string;
  lastActiveBefore?: string;
  search?: string;
}

export interface RoleFilters {
  disabled?: boolean;
  deskAccess?: boolean;
  isCustom?: boolean;
  search?: string;
}

export interface ActivityFilters {
  user?: string;
  operation?: string;
  status?: string;
  doctype?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface AccessFilters {
  user?: string;
  exportType?: string;
  doctype?: string;
  report?: string;
  page?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface ShareFilters {
  user?: string;
  doctype?: string;
  sharedWith?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

// Permission Check Types
export interface PermissionCheck {
  user: string;
  doctype: string;
  permission: string;
  document?: string;
}

export interface PermissionResult {
  hasPermission: boolean;
  reason?: string;
  fallbackRole?: string;
}

// Error Types
export interface UserManagementError {
  code: string;
  message: string;
  field?: string;
  action?: string;
  details?: any;
}

// Bulk Permission Update Type
export interface BulkPermissionUpdate {
  role: string;
  doctype: string;
  permissions: Partial<DocPerm>;
}

// Component Props con branding
export interface UserListProps {
  filters?: UserFilters;
  onUserSelect?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  onUserToggle?: (user: User) => void;
  onUserResetPassword?: (user: User) => void;
  
  // Props de branding
  theme?: 'light' | 'dark';
  compact?: boolean;
  showAvatars?: boolean;
  showStatusBadges?: boolean;
  showRoleBadges?: boolean;
}

export interface UserFormProps {
  user?: User;
  onSubmit: (userData: UserFormData) => void;
  onCancel: () => void;
  loading?: boolean;
  
  // Props de branding
  theme?: 'light' | 'dark';
  showAdvancedOptions?: boolean;
  validationErrors?: ValidationError[];
}

export interface RoleListProps {
  filters?: RoleFilters;
  onRoleSelect?: (role: Role) => void;
  onRoleEdit?: (role: Role) => void;
  onRoleDelete?: (role: Role) => void;
  onRoleClone?: (role: Role) => void;
  
  // Props de branding
  theme?: 'light' | 'dark';
  compact?: boolean;
  showUserCounts?: boolean;
  showPermissionSummary?: boolean;
}

export interface PermissionMatrixProps {
  role?: string;
  doctype?: string;
  module?: string;
  onPermissionChange?: (role: string, doctype: string, permission: string, value: boolean) => void;
  onBulkUpdate?: (updates: BulkPermissionUpdate[]) => void;
  
  // Props de branding
  theme?: 'light' | 'dark';
  compact?: boolean;
  showOnlyChanged?: boolean;
  highlightConflicts?: boolean;
}

// Form Types con branding
export interface UserFormData {
  email: string;
  firstName: string;
  lastName?: string;
  username?: string;
  userType: 'System User' | 'Website User' | 'System Manager';
  language?: string;
  timeZone?: string;
  phone?: string;
  mobileNo?: string;
  gender?: 'Male' | 'Female' | 'Other';
  birthDate?: string;
  bio?: string;
  location?: string;
  simultaneousSessions?: number;
  restrictIp?: string;
  loginAfter?: string;
  loginBefore?: string;
  bypassRestrictIpCheckIf2fa?: boolean;
  roleProfileName?: string;
  moduleProfile?: string;
  roles?: string[];
}

export interface RoleFormData {
  name: string;
  disabled: boolean;
  deskAccess: boolean;
  isCustom: boolean;
  restrictToDomain?: string;
  searchBar: boolean;
  notifications: boolean;
  listSidebar: boolean;
  bulkActions: boolean;
  viewSwitcher: boolean;
  formSidebar: boolean;
  twoFactorAuth: boolean;
  permissions?: DocPerm[];
  blockedModules?: string[];
}

// Validation Types con branding
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
  severity?: 'error' | 'warning' | 'info';
}

// API Response Types con branding
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  
  // Props de branding
  notification?: {
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
    duration?: number;
  };
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  
  // Props de branding
  hasMore: boolean;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

// UI States con branding
export interface LoadingState {
  isLoading: boolean;
  message?: string;
  progress?: number;
}

export interface ErrorState {
  hasError: boolean;
  error?: UserManagementError;
  retry?: () => void;
}

// Animation Types con branding
export interface AnimationConfig {
  duration: number;
  easing: string;
  delay?: number;
}

export const FRUTOS_SECOS_ANIMATIONS = {
  fadeIn: { duration: 300, easing: 'ease-in-out' },
  slideUp: { duration: 400, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  scaleIn: { duration: 200, easing: 'ease-out' },
  bounce: { duration: 600, easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)' }
} as const;

// Chart Types con branding
export interface UserActivityChart {
  date: string;
  activeUsers: number;
  newUsers: number;
  logins: number;
}

export interface RoleDistributionChart {
  role: string;
  count: number;
  percentage: number;
  color: string;
}

export interface PermissionUsageChart {
  permission: string;
  usage: number;
  users: number;
  color: string;
}

// All types are already exported above
