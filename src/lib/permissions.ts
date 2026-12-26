import { UserRole } from '@/types/stockly';

export interface RolePermissions {
  canManageProducts: boolean;
  canAddMissingProductWhileCounting: boolean;
  canImportExcel: boolean;
  canSubmitCount: boolean;
  canEditAnyCountDirectly: boolean;
  canApproveCorrections: boolean;
  canManageFinancials: boolean;
  canViewFinancials: boolean;
  canLockSession: boolean;
  canManageUsers: boolean;
  canManageShareholders: boolean;
}

export function getPermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'owner':
      return {
        canManageProducts: true,
        canAddMissingProductWhileCounting: true,
        canImportExcel: true,
        canSubmitCount: true,
        canEditAnyCountDirectly: true,
        canApproveCorrections: true,
        canManageFinancials: true,
        canViewFinancials: true,
        canLockSession: true,
        canManageUsers: true,
        canManageShareholders: true,
      };
    case 'supervisor':
      return {
        canManageProducts: false,
        canAddMissingProductWhileCounting: true,
        canImportExcel: false,
        canSubmitCount: true,
        canEditAnyCountDirectly: true,
        canApproveCorrections: true,
        canManageFinancials: false,
        canViewFinancials: true,
        canLockSession: false,
        canManageUsers: false,
        canManageShareholders: false,
      };
    case 'counter':
      return {
        canManageProducts: false,
        canAddMissingProductWhileCounting: true,
        canImportExcel: false,
        canSubmitCount: true,
        canEditAnyCountDirectly: false,
        canApproveCorrections: false,
        canManageFinancials: false,
        canViewFinancials: false,
        canLockSession: false,
        canManageUsers: false,
        canManageShareholders: false,
      };
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'owner':
      return 'Owner / Admin';
    case 'supervisor':
      return 'Supervisor';
    case 'counter':
      return 'Counter';
  }
}
