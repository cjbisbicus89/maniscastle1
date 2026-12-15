// Componente de prueba para validar APIs corregidas en el frontend
// Guardar como: c:\ERP\frontend\src\components\test\ApiValidationTest.tsx

'use client';

import React, { useState, useEffect } from 'react';
import { userManagementApi } from '@/services/api/user-management.api';
import { menuManagementApi } from '@/services/api/menu-management.api';
import { permissionManagementApi } from '@/services/api/permission-management.api';
import { auditApi } from '@/services/api/audit.api';

interface TestResult {
  api: string;
  endpoint: string;
  status: 'pending' | 'success' | 'error';
  message: string;
  data?: any;
}

export function ApiValidationTest() {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const addResult = (result: TestResult) => {
    setTestResults(prev => [...prev, result]);
  };

  const testLogin = async () => {
    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'Administrator', password: 'admin' })
      });

      if (response.ok) {
        const data = await response.json();
        const token = data.data.accessToken;
        setAuthToken(token);
        localStorage.setItem('accessToken', token);
        addResult({
          api: 'Auth',
          endpoint: '/auth/login',
          status: 'success',
          message: 'Login successful, token obtained',
          data: { tokenLength: token.length }
        });
        return token;
      } else {
        addResult({
          api: 'Auth',
          endpoint: '/auth/login',
          status: 'error',
          message: `Login failed: ${response.status}`
        });
        return null;
      }
    } catch (error) {
      addResult({
        api: 'Auth',
        endpoint: '/auth/login',
        status: 'error',
        message: `Login error: ${error}`
      });
      return null;
    }
  };

  const testUserManagementApi = async () => {
    try {
      // Test GET users
      const usersResponse = await userManagementApi.getUsers();
      addResult({
        api: 'UserManagement',
        endpoint: 'GET /api/v1/users',
        status: 'success',
        message: `Users retrieved: ${usersResponse.data?.length || 0}`,
        data: { userCount: usersResponse.data?.length || 0 }
      });

      // Test GET single user
      const userResponse = await userManagementApi.getUser('Administrator');
      addResult({
        api: 'UserManagement',
        endpoint: 'GET /api/v1/users/Administrator',
        status: 'success',
        message: `User retrieved: ${userResponse.data?.email || 'Unknown'}`,
        data: { userEmail: userResponse.data?.email }
      });
    } catch (error) {
      addResult({
        api: 'UserManagement',
        endpoint: 'Multiple endpoints',
        status: 'error',
        message: `User API error: ${error}`
      });
    }
  };

  const testMenuManagementApi = async () => {
    try {
      // Test GET modules (antes mock data)
      const modulesResponse = await menuManagementApi.getModules();
      addResult({
        api: 'MenuManagement',
        endpoint: 'GET /api/v1/menu/modules',
        status: 'success',
        message: `Modules retrieved: ${modulesResponse.data?.length || 0}`,
        data: { moduleCount: modulesResponse.data?.length || 0 }
      });

      // Test GET pages
      const pagesResponse = await menuManagementApi.getPages();
      addResult({
        api: 'MenuManagement',
        endpoint: 'GET /api/v1/menu/pages',
        status: 'success',
        message: `Pages retrieved: ${pagesResponse.data?.length || 0}`,
        data: { pageCount: pagesResponse.data?.length || 0 }
      });

      // Test GET effective menu
      const effectiveResponse = await menuManagementApi.getEffectiveMenuForUser('Administrator');
      addResult({
        api: 'MenuManagement',
        endpoint: 'GET /api/v1/menu/effective/Administrator',
        status: 'success',
        message: `Effective menu retrieved`,
        data: { hasData: !!effectiveResponse.data }
      });

      // Test GET permission manager page
      const permissionManagerResponse = await menuManagementApi.getPermissionManagerPage();
      addResult({
        api: 'MenuManagement',
        endpoint: 'GET /api/v1/menu/pages/permission-manager',
        status: 'success',
        message: `Permission manager page retrieved`,
        data: { hasData: !!permissionManagerResponse.data, pageName: permissionManagerResponse.data?.name }
      });
    } catch (error) {
      addResult({
        api: 'MenuManagement',
        endpoint: 'Multiple endpoints',
        status: 'error',
        message: `Menu API error: ${error}`
      });
    }
  };

  const testPermissionManagementApi = async () => {
    try {
      // Test GET permission matrix (URLs corregidas)
      const matrixResponse = await permissionManagementApi.getPermissionMatrix();
      addResult({
        api: 'PermissionManagement',
        endpoint: 'GET /api/v1/permissions/matrix',
        status: 'success',
        message: `Permission matrix retrieved`,
        data: { hasData: !!matrixResponse.data }
      });

      // Test check permission
      const checkResponse = await permissionManagementApi.checkPermission('Administrator', 'User', 'read');
      addResult({
        api: 'PermissionManagement',
        endpoint: 'GET /api/v1/permissions/check',
        status: 'success',
        message: `Permission check result: ${checkResponse.data?.hasPermission || 'Unknown'}`,
        data: { hasPermission: checkResponse.data?.hasPermission }
      });
    } catch (error) {
      addResult({
        api: 'PermissionManagement',
        endpoint: 'Multiple endpoints',
        status: 'error',
        message: `Permission API error: ${error}`
      });
    }
  };

  const testAuditApi = async () => {
    try {
      // Test GET activity logs
      const activityResponse = await auditApi.getActivityLogs();
      addResult({
        api: 'Audit',
        endpoint: 'GET /api/v1/audit/activity',
        status: 'success',
        message: `Activity logs retrieved: ${activityResponse.data?.length || 0}`,
        data: { activityCount: activityResponse.data?.length || 0 }
      });

      // Test GET access logs
      const accessResponse = await auditApi.getAccessLogs();
      addResult({
        api: 'Audit',
        endpoint: 'GET /api/v1/audit/access',
        status: 'success',
        message: `Access logs retrieved: ${accessResponse.data?.length || 0}`,
        data: { accessCount: accessResponse.data?.length || 0 }
      });
    } catch (error) {
      addResult({
        api: 'Audit',
        endpoint: 'Multiple endpoints',
        status: 'error',
        message: `Audit API error: ${error}`
      });
    }
  };

  const runAllTests = async () => {
    setIsRunning(true);
    setTestResults([]);

    // 1. Login primero
    const token = await testLogin();
    if (!token) {
      setIsRunning(false);
      return;
    }

    // 2. Probar todas las APIs corregidas
    await testUserManagementApi();
    await testMenuManagementApi();
    await testPermissionManagementApi();
    await testAuditApi();

    setIsRunning(false);
  };

  const clearResults = () => {
    setTestResults([]);
  };

  const successCount = testResults.filter(r => r.status === 'success').length;
  const errorCount = testResults.filter(r => r.status === 'error').length;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Frontend API Validation Test</h1>
      
      <div className="mb-6">
        <button
          onClick={runAllTests}
          disabled={isRunning}
          className="bg-blue-500 text-white px-4 py-2 rounded mr-2 disabled:bg-gray-400"
        >
          {isRunning ? 'Running Tests...' : 'Run All Tests'}
        </button>
        <button
          onClick={clearResults}
          className="bg-gray-500 text-white px-4 py-2 rounded"
        >
          Clear Results
        </button>
      </div>

      {testResults.length > 0 && (
        <div className="mb-4 p-4 bg-gray-100 rounded">
          <h3 className="font-semibold mb-2">
            Results: {successCount} Success, {errorCount} Errors
          </h3>
        </div>
      )}

      <div className="space-y-4">
        {testResults.map((result, index) => (
          <div
            key={index}
            className={`p-4 rounded border ${
              result.status === 'success' 
                ? 'bg-green-50 border-green-200' 
                : result.status === 'error'
                ? 'bg-red-50 border-red-200'
                : 'bg-yellow-50 border-yellow-200'
            }`}
          >
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-semibold">{result.api}</h4>
                <p className="text-sm text-gray-600">{result.endpoint}</p>
                <p className="mt-1">{result.message}</p>
              </div>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${
                  result.status === 'success'
                    ? 'bg-green-200 text-green-800'
                    : result.status === 'error'
                    ? 'bg-red-200 text-red-800'
                    : 'bg-yellow-200 text-yellow-800'
                }`}
              >
                {result.status.toUpperCase()}
              </span>
            </div>
            {result.data && (
              <div className="mt-2 text-sm text-gray-600">
                <pre className="bg-gray-50 p-2 rounded overflow-x-auto">
                  {JSON.stringify(result.data, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ))}
      </div>

      {!isRunning && testResults.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          Click "Run All Tests" to validate all corrected APIs
        </div>
      )}
    </div>
  );
}
