#!/usr/bin/env python3
"""
🎨 Implementer Front → UI/UX Specialist (Agente 8)
Misión: Genera pantallas Next.js para operarios
Responsabilidad crítica: UX intuitiva y alertas visuales
"""

import os
import json
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, asdict
from datetime import datetime
from pathlib import Path
import re

@dataclass
class UIComponent:
    """Componente UI con metadatos"""
    name: str
    component_type: str  # page, form, list, card, modal
    file_path: str
    props: Dict[str, Any]
    hooks: List[str]
    dependencies: List[str]

@dataclass
class UIPage:
    """Página completa con componentes"""
    name: str
    path: str
    title: str
    description: str
    components: List[UIComponent]
    layout: str
    permissions: List[str]

class FrontendSpecialist:
    """Agente especialista en generar componentes React/Next.js"""
    
    def __init__(self, project_root: str = "c:/ERP"):
        self.project_root = Path(project_root)
        self.frontend_path = self.project_root / "apps" / "web-nextjs"
        
        # Plantillas de componentes
        self.component_templates = self._load_component_templates()
        
        # Convenciones de nombres
        self.naming_conventions = {
            'page': lambda name: f"{name}/page.tsx",
            'component': lambda name: f"{name}.tsx",
            'hook': lambda name: f"use{name}.ts",
            'interface': lambda name: f"{name}.ts"
        }
        
        # Librerías UI predefinidas
        self.ui_libraries = {
            'components': ['lucide-react', '@radix-ui/react-dialog', '@radix-ui/react-select'],
            'forms': ['react-hook-form', '@hookform/resolvers', 'zod'],
            'styling': ['tailwindcss', 'clsx', 'tailwind-merge'],
            'utils': ['date-fns', 'clsx']
        }
        
    def implement_module(self, task_data: Dict[str, Any]) -> List[str]:
        """Implementa módulo frontend completo"""
        
        module_name = task_data.get('module_name', 'UnknownModule')
        created_files = []
        
        print(f"Implementando módulo Frontend: {module_name}")
        
        # Crear estructura de directorios
        self._create_module_structure(module_name)
        
        # Generar interfaces TypeScript
        interfaces = self._generate_interfaces(task_data, module_name)
        created_files.extend(interfaces)
        
        # Generar hooks personalizados
        hooks = self._generate_hooks(task_data, module_name)
        created_files.extend(hooks)
        
        # Generar componentes atómicos
        components = self._generate_components(task_data, module_name)
        created_files.extend(components)
        
        # Generar páginas principales
        pages = self._generate_pages(task_data, module_name)
        created_files.extend(pages)
        
        # Generar layouts
        layouts = self._generate_layouts(task_data, module_name)
        created_files.extend(layouts)
        
        # Generar tests
        tests = self._generate_tests(task_data, module_name)
        created_files.extend(tests)
        
        print(f"Módulo {module_name} frontend implementado: {len(created_files)} archivos creados")
        return created_files
        
    def _create_module_structure(self, module_name: str):
        """Crea estructura de directorios del módulo"""
        
        module_path = self.frontend_path / "src" / "components" / module_name.lower()
        module_path.mkdir(parents=True, exist_ok=True)
        
        # Subdirectorios
        (module_path / "forms").mkdir(exist_ok=True)
        (module_path / "lists").mkdir(exist_ok=True)
        (module_path / "cards").mkdir(exist_ok=True)
        (module_path / "modals").mkdir(exist_ok=True)
        
        # Directorio de hooks
        hooks_path = self.frontend_path / "src" / "hooks" / module_name.lower()
        hooks_path.mkdir(parents=True, exist_ok=True)
        
        # Directorio de types
        types_path = self.frontend_path / "src" / "types" / module_name.lower()
        types_path.mkdir(parents=True, exist_ok=True)
        
        # Directorio de páginas
        pages_path = self.frontend_path / "src" / "app" / module_name.lower()
        pages_path.mkdir(parents=True, exist_ok=True)
        
    def _generate_interfaces(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera interfaces TypeScript con Zod"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            interface_content = self._generate_interface_content(model, module_name)
            file_name = self.naming_conventions['interface'](model['name'])
            file_path = self.frontend_path / "src" / "types" / module_name.lower() / file_name
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(interface_content)
                
            created_files.append(str(file_path))
            
        return created_files
        
    def _generate_interface_content(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera contenido de interface con Zod"""
        
        entity_name = model['name']
        interface_name = f"I{entity_name}"
        zod_schema = f"{entity_name}Schema"
        fields = model.get('fields', [])
        
        content = f"""import {{ z }} from 'zod';

/**
 * Zod schema for {entity_name}
 */
export const {zod_schema} = z.object({{
"""
        
        # Generar campos del schema
        for field in fields:
            field_content = self._generate_zod_field(field)
            content += f"  {field_content}\n"
            
        content += """});

/**
 * Type inference from Zod schema
 */
export type {interface_name} = z.infer<typeof {zod_schema}>;

/**
 * Form data type for {entity_name}
 */
export type {entity_name}FormData = Partial<{interface_name}>;

/**
 * API response types
 */
export interface {entity_name}Response {{
  success: boolean;
  data?: {interface_name};
  error?: string;
  message?: string;
}}

export interface {entity_name}ListResponse {{
  success: boolean;
  data: {interface_name}[];
  total: number;
  page: number;
  limit: number;
}}

export interface {entity_name}CreateRequest {{
  {self._generate_request_fields(fields)}
}}

export interface {entity_name}UpdateRequest {{
  id: string;
  data: Partial<{interface_name}>;
}}
"""
        
        return content
        
    def _generate_zod_field(self, field: Dict[str, Any]) -> str:
        """Genera campo Zod"""
        
        field_name = field['name']
        field_type = field['type']
        required = field.get('required', False)
        
        # Mapear tipos a Zod
        type_mapping = {
            'string': 'z.string()',
            'number': 'z.number()',
            'integer': 'z.number().int()',
            'boolean': 'z.boolean()',
            'date': 'z.date()',
            'datetime': 'z.datetime()',
            'uuid': 'z.string().uuid()',
            'text': 'z.string().max(65535)',
            'json': 'z.record(z.any())'
        }
        
        zod_type = type_mapping.get(field_type.lower(), 'z.string()')
        
        # Agregar validaciones adicionales
        if field_type.lower() == 'string' and field_name.lower().endswith('email'):
            zod_type = 'z.string().email()'
            
        # Agregar optional si no es requerido
        if not required:
            zod_type += '.optional()'
            
        return f"{field_name}: {zod_type},"
        
    def _generate_request_fields(self, fields: List[Dict[str, Any]]) -> str:
        """Genera campos para request types"""
        
        request_fields = []
        for field in fields:
            field_name = field['name']
            field_type = field['type']
            
            # Omitir campos autogenerados
            if field_name in ['id', 'created_at', 'updated_at']:
                continue
                
            request_fields.append(f"  {field_name}?: {field_type};")
            
        return '\n'.join(request_fields)
        
    def _generate_hooks(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera hooks personalizados"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            # Hook de CRUD
            crud_hook = self._generate_crud_hook(model, module_name)
            hook_name = self.naming_conventions['hook'](model['name'])
            hook_path = self.frontend_path / "src" / "hooks" / module_name.lower() / hook_name
            
            with open(hook_path, 'w', encoding='utf-8') as f:
                f.write(crud_hook)
                
            created_files.append(str(hook_path))
            
        # Hook de validación
        validation_hook = self._generate_validation_hook(task_data, module_name)
        validation_path = self.frontend_path / "src" / "hooks" / module_name.lower() / "useValidation.ts"
        
        with open(validation_path, 'w', encoding='utf-8') as f:
            f.write(validation_hook)
            
        created_files.append(str(validation_path))
        
        return created_files
        
    def _generate_crud_hook(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera hook de CRUD"""
        
        entity_name = model['name']
        hook_name = f"use{entity_name}"
        interface_name = f"I{entity_name}"
        
        content = f"""import {{ useState, useEffect, useCallback }} from 'react';
import {{ {interface_name}, {entity_name}Response, {entity_name}ListResponse }} from '../../types/{module_name.lower()}/{entity_name.lower()}';

interface Use{entity_name}Return {{
  data: {interface_name}[];
  loading: boolean;
  error: string | null;
  create: (data: Partial<{interface_name}>) => Promise<{interface_name} | null>;
  update: (id: string, data: Partial<{interface_name}>) => Promise<{interface_name} | null>;
  remove: (id: string) => Promise<boolean>;
  refresh: () => Promise<void>;
}}

export const {hook_name} = (): Use{entity_name}Return => {{
  const [data, setData] = useState<{interface_name}[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const fetchData = useCallback(async () => {{
    try {{
      setLoading(true);
      setError(null);
      
      const response = await fetch(`${{API_BASE}}/api/{entity_name.toLowerCase()}`);
      const result: {entity_name}ListResponse = await response.json();
      
      if (result.success) {{
        setData(result.data);
      }} else {{
        setError(result.error || 'Failed to fetch data');
      }}
    }} catch (err) {{
      setError(err instanceof Error ? err.message : 'Unknown error');
    }} finally {{
      setLoading(false);
    }}
  }}, []);

  const create = useCallback(async (formData: Partial<{interface_name}>): Promise<{interface_name} | null> => {{
    try {{
      setLoading(true);
      setError(null);
      
      const response = await fetch(`${{API_BASE}}/api/{entity_name.toLowerCase()}`, {{
        method: 'POST',
        headers: {{
          'Content-Type': 'application/json',
        }},
        body: JSON.stringify(formData),
      }});
      
      const result: {entity_name}Response = await response.json();
      
      if (result.success && result.data) {{
        setData(prev => [...prev, result.data!]);
        return result.data;
      }} else {{
        setError(result.error || 'Failed to create {entity_name.toLowerCase()}');
        return null;
      }}
    }} catch (err) {{
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    }} finally {{
      setLoading(false);
    }}
  }}, []);

  const update = useCallback(async (id: string, formData: Partial<{interface_name}>): Promise<{interface_name} | null> => {{
    try {{
      setLoading(true);
      setError(null);
      
      const response = await fetch(`${{API_BASE}}/api/{entity_name.toLowerCase()}/${{id}}`, {{
        method: 'PATCH',
        headers: {{
          'Content-Type': 'application/json',
        }},
        body: JSON.stringify(formData),
      }});
      
      const result: {entity_name}Response = await response.json();
      
      if (result.success && result.data) {{
        setData(prev => prev.map(item => item.id === id ? result.data! : item));
        return result.data;
      }} else {{
        setError(result.error || 'Failed to update {entity_name.toLowerCase()}');
        return null;
      }}
    }} catch (err) {{
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    }} finally {{
      setLoading(false);
    }}
  }}, []);

  const remove = useCallback(async (id: string): Promise<boolean> => {{
    try {{
      setLoading(true);
      setError(null);
      
      const response = await fetch(`${{API_BASE}}/api/{entity_name.toLowerCase()}/${{id}}`, {{
        method: 'DELETE',
      }});
      
      if (response.ok) {{
        setData(prev => prev.filter(item => item.id !== id));
        return true;
      }} else {{
        setError('Failed to delete {entity_name.toLowerCase()}');
        return false;
      }}
    }} catch (err) {{
      setError(err instanceof Error ? err.message : 'Unknown error');
      return false;
    }} finally {{
      setLoading(false);
    }}
  }}, []);

  useEffect(() => {{
    fetchData();
  }}, [fetchData]);

  return {{
    data,
    loading,
    error,
    create,
    update,
    remove,
    refresh: fetchData,
  }};
}};
"""
        
        return content
        
    def _generate_validation_hook(self, task_data: Dict[str, Any], module_name: str) -> str:
        """Genera hook de validación"""
        
        business_rules = task_data.get('business_rules', [])
        
        content = f"""import {{ useForm }} from 'react-hook-form';
import {{ zodResolver }} from '@hookform/resolvers/zod';
import {{ z }} from 'zod';
import {{ toast }} from 'react-hot-toast';

interface UseValidationReturn<T extends z.ZodSchema> {{
  form: ReturnType<typeof useForm<z.infer<T>>>;
  validateAndSubmit: (onSubmit: (data: z.infer<T>) => Promise<void>) => (e?: React.BaseSyntheticEvent) => Promise<void>;
  isSubmitting: boolean;
}}

export const useValidation = <T extends z.ZodSchema>(
  schema: T,
  defaultValues?: Partial<z.infer<T>>
): UseValidationReturn<T> => {{
  const form = useForm<z.infer<T>>({{
    resolver: zodResolver(schema),
    defaultValues,
    mode: 'onBlur',
  }});

  const validateAndSubmit = async (onSubmit: (data: z.infer<T>) => Promise<void>) => {{
    return async (e?: React.BaseSyntheticEvent) => {{
      e?.preventDefault();
      
      try {{
        const isValid = await form.trigger();
        if (!isValid) {{
          toast.error('Please fix the validation errors');
          return;
        }}
        
        const data = form.getValues();
        await onSubmit(data);
      }} catch (error) {{
        console.error('Validation error:', error);
        toast.error('An error occurred during validation');
      }}
    }};
  }};

  return {{
    form,
    validateAndSubmit,
    isSubmitting: form.formState.isSubmitting,
  }};
}};

// Validaciones específicas del negocio
export const {module_name}Validations = {{
"""
        
        # Agregar reglas de negocio como validaciones
        for rule in business_rules:
            content += f"  // {rule}\n"
            
        content += """};
"""
        
        return content
        
    def _generate_components(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera componentes atómicos"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            # Componente de formulario
            form_component = self._generate_form_component(model, module_name)
            form_path = self.frontend_path / "src" / "components" / module_name.lower() / "forms" / f"{model['name'].lower()}-form.tsx"
            
            with open(form_path, 'w', encoding='utf-8') as f:
                f.write(form_component)
                
            created_files.append(str(form_path))
            
            # Componente de lista
            list_component = self._generate_list_component(model, module_name)
            list_path = self.frontend_path / "src" / "components" / module_name.lower() / "lists" / f"{model['name'].lower()}-list.tsx"
            
            with open(list_path, 'w', encoding='utf-8') as f:
                f.write(list_component)
                
            created_files.append(str(list_path))
            
            # Componente de card
            card_component = self._generate_card_component(model, module_name)
            card_path = self.frontend_path / "src" / "components" / module_name.lower() / "cards" / f"{model['name'].lower()}-card.tsx"
            
            with open(card_path, 'w', encoding='utf-8') as f:
                f.write(card_component)
                
            created_files.append(str(card_path))
            
        return created_files
        
    def _generate_form_component(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera componente de formulario"""
        
        entity_name = model['name']
        interface_name = f"I{entity_name}"
        schema_name = f"{entity_name}Schema"
        fields = model.get('fields', [])
        
        content = f"""'use client';

import {{ useState }} from 'react';
import {{ useForm }} from 'react-hook-form';
import {{ zodResolver }} from '@hookform/resolvers/zod';
import {{ z }} from 'zod';
import {{ Plus, Save, X }} from 'lucide-react';
import {{ toast }} from 'react-hot-toast';
import {{ {interface_name}, {schema_name} }} from '../../../types/{module_name.lower()}/{entity_name.lower()}';
import {{ useValidation }} from '../../../hooks/{module_name.lower()}/useValidation';
import {{ cn }} from '@/lib/utils';

interface {entity_name}FormProps {{
  initialData?: Partial<{interface_name}>;
  onSubmit: (data: {interface_name}) => Promise<void>;
  onCancel?: () => void;
  className?: string;
}}

export const {entity_name}Form: React.FC<{entity_name}FormProps> = ({{
  initialData,
  onSubmit,
  onCancel,
  className,
}}) => {{
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {{ form, validateAndSubmit }} = useValidation({schema_name}, initialData);

  const handleSubmit = async (data: {interface_name}) => {{
    try {{
      setIsSubmitting(true);
      await onSubmit(data);
      toast.success('{entity_name} saved successfully');
      form.reset();
    }} catch (error) {{
      console.error('Submit error:', error);
      toast.error('Failed to save {entity_name.toLowerCase()}');
    }} finally {{
      setIsSubmitting(false);
    }}
  }};

  return (
    <div className={cn('space-y-6', className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">
          {{initialData ? 'Edit' : 'Create'}} {entity_name}
        </h2>
        {{onCancel && (
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}}
      </div>

      <form onSubmit={{validateAndSubmit(handleSubmit)}} className="space-y-4">
"""
        
        # Generar campos del formulario
        for field in fields:
            # Omitir campos autogenerados
            if field['name'] in ['id', 'created_at', 'updated_at']:
                continue
                
            field_component = self._generate_form_field(field)
            content += f"        {field_component}\n"
            
        content += f"""
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={{isSubmitting}}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {{isSubmitting ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Save className="h-4 w-4" />
            )}}
            {{initialData ? 'Update' : 'Create'}} {entity_name}
          </button>
          
          {{onCancel && (
            <button
              type="button"
              onClick={{onCancel}}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          )}}
        </div>
      </form>
    </div>
  );
}};
"""
        
        return content
        
    def _generate_form_field(self, field: Dict[str, Any]) -> str:
        """Genera campo de formulario"""
        
        field_name = field['name']
        field_type = field['type']
        required = field.get('required', False)
        description = field.get('description', '')
        
        # Mapear tipos a inputs
        input_mapping = {
            'string': 'text',
            'number': 'number',
            'integer': 'number',
            'boolean': 'checkbox',
            'date': 'date',
            'datetime': 'datetime-local',
            'text': 'textarea'
        }
        
        input_type = input_mapping.get(field_type.lower(), 'text')
        
        if input_type == 'textarea':
            return f"""        <div>
          <label htmlFor="{field_name}" className="block text-sm font-medium text-gray-700 mb-1">
            {field_name.replace('_', ' ').title()} {{required && <span className="text-red-500">*</span>}}
          </label>
          <textarea
            id="{field_name}"
            {{{{...form.register('{field_name}')}}}}
            rows="3"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="{{description}}"
          />
          {{form.formState.errors.{field_name} && (
            <p className="mt-1 text-sm text-red-600">
              {{form.formState.errors.{field_name}?.message}}
            </p>
          )}}
        </div>"""
        elif input_type == 'checkbox':
            return f"""        <div className="flex items-center">
          <input
            id="{field_name}"
            type="checkbox"
            {{{{...form.register('{field_name}')}}}}
            className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="{field_name}" className="ml-2 text-sm font-medium text-gray-700">
            {field_name.replace('_', ' ').title()}
          </label>
          {{form.formState.errors.{field_name} && (
            <p className="mt-1 text-sm text-red-600">
              {{form.formState.errors.{field_name}?.message}}
            </p>
          )}}
        </div>"""
        else:
            return f"""        <div>
          <label htmlFor="{field_name}" className="block text-sm font-medium text-gray-700 mb-1">
            {field_name.replace('_', ' ').title()} {{required && <span className="text-red-500">*</span>}}
          </label>
          <input
            id="{field_name}"
            type="{input_type}"
            {{{{...form.register('{field_name}')}}}}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="{{description}}"
          />
          {{form.formState.errors.{field_name} && (
            <p className="mt-1 text-sm text-red-600">
              {{form.formState.errors.{field_name}?.message}}
            </p>
          )}}
        </div>"""
        
    def _generate_list_component(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera componente de lista"""
        
        entity_name = model['name']
        interface_name = f"I{entity_name}"
        
        content = f"""'use client';

import {{ useState }} from 'react';
import {{ MoreHorizontal, Edit, Trash2, Plus }} from 'lucide-react';
import {{ toast }} from 'react-hot-toast';
import {{ {interface_name} }} from '../../../types/{module_name.lower()}/{entity_name.lower()}';
import {{ use{entity_name} }} from '../../../hooks/{module_name.lower()}/use{entity_name}';
import {{ {entity_name}Form }} from '../forms/{entity_name.lower()}-form';
import {{ {entity_name}Card }} from '../cards/{entity_name.lower()}-card';

export const {entity_name}List: React.FC = () => {{
  const {{ data, loading, error, create, update, remove, refresh }} = use{entity_name}();
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<{interface_name} | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const handleCreate = () => {{
    setEditingItem(null);
    setShowForm(true);
  }};

  const handleEdit = (item: {interface_name}) => {{
    setEditingItem(item);
    setShowForm(true);
  }};

  const handleDelete = async (id: string) => {{
    if (window.confirm('Are you sure you want to delete this item?')) {{
      const success = await remove(id);
      if (success) {{
        toast.success('Item deleted successfully');
      }} else {{
        toast.error('Failed to delete item');
      }}
    }}
  }};

  const handleFormSubmit = async (formData: {interface_name}) => {{
    try {{
      if (editingItem) {{
        await update(editingItem.id!, formData);
      }} else {{
        await create(formData);
      }}
      setShowForm(false);
      setEditingItem(null);
      refresh();
    }} catch (error) {{
      console.error('Form submit error:', error);
    }}
  }};

  if (loading) {{
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }}

  if (error) {{
    return (
      <div className="text-center py-8">
        <p className="text-red-600 mb-4">{{error}}</p>
        <button
          onClick={{refresh}}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }}

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{entity_name}s</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={{{{() => setViewMode(viewMode === 'grid' ? 'table' : 'grid')}}}}
            className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            {{viewMode === 'grid' ? 'Table' : 'Grid'}} View
          </button>
          <button
            onClick={{{{handleCreate}}}}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add {entity_name}
          </button>
        </div>
      </div>

      {{showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <{entity_name}Form
              initialData={{{editingItem || undefined}}}
              onSubmit={{{handleFormSubmit}}}
            onCancel={{{() => {{
              setShowForm(false);
              setEditingItem(null);
            }}}}
            />
          </div>
        </div>
      )}}

      {{data.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">No {entity_name.toLowerCase()}s found</p>
          <button
            onClick={{{handleCreate}}}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 mx-auto"
          >
            <Plus className="h-4 w-4" />
            Create First {entity_name}
          </button>
        </div>
      ) : (
        <div className={{{{viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'space-y-4'}}}
          {{{{data.map((item) => (
            <{entity_name}Card
              key={{{{item.id}}}}
              data={{{{item}}}}
              onEdit={{{{() => handleEdit(item)}}}}
              onDelete={{{{() => handleDelete(item.id!)}}}
              viewMode={{{{viewMode}}}}
            />
          ))}}}}
        </div>
      )}}
    </div>
  );
}};
"""
        
        return content
        
    def _generate_card_component(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera componente de card"""
        
        entity_name = model['name']
        interface_name = f"I{entity_name}"
        fields = model.get('fields', [])
        
        # Campos principales para mostrar en la card
        display_fields = [f for f in fields if f['name'] not in ['id', 'created_at', 'updated_at']][:3]
        
        content = f"""'use client';

import {{ MoreHorizontal, Edit, Trash2 }} from 'lucide-react';
import {{ {interface_name} }} from '../../../types/{module_name.lower()}/{entity_name.lower()}';

interface {entity_name}CardProps {{
  data: {interface_name};
  onEdit: () => void;
  onDelete: () => void;
  viewMode: 'grid' | 'table';
}}

export const {entity_name}Card: React.FC<{entity_name}CardProps> = ({{
  data,
  onEdit,
  onDelete,
  viewMode,
}}) => {{
  if (viewMode === 'table') {{
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div className="flex-1">
"""
        
        # Generar campos para vista tabla
        for field in display_fields:
            content += f"""            <div className="text-sm">
              <span className="font-medium text-gray-700">{field['name'].replace('_', ' ').title()}: </span>
              <span className="text-gray-900">{{data.{field['name']} || '-'}}</span>
            </div>
"""
            
        content += f"""          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={{onEdit}}
              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Edit"
            >
              <Edit className="h-4 w-4" />
            </button>
            <button
              onClick={{onDelete}}
              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Delete"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }}

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          {{data.{display_fields[0]['name'] if display_fields else 'id'} || 'Untitled'}}
        </h3>
        <div className="flex items-center gap-1">
          <button
            onClick={{onEdit}}
            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Edit"
          >
            <Edit className="h-4 w-4" />
          </button>
          <button
            onClick={{onDelete}}
            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      
      <div className="space-y-2">
"""
        
        # Generar campos para vista card
        for field in display_fields[1:3]:  # Limitar a 2 campos adicionales
            content += f"""        <div className="flex justify-between text-sm">
          <span className="text-gray-600">{field['name'].replace('_', ' ').title()}:</span>
          <span className="font-medium text-gray-900">{{data.{field['name']} || '-'}}</span>
        </div>
"""
            
        content += f"""      </div>
      
      {{data.created_at && (
        <div className="mt-4 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-500">
            Created: {{new Date(data.created_at).toLocaleDateString()}}
          </p>
        </div>
      )}}
    </div>
  );
}};
"""
        
        return content
        
    def _generate_pages(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera páginas principales"""
        
        created_files = []
        
        # Página principal del módulo
        main_page = self._generate_main_page(task_data, module_name)
        page_path = self.frontend_path / "src" / "app" / module_name.lower() / "page.tsx"
        
        with open(page_path, 'w', encoding='utf-8') as f:
            f.write(main_page)
            
        created_files.append(str(page_path))
        
        # Páginas adicionales según endpoints
        endpoints = task_data.get('endpoints', [])
        for endpoint in endpoints:
            if endpoint['method'] == 'GET' and ':' in endpoint['path']:
                # Página de detalle
                detail_page = self._generate_detail_page(task_data, module_name, endpoint)
                detail_path = self.frontend_path / "src" / "app" / module_name.lower() / endpoint['path'].replace(':', '') / "page.tsx"
                detail_path.parent.mkdir(parents=True, exist_ok=True)
                
                with open(detail_path, 'w', encoding='utf-8') as f:
                    f.write(detail_page)
                    
                created_files.append(str(detail_path))
                
        return created_files
        
    def _generate_main_page(self, task_data: Dict[str, Any], module_name: str) -> str:
        """Genera página principal del módulo"""
        
        data_models = task_data.get('data_models', [])
        primary_model = data_models[0] if data_models else {'name': 'Item'}
        
        content = f"""import {{ Metadata }} from 'next';
import {primary_model['name']}List from '@/components/{module_name.lower()}/lists/{primary_model['name'].lower()}-list';

export const metadata: Metadata = {{
  title: '{module_name} - ERP Frutos Secos',
  description: 'Manage {module_name.lower()} in the ERP system',
}};

export default function {module_name}Page() {{
  return (
    <div className="container mx-auto px-4 py-8">
      {primary_model['name']}List
    </div>
  );
}}
"""
        
        return content
        
    def _generate_detail_page(self, task_data: Dict[str, Any], module_name: str, endpoint: Dict[str, Any]) -> str:
        """Genera página de detalle"""
        
        data_models = task_data.get('data_models', [])
        primary_model = data_models[0] if data_models else {'name': 'Item'}
        
        content = f"""import {{ Metadata }} from 'next';
import {{ notFound }} from 'next/navigation';
import {primary_model['name']}Detail from '@/components/{module_name.lower()}/cards/{primary_model['name'].lower()}-detail';

interface PageProps {{
  params: {{
    id: string;
  }};
}}

export const metadata: Metadata = {{
  title: '{primary_model['name']} Details - ERP Frutos Secos',
  description: 'View {primary_model['name'].lower()} details',
}};

export default function {primary_model['name']}DetailPage({{ params }}: PageProps) {{
  // TODO: Fetch data based on params.id
  // const data = await fetch{primary_model['name']}(params.id);
  
  // if (!data) {{
  //   notFound();
  // }}

  return (
    <div className="container mx-auto px-4 py-8">
      {primary_model['name']}Detail id="{{{{params.id}}}}" />
    </div>
  );
}}
"""
        
        return content
        
    def _generate_layouts(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera layouts específicos del módulo"""
        
        created_files = []
        
        # Layout del módulo
        layout_content = f"""export default function {module_name}Layout({{
  children,
}}: {{
  children: React.ReactNode;
}}) {{
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-gray-900">{module_name}</h1>
        </div>
      </header>
      
      <main>
        {{children}}
      </main>
    </div>
  );
}}
"""
        
        layout_path = self.frontend_path / "src" / "app" / module_name.lower() / "layout.tsx"
        
        with open(layout_path, 'w', encoding='utf-8') as f:
            f.write(layout_content)
            
        created_files.append(str(layout_path))
        
        return created_files
        
    def _generate_tests(self, task_data: Dict[str, Any], module_name: str) -> List[str]:
        """Genera tests de componentes"""
        
        created_files = []
        data_models = task_data.get('data_models', [])
        
        for model in data_models:
            # Test de formulario
            form_test = self._generate_form_test(model, module_name)
            test_path = self.frontend_path / "src" / "components" / module_name.lower() / "forms" / f"{model['name'].lower()}-form.test.tsx"
            
            with open(test_path, 'w', encoding='utf-8') as f:
                f.write(form_test)
                
            created_files.append(str(test_path))
            
        return created_files
        
    def _generate_form_test(self, model: Dict[str, Any], module_name: str) -> str:
        """Genera test de formulario"""
        
        entity_name = model['name']
        
        content = f"""import {{ render, screen, fireEvent, waitFor }} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {{ toast }} from 'react-hot-toast';
import {entity_name}Form from '../{entity_name.lower()}-form';

// Mock toast
jest.mock('react-hot-toast', () => ({{
  toast: {{
    success: jest.fn(),
    error: jest.fn(),
  }},
}}));

describe('{entity_name}Form', () => {{
  const mockOnSubmit = jest.fn();
  
  beforeEach(() => {{
    jest.clearAllMocks();
  }});

  it('renders form fields correctly', () => {{
    render(<{entity_name}Form onSubmit={{mockOnSubmit}} />);
    
    // TODO: Add specific field assertions based on your model
    expect(screen.getByRole('form')).toBeInTheDocument();
  }});

  it('submits form with valid data', async () => {{
    const user = userEvent.setup();
    
    render(<{entity_name}Form onSubmit={{mockOnSubmit}} />);
    
    // TODO: Fill in form fields
    // await user.type(screen.getByLabelText(/name/i), 'Test Name');
    
    // await user.click(screen.getByRole('button', {{ name: /create/i }}));
    
    // await waitFor(() => {{
    //   expect(mockOnSubmit).toHaveBeenCalledWith(expect.any(Object));
    // }});
  }});

  it('shows validation errors for invalid data', async () => {{
    const user = userEvent.setup();
    
    render(<{entity_name}Form onSubmit={{mockOnSubmit}} />);
    
    // TODO: Test validation scenarios
    // await user.click(screen.getByRole('button', {{ name: /create/i }}));
    
    // await waitFor(() => {{
    //   expect(screen.getByText(/required/i)).toBeInTheDocument();
    // }});
  }});

  it('calls onCancel when cancel button is clicked', () => {{
    const mockOnCancel = jest.fn();
    
    render(<{entity_name}Form onSubmit={{mockOnSubmit}} onCancel={{mockOnCancel}} />);
    
    // fireEvent.click(screen.getByRole('button', {{ name: /cancel/i }}));
    
    // expect(mockOnCancel).toHaveBeenCalled();
  }});
}});
"""
        
        return content
        
    def _load_component_templates(self) -> Dict[str, str]:
        """Carga plantillas de componentes"""
        return {
            'form': '',
            'list': '',
            'card': '',
            'page': '',
            'layout': ''
        }

# Ejemplo de uso
if __name__ == "__main__":
    specialist = FrontendSpecialist()
    
    # Datos de tarea de ejemplo
    example_task = {
        'module_name': 'CSVImport',
        'data_models': [
            {
                'name': 'ImportRecord',
                'fields': [
                    {'name': 'id', 'type': 'uuid', 'required': True, 'nullable': False},
                    {'name': 'file_name', 'type': 'string', 'required': True, 'nullable': False},
                    {'name': 'status', 'type': 'string', 'required': True, 'nullable': False},
                    {'name': 'records_count', 'type': 'integer', 'required': False, 'nullable': True}
                ]
            }
        ],
        'endpoints': [
            {'method': 'POST', 'path': '/import'},
            {'method': 'GET', 'path': '/status/:id'}
        ],
        'business_rules': [
            'Only CSV files allowed',
            'Maximum file size 10MB'
        ]
    }
    
    # Implementar módulo
    created_files = specialist.implement_module(example_task)
    print(f"Archivos frontend creados: {len(created_files)}")
    for file in created_files:
        print(f"  - {file}")
