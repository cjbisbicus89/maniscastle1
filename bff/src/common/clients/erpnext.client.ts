/**
 * 🔗 ERPNEXT CLIENT - Cliente para integración con ERPNext
 * 
 * FUENTE DE VERDAD para usuarios, items, stock, etc.
 */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import * as http from 'http';
import * as https from 'https';

const ERPNEXT_HOST = 'erp.frutossecos.local';

@Injectable()
export class ERPNextClient {
  private readonly logger = new Logger(ERPNextClient.name);
  private readonly client: AxiosInstance;
  private readonly baseURL: string;

  constructor(private readonly configService: ConfigService) {
    this.baseURL = this.configService.get<string>('ERPNEXT_API_URL') || 'http://localhost:8000';
    this.logger.log(`ERPNext client initialized with ${this.baseURL}`);

    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Content-Type': 'application/json',
        'Host': ERPNEXT_HOST,
      },
      timeout: 10000,
      httpAgent: new http.Agent({ keepAlive: true, maxSockets: 30, keepAliveMsecs: 30000 }),
      httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 30, keepAliveMsecs: 30000 }),
    });
  }

  // 🔐 AUTENTICACIÓN

  async login(email: string, password: string) {
    try {
      const response = await this.client.post(
        '/api/method/login',
        `usr=${encodeURIComponent(email)}&pwd=${encodeURIComponent(password)}`,
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Host': ERPNEXT_HOST,
          },
        },
      );

      // Capturar sid de las cookies
      const cookies = response.headers['set-cookie'];
      let sid: string | null = null;
      if (cookies) {
        const sidCookie = (Array.isArray(cookies) ? cookies : [cookies])
          .find((c: string) => c.startsWith('sid='));
        if (sidCookie) {
          sid = sidCookie.split(';')[0].split('=')[1];
        }
      }

      this.logger.log(`User logged in: ${email}, sid=${sid ? 'obtained' : 'missing'}`);
      return { ...response.data, sid };
    } catch (error) {
      this.logger.error(`Login failed for ${email}: ${error.message}`);
      throw error;
    }
  }

  async logout(sid: string) {
    try {
      const response = await this.client.post('/api/method/logout', null, {
        headers: { 'Cookie': `sid=${sid}` },
      });
      this.logger.log('User logged out');
      return response.data;
    } catch (error) {
      this.logger.error(`Logout failed: ${error.message}`);
      throw error;
    }
  }

  async getLoggedUser(sid: string) {
    try {
      const response = await this.client.get('/api/method/frappe.auth.get_logged_user', {
        headers: { 'Cookie': `sid=${sid}` },
      });
      return response.data.message;
    } catch (error) {
      this.logger.error(`Get logged user failed: ${error.message}`);
      throw error;
    }
  }

  // 👤 USUARIOS

  async getUser(email: string, sid?: string) {
    try {
      const headers: any = {};
      if (sid) headers['Cookie'] = `sid=${sid}`;
      const response = await this.client.get(`/api/resource/User/${email}`, { headers });
      return response.data.data;
    } catch (error) {
      this.logger.error(`Get user failed for ${email}: ${error.message}`);
      throw error;
    }
  }

  async getUserPermissions(email: string) {
    try {
      const response = await this.client.get('/api/method/frappe.core.doctype.user.user.get_user_permissions', {
        params: { user: email },
      });
      return response.data.message;
    } catch (error) {
      this.logger.error(`Get user permissions failed: ${error.message}`);
      throw error;
    }
  }

  // 📦 ITEMS

  async getItems(filters?: any) {
    try {
      const response = await this.client.get('/api/resource/Item', {
        params: { filters: JSON.stringify(filters) },
      });
      return response.data.data;
    } catch (error) {
      this.logger.error(`Get items failed: ${error.message}`);
      throw error;
    }
  }

  async getItem(itemCode: string) {
    try {
      const response = await this.client.get(`/api/resource/Item/${itemCode}`);
      return response.data.data;
    } catch (error) {
      this.logger.error(`Get item failed for ${itemCode}: ${error.message}`);
      throw error;
    }
  }

  // 📊 STOCK

  async getStockBalance(itemCode: string, warehouse?: string) {
    try {
      const response = await this.client.get('/api/method/erpnext.stock.utils.get_stock_balance', {
        params: { item_code: itemCode, warehouse },
      });
      return response.data.message;
    } catch (error) {
      this.logger.error(`Get stock balance failed: ${error.message}`);
      throw error;
    }
  }

  // 🏢 WAREHOUSES

  async getWarehouses(filters?: any) {
    try {
      const response = await this.client.get('/api/resource/Warehouse', {
        params: { filters: JSON.stringify(filters) },
      });
      return response.data.data;
    } catch (error) {
      this.logger.error(`Get warehouses failed: ${error.message}`);
      throw error;
    }
  }

  // 🔧 GENERIC RESOURCE

  /**
   * Serialize params for ERPNext API.
   * Arrays/objects → JSON.stringify, primitives → as-is.
   */
  private buildERPNextParams(paramsObj: any): Record<string, any> | undefined {
    if (!paramsObj) return undefined;
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(paramsObj)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value) || (typeof value === 'object')) {
        result[key] = JSON.stringify(value);
      } else {
        result[key] = value;
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }

  async getResource(doctype: string, name?: string, params?: any, sid?: string) {
    try {
      const url = name
        ? `/api/resource/${doctype}/${encodeURIComponent(name)}`
        : `/api/resource/${doctype}`;
      const headers: any = {};
      if (sid) {
        headers['Cookie'] = `sid=${sid}`;
      }

      // Agregar fields=['*'] para obtener todos los campos por defecto en listados
      let requestParams = this.buildERPNextParams(params);
      if (!name && (!requestParams || !requestParams.fields)) {
        requestParams = requestParams || {};
        requestParams.fields = JSON.stringify(['*']);
      }

      const response = await this.client.get(url, {
        headers,
        params: requestParams,
      });
      // Return response.data so callers can access .data property
      return response.data;
    } catch (error) {
      this.logger.error(`Get resource failed for ${doctype}: ${error.message}`);
      throw error;
    }
  }

  async createResource(doctype: string, data: any, sid?: string) {
    try {
      const headers: any = {};
      if (sid) headers['Cookie'] = `sid=${sid}`;
      const url = `/api/resource/${doctype}`;
      this.logger.log(`Creating resource at ${this.baseURL}${url}`);
      this.logger.log(`Payload: ${JSON.stringify(data)}`);
      const response = await this.client.post(url, data, { headers });
      return response.data.data;
    } catch (error: any) {
      this.logger.error(`Create resource failed for ${doctype}: ${error.message}`);

      // Extraer mensaje real del sistema (incluyendo _server_messages de Frappe)
      let errorMessage = error.message;
      if (error.response?.data) {
        if (error.response.data._server_messages) {
          try {
            const parsed = JSON.parse(error.response.data._server_messages);
            const first = Array.isArray(parsed) && parsed[0] ? JSON.parse(parsed[0]) : null;
            if (first?.message) {
              errorMessage = String(first.message).replace(/<[^>]*>/g, '');
            }
          } catch {
            // fallback
          }
        }
        if (errorMessage === error.message) {
          if (error.response.data.message) {
            errorMessage = error.response.data.message;
          } else if (error.response.data.exception) {
            errorMessage = error.response.data.exception;
          } else if (typeof error.response.data === 'string') {
            errorMessage = error.response.data;
          }
        }
      }

      throw new Error(`Error del sistema (${doctype}): ${errorMessage}`);
    }
  }

  async updateResource(doctype: string, name: string, data: any, sid?: string) {
    try {
      const headers: any = {};
      if (sid) headers['Cookie'] = `sid=${sid}`;
      const response = await this.client.put(
        `/api/resource/${doctype}/${encodeURIComponent(name)}`,
        data,
        { headers },
      );
      return response.data.data;
    } catch (error: any) {
      this.logger.error(`Update resource failed for ${doctype}/${name}: ${error.message}`);
      
      // Extraer mensaje de error específico (incluyendo _server_messages de Frappe)
      let errorMessage = error.message;
      if (error.response?.data) {
        if (error.response.data._server_messages) {
          try {
            const parsed = JSON.parse(error.response.data._server_messages);
            const first = Array.isArray(parsed) && parsed[0] ? JSON.parse(parsed[0]) : null;
            if (first?.message) {
              errorMessage = String(first.message).replace(/<[^>]*>/g, '');
            }
          } catch {
            // fallback
          }
        }
        if (errorMessage === error.message) {
          if (error.response.data.message) {
            errorMessage = error.response.data.message;
          } else if (error.response.data.exception) {
            errorMessage = error.response.data.exception;
          }
        }
      }
      
      throw new Error(`Error del sistema (${doctype}/${name}): ${errorMessage}`);
    }
  }

  async deleteResource(doctype: string, name: string, sid?: string) {
    try {
      const headers: any = {};
      if (sid) headers['Cookie'] = `sid=${sid}`;
      const response = await this.client.delete(
        `/api/resource/${doctype}/${encodeURIComponent(name)}`,
        { headers },
      );
      return response.data;
    } catch (error) {
      this.logger.error(`Delete resource failed for ${doctype}/${name}: ${error.message}`);
      throw error;
    }
  }

  async callMethod(method: string, data?: any, sid?: string) {
    try {
      const headers: any = {};
      if (sid) headers['Cookie'] = `sid=${sid}`;
      const response = await this.client.post(`/api/method/${method}`, data, { headers });
      return response.data;
    } catch (error) {
      this.logger.error(`Call method failed for ${method}: ${error.message}`);
      throw error;
    }
  }
}
