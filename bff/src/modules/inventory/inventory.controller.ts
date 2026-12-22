import { 
  Controller, 
  Get, 
  Post, 
  Put, 
  Delete,
  Body, 
  Param,
  Headers,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard, Public } from '../auth/guards/jwt-auth.guard';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('inventory')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get overall inventory status' })
  @ApiResponse({ status: 200, description: 'Inventory status retrieved successfully' })
  async getStatus() {
    return this.inventoryService.getInventoryStatus();
  }

  @Post('movement')
  @ApiOperation({ summary: 'Process inventory movement' })
  @ApiResponse({ status: 200, description: 'Movement processed successfully' })
  @ApiResponse({ status: 400, description: 'Invalid movement data' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async processMovement(@Body() movement: any) {
    return this.inventoryService.processMovement(movement);
  }

  @Get('movements/:productId')
  @ApiOperation({ summary: 'Get movements for a product' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Movements retrieved successfully' })
  async getMovementsByProduct(@Param('productId') productId: string) {
    return this.inventoryService.getMovementsByProduct(productId);
  }

  @Post('merma/:productId')
  @ApiOperation({ summary: 'Calculate merma (waste) for a product' })
  @ApiParam({ name: 'productId', description: 'Product ID' })
  @ApiResponse({ status: 200, description: 'Merma calculated successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async calculateMerma(
    @Param('productId') productId: string,
    @Body() body: { expectedQuantity: number; actualQuantity: number }
  ) {
    return this.inventoryService.calculateMerma(
      productId,
      body.expectedQuantity,
      body.actualQuantity
    );
  }

  // ==================== STOCK EN TIEMPO REAL ====================

  @Get('stock/current')
  @ApiOperation({ summary: 'Stock actual en tiempo real (Bin) por item+bodega' })
  async getCurrentStock(
    @Query() query: { item_code?: string; warehouse?: string; only_positive?: string; limit?: string },
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getCurrentStock(
      {
        item_code: query.item_code,
        warehouse: query.warehouse,
        only_positive: query.only_positive !== 'false',
        limit: query.limit ? parseInt(query.limit) : undefined,
      },
      sid
    );
  }

  @Get('stock/balance')
  @ApiOperation({ summary: 'Balance exacto de un item en una bodega' })
  async getStockBalance(
    @Query('item_code') item_code: string,
    @Query('warehouse') warehouse: string,
    @Query('posting_date') posting_date: string,
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getStockBalance(item_code, warehouse, posting_date, sid);
  }

  @Get('stock/movements')
  @ApiOperation({ summary: 'Historial completo de movimientos (SLE) con traza y descripción' })
  async getMovementHistory(
    @Query() query: {
      item_code?: string; warehouse?: string; batch_no?: string; voucher_no?: string;
      date_from?: string; date_to?: string;
      only_entries?: string; only_exits?: string;
      limit?: string;
    },
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getMovementHistory(
      {
        item_code: query.item_code,
        warehouse: query.warehouse,
        batch_no: query.batch_no,
        voucher_no: query.voucher_no,
        date_from: query.date_from,
        date_to: query.date_to,
        only_entries: query.only_entries === 'true',
        only_exits: query.only_exits === 'true',
        limit: query.limit ? parseInt(query.limit) : undefined,
      },
      sid
    );
  }

  @Get('batches/fefo')
  @ApiOperation({ summary: 'Lotes disponibles ordenados FEFO (más antiguo primero)' })
  async getBatchFefo(
    @Query('item_code') item_code: string,
    @Query('warehouse') warehouse: string,
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getBatchFefo(item_code, warehouse, sid);
  }

  // ==================== PROCESO 3: ORQUESTACIÓN UNIFICADA (STOCK ENTRY) ====================

  @Public()
  @Post('alistamiento')
  @ApiOperation({ summary: 'Paso 1: Crear Alistamiento PT (Stock Entry Borrador)' })
  async createAlistamiento(@Body() data: any) {
    return this.inventoryService.createAlistamiento(data);
  }

  @Put('movimientos/:name/revisar')
  @ApiOperation({ summary: 'Paso 2: Revisión y Firmas' })
  async approveRevision(
    @Param('name') name: string,
    @Body() data: { 
      revisor_name: string, 
      canastilla_no: string,
      canastillas_qty?: number,
      bolsas_qty?: number,
      cajas_qty?: number
    },
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.approveRevision(name, data, sid);
  }

  @Put('movimientos/:name/despachar')
  @ApiOperation({ summary: 'Paso 3: Salida / Despacho Físico (Submit)' })
  async executeDespacho(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.executeDespacho(name, sid);
  }

  @Put('movimientos/:name/recibir')
  @ApiOperation({ summary: 'Paso 4: Recepción en Módulo' })
  async confirmRecepcion(
    @Param('name') name: string,
    @Body() data: { vendedor_name: string },
    @Headers('authorization') authHeader: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.confirmRecepcion(name, data, sid);
  }

  // ==================== STOCK ENTRY (GENÉRICO) ====================

  @Get('stock-entries')
  @ApiOperation({ summary: 'Get all Stock Entries' })
  async getStockEntries(@Query() query: Record<string, string>, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getStockEntries(sid, query);
  }

  @Get('stock-entries/:name')
  @ApiOperation({ summary: 'Get Stock Entry by name' })
  async getStockEntry(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getStockEntry(name, sid);
  }

  @Post('stock-entries')
  @ApiOperation({ summary: 'Create Stock Entry' })
  async createStockEntry(@Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.createStockEntry(data, sid);
  }

  @Put('stock-entries/:name')
  @ApiOperation({ summary: 'Update Stock Entry' })
  async updateStockEntry(@Param('name') name: string, @Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.updateStockEntry(name, data, sid);
  }

  @Delete('stock-entries/:name')
  @ApiOperation({ summary: 'Delete Stock Entry' })
  async deleteStockEntry(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.deleteStockEntry(name, sid);
  }

  // Batches
  @Get('batches')
  @ApiOperation({ summary: 'Get all Batches' })
  async getBatches(@Query() query: Record<string, string>, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getBatches(sid, query);
  }

  @Get('batches/:name')
  @ApiOperation({ summary: 'Get Batch by name' })
  async getBatch(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getBatch(name, sid);
  }

  // ==================== CATÁLOGO DE PRODUCTOS (ERPNEXT ITEM) ====================

  @Get('items/meta')
  @ApiOperation({ summary: 'Get Item Groups, UOMs and Warehouses from ERPNext' })
  async getItemsMeta(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getItemsMeta(sid);
  }

  @Get('items')
  @ApiOperation({ summary: 'List ERPNext Items enriched with live Bin stock' })
  async getItemsCatalog(
    @Query('search') search?: string,
    @Query('item_group') item_group?: string,
    @Query('include_disabled') include_disabled?: string,
    @Query('limit') limit?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getItemsCatalog(
      {
        search,
        item_group,
        include_disabled: include_disabled === 'true',
        limit: limit ? parseInt(limit, 10) : undefined,
      },
      sid,
    );
  }

  @Post('items')
  @ApiOperation({ summary: 'Create a new ERPNext Item with optional opening stock' })
  async createItem(@Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.createItem(data, sid);
  }

  @Put('items/:itemCode')
  @ApiOperation({ summary: 'Update an ERPNext Item' })
  async updateItem(
    @Param('itemCode') itemCode: string,
    @Body() data: any,
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.updateItem(itemCode, data, sid);
  }

  @Post('items/:itemCode/adjust-stock')
  @ApiOperation({ summary: 'Register Material Receipt to add stock to a warehouse' })
  async adjustItemStock(
    @Param('itemCode') itemCode: string,
    @Body() data: any,
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.adjustItemStock(itemCode, data, sid);
  }

  @Post('items/:itemCode/enable-batch')
  @ApiOperation({ summary: 'Enable batch tracking for an item' })
  async enableBatchTracking(@Param('itemCode') itemCode: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.enableBatchTracking(itemCode, sid);
  }

  @Public()
  @Get('modules')
  @ApiOperation({ summary: 'Get list of modules (warehouses) for B2B Portal' })
  async getModules(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getModules(sid);
  }

  @Get('modules-admin')
  @ApiOperation({ summary: 'Admin list of B2B Portal modules (Customers) with PIN status' })
  async getModulesAdmin(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.getModulesAdmin(sid);
  }

  @Post('modules-admin')
  @ApiOperation({ summary: 'Create a new B2B Portal module (Customer) with PIN' })
  async createModuleAdmin(
    @Body() data: { customer_name: string; customer_group?: string; custom_pin: string },
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.createModuleAdmin(data, sid);
  }

  @Put('modules-admin/:name')
  @ApiOperation({ summary: 'Update a B2B Portal module (Customer), status or PIN' })
  async updateModuleAdmin(
    @Param('name') name: string,
    @Body() data: { customer_name?: string; customer_group?: string; custom_pin?: string; disabled?: number | boolean },
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.updateModuleAdmin(name, data, sid);
  }

  @Public()
  @Get('catalog')
  @ApiOperation({ summary: 'Get product catalog with categories for B2B Portal' })
  async getCatalog() {
    return this.inventoryService.getItemsWithCategories();
  }

  @Public()
  @Post('validate-pin')
  @ApiOperation({ summary: 'Validate module PIN for fast B2B access' })
  async validatePin(@Body() data: { moduleName: string, pin: string }) {
    return this.inventoryService.validateModulePin(data.moduleName, data.pin);
  }

  @Post('validate-pin-no-sid')
  @ApiOperation({ summary: 'DEBUG: Validate PIN without sid' })
  @ApiBearerAuth()
  async validatePinNoSid(@Body() data: { moduleName: string, pin: string }) {
    return this.inventoryService.validateModulePinNoSid(data.moduleName, data.pin);
  }

  @Get('debug/customer-by-name')
  @ApiOperation({ summary: 'DEBUG: Search Customer by name' })
  async debugCustomerByName(@Query('name') name: string) {
    return this.inventoryService.debugCustomerByName(name);
  }

  @Get('debug/item-groups')
  @ApiOperation({ summary: 'DEBUG: Get Item Groups' })
  async debugItemGroups() {
    return this.inventoryService.debugItemGroups();
  }

  @Get('debug/items')
  @ApiOperation({ summary: 'DEBUG: Get Items' })
  async debugItems() {
    return this.inventoryService.debugItems();
  }

  @Get('debug/warehouses')
  @ApiOperation({ summary: 'DEBUG: Get Warehouses' })
  async debugWarehouses() {
    return this.inventoryService.debugWarehouses();
  }

  @Get('debug/company')
  @ApiOperation({ summary: 'DEBUG: Get Company' })
  async debugCompany() {
    return this.inventoryService.debugCompany();
  }

  @Get('qr/lookup')
  @ApiOperation({ summary: 'Consultar stock en tiempo real y lote al escanear un código QR' })
  async lookupQrStock(
    @Query() query: { code?: string; item_code?: string; batch_no?: string; warehouse?: string },
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.lookupQrStock(query, sid);
  }

  @Post('qr/movement')
  @ApiOperation({ summary: 'Sumar (+) o restar (-) unidades en un lote y bodega desde lectura QR' })
  async executeQrStockMovement(
    @Body()
    body: {
      itemCode: string;
      warehouse: string;
      batchNo?: string;
      quantity: number;
      operation: 'add' | 'subtract';
      clientLabel?: string;
      reason?: string;
    },
    @Headers('authorization') authHeader: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.inventoryService.executeQrStockMovement(body, sid);
  }

  // Helper method to extract sid from Authorization header
  private extractSid(authHeader: string): string | undefined {
    if (!authHeader) return undefined;
    if (authHeader.startsWith('Bearer ')) {
      return undefined; // JWT token - handled by JWT guard
    }
    if (authHeader.startsWith('sid=')) {
      return authHeader.substring(4);
    }
    return undefined;
  }
}
