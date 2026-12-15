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
import { VentasService } from '../services/ventas.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('ventas')
@Controller('ventas')
export class VentasController {
  constructor(private readonly ventasService: VentasService) {}

  // ==================== PROCESO 4: VENTAS Y FACTURACIÓN ====================

  // Customer (Clientes)
  @Get('customers')
  @ApiOperation({ summary: 'Get all Customers' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Customers retrieved successfully' })
  async getCustomers(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getCustomers(sid);
  }

  @Get('customers/:name')
  @ApiOperation({ summary: 'Get Customer by name' })
  @ApiParam({ name: 'name', description: 'Customer name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Customer retrieved successfully' })
  async getCustomer(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getCustomer(name, sid);
  }

  // Batch (Stock en Módulo)
  @Get('batches')
  @ApiOperation({ summary: 'Get all Batches (stock in module)' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Batches retrieved successfully' })
  async getBatches(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getBatches(sid);
  }

  @Get('batches/:name')
  @ApiOperation({ summary: 'Get Batch by name' })
  @ApiParam({ name: 'name', description: 'Batch name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Batch retrieved successfully' })
  async getBatch(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getBatch(name, sid);
  }

  // POS Profile
  @Get('pos-profiles')
  @ApiOperation({ summary: 'Get all POS Profiles' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'POS Profiles retrieved successfully' })
  async getPOSProfiles(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPOSProfiles(sid);
  }

  // Mode of Payment
  @Get('payment-modes')
  @ApiOperation({ summary: 'Get all Payment Modes' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Payment Modes retrieved successfully' })
  async getPaymentModes(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPaymentModes(sid);
  }

  @Get('warehouses')
  @ApiOperation({ summary: 'Get active operational warehouses for sales' })
  async getWarehouses(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getWarehouses(sid);
  }

  @Get('item-stock')
  @ApiOperation({ summary: 'Get real-time Bin stock availability for an item' })
  async getItemStock(
    @Query('item_code') itemCode: string,
    @Query('warehouse') warehouse?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getItemStockAvailability(itemCode, warehouse, sid);
  }

  // Items (con búsqueda)
  @Get('items')
  @ApiOperation({ summary: 'Get Items with optional search' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Items retrieved successfully' })
  async getItems(
    @Query('search') search?: string,
    @Headers('authorization') authHeader?: string
  ) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getItems(search, sid);
  }

  @Get('items/:name')
  @ApiOperation({ summary: 'Get Item by name' })
  @ApiParam({ name: 'name', description: 'Item name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Item retrieved successfully' })
  async getItem(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getItem(name, sid);
  }

  // POS Invoice (Punto de Venta)
  @Get('pos-invoices')
  @ApiOperation({ summary: 'Get all POS Invoices' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'POS Invoices retrieved successfully' })
  async getPOSInvoices(@Query() query: Record<string, string>, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPOSInvoices(sid, query);
  }

  @Get('pos-invoices/:name')
  @ApiOperation({ summary: 'Get POS Invoice by name' })
  @ApiParam({ name: 'name', description: 'POS Invoice name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'POS Invoice retrieved successfully' })
  async getPOSInvoice(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPOSInvoice(name, sid);
  }

  @Post('pos-invoices')
  @ApiOperation({ summary: 'Create POS Invoice' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 201, description: 'POS Invoice created successfully' })
  async createPOSInvoice(@Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.createPOSInvoice(data, sid);
  }

  @Put('pos-invoices/:name')
  @ApiOperation({ summary: 'Update POS Invoice (confirm/submit)' })
  @ApiParam({ name: 'name', description: 'POS Invoice name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'POS Invoice updated successfully' })
  async updatePOSInvoice(@Param('name') name: string, @Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.updatePOSInvoice(name, data, sid);
  }

  @Put('pos-invoices/:name/cancel')
  @ApiOperation({ summary: 'Cancel submitted POS Invoice (restores stock)' })
  async cancelPOSInvoice(
    @Param('name') name: string,
    @Body() body?: { reason?: string },
    @Headers('authorization') authHeader?: string,
  ) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.cancelPOSInvoice(name, body?.reason, sid);
  }

  @Delete('pos-invoices/:name')
  @ApiOperation({ summary: 'Delete draft POS Invoice' })
  async deletePOSInvoice(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.deletePOSInvoice(name, sid);
  }

  // Sales Invoice (Alternativa a POS Invoice)
  @Get('sales-invoices')
  @ApiOperation({ summary: 'Get all Sales Invoices' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Sales Invoices retrieved successfully' })
  async getSalesInvoices(@Query() query: Record<string, string>, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getSalesInvoices(sid, query);
  }

  @Get('sales-invoices/:name')
  @ApiOperation({ summary: 'Get Sales Invoice by name' })
  @ApiParam({ name: 'name', description: 'Sales Invoice name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Sales Invoice retrieved successfully' })
  async getSalesInvoice(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getSalesInvoice(name, sid);
  }

  @Post('sales-invoices')
  @ApiOperation({ summary: 'Create Sales Invoice' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 201, description: 'Sales Invoice created successfully' })
  async createSalesInvoice(@Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.createSalesInvoice(data, sid);
  }

  @Put('sales-invoices/:name')
  @ApiOperation({ summary: 'Update Sales Invoice (confirm/submit)' })
  @ApiParam({ name: 'name', description: 'Sales Invoice name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Sales Invoice updated successfully' })
  async updateSalesInvoice(@Param('name') name: string, @Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.updateSalesInvoice(name, data, sid);
  }

  // Payment Entry (Pagos)
  @Get('payments')
  @ApiOperation({ summary: 'Get all Payment Entries' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Payment Entries retrieved successfully' })
  async getPaymentEntries(@Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPaymentEntries(sid);
  }

  @Get('payments/:name')
  @ApiOperation({ summary: 'Get Payment Entry by name' })
  @ApiParam({ name: 'name', description: 'Payment Entry name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Payment Entry retrieved successfully' })
  async getPaymentEntry(@Param('name') name: string, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.getPaymentEntry(name, sid);
  }

  @Post('payments')
  @ApiOperation({ summary: 'Create Payment Entry' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 201, description: 'Payment Entry created successfully' })
  async createPaymentEntry(@Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.createPaymentEntry(data, sid);
  }

  @Put('payments/:name')
  @ApiOperation({ summary: 'Update Payment Entry' })
  @ApiParam({ name: 'name', description: 'Payment Entry name' })
  @ApiHeader({ name: 'Authorization', description: 'Bearer token or sid' })
  @ApiResponse({ status: 200, description: 'Payment Entry updated successfully' })
  async updatePaymentEntry(@Param('name') name: string, @Body() data: any, @Headers('authorization') authHeader: string) {
    const sid = this.extractSid(authHeader);
    return this.ventasService.updatePaymentEntry(name, data, sid);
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
