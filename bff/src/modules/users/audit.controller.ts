import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Query,
  Param,
  Body,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuditService } from './services/audit.service';
import {
  AuditDualControlService,
  AuditJsonFilters,
} from './services/audit-dual-control.service';
import {
  SystemAuditService,
  SystemAuditQueryFilters,
} from './services/system-audit.service';
import {
  ActivityLog,
  DocShare,
  ActivityFilters,
  AccessFilters,
  ShareFilters,
} from './interfaces/user-interfaces';
import { AccessLog } from './interfaces/access-log.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface DualControlMutationBody {
  payload?: Record<string, any>;
  note?: string;
  [key: string]: any;
}

@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/audit')
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly auditDualControl: AuditDualControlService,
    private readonly systemAuditService: SystemAuditService,
  ) {}

  private extractActor(req: any): string {
    return String(req?.user?.user || 'Administrator').trim();
  }

  private extractPayloadAndNote(body: DualControlMutationBody): {
    payload: Record<string, any>;
    note?: string;
  } {
    if (body && typeof body.payload === 'object' && body.payload !== null && !Array.isArray(body.payload)) {
      return {
        payload: body.payload,
        note: typeof body.note === 'string' ? body.note : undefined,
      };
    }
    const { note, ...rest } = body || {};
    return {
      payload: rest,
      note: typeof note === 'string' ? note : undefined,
    };
  }

  // ============================================================================
  // REGISTROS DE AUDITORÍA JSONB CON CONTROL DUAL (MAKER -> CHECKER)
  // ============================================================================

  @Get('records')
  @ApiOperation({ summary: 'Listar documentos JSON de auditoría con estado de Control Dual' })
  async getAuditRecords(@Query() filters: AuditJsonFilters, @Request() req: any) {
    const actor = this.extractActor(req);
    const data = await this.auditDualControl.list(filters || {}, actor);
    return {
      success: true,
      data: {
        ...data,
        currentActor: actor,
      },
      total: data.total,
    };
  }

  @Get('records/:id')
  @ApiOperation({ summary: 'Obtener documento JSON de auditoría y trazabilidad Control Dual' })
  async getAuditRecord(@Param('id') id: string, @Request() req: any) {
    const actor = this.extractActor(req);
    const data = await this.auditDualControl.getById(id, actor);
    return { success: true, data };
  }

  @Post('records')
  @ApiOperation({ summary: 'Solicitar creación de documento JSON de auditoría (Maker)' })
  async requestCreateAuditRecord(
    @Body() body: DualControlMutationBody,
    @Request() req: any,
  ) {
    const actor = this.extractActor(req);
    const { payload, note } = this.extractPayloadAndNote(body);
    const data = await this.auditDualControl.requestCreate(payload, actor, note);
    return { success: true, data };
  }

  @Put('records/:id')
  @ApiOperation({ summary: 'Solicitar modificación de documento JSON de auditoría (Maker)' })
  async requestUpdateAuditRecord(
    @Param('id') id: string,
    @Body() body: DualControlMutationBody,
    @Request() req: any,
  ) {
    const actor = this.extractActor(req);
    const { payload, note } = this.extractPayloadAndNote(body);
    const data = await this.auditDualControl.requestUpdate(id, payload, actor, note);
    return { success: true, data };
  }

  @Delete('records/:id')
  @ApiOperation({ summary: 'Solicitar eliminación con Control Dual (Maker)' })
  async requestDeleteAuditRecord(
    @Param('id') id: string,
    @Query('note') queryNote: string | undefined,
    @Body() body: { note?: string } | undefined,
    @Request() req: any,
  ) {
    const actor = this.extractActor(req);
    const note = body?.note || queryNote;
    const data = await this.auditDualControl.requestDelete(id, actor, note);
    return { success: true, data };
  }

  @Post('records/:id/approve')
  @ApiOperation({ summary: 'Aprobar solicitud pendiente (Checker — segundo usuario distinto)' })
  async approveAuditRecord(
    @Param('id') id: string,
    @Body() body: { note?: string } | undefined,
    @Request() req: any,
  ) {
    const checker = this.extractActor(req);
    const data = await this.auditDualControl.approve(id, checker, body?.note);
    return { success: true, data };
  }

  @Post('records/:id/reject')
  @ApiOperation({ summary: 'Rechazar solicitud pendiente con motivo obligatorio (Checker)' })
  async rejectAuditRecord(
    @Param('id') id: string,
    @Body() body: { note?: string } | undefined,
    @Request() req: any,
  ) {
    const checker = this.extractActor(req);
    const data = await this.auditDualControl.reject(id, checker, body?.note);
    return { success: true, data };
  }

  @Post('records/:id/cancel-request')
  @ApiOperation({ summary: 'Cancelar solicitud propia pendiente antes de revisión (Maker)' })
  async cancelAuditRequest(@Param('id') id: string, @Request() req: any) {
    const maker = this.extractActor(req);
    const data = await this.auditDualControl.cancelRequest(id, maker);
    return { success: true, data };
  }

  // ============================================================================
  // HISTORIAL AUTOMÁTICO DE CAMBIOS DEL SISTEMA (ALTO VOLUMEN, ANTERIOR -> NUEVO)
  // ============================================================================

  @Get('changes')
  @ApiOperation({ summary: 'Listar historial automático de cambios con filtros por fecha, módulo y paginación' })
  async getSystemAuditChanges(@Query() filters: SystemAuditQueryFilters) {
    const data = await this.systemAuditService.listEvents(filters || {});
    return {
      success: true,
      data,
      total: data.total,
    };
  }

  @Delete('changes/purge')
  @ApiOperation({ summary: 'Aplicar política de retención y purgar eventos antiguos' })
  async purgeOldSystemAuditChanges(@Query('days') days?: string) {
    const data = await this.systemAuditService.purgeOlderThan(Number(days) || 180);
    return { success: true, data };
  }

  // ============================================================================
  // LOGS DE ERPNEXT (ACTIVIDAD, ACCESOS, DOCUMENTOS COMPARTIDOS)
  // ============================================================================

  @Get('activity')
  @ApiOperation({ summary: 'Get activity logs' })
  @ApiResponse({ status: 200, description: 'Activity logs retrieved successfully' })
  async getActivityLogs(
    @Query() filters?: ActivityFilters,
  ): Promise<{ data: ActivityLog[]; total: number }> {
    return this.auditService.getActivityLogs(filters);
  }

  @Get('access')
  @ApiOperation({ summary: 'Get access logs' })
  @ApiResponse({ status: 200, description: 'Access logs retrieved successfully' })
  async getAccessLogs(
    @Query() filters?: AccessFilters,
  ): Promise<{ data: AccessLog[]; total: number }> {
    return this.auditService.getAccessLogs(filters);
  }

  @Get('shares')
  @ApiOperation({ summary: 'Get shared documents' })
  @ApiResponse({ status: 200, description: 'Shared documents retrieved successfully' })
  async getSharedDocuments(
    @Query() filters?: ShareFilters,
  ): Promise<{ data: DocShare[]; total: number }> {
    return this.auditService.getSharedDocuments(filters);
  }

  @Post('share')
  @ApiOperation({ summary: 'Share document' })
  @ApiResponse({ status: 201, description: 'Document shared successfully' })
  async shareDocument(@Body() shareData: Partial<DocShare>): Promise<DocShare> {
    return this.auditService.shareDocument(shareData);
  }

  @Delete('shares/:id')
  @ApiOperation({ summary: 'Revoke document share' })
  @ApiResponse({ status: 200, description: 'Document share revoked successfully' })
  async revokeShare(@Param('id') id: string): Promise<void> {
    return this.auditService.revokeShare(id);
  }
}
