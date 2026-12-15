import { Controller, Post, Body, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { EmailService } from './email.service';

@ApiTags('Email')
@Controller('email')
export class EmailController {
  private readonly logger = new Logger(EmailController.name);

  constructor(private readonly emailService: EmailService) {}

  @Post('test-notification')
  @ApiOperation({ summary: 'Send a test order notification email' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        to: { type: 'string', example: 'test@example.com' },
        customerName: { type: 'string', example: 'Cliente de Prueba' },
        orderId: { type: 'string', example: 'ORD-2026-0001' },
        status: { type: 'string', example: 'Despachado' },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Email sent successfully or mocked if no API key is provided' })
  @HttpCode(HttpStatus.OK)
  async sendTestNotification(
    @Body() body: { to: string; customerName?: string; orderId?: string; status?: string },
  ) {
    this.logger.log(`Received test email request for ${body.to}`);
    
    return this.emailService.sendOrderNotification(body.to, {
      orderId: body.orderId || 'ORD-2026-9999',
      customerName: body.customerName || 'Cliente VIP',
      status: body.status || 'En Proceso',
      itemsCount: body['items']?.length || 5,
      totalAmount: body['totalAmount'] || 250000,
      items: body['items'] || [
        { item_code: 'MP-001', item_name: 'Nueces de la India', qty: 2, uom: 'kg' },
        { item_code: 'MP-005', item_name: 'Almendras Tostadas', qty: 1, uom: 'kg' }
      ],
      shippingAddress: body['shippingAddress'] || 'Calle 123 #45-67, Medellín, Colombia',
    });
  }
}
