#!/usr/bin/env python3
"""
🔍 Explorer → Auto-Indexer (Agente 2)
Misión: Indexa código y datos cada 10 minutos (Vector DB)
Responsabilidad crítica: Mantener contexto siempre actualizado
"""

import os
import json
import time
import hashlib
from typing import Dict, List, Any, Optional, Set
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
import threading
import schedule
from pathlib import Path
import mimetypes
import re
from collections import defaultdict

@dataclass
class FileIndex:
    """Índice de archivo con metadatos"""
    path: str
    hash: str
    size: int
    modified_time: datetime
    file_type: str
    language: str
    dependencies: Set[str] = None
    functions: List[str] = None
    classes: List[str] = None
    imports: List[str] = None
    content_preview: str = ""
    
    def __post_init__(self):
        if self.dependencies is None:
            self.dependencies = set()
        if self.functions is None:
            self.functions = []
        if self.classes is None:
            self.classes = []
        if self.imports is None:
            self.imports = []

@dataclass
class DataIndex:
    """Índice de datos CSV"""
    file_path: str
    name: str
    size: int
    modified_time: datetime
    columns: List[str]
    row_count: int
    sample_data: List[Dict[str, Any]]
    data_types: Dict[str, str]
    
@dataclass
class ContextSnapshot:
    """Snapshot completo del contexto del proyecto"""
    timestamp: datetime
    files: List[FileIndex]
    data_files: List[DataIndex]
    specs: List[Dict[str, Any]]
    tasks: List[Dict[str, Any]]
    docker_status: Dict[str, Any]
    project_stats: Dict[str, Any]

class AutoIndexer:
    """Agente que mantiene el contexto del proyecto indexado y actualizado"""
    
    def __init__(self, project_root: str = "c:/ERP", index_interval_minutes: int = 10):
        self.project_root = Path(project_root)
        self.index_interval = index_interval_minutes
        self.vector_db = {}  # Simulación de Vector DB
        self.current_snapshot: Optional[ContextSnapshot] = None
        self.last_index_time: Optional[datetime] = None
        self.is_running = False
        self.scheduler_thread = None
        
        # Patrones de archivos a indexar
        self.code_patterns = {
            '.ts': 'typescript',
            '.tsx': 'typescript',
            '.js': 'javascript',
            '.jsx': 'javascript',
            '.py': 'python',
            '.md': 'markdown',
            '.json': 'json',
            '.yml': 'yaml',
            '.yaml': 'yaml',
            '.sql': 'sql'
        }
        
        self.data_patterns = ['.csv', '.xlsx', '.xls']
        
    def start_indexing(self):
        """Inicia el proceso de indexación automática"""
        if self.is_running:
            print("Auto-indexer ya está corriendo")
            return
            
        self.is_running = True
        
        # Indexación inicial
        self.index_project()
        
        # Configurar scheduler
        schedule.every(self.index_interval).minutes.do(self.index_project)
        
        # Iniciar thread del scheduler
        self.scheduler_thread = threading.Thread(target=self._run_scheduler, daemon=True)
        self.scheduler_thread.start()
        
        print(f"Auto-indexer iniciado - Intervalo: {self.index_interval} minutos")
        
    def stop_indexing(self):
        """Detiene el proceso de indexación"""
        self.is_running = False
        schedule.clear()
        print("Auto-indexer detenido")
        
    def _run_scheduler(self):
        """Ejecuta el scheduler en un thread separado"""
        while self.is_running:
            schedule.run_pending()
            time.sleep(1)
            
    def index_project(self):
        """Indexa todo el proyecto y crea snapshot"""
        print(f"Indexando proyecto: {self.project_root}")
        
        # Indexar archivos de código
        code_files = self._index_code_files()
        
        # Indexar archivos de datos
        data_files = self._index_data_files()
        
        # Indexar specs
        specs = self._index_specs()
        
        # Indexar tareas
        tasks = self._index_tasks()
        
        # Obtener estado de Docker
        docker_status = self._get_docker_status()
        
        # Calcular estadísticas
        project_stats = self._calculate_project_stats(code_files, data_files)
        
        # Crear snapshot
        snapshot = ContextSnapshot(
            timestamp=datetime.now(),
            files=code_files,
            data_files=data_files,
            specs=specs,
            tasks=tasks,
            docker_status=docker_status,
            project_stats=project_stats
        )
        
        # Actualizar vector DB
        self._update_vector_db(snapshot)
        
        # Guardar snapshot
        self.current_snapshot = snapshot
        self.last_index_time = snapshot.timestamp
        
        # Guardar a disco
        self._save_snapshot(snapshot)
        
        print(f"Indexación completada - {len(code_files)} archivos de código, {len(data_files)} archivos de datos")
        
    def _index_code_files(self) -> List[FileIndex]:
        """Indexa todos los archivos de código del proyecto"""
        code_files = []
        
        for file_path in self.project_root.rglob('*'):
            if file_path.is_file() and file_path.suffix in self.code_patterns:
                try:
                    file_index = self._create_file_index(file_path)
                    if file_index:
                        code_files.append(file_index)
                except Exception as e:
                    print(f"Error indexando {file_path}: {e}")
                    
        return code_files
        
    def _create_file_index(self, file_path: Path) -> Optional[FileIndex]:
        """Crea índice para un archivo específico"""
        try:
            # Obtener metadatos básicos
            stat = file_path.stat()
            file_hash = self._calculate_file_hash(file_path)
            
            # Leer contenido
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read()
                
            # Extraer información específica del lenguaje
            language = self.code_patterns.get(file_path.suffix, 'unknown')
            functions, classes, imports = self._extract_code_elements(content, language)
            dependencies = self._extract_dependencies(content, language)
            
            # Crear preview
            preview = content[:500] + "..." if len(content) > 500 else content
            
            return FileIndex(
                path=str(file_path.relative_to(self.project_root)),
                hash=file_hash,
                size=stat.st_size,
                modified_time=datetime.fromtimestamp(stat.st_mtime),
                file_type=file_path.suffix,
                language=language,
                dependencies=dependencies,
                functions=functions,
                classes=classes,
                imports=imports,
                content_preview=preview
            )
            
        except Exception as e:
            print(f"Error creando índice para {file_path}: {e}")
            return None
            
    def _extract_code_elements(self, content: str, language: str) -> tuple[List[str], List[str], List[str]]:
        """Extrae funciones, clases e imports según el lenguaje"""
        functions = []
        classes = []
        imports = []
        
        if language == 'typescript' or language == 'javascript':
            # Funciones
            func_pattern = r'(?:function\s+(\w+)|(\w+)\s*=\s*(?:function|\([^)]*\)\s*=>))'
            functions.extend([match[0] or match[1] for match in re.findall(func_pattern, content)])
            
            # Clases
            class_pattern = r'class\s+(\w+)'
            classes.extend(re.findall(class_pattern, content))
            
            # Imports
            import_pattern = r'import\s+.*?from\s+[\'"]([^\'"]+)[\'"]'
            imports.extend(re.findall(import_pattern, content))
            
        elif language == 'python':
            # Funciones
            func_pattern = r'def\s+(\w+)\s*\('
            functions.extend(re.findall(func_pattern, content))
            
            # Clases
            class_pattern = r'class\s+(\w+)'
            classes.extend(re.findall(class_pattern, content))
            
            # Imports
            import_pattern = r'^(?:import|from)\s+([^\s]+)'
            imports.extend(re.findall(import_pattern, content, re.MULTILINE))
            
        return list(set(functions)), list(set(classes)), list(set(imports))
        
    def _extract_dependencies(self, content: str, language: str) -> Set[str]:
        """Extrae dependencias del archivo"""
        dependencies = set()
        
        if language in ['typescript', 'javascript']:
            # Dependencies de package.json
            dep_pattern = r'import.*from\s+[\'"](@?[^\'"]+)[\'"]'
            matches = re.findall(dep_pattern, content)
            for match in matches:
                if not match.startswith('./') and not match.startswith('../'):
                    dependencies.add(match.split('/')[0])
                    
        elif language == 'python':
            # Dependencies de pip
            dep_pattern = r'import\s+([a-zA-Z_][a-zA-Z0-9_]*)'
            matches = re.findall(dep_pattern, content)
            for match in matches:
                if '.' not in match and match not in ['os', 'sys', 'time', 'json', 'datetime']:
                    dependencies.add(match)
                    
        return dependencies
        
    def _index_data_files(self) -> List[DataIndex]:
        """Indexa archivos de datos (CSV, Excel)"""
        data_files = []
        
        for file_path in self.project_root.rglob('*'):
            if file_path.is_file() and file_path.suffix in self.data_patterns:
                try:
                    data_index = self._create_data_index(file_path)
                    if data_index:
                        data_files.append(data_index)
                except Exception as e:
                    print(f"Error indexando datos {file_path}: {e}")
                    
        return data_files
        
    def _create_data_index(self, file_path: Path) -> Optional[DataIndex]:
        """Crea índice para archivo de datos"""
        try:
            stat = file_path.stat()
            
            if file_path.suffix == '.csv':
                return self._index_csv_file(file_path, stat)
            elif file_path.suffix in ['.xlsx', '.xls']:
                return self._index_excel_file(file_path, stat)
                
        except Exception as e:
            print(f"Error creando índice de datos para {file_path}: {e}")
            return None
            
    def _index_csv_file(self, file_path: Path, stat) -> DataIndex:
        """Indexa archivo CSV"""
        import pandas as pd
        
        # Leer primeras filas para análisis
        df = pd.read_csv(file_path, nrows=100)
        
        # Contar filas totales
        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
            row_count = sum(1 for _ in f) - 1  # Restar header
            
        # Obtener tipos de datos
        data_types = {col: str(dtype) for col, dtype in df.dtypes.items()}
        
        # Sample data
        sample_data = df.head(5).to_dict('records')
        
        return DataIndex(
            file_path=str(file_path.relative_to(self.project_root)),
            name=file_path.stem,
            size=stat.st_size,
            modified_time=datetime.fromtimestamp(stat.st_mtime),
            columns=list(df.columns),
            row_count=row_count,
            sample_data=sample_data,
            data_types=data_types
        )
        
    def _index_excel_file(self, file_path: Path, stat) -> DataIndex:
        """Indexa archivo Excel"""
        import pandas as pd
        
        # Leer primera hoja
        df = pd.read_excel(file_path, nrows=100)
        
        # Contar filas (aproximado)
        row_count = len(df)  # Solo las primeras 100 filas
        
        # Obtener tipos de datos
        data_types = {col: str(dtype) for col, dtype in df.dtypes.items()}
        
        # Sample data
        sample_data = df.head(5).to_dict('records')
        
        return DataIndex(
            file_path=str(file_path.relative_to(self.project_root)),
            name=file_path.stem,
            size=stat.st_size,
            modified_time=datetime.fromtimestamp(stat.st_mtime),
            columns=list(df.columns),
            row_count=row_count,
            sample_data=sample_data,
            data_types=data_types
        )
        
    def _index_specs(self) -> List[Dict[str, Any]]:
        """Indexa archivos SPEC.md"""
        specs = []
        specs_dir = self.project_root / 'specs'
        
        if specs_dir.exists():
            for spec_file in specs_dir.glob('*.md'):
                try:
                    with open(spec_file, 'r', encoding='utf-8') as f:
                        content = f.read()
                        
                    spec_info = {
                        'name': spec_file.stem,
                        'path': str(spec_file.relative_to(self.project_root)),
                        'size': spec_file.stat().st_size,
                        'modified_time': datetime.fromtimestamp(spec_file.stat().st_mtime).isoformat(),
                        'content_preview': content[:1000],
                        'endpoints_count': len(re.findall(r'### (GET|POST|PUT|DELETE)', content)),
                        'models_count': len(re.findall(r'### \w+', content))
                    }
                    specs.append(spec_info)
                    
                except Exception as e:
                    print(f"Error indexando spec {spec_file}: {e}")
                    
        return specs
        
    def _index_tasks(self) -> List[Dict[str, Any]]:
        """Indexa tareas generadas"""
        tasks = []
        tasks_dir = self.project_root / 'tasks'
        
        if tasks_dir.exists():
            for task_file in tasks_dir.rglob('*.json'):
                try:
                    with open(task_file, 'r', encoding='utf-8') as f:
                        task_data = json.load(f)
                        
                    # Extraer información relevante
                    task_info = {
                        'id': task_data.get('id'),
                        'title': task_data.get('title'),
                        'type': task_data.get('type'),
                        'status': task_data.get('status'),
                        'agent_assigned': task_data.get('agent_assigned'),
                        'priority': task_data.get('priority'),
                        'module': task_file.parent.name
                    }
                    tasks.append(task_info)
                    
                except Exception as e:
                    print(f"Error indexando tarea {task_file}: {e}")
                    
        return tasks
        
    def _get_docker_status(self) -> Dict[str, Any]:
        """Obtiene estado de contenedores Docker"""
        try:
            import subprocess
            
            # Ejecutar docker ps
            result = subprocess.run(['docker', 'ps', '--format', 'json'], 
                                  capture_output=True, text=True, timeout=10)
            
            if result.returncode == 0:
                containers = []
                for line in result.stdout.strip().split('\n'):
                    if line:
                        container_info = json.loads(line)
                        containers.append({
                            'name': container_info.get('Names'),
                            'status': container_info.get('Status'),
                            'ports': container_info.get('Ports'),
                            'image': container_info.get('Image')
                        })
                        
                return {
                    'status': 'connected',
                    'containers': containers,
                    'total_containers': len(containers),
                    'timestamp': datetime.now().isoformat()
                }
            else:
                return {
                    'status': 'error',
                    'error': result.stderr,
                    'timestamp': datetime.now().isoformat()
                }
                
        except Exception as e:
            return {
                'status': 'disconnected',
                'error': str(e),
                'timestamp': datetime.now().isoformat()
            }
            
    def _calculate_project_stats(self, code_files: List[FileIndex], data_files: List[DataIndex]) -> Dict[str, Any]:
        """Calcula estadísticas del proyecto"""
        stats = {
            'total_files': len(code_files) + len(data_files),
            'code_files': len(code_files),
            'data_files': len(data_files),
            'languages': defaultdict(int),
            'total_functions': 0,
            'total_classes': 0,
            'total_dependencies': set(),
            'file_size_total': 0,
            'data_rows_total': 0
        }
        
        # Estadísticas de código
        for file in code_files:
            stats['languages'][file.language] += 1
            stats['total_functions'] += len(file.functions)
            stats['total_classes'] += len(file.classes)
            stats['total_dependencies'].update(file.dependencies)
            stats['file_size_total'] += file.size
            
        # Estadísticas de datos
        for data in data_files:
            stats['data_rows_total'] += data.row_count
            stats['file_size_total'] += data.size
            
        stats['languages'] = dict(stats['languages'])
        stats['total_dependencies'] = len(stats['total_dependencies'])
        
        return stats
        
    def _update_vector_db(self, snapshot: ContextSnapshot):
        """Actualiza la base de datos vectorial (simulación)"""
        # En una implementación real, esto usaría embeddings
        # Por ahora, simulamos con un diccionario estructurado
        
        self.vector_db = {
            'timestamp': snapshot.timestamp.isoformat(),
            'files': {
                file.path: asdict(file) for file in snapshot.files
            },
            'data': {
                data.name: asdict(data) for data in snapshot.data_files
            },
            'search_index': self._create_search_index(snapshot)
        }
        
    def _create_search_index(self, snapshot: ContextSnapshot) -> Dict[str, Set[str]]:
        """Crea índice de búsqueda por palabras clave"""
        index = defaultdict(set)
        
        # Indexar archivos de código
        for file in snapshot.files:
            words = self._extract_keywords(file.content_preview)
            for word in words:
                index[word.lower()].add(f"file:{file.path}")
                
        # Indexar specs
        for spec in snapshot.specs:
            words = self._extract_keywords(spec.get('content_preview', ''))
            for word in words:
                index[word.lower()].add(f"spec:{spec['name']}")
                
        return dict(index)
        
    def _extract_keywords(self, text: str) -> List[str]:
        """Extrae palabras clave de un texto"""
        # Eliminar caracteres especiales y convertir a minúsculas
        words = re.findall(r'\b\w+\b', text.lower())
        # Filtrar palabras comunes
        stop_words = {'el', 'la', 'de', 'que', 'y', 'en', 'un', 'es', 'se', 'no', 'te', 'lo', 'le', 'da', 'su', 'por', 'son', 'con', 'para', 'como', 'las', 'del', 'los', 'una', 'mi', 'me', 'si', 'ya', 'muy', 'más', 'él', 'al', 'pero', 'ser', 'son', 'todo', 'esta', 'esto', 'estar', 'tienen', 'desde', 'hasta', 'tanto', 'todos', 'estos', 'estas'}
        return [word for word in words if len(word) > 2 and word not in stop_words]
        
    def _save_snapshot(self, snapshot: ContextSnapshot):
        """Guarda snapshot a disco"""
        # Crear directorio de snapshots
        snapshots_dir = self.project_root / '.indexer' / 'snapshots'
        snapshots_dir.mkdir(parents=True, exist_ok=True)
        
        # Guardar snapshot actual
        snapshot_file = snapshots_dir / f"snapshot_{snapshot.timestamp.strftime('%Y%m%d_%H%M%S')}.json"
        
        # Convertir a formato serializable
        snapshot_data = {
            'timestamp': snapshot.timestamp.isoformat(),
            'files': [asdict(file) for file in snapshot.files],
            'data_files': [asdict(data) for data in snapshot.data_files],
            'specs': snapshot.specs,
            'tasks': snapshot.tasks,
            'docker_status': snapshot.docker_status,
            'project_stats': snapshot.project_stats
        }
        
        with open(snapshot_file, 'w', encoding='utf-8') as f:
            json.dump(snapshot_data, f, indent=2, ensure_ascii=False, default=str)
            
        # Mantener solo últimos 10 snapshots
        snapshots = sorted(snapshots_dir.glob('snapshot_*.json'))
        for old_snapshot in snapshots[:-10]:
            old_snapshot.unlink()
            
    def search(self, query: str) -> Dict[str, Any]:
        """Busca en el índice vectorial"""
        if not self.vector_db:
            return {'results': [], 'total': 0}
            
        query_words = self._extract_keywords(query)
        results = defaultdict(int)
        
        # Buscar en índice
        search_index = self.vector_db.get('search_index', {})
        for word in query_words:
            if word in search_index:
                for item in search_index[word]:
                    results[item] += 1
                    
        # Ordenar por relevancia
        sorted_results = sorted(results.items(), key=lambda x: x[1], reverse=True)
        
        # Construir resultado detallado
        detailed_results = []
        for item, score in sorted_results[:20]:  # Top 20
            if item.startswith('file:'):
                file_path = item[5:]
                if file_path in self.vector_db['files']:
                    file_info = self.vector_db['files'][file_path]
                    detailed_results.append({
                        'type': 'file',
                        'path': file_path,
                        'score': score,
                        'preview': file_info.get('content_preview', '')[:200],
                        'language': file_info.get('language', 'unknown')
                    })
            elif item.startswith('spec:'):
                spec_name = item[5:]
                detailed_results.append({
                    'type': 'spec',
                    'name': spec_name,
                    'score': score
                })
                
        return {
            'results': detailed_results,
            'total': len(detailed_results),
            'query': query,
            'timestamp': datetime.now().isoformat()
        }
        
    def get_context_summary(self) -> Dict[str, Any]:
        """Obtiene resumen del contexto actual"""
        if not self.current_snapshot:
            return {'status': 'no_context', 'message': 'No hay contexto indexado'}
            
        return {
            'status': 'indexed',
            'last_index': self.last_index_time.isoformat() if self.last_index_time else None,
            'project_stats': self.current_snapshot.project_stats,
            'docker_status': self.current_snapshot.docker_status,
            'active_tasks': len([t for t in self.current_snapshot.tasks if t.get('status') == 'pending']),
            'completed_tasks': len([t for t in self.current_snapshot.tasks if t.get('status') == 'completed'])
        }

# Ejemplo de uso
if __name__ == "__main__":
    indexer = AutoIndexer("c:/ERP", index_interval_minutes=10)
    
    # Iniciar indexación
    indexer.start_indexing()
    
    # Ejemplo de búsqueda
    time.sleep(2)  # Esperar a que indexe
    results = indexer.search("CSV import")
    print(f"Resultados de búsqueda: {len(results['results'])}")
    
    # Obtener resumen
    summary = indexer.get_context_summary()
    print(f"Resumen: {summary}")
    
    # Mantener corriendo
    try:
        while True:
            time.sleep(60)
    except KeyboardInterrupt:
        indexer.stop_indexing()
