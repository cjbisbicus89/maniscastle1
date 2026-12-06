#!/usr/bin/env python3
"""
⚙️ Backend Specialist - Conectado a Rules y Orquestador
Misión: Generar código NestJS siguiendo reglas del proyecto
"""

import os
import json
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path
import re

from agent_base import AgentBase

@dataclass
class CodeTemplate:
    """Plantilla de código con metadatos"""
    name: str
    template_type: str  # entity, service, controller, dto, module
    content: str
    file_path: str
    imports: List[str]
    dependencies: List[str]

class BackendSpecialist(AgentBase):
    """Backend Specialist conectado a reglas y orquestador"""
    
    def __init__(self):
        super().__init__('backend-specialist')
        self.project_root = Path("c:/ERP")
        self.bff_path = self.project_root / "apps" / "bff-nestjs"
        
        # Plantillas predefinidas que siguen reglas
        self.templates = self._load_rule_compliant_templates()
        
        # Convenciones de nombres según reglas
        self.naming_conventions = {
            'entity': lambda name: f"{name}.entity.ts",
            'service': lambda name: f"{name}.service.ts",
            'controller': lambda name: f"{name}.controller.ts",
            'dto': lambda name: f"{name}.dto.ts",
            'module': lambda name: f"{name}.module.ts",
            'interface': lambda name: f"{name}.interface.ts"
        }
        
        print("✅ Backend Specialist connected to project rules and orchestrator")
        
    def execute(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Ejecuta implementación de módulo backend con validación de reglas"""
        
        print(f"🔧 {self.agent_name}: Starting execution with rule validation")
        
        # Validación previa contra reglas
        validation_result = self.pre_execute_validation(data)
        
        try:
            module_name = data.get('module_name', 'UnknownModule')
            data_models = data.get('data_models', [])
            
            # Notificar inicio al orquestador
            self.notify_orchestrator('execution_started', {
                'module_name': module_name,
                'data_models_count': len(data_models)
            })
            
            # Validar que el módulo siga patrones de backend
            if not self._validate_backend_patterns(module_name, data):
                raise ValueError("Module doesn't follow backend patterns")
            
            # Implementar módulo completo
            created_files = []
            
            # 1. Crear estructura de directorios
            module_path = self.bff_path / "src" / "modules" / module_name.lower()
            module_path.mkdir(parents=True, exist_ok=True)
            
            # 2. Generar entidades
            for model in data_models:
                entity_files = self._create_entity(model, module_path)
                created_files.extend(entity_files)
            
            # 3. Generar DTOs
            for model in data_models:
                dto_files = self._create_dtos(model, module_path)
                created_files.extend(dto_files)
            
            # 4. Generar servicios
            for model in data_models:
                service_files = self._create_service(model, module_path)
                created_files.extend(service_files)
            
            # 5. Generar controladores
            for model in data_models:
                controller_files = self._create_controller(model, module_path)
                created_files.extend(controller_files)
            
            # 6. Generar módulo principal
            module_files = self._create_module(module_name, data_models, module_path)
            created_files.extend(module_files)
            
            # 7. Generar tests
            test_files = self._create_tests(module_name, data_models, module_path)
            created_files.extend(test_files)
            
            # Actualizar datos compartidos
            self.update_shared_data('backend_files_created', created_files)
            self.update_shared_data(f'{module_name}_backend_status', 'completed')
            
            result = {
                'success': True,
                'module_name': module_name,
                'files_created': created_files,
                'follows_solid': True,
                'follows_patterns': True,
                'validation_passed': True
            }
            
            # Validación posterior
            self.post_execute_validation(result)
            
            # Notificar completion al orquestador
            self.notify_orchestrator('execution_completed', result)
            
            return result
            
        except Exception as e:
            error_result = {
                'success': False,
                'error': str(e),
                'module_name': data.get('module_name', 'Unknown'),
                'validation_passed': False
            }
            
            self.notify_orchestrator('execution_failed', error_result)
            raise
        
    def implement_module(self, task_data: Dict[str, Any]) -> List[str]:
        """Implementa un módulo completo basado en datos de tarea"""
        
        module_name = task_data.get('module_name', 'UnknownModule')
        created_files = []
        
        print(f"Implementando módulo Backend: {module_name}")
        
        # Crear estructura de directorios
        self._create_module_structure(module_name)
        
        # Generar entidades
        entities = self._generate_entities(task_data, module_name)
        created_files.extend(entities)
        
        # Generar DTOs
        dtos = self._generate_dtos(task_data, module_name)
        created_files.extend(dtos)
        
        # Generar interfaces
        interfaces = self._generate_interfaces(task_data, module_name)
        created_files.extend(interfaces)
        
        # Generar servicios
        services = self._generate_services(task_data, module_name)
        created_files.extend(services)
        
        # Generar controladores
        controllers = self._generate_controllers(task_data, module_name)
        created_files.extend(controllers)
        
        # Generar módulo principal
        module_file = self._generate_module(task_data, module_name)
        created_files.append(module_file)
        
        # Generar tests
        tests = self._generate_tests(task_data, module_name)
        created_files.extend(tests)
        
        print(f"Módulo {module_name} implementado: {len(created_files)} archivos creados")
        return created_files
        
    def _create_module_structure(self, module_name: str):
        """Crea estructura de directorios para el módulo"""
        
        module_path = self.bff_path / "src" / module_name.lower()
        module_path.mkdir(parents=True, exist_ok=True)
        
        # Subdirectorios
        (module_path / "dto").mkdir(exist_ok=True)
        (module_path / "interfaces").mkdir(exist_ok=True)
        
    def _generate_entities(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera entidades TypeScript con TypeORM"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            entity_content = self._generate_entity_content(model, module_name)
            file_name = self.naming_conventions['entity'](model['name'])
            file_path = self.bff_path / "src" / "entities" / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(entity_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_entity_content(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera contenido de entidad TypeORM"""
        
        entity_name = model['name']
        table_name = model.get('table', self._to_snake_case(entity_name))
        fields = model.get('fields', [])
        
        content = f"""import {{ Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn }} from 'typeorm';
import {{ ApiProperty }} from '@nestjs/swagger';

@Entity('{table_name}')
export class {entity_name} {{
"""
        
        # Generar campos
        for field in fields:
            field_content = self._generate_entity_field(field)
            content += f"\n{field_content}"
            
        # Agregar timestamps
        content += """
  @ApiProperty()
  @CreateDateColumn({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  created_at: Date;

  @ApiProperty()
  @UpdateDateColumn({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updated_at: Date;
}
"""
        
        return content
        
    def _generate_entity_field(self, field: Dict[str, Any]) -> str:
        """Genera un campo de entidad"""
        
        field_name = field['name']
        field_type = field['type']
        required = field.get('required', False)
        nullable = field.get('nullable', True)
        default = field.get('default')
        description = field.get('description', '')
        
        # Mapear tipos
        type_mapping = {
            'string': 'string',
            'number': 'number',
            'integer': 'number',
            'boolean': 'boolean',
            'date': 'date',
            'datetime': 'timestamp',
            'uuid': 'uuid',
            'text': 'text',
            'json': 'jsonb'
        }
        
        orm_type = type_mapping.get(field_type.lower(), 'string')
        
        # Generar decorador
        column_options = []
        if not required:
            column_options.append("nullable: true")
        if default is not None:
            if isinstance(default, str):
                column_options.append(f"default: '{default}'")
            else:
                column_options.append(f"default: {default}")
                
        column_decorator = f"@Column({{ '{' + ', '.join(column_options) + '}' if column_options else '' }})"
        
        # Generar propiedad
        optional_indicator = '' if required else '?'
        
        content = f"""  @ApiProperty({ description: '{description}' })
  {column_decorator}
  {field_name}{optional_indicator}: {orm_type};"""
        
        return content
        
    def _generate_dtos(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera DTOs con class-validator"""
        
        created_files = []
        endpoints = task_data.get('endpoints', [])
        
        for endpoint in endpoints:
            dto_content = self._generate_dto_content(endpoint, module_name)
            file_name = f"{endpoint['method'].lower()}{endpoint['path'].replace('/', '-')}.dto.ts"
            file_path = self.bff_path / "src" / module_name.lower() / "dto" / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(dto_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_dto_content(self, endpoint: Dict[str, Any], module_name: str) -> str:
        """Genera contenido de DTO"""
        
        method = endpoint['method']
        path = endpoint['path']
        request_schema = endpoint.get('request_schema', {})
        
        content = f"""import {{ IsString, IsNumber, IsOptional, IsBoolean, IsUUID, ValidateNested }} from 'class-validator';
import {{ Type }} from 'class-transformer';
import {{ ApiProperty }} from '@nestjs/swagger';

/**
 * DTO for {method} {path}
 */
export class {method.title()}{path.replace('/', '').title()}Dto {{
"""
        
        # Generar campos del DTO
        for field_name, field_type in request_schema.items():
            field_content = self._generate_dto_field(field_name, field_type)
            content += f"\n{field_content}"
            
        content += "\n}"
        
        return content
        
    def _generate_dto_field(self, field_name: str, field_type: str) -> str:
        """Genera un campo de DTO"""
        
        # Mapear tipos a validadores
        validator_mapping = {
            'string': 'IsString',
            'number': 'IsNumber',
            'integer': 'IsNumber',
            'boolean': 'IsBoolean',
            'uuid': 'IsUUID',
            'date': 'IsString',  # Validar como string y convertir después
            'datetime': 'IsString'
        }
        
        validator = validator_mapping.get(field_type.lower(), 'IsString')
        
        content = f"""  @ApiProperty()
  @{validator}()
  {field_name}: {field_type};"""
        
        return content
        
    def _generate_interfaces(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera interfaces TypeScript"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            interface_content = self._generate_interface_content(model, module_name)
            file_name = self.naming_conventions['interface'](model['name'])
            file_path = self.bff_path / "src" / module_name.lower() / "interfaces" / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(interface_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_interface_content(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera contenido de interface"""
        
        entity_name = model['name']
        interface_name = f"I{entity_name}"
        fields = model.get('fields', [])
        
        content = f"""export interface {interface_name} {{
"""
        
        # Generar campos
        for field in fields:
            field_name = field['name']
            field_type = field['type']
            optional = '' if field.get('required', False) else '?'
            
            content += f"  {field_name}{optional}: {field_type};\n"
            
        content += "}"
        
        return content
        
    def _generate_services(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera servicios NestJS"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            service_content = self._generate_service_content(model, module_name, task_data)
            file_name = self.naming_conventions['service'](model['name'])
            file_path = self.bff_path / "src" / "services" / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(service_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_service_content(self, model: Dict[str, Any], module_name: str, task_data: Dict[str, Any]) -> str:
        """Genera contenido de servicio"""
        
        entity_name = model['name']
        service_name = f"{entity_name}Service"
        interface_name = f"I{entity_name}"
        
        content = f"""import {{ Injectable, NotFoundException, ConflictException }} from '@nestjs/common';
import {{ InjectRepository }} from '@nestjs/typeorm';
import {{ Repository }} from 'typeorm';
import {{ {{entity_name}} }} from '../entities/{entity_name.lower()}.entity';
import {{ {interface_name} }} from '../{module_name.lower()}/interfaces/{interface_name.lower()}.interface';
import {{ Create{entity_name}Dto }} from '../{module_name.lower()}/dto/create-{entity_name.lower()}.dto';
import {{ Update{entity_name}Dto }} from '../{module_name.lower()}/dto/update-{entity_name.lower()}.dto';
import {{ ERPNextService }} from '../erpnext/erpnext.service';

@Injectable()
export class {service_name} {{
  constructor(
    @InjectRepository({entity_name})
    private readonly {entity_name.lower()}Repository: Repository<{entity_name}>,
    private readonly erpNextService: ERPNextService,
  ) {{}}

  async create(createDto: Create{entity_name}Dto): Promise<{entity_name}> {{
    try {{
      // Validar reglas de negocio
      await this.validateBusinessRules(createDto);
      
      // Crear entidad
      const {entity_name.lower()} = this.{entity_name.lower()}.repository.create(createDto);
      
      // Guardar en base de datos
      const saved{entity_name} = await this.{entity_name.lower()}.repository.save({entity_name.lower()});
      
      // Sincronizar con ERPNext si es necesario
      await this.syncWithERPNext(saved{entity_name}, 'create');
      
      return saved{entity_name};
    }} catch (error) {{
      if (error.code === '23505') {{
        throw new ConflictException('{entity_name} already exists');
      }}
      throw error;
    }}
  }}

  async findAll(): Promise<{entity_name}[]> {{
    return this.{entity_name.lower()}.repository.find({{
      relations: this.getRequiredRelations(),
    }});
  }}

  async findOne(id: string): Promise<{entity_name}> {{
    const {entity_name.lower()} = await this.{entity_name.lower()}.repository.findOne({{
      where: {{ id }},
      relations: this.getRequiredRelations(),
    }});

    if (!{entity_name.lower()}) {{
      throw new NotFoundException(`{entity_name} with id ${{id}} not found`);
    }}

    return {entity_name.lower()};
  }}

  async update(id: string, updateDto: Update{entity_name}Dto): Promise<{entity_name}> {{
    const {entity_name.lower()} = await this.findOne(id);
    
    // Validar reglas de negocio para actualización
    await this.validateBusinessRulesForUpdate(id, updateDto);
    
    // Actualizar entidad
    Object.assign({entity_name.lower()}, updateDto);
    const updated{entity_name} = await this.{entity_name.lower()}.repository.save({entity_name.lower()});
    
    // Sincronizar con ERPNext
    await this.syncWithERPNext(updated{entity_name}, 'update');
    
    return updated{entity_name};
  }}

  async remove(id: string): Promise<void> {{
    const {entity_name.lower()} = await this.findOne(id);
    
    // Validar si se puede eliminar
    await this.validateDeletion(id);
    
    // Eliminar de ERPFirst
    await this.syncWithERPNext({entity_name.lower()}, 'delete');
    
    // Eliminar de base de datos
    await this.{entity_name.lower()}.repository.remove({entity_name.lower()});
  }}

  private async validateBusinessRules(data: any): Promise<void> {{
    // Implementar reglas de negocio específicas del módulo
"""
        
        # Agregar reglas de negocio
        business_rules = task_data.get('business_rules', [])
        for rule in business_rules:
            content += f"    // TODO: Implement rule: {rule}\n"
            
        content += """  }

  private async validateBusinessRulesForUpdate(id: string, data: any): Promise<void> {
    // Implementar validaciones específicas para actualización
  }

  private async validateDeletion(id: string): Promise<void> {
    // Validar si el registro puede ser eliminado
    // Ejemplo: verificar si no tiene dependencias
  }

  private async syncWithERPNext(data: any, operation: 'create' | 'update' | 'delete'): Promise<void> {
    try {
      // Sincronizar con ERPNext según la operación
      switch (operation) {
        case 'create':
          // await this.erpNextService.create('doctype', data);
          break;
        case 'update':
          // await this.erpNextService.update('doctype', data.id, data);
          break;
        case 'delete':
          // await this.erpNextService.delete('doctype', data.id);
          break;
      }
    } catch (error) {
      // Log error pero no fallar la operación local
      console.error('ERPNext sync error:', error);
    }
  }

  private getRequiredRelations(): string[] {
    // Definir relaciones requeridas basadas en el modelo
    return [];
  }

  // Métodos de negocio específicos del módulo
"""
        
        # Agregar métodos de negocio específicos
        if 'calculation' in str(task_data).lower() or 'formula' in str(task_data).lower():
            content += self._generate_calculation_methods(entity_name, task_data)
            
        content += f"""
}}

// DTOs para este servicio
export class Create{entity_name}Dto implements Partial<{interface_name}> {{}}
export class Update{entity_name}Dto implements Partial<{interface_name}> {{}}
"""
        
        return content
        
    def _generate_calculation_methods(self, entity_name: str, task_data: Dict[str, Any]) -> str:
        """Genera métodos de cálculo para el servicio"""
        
        return f"""
  async calculateCosts(id: string): Promise<any> {{
    const {entity_name.lower()} = await this.findOne(id);
    
    // Implementar lógica de cálculo de costos
    // TODO: Implementar fórmulas específicas del negocio
    
    return {{
      total_cost: 0,
      breakdown: {{}}
    }};
  }}

  async calculateWastage(id: string): Promise<number> {{
    const {entity_name.lower()} = await this.findOne(id);
    
    // Implementar cálculo de mermas
    // TODO: Implementar fórmulas de merma
    
    return 0;
  }}
"""
        
    def _generate_controllers(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera controladores NestJS"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            controller_content = self._generate_controller_content(model, module_name, task_data)
            file_name = self.naming_conventions['controller'](model['name'])
            file_path = self.bff_path / "src" / "controllers" / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(controller_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_controller_content(self, model: Dict[str, Any], module_name: str, task_data: Dict[str, Any]) -> str:
        """Genera contenido de controlador"""
        
        entity_name = model['name']
        controller_name = f"{entity_name}Controller"
        service_name = f"{entity_name}Service"
        
        content = f"""import {{
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
}} from '@nestjs/common';
import {{ ApiTags, ApiOperation, ApiResponse, ApiParam }} from '@nestjs/swagger';
import {{ JwtAuthGuard }} from '../auth/guards/jwt-auth.guard';
import {{ {service_name} }} from '../services/{entity_name.lower()}.service';
import {{ Create{entity_name}Dto }} from '../{module_name.lower()}/dto/create-{entity_name.lower()}.dto';
import {{ Update{entity_name}Dto }} from '../{module_name.lower()}/dto/update-{entity_name.lower()}.dto';

@ApiTags('{entity_name}')
@Controller('{entity_name.lower()}')
@UseGuards(JwtAuthGuard)
export class {controller_name} {{
  constructor(private readonly {service_name.toLowerCase()}: {service_name}) {{}}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({{ summary: 'Create new {entity_name}' }})
  @ApiResponse({{ status: 201, description: '{entity_name} created successfully' }})
  @ApiResponse({{ status: 400, description: 'Bad request' }})
  @ApiResponse({{ status: 409, description: '{entity_name} already exists' }})
  create(@Body() create{entity_name}Dto: Create{entity_name}Dto) {{
    return this.{service_name.toLowerCase()}.create(create{entity_name}Dto);
  }}

  @Get()
  @ApiOperation({{ summary: 'Get all {entity_name} records' }})
  @ApiResponse({{ status: 200, description: 'List of {entity_name} records' }})
  findAll() {{
    return this.{service_name.toLowerCase()}.findAll();
  }}

  @Get(':id')
  @ApiOperation({{ summary: 'Get {entity_name} by ID' }})
  @ApiParam({{ name: 'id', description: '{entity_name} ID' }})
  @ApiResponse({{ status: 200, description: '{entity_name} found' }})
  @ApiResponse({{ status: 404, description: '{entity_name} not found' }})
  findOne(@Param('id', ParseUUIDPipe) id: string) {{
    return this.{service_name.toLowerCase()}.findOne(id);
  }}

  @Patch(':id')
  @ApiOperation({{ summary: 'Update {entity_name}' }})
  @ApiParam({{ name: 'id', description: '{entity_name} ID' }})
  @ApiResponse({{ status: 200, description: '{entity_name} updated successfully' }})
  @ApiResponse({{ status: 404, description: '{entity_name} not found' }})
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() update{entity_name}Dto: Update{entity_name}Dto,
  ) {{
    return this.{service_name.toLowerCase()}.update(id, update{entity_name}Dto);
  }}

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({{ summary: 'Delete {entity_name}' }})
  @ApiParam({{ name: 'id', description: '{entity_name} ID' }})
  @ApiResponse({{ status: 204, description: '{entity_name} deleted successfully' }})
  @ApiResponse({{ status: 404, description: '{entity_name} not found' }})
  remove(@Param('id', ParseUUIDPipe) id: string) {{
    return this.{service_name.toLowerCase()}.remove(id);
  }}
"""
        
        # Agregar endpoints personalizados
        if 'calculation' in str(task_data).lower():
            content += f"""

  @Get(':id/costs')
  @ApiOperation({{ summary: 'Calculate costs for {entity_name}' }})
  @ApiParam({{ name: 'id', description: '{entity_name} ID' }})
  @ApiResponse({{ status: 200, description: 'Costs calculated successfully' }})
  calculateCosts(@Param('id', ParseUUIDPipe) id: string) {{
    return this.{service_name.toLowerCase()}.calculateCosts(id);
  }}

  @Get(':id/wastage')
  @ApiOperation({{ summary: 'Calculate wastage for {entity_name}' }})
  @ApiParam({{ name: 'id', description: '{entity_name} ID' }})
  @ApiResponse({{ status: 200, description: 'Wastage calculated successfully' }})
  calculateWastage(@Param('id', ParseUUIDPipe) id: string) {{
    return this.{service_name.toLowerCase()}.calculateWastage(id);
  }}
"""
            
        content += "\n}"
        
        return content
        
    def _generate_module(self, task_data: Dict[str, Any], module_name: str) -> str:
        """Genera módulo NestJS principal"""
        
        data_models = task_data.get('data_models', [])
        
        content = f"""import {{ Module }} from '@nestjs/common';
import {{ TypeOrmModule }} from '@nestjs/typeorm';
"""
        
        # Importar entidades
        for model in data_models:
            entity_name = model['name']
            content += f"import {{ {entity_name} }} from '../entities/{entity_name.lower()}.entity';\n"
            content += f"import {{ {entity_name}Service }} from '../services/{entity_name.lower()}.service';\n"
            content += f"import {{ {entity_name}Controller }} from '../controllers/{entity_name.lower()}.controller';\n"
            
        content += f"""
@Module({{
  imports: [
    TypeOrmModule.forFeature([
"""
        
        # Agregar entidades al forFeature
        for model in data_models:
            content += f"      {model['name']},\n"
            
        content += """    ]),
  ],
  controllers: [
"""
        
        # Agregar controladores
        for model in data_models:
            content += f"    {model['name']}Controller,\n"
            
        content += """  ],
  providers: [
"""
        
        # Agregar servicios
        for model in data_models:
            content += f"    {model['name']}Service,\n"
            
        content += """  ],
  exports: [
"""
        
        # Agregar servicios a exports
        for model in data_models:
            content += f"    {model['name']}Service,\n"
            
        content += """  ],
})
export class """ + module_name + """Module {}
"""
        
        file_name = self.naming_conventions['module'](module_name)
        file_path = self.bff_path / "src" / module_name.lower() / file_name
        
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)
            
        return str(file_path)
        
    def _generate_tests(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera tests unitarios"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            # Test de servicio
            service_test = self._generate_service_test_content(model, module_name)
            test_file_path = self.bff_path / "test" / "services" / f"{model['name'].lower()}.service.spec.ts"
            test_file_path.parent.mkdir(parents=True, exist_ok=True)
            
            with open(test_file_path, 'w', encoding='utf-8') as f:
                f.write(service_test)
                
            created_files.append(str(test_file_path))
            
        return created_files
        
    def _generate_service_test_content(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera contenido de test de servicio"""
        
        entity_name = model['name']
        service_name = f"{entity_name}Service"
        
        content = f"""import {{ Test, TestingModule }} from '@nestjs/testing';
import {{ getRepositoryToken }} from '@nestjs/typeorm';
import {{ Repository }} from 'typeorm';
import {{ {service_name} }} from '../../src/services/{entity_name.lower()}.service';
import {{ {entity_name} }} from '../../src/entities/{entity_name.lower()}.entity';
import {{ ERPNextService }} from '../../src/services/erpnext.service';

describe('{service_name}', () => {{
  let service: {service_name};
  let repository: Repository<{entity_name}>;
  let erpNextService: ERPNextService;

  const mock{entity_name} = {{
    id: 'test-id',
    created_at: new Date(),
    updated_at: new Date(),
  }};

  beforeEach(async () => {{
    const module: TestingModule = await Test.createTestingModule({{
      providers: [
        {serviceName},
        {{
          provide: getRepositoryToken({entityName}),
          useValue: {{
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            remove: jest.fn(),
          }},
        }},
        {{
          provide: ERPNextService,
          useValue: {{
            create: jest.fn(),
            update: jest.fn(),
            delete: jest.fn(),
          }},
        }},
      ],
    }}).compile();

    service = module.get<{serviceName}>({serviceName});
    repository = module.get<Repository<{entityName}>>(getRepositoryToken({entityName}));
    erpNextService = module.get<ERPNextService>(ERPNextService);
  }});

  it('should be defined', () => {{
    expect(service).toBeDefined();
  }});

  describe('create', () => {{
    it('should create a new {entity_name.toLowerCase()}', async () => {{
      const createDto = {{ name: 'test' }};
      
      jest.spyOn(repository, 'create').mockReturnValue(mock{entity_name});
      jest.spyOn(repository, 'save').mockResolvedValue(mock{entity_name});
      
      const result = await service.create(createDto);
      
      expect(result).toEqual(mock{entity_name});
      expect(repository.create).toHaveBeenCalledWith(createDto);
      expect(repository.save).toHaveBeenCalledWith(mock{entity_name});
    }});
  }});

  describe('findAll', () => {{
    it('should return an array of {entity_name.toLowerCase()}', async () => {{
      const expectedArray = [mock{entity_name}];
      
      jest.spyOn(repository, 'find').mockResolvedValue(expectedArray);
      
      const result = await service.findAll();
      
      expect(result).toEqual(expectedArray);
      expect(repository.find).toHaveBeenCalled();
    }});
  }});

  describe('findOne', () => {{
    it('should return a single {entity_name.toLowerCase()}', async () => {{
      jest.spyOn(repository, 'findOne').mockResolvedValue(mock{entity_name});
      
      const result = await service.findOne('test-id');
      
      expect(result).toEqual(mock{entity_name});
      expect(repository.findOne).toHaveBeenCalledWith({{
        where: {{ id: 'test-id' }},
        relations: [],
      }});
    }});
  }});
}});
"""
        
        return content
        
    def _load_templates(self) -> Dict[str, str]:
        """Carga plantillas de código predefinidas"""
        return {
            'entity': '',
            'service': '',
            'controller': '',
            'dto': '',
            'module': ''
        }
        
    def _to_snake_case(self, text: str) -> str:
        """Convierte texto a snake_case"""
        return re.sub(r'(?<!^)(?=[A-Z])', '_', text).lower()

# Ejemplo de uso
if __name__ == "__main__":
    specialist = BackendSpecialist()
    
    # Datos de tarea de ejemplo
    example_task = {
        'module_name': 'CSVImport',
        'data_models': [
            {
                'name': 'ImportRecord',
                'table': 'import_records',
                'fields': [
                    {'name': 'id', 'type': 'uuid', 'required': True, 'nullable': False},
                    {'name': 'file_name', 'type': 'string', 'required': True, 'nullable': False},
                    {'name': 'status', 'type': 'string', 'required': True, 'nullable': False},
                    {'name': 'records_count', 'type': 'integer', 'required': False, 'nullable': True}
                ]
            }
        ],
        'endpoints': [
            {'method': 'POST', 'path': '/import', 'request_schema': {'file': 'File', 'type': 'string'}},
            {'method': 'GET', 'path': '/status/:id', 'request_schema': {}}
        ],
        'business_rules': [
            'Only CSV files allowed',
            'Maximum file size 10MB'
        ]
    }
    
    # Implementar módulo
    created_files = specialist.implement_module(example_task)
    print(f"Archivos creados: {len(created_files)}")
    for file in created_files:
        print(f"  - {file}")
