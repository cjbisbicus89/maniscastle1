import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';

export interface HttpClientConfig {
  baseURL?: string;
  timeout?: number;
  headers?: Record<string, string>;
  retries?: number;
  retryDelay?: number;
  validateStatus?: (status: number) => boolean;
}

export interface AuthConfig {
  type: 'api_key' | 'oauth2' | 'basic' | 'bearer' | 'custom';
  credentials: Record<string, any>;
}

export interface RequestResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  metadata?: {
    status: number;
    statusText: string;
    headers: Record<string, string>;
    duration: number;
    attempts: number;
  };
}

@Injectable()
export class HttpClientService {
  private readonly logger = new Logger(HttpClientService.name);
  private readonly defaultConfig: HttpClientConfig;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.defaultConfig = {
      timeout: this.configService.get<number>('HTTP_TIMEOUT', 30000),
      retries: this.configService.get<number>('HTTP_RETRIES', 3),
      retryDelay: this.configService.get<number>('HTTP_RETRY_DELAY', 1000),
      validateStatus: (status: number) => status >= 200 && status < 300,
    };
  }

  /**
   * Make HTTP GET request with retry logic
   */
  async get<T = any>(
    url: string,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    return this.makeRequest<T>('GET', url, undefined, config, auth);
  }

  /**
   * Make HTTP POST request with retry logic
   */
  async post<T = any>(
    url: string,
    data?: any,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    return this.makeRequest<T>('POST', url, data, config, auth);
  }

  /**
   * Make HTTP PUT request with retry logic
   */
  async put<T = any>(
    url: string,
    data?: any,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    return this.makeRequest<T>('PUT', url, data, config, auth);
  }

  /**
   * Make HTTP PATCH request with retry logic
   */
  async patch<T = any>(
    url: string,
    data?: any,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    return this.makeRequest<T>('PATCH', url, data, config, auth);
  }

  /**
   * Make HTTP DELETE request with retry logic
   */
  async delete<T = any>(
    url: string,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    return this.makeRequest<T>('DELETE', url, undefined, config, auth);
  }

  /**
   * Core request method with retry logic and authentication
   */
  private async makeRequest<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: any,
    config?: HttpClientConfig,
    auth?: AuthConfig,
  ): Promise<RequestResponse<T>> {
    const startTime = Date.now();
    const mergedConfig = { ...this.defaultConfig, ...config };
    let lastError: any;

    for (let attempt = 1; attempt <= (mergedConfig.retries || 1); attempt++) {
      try {
        const axiosConfig = this.buildAxiosConfig(method, url, data, mergedConfig, auth);
        const response = await firstValueFrom(this.httpService.request<T>(axiosConfig));
        
        const duration = Date.now() - startTime;
        
        return {
          success: true,
          data: response.data,
          metadata: {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers as Record<string, string>,
            duration,
            attempts: attempt,
          },
        };
      } catch (error) {
        lastError = error;
        
        if (attempt < (mergedConfig.retries || 1)) {
          const delay = this.calculateRetryDelay(attempt, mergedConfig.retryDelay);
          this.logger.warn(`Request failed (attempt ${attempt}/${mergedConfig.retries}), retrying in ${delay}ms:`, {
            method,
            url,
            error: error.message,
          });
          await this.delay(delay);
        }
      }
    }

    // All retries failed
    const duration = Date.now() - startTime;
    const errorResponse = this.formatErrorResponse(lastError);

    this.logger.error(`Request failed after ${mergedConfig.retries} attempts:`, {
      method,
      url,
      duration,
      error: lastError.message,
    });

    return {
      success: false,
      error: errorResponse,
      metadata: {
        status: 0,
        statusText: 'Failed',
        headers: {},
        duration,
        attempts: mergedConfig.retries || 1,
      },
    };
  }

  /**
   * Build Axios configuration with authentication
   */
  private buildAxiosConfig(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data: any,
    config: HttpClientConfig,
    auth?: AuthConfig,
  ): AxiosRequestConfig {
    const axiosConfig: AxiosRequestConfig = {
      method,
      url,
      timeout: config.timeout,
      validateStatus: config.validateStatus,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ERP-Frutos-Secos/1.0.0',
        ...config.headers,
      },
    };

    if (data && method !== 'GET') {
      axiosConfig.data = data;
    }

    if (auth) {
      const authHeaders = this.buildAuthHeaders(auth);
      axiosConfig.headers = { ...axiosConfig.headers, ...authHeaders };
    }

    return axiosConfig;
  }

  /**
   * Build authentication headers based on auth type
   */
  private buildAuthHeaders(auth: AuthConfig): Record<string, string> {
    const headers: Record<string, string> = {};

    switch (auth.type) {
      case 'api_key':
        const apiKey = auth.credentials.apiKey || auth.credentials.key;
        const keyHeader = auth.credentials.header || 'X-API-Key';
        headers[keyHeader] = apiKey;
        break;

      case 'basic':
        const username = auth.credentials.username;
        const password = auth.credentials.password;
        const basicAuth = Buffer.from(`${username}:${password}`).toString('base64');
        headers['Authorization'] = `Basic ${basicAuth}`;
        break;

      case 'bearer':
        const token = auth.credentials.token || auth.credentials.accessToken;
        headers['Authorization'] = `Bearer ${token}`;
        break;

      case 'oauth2':
        const oauthToken = auth.credentials.accessToken;
        headers['Authorization'] = `Bearer ${oauthToken}`;
        break;

      case 'custom':
        Object.assign(headers, auth.credentials.headers || {});
        break;

      default:
        this.logger.warn(`Unsupported auth type: ${auth.type}`);
        break;
    }

    return headers;
  }

  /**
   * Format error response from Axios error
   */
  private formatErrorResponse(error: any): { message: string; code?: string; details?: any } {
    if (error instanceof AxiosError) {
      const axiosError = error as AxiosError;
      
      if (axiosError.response) {
        // Server responded with error status
        return {
          message: axiosError.response.statusText || 'Request failed',
          code: axiosError.code || `HTTP_${axiosError.response.status}`,
          details: axiosError.response.data,
        };
      } else if (axiosError.request) {
        // Request was made but no response received
        return {
          message: 'No response received from server',
          code: 'NO_RESPONSE',
          details: axiosError.message,
        };
      } else {
        // Error in request configuration
        return {
          message: axiosError.message || 'Request configuration error',
          code: 'CONFIG_ERROR',
        };
      }
    }

    // Non-Axios error
    return {
      message: error.message || 'Unknown error occurred',
      code: 'UNKNOWN_ERROR',
      details: error,
    };
  }

  /**
   * Calculate retry delay with exponential backoff
   */
  private calculateRetryDelay(attempt: number, baseDelay: number): number {
    // Exponential backoff: delay = baseDelay * (2 ^ (attempt - 1))
    // Add jitter to prevent thundering herd
    const exponentialDelay = baseDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.1 * exponentialDelay; // 10% jitter
    return Math.min(exponentialDelay + jitter, 30000); // Cap at 30 seconds
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Health check for external service
   */
  async healthCheck(url: string, config?: HttpClientConfig): Promise<RequestResponse> {
    try {
      const response = await this.get(url, { ...config, retries: 1 });
      return {
        success: true,
        data: { status: 'healthy', timestamp: new Date().toISOString() },
        metadata: response.metadata,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: 'Health check failed',
          details: error,
        },
      };
    }
  }

  /**
   * Test connection to external service
   */
  async testConnection(
    url: string,
    auth?: AuthConfig,
    config?: HttpClientConfig,
  ): Promise<RequestResponse<{ latency: number }>> {
    const startTime = Date.now();
    
    try {
      const response = await this.get(url, { ...config, retries: 1, timeout: 5000 }, auth);
      const latency = Date.now() - startTime;
      
      return {
        success: true,
        data: { latency },
        metadata: response.metadata,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          message: 'Connection test failed',
          details: error,
        },
      };
    }
  }
}
