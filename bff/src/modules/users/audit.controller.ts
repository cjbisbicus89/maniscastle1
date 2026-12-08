import { Controller, Get, Post, Delete, Query, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuditService } from './services/audit.service';
import { ActivityLog, DocShare, ActivityFilters, AccessFilters, ShareFilters } from './interfaces/user-interfaces';
import { AccessLog } from './interfaces/access-log.interface';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('audit')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('activity')
  @ApiOperation({ summary: 'Get activity logs' })
  @ApiResponse({ status: 200, description: 'Activity logs retrieved successfully' })
  async getActivityLogs(@Query() filters?: ActivityFilters): Promise<{ data: ActivityLog[]; total: number }> {
    return this.auditService.getActivityLogs(filters);
  }

  @Get('access')
  @ApiOperation({ summary: 'Get access logs' })
  @ApiResponse({ status: 200, description: 'Access logs retrieved successfully' })
  async getAccessLogs(@Query() filters?: AccessFilters): Promise<{ data: AccessLog[]; total: number }> {
    return this.auditService.getAccessLogs(filters);
  }

  @Get('shares')
  @ApiOperation({ summary: 'Get shared documents' })
  @ApiResponse({ status: 200, description: 'Shared documents retrieved successfully' })
  async getSharedDocuments(@Query() filters?: ShareFilters): Promise<{ data: DocShare[]; total: number }> {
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
