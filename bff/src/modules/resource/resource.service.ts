import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { EmailService } from '../email/email.service';

/**
 * ResourceService - Servicio genérico para operaciones CRUD en ERPNext
 * 
 * Maneja operaciones estándar para cualquier doctype de ERPNext:
 * - Listar (GET)
 * - Obtener por ID (GET /{id})
 * - Crear (POST)
 * - Actualizar (PUT /{id})
 * - Submit (PUT /{id} con docstatus: 1)
 * - Cancel (PUT /{id} con docstatus: 2)
 * - Eliminar (DELETE /{id})
 */
@Injectable()
export class ResourceService {
  private readonly logger = new Logger(ResourceService.name);

  constructor(
    private readonly erpNextClient: ErpNextClientService,
    private readonly emailService: EmailService
  ) {}

  /**
   * Listar documentos de un doctype con paginación y total
   */
  async list(doctype: string, params?: any): Promise<any> {
    try {
      this.logger.log(`Listing ${doctype} with params: ${JSON.stringify(params)}`);
      
      // Preparar params para listado: combinar order_by + order en un solo param (ERPNext format)
      const listParams = { ...params };
      if (listParams.order_by && listParams.order) {
        listParams.order_by = `${listParams.order_by} ${listParams.order}`;
        delete listParams.order;
      }
      
      // Preparar filtros para count: solo filtros de negocio (sin paginación/ordering)
      const countFilters: any = {};
      const excludeKeys = ['limit_start', 'limit_page_length', 'page', 'page_size', 'order_by', 'order', 'fields'];
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          if (!excludeKeys.includes(key) && value !== undefined && value !== null) {
            countFilters[key] = value;
          }
        }
      }
      
      // Ejecutar listado + count en paralelo
      const [listResult, total] = await Promise.all([
        this.erpNextClient.get(doctype, undefined, listParams),
        this.erpNextClient.count(doctype, countFilters),
      ]);
      const data = Array.isArray(listResult) ? listResult : (listResult?.data || []);
      
      this.logger.log(`List ${doctype}: ${data.length} records, total: ${total}`);
      return { data, total };
    } catch (error) {
      this.logger.error(`Error listing ${doctype}: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Obtener documento por ID
   */
  async get(doctype: string, id: string): Promise<any> {
    try {
      this.logger.log(`Getting ${doctype} with id: ${id}`);
      const result = await this.erpNextClient.get(doctype, id);
      
      if (!result || (Array.isArray(result) && result.length === 0)) {
        throw new NotFoundException(`${doctype} with id ${id} not found`);
      }
      
      return result;
    } catch (error) {
      this.logger.error(`Error getting ${doctype}/${id}: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * Crear nuevo documento
   */
  async create(doctype: string, data: any): Promise<any> {
    try {
      this.logger.log(`Creating ${doctype} with data: ${JSON.stringify(data)}`);
      
      // Filtrar campos no estándar de ERPNext (usados para guided flow en frontend)
      const excludeFields = ['_source_id', '_source_type', 'supplier_name'];
      const filteredData: any = {};
      for (const [key, value] of Object.entries(data)) {
        if (!excludeFields.includes(key)) {
          filteredData[key] = value;
        }
      }
      
      this.logger.log(`Filtered data for ERPNext: ${JSON.stringify(filteredData)}`);
      const result = await this.erpNextClient.insert(doctype, filteredData);
      
      return result;
    } catch (error: any) {
      this.logger.error(`Error creating ${doctype}: ${(error as Error).message}`);
      
      // Extraer mensaje de error específico de ERPNext si está disponible
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al crear documento en ERPNext';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Actualizar documento existente
   */
  async update(doctype: string, id: string, data: any): Promise<any> {
    try {
      this.logger.log(`Updating ${doctype}/${id} with data: ${JSON.stringify(data)}`);
      return await this.erpNextClient.update(doctype, id, data);
    } catch (error: any) {
      this.logger.error(`Error updating ${doctype}/${id}: ${(error as Error).message}`);
      
      // Extraer mensaje de error específico de ERPNext si está disponible
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al actualizar documento en ERPNext';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Submit documento (docstatus: 1)
   */
  async submit(doctype: string, id: string): Promise<any> {
    try {
      this.logger.log(`Submitting ${doctype}/${id}`);
      const result = await this.erpNextClient.update(doctype, id, { docstatus: 1 });
      const updatedDoc = result?.data || result;

      // Disparar email si es Purchase Order
      if (doctype === 'Purchase Order') {
        // Obtener el documento completo para tener todos los campos (contact_email, items, etc)
        const fullDoc = await this.get(doctype, id);
        const docData = fullDoc?.data || fullDoc;
        
        if (docData && docData.contact_email) {
          this.handlePurchaseOrderEmail(docData, 'Enviada');
        }
      }

      return result;
    } catch (error: any) {
      this.logger.error(`Error submitting ${doctype}/${id}: ${(error as Error).message}`);
      
      // Extraer mensaje de error específico de ERPNext si está disponible
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al enviar documento en ERPNext';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Cancel documento (docstatus: 2)
   */
  async cancel(doctype: string, id: string): Promise<any> {
    try {
      this.logger.log(`Cancelling ${doctype}/${id}`);
      return await this.erpNextClient.update(doctype, id, { docstatus: 2 });
    } catch (error: any) {
      this.logger.error(`Error cancelling ${doctype}/${id}: ${(error as Error).message}`);
      
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al cancelar documento en ERPNext';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Eliminar documento (solo borradores)
   */
  async delete(doctype: string, id: string): Promise<any> {
    try {
      this.logger.log(`Deleting ${doctype}/${id}`);
      return await this.erpNextClient.delete(doctype, id);
    } catch (error: any) {
      this.logger.error(`Error deleting ${doctype}/${id}: ${(error as Error).message}`);
      
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al eliminar documento en ERPNext';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Helper privado para manejar el envío de emails de Purchase Order
   */
  private async handlePurchaseOrderEmail(doc: any, statusLabel: string) {
    try {
      const email = doc.contact_email;
      const orderId = doc.name;
      const supplier = doc.supplier_name || doc.supplier;
      const itemsCount = (doc.items || []).length;
      const totalAmount = doc.grand_total || 0;
      
      // Extraer ítems detallados para la plantilla
      const items = (doc.items || []).map((item: any) => ({
        item_code: item.item_code,
        item_name: item.item_name,
        qty: item.qty,
        uom: item.uom,
        rate: item.rate,
      }));

      // Extraer dirección (preferir shipping_address_display si existe)
      const shippingAddress = doc.shipping_address_display || doc.address_display || doc.shipping_address || '';

      this.logger.log(`Enviando notificación DETALLADA de Purchase Order ${orderId} a ${email}`);
      
      await this.emailService.sendOrderNotification(email, {
        orderId,
        customerName: supplier,
        status: statusLabel,
        itemsCount,
        totalAmount,
        items,
        shippingAddress,
        deliveryDate: doc.schedule_date,
      });
    } catch (error) {
      this.logger.error(`Fallo al enviar notificación de Purchase Order: ${error.message}`);
      // No lanzamos error para no bloquear la operación de ERPNext si falla el email
    }
  }
}
