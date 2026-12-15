import { ApiProperty } from '@nestjs/swagger';

/**
 * DTO para la respuesta de preparación de transferencia de materiales
 */
export class MaterialTransferPreparationResponseDto {
  @ApiProperty({ description: 'ID de la Orden de Trabajo origen' })
  work_order: string;

  @ApiProperty({ description: 'Almacén de origen sugerido (MP)' })
  from_warehouse: string;

  @ApiProperty({ description: 'Almacén de destino (WIP)' })
  to_warehouse: string;

  @ApiProperty({ description: 'Compañía' })
  company: string;

  @ApiProperty({ description: 'Items a transferir con sugerencia de lotes FEFO', type: 'array', items: { type: 'object' } })
  items: Array<{
    item_code: string;
    item_name: string;
    qty: number;
    uom: string;
    s_warehouse: string;
    t_warehouse: string;
    batch_no?: string; // Sugerido por FEFO
    available_qty?: number;
  }>;
}

/**
 * DTO para la respuesta de preparación de fabricación final
 */
export class ManufacturePreparationResponseDto {
  @ApiProperty({ description: 'ID de la Orden de Trabajo origen' })
  work_order: string;

  @ApiProperty({ description: 'Número de BOM' })
  bom_no: string;

  @ApiProperty({ description: 'Almacén de destino (PT)' })
  fg_warehouse: string;

  @ApiProperty({ description: 'Cantidad total a completar' })
  fg_completed_qty: number;

  @ApiProperty({ description: 'Compañía' })
  company: string;

  @ApiProperty({ description: 'Lote sugerido para el Producto Terminado' })
  suggested_batch_no: string;

  @ApiProperty({ description: 'Items (PT e insumos consumidos del WIP)', type: 'array', items: { type: 'object' } })
  items: Array<{
    item_code: string;
    item_name: string;
    qty: number;
    uom: string;
    s_warehouse?: string; // Donde está en WIP
    t_warehouse?: string; // Donde va el PT
    batch_no?: string;
    is_finished_item: boolean;
  }>;
}

/**
 * DTO para completar una Job Card
 */
export class CompleteJobCardDto {
  @ApiProperty({ description: 'Fecha y hora de inicio', example: '2026-04-16 08:00' })
  time_started: string;

  @ApiProperty({ description: 'Fecha y hora de fin', example: '2026-04-16 12:00' })
  time_completed: string;

  @ApiProperty({ description: 'Cantidad completada exitosamente' })
  completed_qty: number;

  @ApiProperty({ description: 'Cantidad de merma/scrap' })
  process_loss_qty?: number;

  @ApiProperty({ description: 'Código del empleado/operario' })
  employee?: string;
}
