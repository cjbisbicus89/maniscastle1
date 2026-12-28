import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { EmailService } from '../email/email.service';

/**
 * ResourceService - Servicio genérico para operaciones CRUD en el sistema
 * 
 * Maneja operaciones estándar para cualquier doctype del sistema:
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
   * Listar documentos de un doctype con paginación, filtros reales en Frappe y búsqueda global
   */
  async list(doctype: string, params?: any): Promise<any> {
    try {
      this.logger.log(`Listing ${doctype} with params: ${JSON.stringify(params)}`);

      const listParams: Record<string, any> = { ...(params || {}) };
      if (listParams.order_by && listParams.order) {
        listParams.order_by = `${listParams.order_by} ${listParams.order}`;
        delete listParams.order;
      }

      // Extraer filtros amigables y convertirlos al formato oficial de Frappe: filters=[[campo, op, val]]
      const searchTerm = String(listParams.search || '').trim();
      delete listParams.search;

      const erpFilters: any[] = [];
      if (listParams.filters) {
        try {
          const parsed =
            typeof listParams.filters === 'string'
              ? JSON.parse(listParams.filters)
              : listParams.filters;
          if (Array.isArray(parsed)) {
            erpFilters.push(...parsed);
          }
        } catch {
          // Mantener si ya venía en otro formato
        }
        delete listParams.filters;
      }

      const directFilterKeys = ['supplier', 'status', 'docstatus', 'company', 'warehouse'];
      for (const key of directFilterKeys) {
        if (listParams[key] !== undefined && listParams[key] !== null && listParams[key] !== '') {
          const val = key === 'docstatus' ? Number(listParams[key]) : listParams[key];
          erpFilters.push([key, '=', val]);
          delete listParams[key];
        }
      }

      if (listParams.transaction_date_from) {
        erpFilters.push(['transaction_date', '>=', listParams.transaction_date_from]);
        delete listParams.transaction_date_from;
      }
      if (listParams.transaction_date_to) {
        erpFilters.push(['transaction_date', '<=', listParams.transaction_date_to]);
        delete listParams.transaction_date_to;
      }
      if (listParams.posting_date_from) {
        erpFilters.push(['posting_date', '>=', listParams.posting_date_from]);
        delete listParams.posting_date_from;
      }
      if (listParams.posting_date_to) {
        erpFilters.push(['posting_date', '<=', listParams.posting_date_to]);
        delete listParams.posting_date_to;
      }

      if (erpFilters.length > 0) {
        listParams.filters = erpFilters;
      }

      // Búsqueda global real en Frappe vía or_filters (sin depender de get_count que no soporta or_filters)
      if (searchTerm) {
        const likeVal = `%${searchTerm}%`;
        const orFilters: any[] = [['name', 'like', likeVal]];
        if (doctype === 'Purchase Order' || doctype === 'Purchase Receipt') {
          orFilters.push(['supplier', 'like', likeVal], ['supplier_name', 'like', likeVal]);
        } else if (doctype === 'Supplier') {
          orFilters.push(['supplier_name', 'like', likeVal]);
        } else if (doctype === 'Sales Invoice' || doctype === 'POS Invoice') {
          orFilters.push(['customer', 'like', likeVal], ['customer_name', 'like', likeVal]);
        }

        const limitStart = Math.max(0, Number(listParams.limit_start) || 0);
        const limitLen = Math.max(1, Number(listParams.limit_page_length) || 20);
        const searchParams = {
          ...listParams,
          or_filters: orFilters,
          limit_start: 0,
          limit_page_length: 200,
        };

        const searchResult = await this.erpNextClient.get(doctype, undefined, searchParams);
        const allMatched = Array.isArray(searchResult) ? searchResult : searchResult?.data || [];
        const sliced = allMatched.slice(limitStart, limitStart + limitLen);
        this.logger.log(
          `Search ${doctype} "${searchTerm}": ${sliced.length} returned of ${allMatched.length} matched`,
        );
        return { data: sliced, total: allMatched.length };
      }

      // Sin búsqueda de texto: listado paginado nativo + conteo exacto en paralelo
      const countFilters = erpFilters.length > 0 ? erpFilters : {};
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
      
      // Filtrar campos no estándar del sistema (usados para guided flow en frontend)
      // Nota: para doctype 'Supplier', supplier_name SÍ es campo obligatorio en el sistema
      const excludeFields =
        doctype === 'Supplier'
          ? ['_source_id', '_source_type']
          : ['_source_id', '_source_type', 'supplier_name'];
      const filteredData: any = {};
      for (const [key, value] of Object.entries(data)) {
        if (!excludeFields.includes(key)) {
          filteredData[key] = value;
        }
      }
      
      this.logger.log(`Filtered data for ERPNext: ${JSON.stringify(filteredData)}`);

      // Validación y saneo específico para Purchase Order (evita 404 DoesNotExistError en campos Link vacíos o texto libre)
      let payloadToInsert =
        doctype === 'Purchase Order'
          ? await this.sanitizePurchaseOrderPayload(filteredData)
          : filteredData;

      // Garantizar que cada ítem en una Purchase Receipt tenga Lote asignado (MP- para máquina o INV- directo)
      if (doctype === 'Purchase Receipt' && Array.isArray(payloadToInsert?.items)) {
        payloadToInsert = {
          ...payloadToInsert,
          items: await this.ensureBatchesForPurchaseReceiptItems(payloadToInsert.items),
        };
      }

      const result = await this.erpNextClient.insert(doctype, payloadToInsert);

      // Conexión automática de Compras: al crear una Orden de Compra, se confirma (docstatus=1)
      // y se crea automáticamente su Recepción de Mercancía vinculada en estado Iniciada (docstatus=0).
      if (doctype === 'Purchase Order') {
        const createdPo = result?.data || result;
        const poName = createdPo?.name;
        if (poName) {
          const autoReceipt = await this.autoStartReceiptForPurchaseOrder(poName);
          if (autoReceipt) {
            if (result?.data && typeof result.data === 'object') {
              result.data._auto_receipt = autoReceipt;
              result.data.docstatus = 1;
            } else if (result && typeof result === 'object') {
              result._auto_receipt = autoReceipt;
              result.docstatus = 1;
            }
          }
        }
      }

      return result;
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error(`Error creating ${doctype}: ${(error as Error).message}`);
      
      // Extraer mensaje de error específico del sistema si está disponible
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al crear documento en el sistema';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Sanea y valida el payload de Purchase Order antes de enviarlo a Frappe/ERPNext
   */
  private async sanitizePurchaseOrderPayload(raw: Record<string, any>): Promise<Record<string, any>> {
    const supplier = String(raw.supplier || '').trim();
    if (!supplier) {
      throw new BadRequestException('Debes seleccionar un proveedor para crear la Orden de Compra.');
    }

    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const validItems = rawItems.filter(
      (item: any) => item && String(item.item_code || '').trim().length > 0 && Number(item.qty) > 0,
    );
    if (validItems.length === 0) {
      throw new BadRequestException(
        'Debes agregar al menos un producto (ítem) con cantidad mayor a 0 en la Orden de Compra.',
      );
    }

    const scheduleDate =
      String(raw.schedule_date || '').trim() ||
      String(raw.transaction_date || '').trim() ||
      new Date().toISOString().slice(0, 10);

    // Resolver empresa válida en el sistema si no se envió o no coincide
    let company = String(raw.company || '').trim();
    if (!company) {
      try {
        const compRes = await this.erpNextClient.get('Company', undefined, {
          fields: ['name'],
          limit_page_length: 1,
        });
        const compList = Array.isArray(compRes?.data) ? compRes.data : [];
        if (compList[0]?.name) company = compList[0].name;
      } catch {
        // continuar sin forzar
      }
    }

    const clean: Record<string, any> = {
      supplier,
      transaction_date: String(raw.transaction_date || '').trim() || new Date().toISOString().slice(0, 10),
      schedule_date: scheduleDate,
      currency: String(raw.currency || 'COP').trim() || 'COP',
    };

    if (company) clean.company = company;
    if (String(raw.contact_email || '').trim()) clean.contact_email = String(raw.contact_email).trim();
    if (String(raw.incoterm || '').trim()) clean.incoterm = String(raw.incoterm).trim();

    // Consolidar direcciones/transporte/notas en campos de texto seguro para evitar 404 por Link inexistente
    const extraNotes: string[] = [];
    if (String(raw.shipping_address_name || '').trim()) {
      clean.shipping_address_display = String(raw.shipping_address_name).trim();
      extraNotes.push(`Dirección de envío: ${String(raw.shipping_address_name).trim()}`);
    }
    if (String(raw.billing_address_name || '').trim()) {
      extraNotes.push(`Dirección de facturación: ${String(raw.billing_address_name).trim()}`);
    }
    if (String(raw.transporter || '').trim()) {
      extraNotes.push(`Transportador: ${String(raw.transporter).trim()}`);
    }
    if (String(raw.transporter_contact_no || '').trim()) {
      extraNotes.push(`Teléfono transportador: ${String(raw.transporter_contact_no).trim()}`);
    }
    if (String(raw.remarks || '').trim()) {
      extraNotes.push(`Observaciones: ${String(raw.remarks).trim()}`);
    }
    if (String(raw.customer_notes || '').trim()) {
      extraNotes.push(`Notas: ${String(raw.customer_notes).trim()}`);
    }

    const baseTerms = String(raw.terms || '').trim();
    if (baseTerms || extraNotes.length > 0) {
      clean.terms = [baseTerms, ...extraNotes].filter(Boolean).join('\n');
    }

    clean.items = validItems.map((item: any) => {
      const qty = Number(item.qty) || 1;
      const rate = Number(item.rate) || 0;
      const mapped: Record<string, any> = {
        item_code: String(item.item_code).trim(),
        qty,
        rate,
        schedule_date: String(item.schedule_date || '').trim() || scheduleDate,
      };
      if (String(item.warehouse || '').trim()) mapped.warehouse = String(item.warehouse).trim();
      if (String(item.description || '').trim()) mapped.description = String(item.description).trim();
      if (Number(item.discount_percentage) > 0) mapped.discount_percentage = Number(item.discount_percentage);
      if (Number(item.discount_amount) > 0) mapped.discount_amount = Number(item.discount_amount);
      if (Number(item.conversion_factor) > 0 && Number(item.conversion_factor) !== 1) {
        mapped.conversion_factor = Number(item.conversion_factor);
      }
      return mapped;
    });

    // Blindaje: asegurar que todos los ítems de la Orden de Compra tengan is_purchase_item = 1 en el sistema
    const uniqueItemCodes: string[] = Array.from(
      new Set(clean.items.map((it: any) => String(it.item_code))),
    );
    for (const itemCode of uniqueItemCodes) {
      try {
        const itemRes = await this.erpNextClient.get('Item', itemCode);
        const itemDoc = itemRes?.data || itemRes;
        if (itemDoc && Number(itemDoc.is_purchase_item) === 0) {
          await this.erpNextClient.update('Item', itemCode, { is_purchase_item: 1 });
          this.logger.log(`[AUTO-ITEM] Habilitado is_purchase_item=1 automáticamente en ${itemCode}`);
        }
      } catch {
        // Continuar sin bloquear
      }
    }

    return clean;
  }

  /**
   * Al crear una Orden de Compra, la envía (docstatus=1) y genera automáticamente
   * su Recepción de Mercancía vinculada en estado Iniciada (docstatus=0) usando
   * el flujo nativo del sistema para mantener trazabilidad completa PO -> PR.
   */
  private async autoStartReceiptForPurchaseOrder(
    poId: string,
  ): Promise<{ name: string; status: string; docstatus: number } | null> {
    try {
      this.logger.log(`[AUTO-RECEIPT] Iniciando recepción automática para Orden de Compra ${poId}`);

      // 1. Enviar la Orden de Compra (docstatus = 1) para habilitar el enlace nativo con Purchase Receipt
      await this.erpNextClient.update('Purchase Order', poId, { docstatus: 1 });

      // Obtener PO completa (con nombres de fila items[].name y rates)
      const poRes = await this.erpNextClient.get('Purchase Order', poId);
      const poDoc = poRes?.data || poRes;

      // Disparar correo automático al proveedor (usando contact_email o buscando el correo del Supplier en el sistema)
      const supplierEmail = await this.handlePurchaseOrderEmail(poDoc, 'Enviada');

      // 2. Generar Purchase Receipt nativa vinculada a la PO
      const makeRes = await this.erpNextClient.call(
        'erpnext.buying.doctype.purchase_order.purchase_order.make_purchase_receipt',
        { source_name: poId },
      );
      const prDraft = makeRes?.data || makeRes?.message || makeRes;
      if (!prDraft || typeof prDraft !== 'object') {
        this.logger.warn(`[AUTO-RECEIPT] ERPNext no devolvió borrador de PR para ${poId}`);
        return null;
      }

      // Arrastrar tipo de orden de compra, observaciones y transportador desde la PO hacia la Recepción Iniciada
      const poRemarks = String(poDoc?.remarks || poDoc?.customer_notes || '').trim();
      const poTypeIsDirecto =
        poRemarks.toUpperCase().includes('[TIPO_OC:DIRECTO]') ||
        poRemarks.toUpperCase().includes('DIRECTO A INVENTARIO');
      const defaultWarehouse = poTypeIsDirecto
        ? 'Bodega PT Principal - MC'
        : 'Bodega MP Principal - MC';
      const defaultDestinoTag = poTypeIsDirecto
        ? '[DESTINO:DIRECTO_INVENTARIO] Producto ya procesado — ingreso directo a inventario'
        : '[DESTINO:PROCESO] Materia prima para transformación / máquina (empaque y sellos)';

      if (poRemarks && !prDraft.remarks) {
        prDraft.remarks = poRemarks;
      }
      if (poDoc?.transporter && !prDraft.transporter_name) {
        prDraft.transporter_name = String(poDoc.transporter);
      }

      // Asegurar bodega válida, tasas exactas y destino (Proceso vs Directo) en todos los ítems
      const poItems: any[] = Array.isArray(poDoc?.items) ? poDoc.items : [];
      const prItems: any[] = Array.isArray(prDraft.items) ? prDraft.items : [];
      prDraft.items = prItems.map((item: any, idx: number) => {
        const matchedPoItem =
          poItems.find((p) => p.name && p.name === item.purchase_order_item) || poItems[idx];
        const qty = Number(item.qty || matchedPoItem?.qty || 1);
        const rate =
          matchedPoItem?.rate !== undefined ? Number(matchedPoItem.rate) : Number(item.rate || 0);
        const baseDesc = String(item.description || matchedPoItem?.description || '').trim();
        const itemDesc = baseDesc.toUpperCase().includes('[DESTINO:')
          ? baseDesc
          : baseDesc
            ? `${baseDesc} | ${defaultDestinoTag}`
            : defaultDestinoTag;
        return {
          ...item,
          qty,
          received_qty: qty,
          rate,
          description: itemDesc,
          warehouse: String(item.warehouse || matchedPoItem?.warehouse || defaultWarehouse).trim(),
          purchase_order: poId,
          purchase_order_item: item.purchase_order_item || matchedPoItem?.name,
        };
      });

      // Garantizar lote automático (MP- / INV-) para cada producto que ingresa
      prDraft.items = await this.ensureBatchesForPurchaseReceiptItems(prDraft.items);

      // Guardar en el sistema en estado Iniciada (Draft, docstatus = 0)
      prDraft.docstatus = 0;
      const savedPrRes = await this.erpNextClient.insert('Purchase Receipt', prDraft);
      const savedPr = savedPrRes?.data || savedPrRes;
      if (!savedPr?.name) {
        this.logger.warn(`[AUTO-RECEIPT] No se obtuvo ID al guardar Purchase Receipt para ${poId}`);
        return null;
      }

      this.logger.log(
        `[AUTO-RECEIPT] Recepción ${savedPr.name} creada automáticamente en estado Iniciada para PO ${poId}`,
      );
      return {
        name: savedPr.name,
        status: 'Iniciada',
        docstatus: 0,
        supplier_email: supplierEmail || undefined,
      } as any;
    } catch (error: any) {
      this.logger.error(
        `[AUTO-RECEIPT] No se pudo crear recepción automática para ${poId}: ${error?.response?.data?.message || error?.message || error}`,
      );
      // No bloquear la creación de la Orden de Compra si falla el paso automático
      return null;
    }
  }

  /**
   * Garantiza que cada producto ingresado en una Recepción de Compra tenga su propio Lote
   * marcado claramente como Transformación/Máquina (MP-) o Directo a Inventario (INV-).
   */
  private async ensureBatchesForPurchaseReceiptItems(items: any[]): Promise<any[]> {
    if (!Array.isArray(items) || items.length === 0) return items;

    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const hh = String(today.getHours()).padStart(2, '0');
    const mm = String(today.getMinutes()).padStart(2, '0');
    const ss = String(today.getSeconds()).padStart(2, '0');
    const mfgDate = `${y}-${m}-${d}`;
    const expDate = new Date(today.getTime() + 180 * 86400000).toISOString().slice(0, 10);

    const enriched: any[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = { ...items[i] };
      const itemCode = String(item.item_code || '').trim();
      if (!itemCode) {
        enriched.push(item);
        continue;
      }

      const whUpper = String(item.warehouse || '').toUpperCase();
      const descUpper = String(item.description || '').toUpperCase();
      const batchUpper = String(item.batch_no || '').toUpperCase();
      const isDirecto =
        descUpper.includes('[DESTINO:DIRECTO_INVENTARIO]') ||
        descUpper.includes('DIRECTO A INVENTARIO') ||
        whUpper.includes('PT PRINCIPAL') ||
        batchUpper.startsWith('INV-');

      const destinoTag = isDirecto
        ? '[DESTINO:DIRECTO_INVENTARIO] Producto ya procesado — ingreso directo a inventario para venta'
        : '[DESTINO:PROCESO] Materia prima para transformación / máquina (empaque y sellos)';

      if (!item.warehouse) {
        item.warehouse = isDirecto ? 'Bodega PT Principal - MC' : 'Bodega MP Principal - MC';
      }

      // Verificar si el ítem tiene has_batch_no habilitado en el sistema (evita error en ítems históricos sin lote)
      let itemHasBatch = true;
      try {
        const itemRes = await this.erpNextClient.get('Item', itemCode);
        const itemDoc = itemRes?.data || itemRes;
        if (itemDoc && Number(itemDoc.has_batch_no) === 0) {
          itemHasBatch = false;
        }
      } catch {
        // Si no se puede consultar, asumimos comportamiento normal
      }

      if (!itemHasBatch) {
        delete item.batch_no;
        enriched.push(item);
        continue;
      }

      let batchNo = String(item.batch_no || '').trim();
      if (!batchNo) {
        try {
          const cleanCode = itemCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'ITEM';
          const prefix = isDirecto ? 'INV' : 'MP';
          const candidateId = `${prefix}-${cleanCode}-${y}${m}${d}-${hh}${mm}${ss}-${i + 1}`;
          const created = await this.erpNextClient.insert('Batch', {
            batch_id: candidateId,
            item: itemCode,
            manufacturing_date: mfgDate,
            expiry_date: expDate,
            description: destinoTag,
          });
          batchNo = created?.data?.name || created?.name || candidateId;
          item.batch_no = batchNo;
          this.logger.log(`[AUTO-BATCH] Lote ${batchNo} (${prefix}) creado para ${itemCode}`);
        } catch (batchErr: any) {
          this.logger.warn(
            `[AUTO-BATCH] No se pudo crear lote automático para ${itemCode}: ${batchErr?.response?.data?.message || batchErr?.message}`,
          );
        }
      } else {
        // Actualizar etiqueta de destino en el lote existente si el usuario cambió el checklist
        try {
          await this.erpNextClient.update('Batch', batchNo, { description: destinoTag });
        } catch {
          // No bloquear si el lote no permite edición
        }
      }

      enriched.push(item);
    }

    return enriched;
  }

  /**
   * Actualizar documento existente
   */
  async update(doctype: string, id: string, data: any): Promise<any> {
    try {
      this.logger.log(`Updating ${doctype}/${id} with data: ${JSON.stringify(data)}`);
      let payload = data;
      if (doctype === 'Purchase Receipt' && Array.isArray(data?.items)) {
        payload = {
          ...data,
          items: await this.ensureBatchesForPurchaseReceiptItems(data.items),
        };
      }
      return await this.erpNextClient.update(doctype, id, payload);
    } catch (error: any) {
      const rawMessage =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Error al actualizar documento en el sistema';

      // en el sistema, si un Batch fue enviado (docstatus = 1), cambiar disabled (Cuarentena),
      // expiry_date o description falla si el campo no tiene allow_on_submit = 1.
      // Aplicamos el Property Setter oficial de Frappe y reintentamos automáticamente.
      if (
        doctype === 'Batch' &&
        /Not allowed to change .* after submission/i.test(String(rawMessage))
      ) {
        try {
          const allowedBatchFields = ['disabled', 'expiry_date', 'description', 'manufacturing_date'];
          const fieldsToAllow = Object.keys(data || {}).filter((k) =>
            allowedBatchFields.includes(k),
          );
          for (const fieldName of fieldsToAllow) {
            try {
              await this.erpNextClient.insert('Property Setter', {
                doctype_or_field: 'DocField',
                doc_type: 'Batch',
                field_name: fieldName,
                property: 'allow_on_submit',
                property_type: 'Check',
                value: '1',
              });
              this.logger.log(
                `[BATCH-QUARANTINE] Property Setter allow_on_submit=1 aplicado a Batch.${fieldName}`,
              );
            } catch {
              // Puede ya existir el Property Setter; continuamos con el reintento
            }
          }
          return await this.erpNextClient.update(doctype, id, data);
        } catch (retryErr: any) {
          this.logger.error(
            `Error reintentando actualización de Batch/${id}: ${(retryErr as Error).message}`,
          );
          throw new BadRequestException(
            retryErr?.response?.data?.message ||
              retryErr?.message ||
              'No se pudo actualizar el estado del lote en el sistema.',
          );
        }
      }

      this.logger.error(`Error updating ${doctype}/${id}: ${(error as Error).message}`);
      throw new BadRequestException(rawMessage);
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
      
      // Extraer mensaje de error específico del sistema si está disponible
      const errorMessage = error?.response?.data?.message || 
                          error?.response?.data?.error || 
                          error?.message || 
                          'Error al enviar documento en el sistema';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Anular documento enviado (docstatus: 2) con validación previa y registro de motivo
   */
  async cancel(doctype: string, id: string, reason?: string): Promise<any> {
    try {
      const cleanReason = reason?.trim() || 'Anulación solicitada desde ERP';
      this.logger.log(`[AUDIT-CANCEL] Iniciando anulación ${doctype}/${id} | Motivo: "${cleanReason}"`);

      // Verificar estado actual en el sistema antes de intentar anular
      const existingRes = await this.erpNextClient.get(doctype, id);
      const doc = existingRes?.data || existingRes;
      if (doc) {
        if (Number(doc.docstatus) === 2) {
          throw new BadRequestException(`El documento ${id} ya se encuentra anulado.`);
        }
        if (Number(doc.docstatus) === 0) {
          throw new BadRequestException(
            `El documento ${id} está en estado Borrador (no ha sido enviado). Para quitar un borrador utiliza la opción Eliminar.`,
          );
        }
      }

      const result = await this.erpNextClient.update(doctype, id, { docstatus: 2 });
      this.logger.log(`[AUDIT-CANCEL] Anulación exitosa ${doctype}/${id} | Motivo: "${cleanReason}"`);
      return {
        ...(result || {}),
        cancelled: true,
        reason: cleanReason,
      };
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      this.logger.error(`Error cancelling ${doctype}/${id}: ${(error as Error).message}`);

      const rawMessage =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Error al anular documento en el sistema';

      const lower = String(rawMessage).toLowerCase();
      if (
        lower.includes('linked') ||
        lower.includes('linkexistserror') ||
        lower.includes('purchase receipt') ||
        lower.includes('purchase invoice') ||
        lower.includes('quality inspection') ||
        lower.includes('stock entry') ||
        lower.includes('cannot cancel')
      ) {
        const linkedLabel =
          doctype === 'Purchase Receipt'
            ? 'Inspecciones de Calidad, Facturas de Compra o movimientos de inventario vinculados'
            : doctype === 'Quality Inspection'
              ? 'Recepciones de Mercancía, Lotes o movimientos vinculados'
              : doctype === 'BOM'
                ? 'Órdenes de Fabricación u otras recetas vinculadas'
                : doctype === 'Work Order'
                  ? 'Salidas de Material, Tarjetas de Trabajo o entradas de fabricación vinculadas'
                  : doctype === 'Job Card'
                    ? 'Órdenes de Fabricación vinculadas'
                    : doctype === 'Stock Entry'
                      ? 'Lotes, Órdenes de Fabricación o registros de inventario vinculados'
                      : doctype === 'POS Invoice' || doctype === 'Sales Invoice'
                        ? 'Pagos (Payment Entry), consolidaciones POS o notas crédito vinculadas'
                        : 'Recepciones o Facturas vinculadas';
        throw new BadRequestException(
          `No se puede anular ${id} porque tiene ${linkedLabel} en el sistema. Primero debes anular los documentos asociados.`,
        );
      }

      throw new BadRequestException(rawMessage);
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
                          'Error al eliminar documento en el sistema';
      
      throw new BadRequestException(errorMessage);
    }
  }

  /**
   * Helper privado para manejar el envío de emails de Purchase Order
   */
  private async handlePurchaseOrderEmail(doc: any, statusLabel: string): Promise<string | null> {
    try {
      let email = String(doc.contact_email || '').trim();
      if (!email && doc.supplier) {
        try {
          const supRes = await this.erpNextClient.get('Supplier', String(doc.supplier));
          const supDoc = supRes?.data || supRes;
          email = String(supDoc?.email_id || '').trim();
          if (!email) {
            const contactList = await this.erpNextClient.get('Contact', undefined, {
              filters: JSON.stringify([
                ['Dynamic Link', 'link_doctype', '=', 'Supplier'],
                ['Dynamic Link', 'link_name', '=', String(doc.supplier)],
              ]),
              fields: JSON.stringify(['name', 'email_id']),
              limit_page_length: 5,
            });
            const contacts = Array.isArray(contactList?.data) ? contactList.data : [];
            const found = contacts.find((c: any) => c?.email_id);
            if (found?.email_id) email = String(found.email_id).trim();
          }
        } catch {
          // continuar si no se puede resolver contacto
        }
      }
      if (!email) {
        this.logger.warn(`Purchase Order ${doc.name} sin correo de proveedor configurado.`);
        return null;
      }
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
      return email;
    } catch (error: any) {
      this.logger.error(`Fallo al enviar notificación de Purchase Order: ${error.message}`);
      return null;
    }
  }
}
