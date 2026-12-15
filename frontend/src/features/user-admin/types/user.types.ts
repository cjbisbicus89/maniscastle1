// User Management Types - ERP Frutos Secos
// Based on ERPNext v15.33.0 investigation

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

// Role Types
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

// Profile Types
export interface RoleProfile {
  name: string;
  roles: HasRole[];
}

export interface ModuleProfile {
  name: string;
  modules: ModuleProfileItem[];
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
}

// Audit Types
export interface ActivityLog {
  name: string;
  user?: string;
  operation: string;
  subject: string;
  status?: string;
  referenceDoctype?: string;
  referenceName?: string;
  creation: string;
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
}

// Filter Types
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

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Form Types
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

// Validation Types
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

// Component Props Types
export interface UserListProps {
  filters?: UserFilters;
  onUserSelect?: (user: User) => void;
  onUserEdit?: (user: User) => void;
  onUserDelete?: (user: User) => void;
  onUserToggle?: (user: User) => void;
  onUserResetPassword?: (user: User) => void;
}

export interface RoleListProps {
  filters?: RoleFilters;
  onRoleSelect?: (role: Role) => void;
  onRoleEdit?: (role: Role) => void;
  onRoleDelete?: (role: Role) => void;
  onRoleClone?: (role: Role) => void;
}

export interface PermissionMatrixProps {
  role?: string;
  doctype?: string;
  module?: string;
  onPermissionChange?: (role: string, doctype: string, permission: string, value: boolean) => void;
  onBulkUpdate?: (updates: BulkPermissionUpdate[]) => void;
}

export interface BulkPermissionUpdate {
  role: string;
  doctype: string;
  permissions: Partial<DocPerm>;
}

// Chart Types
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
}

export interface PermissionUsageChart {
  permission: string;
  usage: number;
  users: number;
}
