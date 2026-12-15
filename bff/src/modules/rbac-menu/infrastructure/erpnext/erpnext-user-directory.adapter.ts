import { Injectable, Logger } from '@nestjs/common';
import {
  ErpUserSummary,
  IErpUserDirectory,
} from '../../domain/repositories/rbac.repositories.interface';
import { ErpNextClientService } from '../../../users/erpnext/erpnext-client.service';
import { CircuitBreaker, retryWithBackoff } from '../resilience/circuit-breaker';

@Injectable()
export class ErpNextUserDirectoryAdapter implements IErpUserDirectory {
  private readonly logger = new Logger(ErpNextUserDirectoryAdapter.name);
  private readonly breaker = new CircuitBreaker(5, 60000);

  constructor(private readonly erpNextClient: ErpNextClientService) {}

  async listUsers(): Promise<ErpUserSummary[]> {
    try {
      const response = await this.breaker.execute(() =>
        retryWithBackoff(
          () =>
            this.erpNextClient.get('User', {
              fields: ['name', 'email', 'full_name', 'enabled'],
              limit_page_length: 200,
            }),
          2,
          300,
        ),
      );

      const raw = Array.isArray(response?.data) ? response.data : [];
      return raw
        .filter((u: any) => (u.name || u.email) && u.name !== 'Guest')
        .map((u: any) => ({
          email: u.name || u.email,
          fullName: u.full_name || u.name || u.email,
          enabled: u.enabled !== 0,
        }));
    } catch (error) {
      this.logger.warn(
        `ERPNext User Directory fallback activo (${(error as Error).message})`,
      );
      return [];
    }
  }
}
