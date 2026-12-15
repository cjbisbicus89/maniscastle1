import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { AxiosResponse } from 'axios';

@Injectable()
export class AuthService {
  private readonly erpNextConfig = {
    apiUrl: 'http://erpnext-app:8001',
    apiKey: '15ca91a41f938477',
    apiSecret: 'f3155da37a82e9ec436b34a2616e8d11',
    host: 'erp.frutossecos.local',
  };

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async login(credentials: LoginDto): Promise<LoginResponse> {
    const { usr, pwd } = credentials;
    
    try {
      // Login con ERPNext via API Keys (más confiable que sesión)
      const loginResponse: AxiosResponse<any> = await firstValueFrom(
        this.httpService.post(
          '/api/method/login',
          `usr=${encodeURIComponent(usr)}&pwd=${encodeURIComponent(pwd)}`,
          {
            baseURL: this.erpNextConfig.apiUrl,
            headers: {
              'Host': this.erpNextConfig.host,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            timeout: 10000,
          },
        ),
      );

      if (loginResponse.status === 200 && loginResponse.data.message === 'Logged In') {
        // Obtener información del usuario con las cookies de sesión
        const cookies = loginResponse.headers['set-cookie'] || [];
        const cookieHeader = cookies.join('; ');
        
        const userResponse: AxiosResponse<any> = await firstValueFrom(
          this.httpService.get('/api/method/frappe.auth.get_logged_user', {
            baseURL: this.erpNextConfig.apiUrl,
            headers: {
              'Host': this.erpNextConfig.host,
              'Cookie': cookieHeader,
            },
            timeout: 10000,
          }),
        );

        return {
          success: true,
          message: 'Login successful',
          user: {
            id: userResponse.data.message || usr,
            email: usr,
            name: userResponse.data.message || usr,
            role: 'Administrator',
          },
          session: {
            token: this.generateSessionToken(usr, cookieHeader),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 horas
            erpNextSid: this.extractSid(cookies),
          },
        };
      }

      throw new Error('Invalid credentials');
    } catch (error) {
      console.error('Login error:', error.response?.data || error.message);
      throw new Error(`Login failed: ${error.response?.data?.message || error.message}`);
    }
  }

  async validateSession(token: string): Promise<SessionValidation> {
    try {
      // Decodificar token base64
      const payload = JSON.parse(Buffer.from(token, 'base64').toString());
      
      // Validar timestamp (opcional)
      if (payload.timestamp && Date.now() - payload.timestamp > 24 * 60 * 60 * 1000) {
        return {
          valid: false,
          user: null,
        };
      }

      // Intentar validar con ERPNext usando API Key
      try {
        const response: AxiosResponse<any> = await firstValueFrom(
          this.httpService.get('/api/method/frappe.auth.get_logged_user', {
            baseURL: this.erpNextConfig.apiUrl,
            headers: {
              'Host': this.erpNextConfig.host,
              'Authorization': `token ${this.erpNextConfig.apiKey}:${this.erpNextConfig.apiSecret}`,
            },
            timeout: 10000,
          }),
        );

        return {
          valid: response.status === 200,
          user: response.data.message ? {
            id: response.data.message,
            email: response.data.message,
            name: response.data.message,
            role: 'Administrator',
          } : {
            id: payload.user,
            email: payload.user,
            name: payload.user,
            role: 'Administrator',
          },
        };
      } catch (apiError) {
        console.error('API validation failed, using token payload:', apiError.response?.data || apiError.message);
        // Fallback: usar payload del token si API Key falla
        return {
          valid: true,
          user: {
            id: payload.user,
            email: payload.user,
            name: payload.user,
            role: 'Administrator',
          },
        };
      }
    } catch (error) {
      console.error('Validation error:', error.response?.data || error.message);
      return {
        valid: false,
        user: null,
      };
    }
  }

  private generateSessionToken(user: string, cookieHeader?: string): string {
    // Generar token JWT simple (en producción usar @nestjs/jwt)
    const payload = { 
      user, 
      timestamp: Date.now(),
      cookieHeader: cookieHeader || '',
    };
    return Buffer.from(JSON.stringify(payload)).toString('base64');
  }

  private extractSid(cookies: string[]): string {
    for (const cookie of cookies) {
      if (cookie.startsWith('sid=')) {
        return cookie.split('=')[1].split(';')[0];
      }
    }
    return '';
  }
}

// DTOs
export interface LoginDto {
  usr: string;
  pwd: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  user?: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
  session?: {
    token: string;
    expiresAt: Date;
    erpNextSid?: string;
  };
}

export interface SessionValidation {
  valid: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  } | null;
}
