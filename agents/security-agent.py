#!/usr/bin/env python3
"""
🛡️ Security Agent → Credential Guardian (Agente 11)
Misión: Valida que no haya credenciales expuestas
Responsabilidad crítica: Prevenir brechas de seguridad
"""

import os
import re
import json
import hashlib
import secrets
import time
from typing import Dict, List, Any, Optional, Tuple, Set
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from pathlib import Path
import subprocess
import requests

@dataclass
class SecurityIssue:
    """Issue de seguridad encontrado"""
    id: str
    severity: str  # critical, high, medium, low
    category: str  # credentials, secrets, api_keys, passwords
    file_path: str
    line_number: int
    description: str
    recommendation: str
    found_at: datetime

@dataclass
class CredentialPattern:
    """Patrón de credencial a detectar"""
    name: str
    pattern: str
    severity: str
    description: str

class SecurityAgent:
    """Agente de seguridad que protege credenciales y detecta vulnerabilidades"""
    
    def __init__(self, project_root: str = "c:/ERP"):
        self.project_root = Path(project_root)
        self.security_issues: List[SecurityIssue] = []
        self.credential_vault = {}
        
        # Patrones de detección de credenciales
        self.credential_patterns = [
            CredentialPattern(
                "AWS Access Key",
                r'AKIA[0-9A-Z]{16}',
                "critical",
                "AWS Access Key ID detected"
            ),
            CredentialPattern(
                "AWS Secret Key",
                r'[0-9a-zA-Z/+]{40}',
                "critical",
                "AWS Secret Access Key detected"
            ),
            CredentialPattern(
                "API Key",
                r'(?i)(api[_-]?key|apikey)["\'\s]*[:=]["\'\s]*([a-zA-Z0-9_-]{20,})',
                "high",
                "API Key detected"
            ),
            CredentialPattern(
                "Database Password",
                r'(?i)(password|passwd|pwd)["\'\s]*[:=]["\'\s]*([^\s\'"]{8,})',
                "high",
                "Database password detected"
            ),
            CredentialPattern(
                "JWT Secret",
                r'(?i)(jwt[_-]?secret|secret)["\'\s]*[:=]["\'\s]*([^\s\'"]{16,})',
                "high",
                "JWT secret detected"
            ),
            CredentialPattern(
                "Private Key",
                r'-----BEGIN (RSA |OPENSSH |DSA |EC |PGP )?PRIVATE KEY-----',
                "critical",
                "Private key detected"
            ),
            CredentialPattern(
                "Token",
                r'(?i)(token|access_token)["\'\s]*[:=]["\'\s]*([a-zA-Z0-9._-]{20,})',
                "medium",
                "Access token detected"
            ),
            CredentialPattern(
                "Environment Variable",
                r'(?i)(process\.env\.|ENV\[)["\'\s]*([A-Z_]{3,})',
                "medium",
                "Environment variable access detected"
            ),
            CredentialPattern(
                "Connection String",
                r'(?i)(connection[_-]?string|connstr)["\'\s]*[:=]["\'\s]*([^\s\'"]{20,})',
                "high",
                "Database connection string detected"
            ),
            CredentialPattern(
                "Basic Auth",
                r'(?i)(basic[_-]?auth)["\'\s]*[:=]["\'\s]*([a-zA-Z0-9:_-]{10,})',
                "medium",
                "Basic authentication credentials detected"
            )
        ]
        
        # Extensiones de archivo a escanear
        self.scannable_extensions = {
            '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.php', '.rb', '.go',
            '.json', '.yml', '.yaml', '.xml', '.config', '.env', '.ini', '.conf',
            '.md', '.txt', '.sql', '.sh', '.bat', '.ps1'
        }
        
        # Directorios a excluir
        self.exclude_dirs = {
            'node_modules', '.git', '.vscode', '.idea', 'dist', 'build',
            'coverage', '.next', '.nuxt', 'vendor', '__pycache__'
        }
        
    def scan_project(self) -> Dict[str, Any]:
        """Escanea completo del proyecto en busca de issues de seguridad"""
        
        print("🛡️ Iniciando escaneo de seguridad del proyecto...")
        
        scan_results = {
            'scan_id': f"scan_{int(time.time())}",
            'timestamp': datetime.now().isoformat(),
            'files_scanned': 0,
            'issues_found': 0,
            'critical_issues': 0,
            'high_issues': 0,
            'medium_issues': 0,
            'low_issues': 0,
            'issues_by_category': {},
            'recommendations': [],
            'credential_vault_status': 'secure'
        }
        
        try:
            # 1. Escanear archivos en busca de credenciales expuestas
            credential_issues = self._scan_for_credentials()
            scan_results['issues_found'] += len(credential_issues)
            
            # 2. Escanear configuraciones inseguras
            config_issues = self._scan_insecure_configurations()
            scan_results['issues_found'] += len(config_issues)
            
            # 3. Verificar permisos de archivos
            permission_issues = self._check_file_permissions()
            scan_results['issues_found'] += len(permission_issues)
            
            # 4. Verificar dependencias vulnerables
            dependency_issues = self._scan_vulnerable_dependencies()
            scan_results['issues_found'] += len(dependency_issues)
            
            # 5. Verificar archivos de configuración expuestos
            exposed_config_issues = self._scan_exposed_config_files()
            scan_results['issues_found'] += len(exposed_config_issues)
            
            # Consolidar todos los issues
            all_issues = credential_issues + config_issues + permission_issues + dependency_issues + exposed_config_issues
            self.security_issues = all_issues
            
            # Clasificar issues por severidad
            for issue in all_issues:
                if issue.severity == 'critical':
                    scan_results['critical_issues'] += 1
                elif issue.severity == 'high':
                    scan_results['high_issues'] += 1
                elif issue.severity == 'medium':
                    scan_results['medium_issues'] += 1
                else:
                    scan_results['low_issues'] += 1
                    
                # Agrupar por categoría
                category = issue.category
                if category not in scan_results['issues_by_category']:
                    scan_results['issues_by_category'][category] = 0
                scan_results['issues_by_category'][category] += 1
                
            # Generar recomendaciones
            scan_results['recommendations'] = self._generate_security_recommendations(all_issues)
            
            # Verificar estado del vault de credenciales
            scan_results['credential_vault_status'] = self._check_credential_vault_status()
            
            # Guardar resultados
            self._save_scan_results(scan_results)
            
            print(f"🔍 Escaneo completado: {scan_results['issues_found']} issues encontrados")
            print(f"📊 Resumen: {scan_results['critical_issues']} críticos, {scan_results['high_issues']} altos")
            
        except Exception as e:
            print(f"❌ Error en escaneo de seguridad: {e}")
            scan_results['error'] = str(e)
            
        return scan_results
        
    def _scan_for_credentials(self) -> List[SecurityIssue]:
        """Escanea archivos en busca de credenciales expuestas"""
        
        print("🔍 Buscando credenciales expuestas...")
        
        issues = []
        files_scanned = 0
        
        for file_path in self._get_scannable_files():
            try:
                files_scanned += 1
                
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    content = f.read()
                    
                # Aplicar patrones de detección
                for pattern in self.credential_patterns:
                    matches = re.finditer(pattern.pattern, content, re.MULTILINE | re.IGNORECASE)
                    
                    for match in matches:
                        # Verificar si es un falso positivo
                        if self._is_false_positive(match.group(), file_path):
                            continue
                            
                        issue = SecurityIssue(
                            id=f"cred_{len(issues)}_{int(time.time())}",
                            severity=pattern.severity,
                            category='credentials',
                            file_path=str(file_path.relative_to(self.project_root)),
                            line_number=content[:match.start()].count('\n') + 1,
                            description=pattern.description,
                            recommendation=self._get_credential_recommendation(pattern.name),
                            found_at=datetime.now()
                        )
                        
                        issues.append(issue)
                        
            except Exception as e:
                print(f"Error escaneando {file_path}: {e}")
                
        print(f"📁 Archivos escaneados: {files_scanned}")
        return issues
        
    def _get_scannable_files(self) -> List[Path]:
        """Obtiene lista de archivos a escanear"""
        
        scannable_files = []
        
        for root, dirs, files in os.walk(self.project_root):
            # Excluir directorios
            dirs[:] = [d for d in dirs if d not in self.exclude_dirs]
            
            for file in files:
                file_path = Path(root) / file
                
                # Verificar extensión
                if file_path.suffix.lower() in self.scannable_extensions:
                    # Excluir archivos demasiado grandes (>1MB)
                    try:
                        if file_path.stat().st_size <= 1024 * 1024:
                            scannable_files.append(file_path)
                    except:
                        continue
                        
        return scannable_files
        
    def _is_false_positive(self, match: str, file_path: Path) -> bool:
        """Verifica si un match es un falso positivo"""
        
        # Falsos positivos comunes
        false_positives = [
            'password_example', 'api_key_example', 'secret_example',
            'your_api_key_here', 'your_password_here', 'replace_with_actual',
            'xxxxxxxx', 'yyyyyyyy', 'test_key', 'demo_key',
            'localhost', '127.0.0.1', 'example.com'
        ]
        
        match_lower = match.lower()
        
        # Verificar si contiene palabras de ejemplo
        for fp in false_positives:
            if fp in match_lower:
                return True
                
        # Verificar si está en comentarios
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                lines = f.readlines()
                
            for line_num, line in enumerate(lines, 1):
                if match in line:
                    # Verificar si está en comentario
                    stripped = line.strip()
                    if (stripped.startswith('//') or stripped.startswith('#') or 
                        stripped.startswith('/*') or stripped.startswith('*') or
                        stripped.startswith('<!--')):
                        return True
                        
        except:
            pass
            
        return False
        
    def _get_credential_recommendation(self, pattern_name: str) -> str:
        """Obtiene recomendación para tipo de credencial"""
        
        recommendations = {
            "AWS Access Key": "Move AWS credentials to environment variables or AWS IAM roles. Never commit credentials to version control.",
            "API Key": "Store API keys in environment variables or a secure vault. Use .env files for local development.",
            "Database Password": "Use environment variables for database credentials. Consider using connection pooling and SSL.",
            "JWT Secret": "Generate a strong, random JWT secret and store it in environment variables.",
            "Private Key": "Private keys should never be committed. Use SSH agent or secure key management.",
            "Token": "Store tokens securely and implement proper token rotation.",
            "Environment Variable": "Use .env files for local development and ensure they are in .gitignore.",
            "Connection String": "Store connection strings in environment variables with proper encryption.",
            "Basic Auth": "Use more secure authentication methods like OAuth2 or JWT tokens."
        }
        
        return recommendations.get(pattern_name, "Store credentials securely using environment variables or a vault.")
        
    def _scan_insecure_configurations(self) -> List[SecurityIssue]:
        """Escanea configuraciones inseguras"""
        
        print("🔧 Buscando configuraciones inseguras...")
        
        issues = []
        
        # Verificar archivos de configuración específicos
        config_files = [
            ('docker-compose.yml', self._check_docker_security),
            ('package.json', self._check_package_security),
            ('.env.example', self._check_env_example),
            ('nginx.conf', self._check_nginx_security),
            ('tsconfig.json', self._check_typescript_security)
        ]
        
        for config_file, checker_func in config_files:
            file_path = self.project_root / config_file
            if file_path.exists():
                try:
                    config_issues = checker_func(file_path)
                    issues.extend(config_issues)
                except Exception as e:
                    print(f"Error verificando {config_file}: {e}")
                    
        return issues
        
    def _check_docker_security(self, file_path: Path) -> List[SecurityIssue]:
        """Verifica seguridad de configuración Docker"""
        
        issues = []
        
        try:
            with open(file_path, 'r') as f:
                content = f.read()
                
            # Verificar si se está corriendo como root
            if 'user: root' in content or 'USER root' in content:
                issues.append(SecurityIssue(
                    id=f"docker_root_{int(time.time())}",
                    severity="high",
                    category="docker",
                    file_path=str(file_path.relative_to(self.project_root)),
                    line_number=0,
                    description="Container running as root user",
                    recommendation="Use non-root user in Docker containers for better security.",
                    found_at=datetime.now()
                ))
                
            # Verificar puertos expuestos
            if '"80:80"' in content or '"22:22"' in content:
                issues.append(SecurityIssue(
                    id=f"docker_ports_{int(time.time())}",
                    severity="medium",
                    category="docker",
                    file_path=str(file_path.relative_to(self.project_root)),
                    line_number=0,
                    description="Sensitive ports exposed to host",
                    recommendation="Avoid exposing sensitive ports directly. Use reverse proxy.",
                    found_at=datetime.now()
                ))
                
        except Exception as e:
            print(f"Error analizando Docker config: {e}")
            
        return issues
        
    def _check_package_security(self, file_path: Path) -> List[SecurityIssue]:
        """Verifica seguridad de package.json"""
        
        issues = []
        
        try:
            with open(file_path, 'r') as f:
                package_data = json.load(f)
                
            # Verificar dependencias conocidas vulnerables
            vulnerable_packages = [
                'lodash', 'request', 'axios', 'express', 'socket.io'
            ]
            
            dependencies = package_data.get('dependencies', {})
            for dep_name, version in dependencies.items():
                if dep_name in vulnerable_packages:
                    issues.append(SecurityIssue(
                        id=f"package_{dep_name}_{int(time.time())}",
                        severity="medium",
                        category="dependencies",
                        file_path=str(file_path.relative_to(self.project_root)),
                        line_number=0,
                        description=f"Potentially vulnerable dependency: {dep_name}@{version}",
                        recommendation=f"Update {dep_name} to latest stable version and review security advisories.",
                        found_at=datetime.now()
                    ))
                    
        except Exception as e:
            print(f"Error analizando package.json: {e}")
            
        return issues
        
    def _check_env_example(self, file_path: Path) -> List[SecurityIssue]:
        """Verifica seguridad de .env.example"""
        
        issues = []
        
        try:
            with open(file_path, 'r') as f:
                content = f.read()
                
            # Verificar si hay valores reales en lugar de placeholders
            real_value_patterns = [
                r'password=.*[^_placeholder]',
                r'secret=.*[^_placeholder]',
                r'key=.*[^_placeholder]'
            ]
            
            for pattern in real_value_patterns:
                if re.search(pattern, content):
                    issues.append(SecurityIssue(
                        id=f"env_real_{int(time.time())}",
                        severity="high",
                        category="credentials",
                        file_path=str(file_path.relative_to(self.project_root)),
                        line_number=0,
                        description="Real credentials found in .env.example",
                        recommendation="Use placeholder values in .env.example, not real credentials.",
                        found_at=datetime.now()
                    ))
                    break
                    
        except Exception as e:
            print(f"Error analizando .env.example: {e}")
            
        return issues
        
    def _check_nginx_security(self, file_path: Path) -> List[SecurityIssue]:
        """Verifica seguridad de configuración Nginx"""
        
        issues = []
        
        try:
            with open(file_path, 'r') as f:
                content = f.read()
                
            # Verificar si se deshabilita server_tokens
            if 'server_tokens off' not in content:
                issues.append(SecurityIssue(
                    id=f"nginx_tokens_{int(time.time())}",
                    severity="low",
                    category="server",
                    file_path=str(file_path.relative_to(self.project_root)),
                    line_number=0,
                    description="Server tokens not disabled",
                    recommendation="Add 'server_tokens off;' to hide Nginx version information.",
                    found_at=datetime.now()
                ))
                
        except Exception as e:
            print(f"Error analizando nginx.conf: {e}")
            
        return issues
        
    def _check_typescript_security(self, file_path: Path) -> List[SecurityIssue]:
        """Verifica seguridad de configuración TypeScript"""
        
        issues = []
        
        try:
            with open(file_path, 'r') as f:
                ts_config = json.load(f)
                
            # Verificar si se habilita strict mode
            compiler_options = ts_config.get('compilerOptions', {})
            if not compiler_options.get('strict', True):
                issues.append(SecurityIssue(
                    id=f"ts_strict_{int(time.time())}",
                    severity="medium",
                    category="typescript",
                    file_path=str(file_path.relative_to(self.project_root)),
                    line_number=0,
                    description="TypeScript strict mode not enabled",
                    recommendation="Enable strict mode in TypeScript for better type safety.",
                    found_at=datetime.now()
                ))
                
        except Exception as e:
            print(f"Error analizando tsconfig.json: {e}")
            
        return issues
        
    def _check_file_permissions(self) -> List[SecurityIssue]:
        """Verifica permisos de archivos sensibles"""
        
        print("🔐 Verificando permisos de archivos...")
        
        issues = []
        
        # Archivos sensibles que no deben ser world-writable
        sensitive_files = [
            '.env', '.env.production', '.env.staging',
            'id_rsa', 'id_rsa.pub', 'known_hosts',
            'docker-compose.yml', 'Dockerfile'
        ]
        
        for sensitive_file in sensitive_files:
            file_path = self.project_root / sensitive_file
            if file_path.exists():
                try:
                    stat = file_path.stat()
                    mode = oct(stat.st_mode)[-3:]
                    
                    # Verificar si es world-writable
                    if mode.endswith('2') or mode.endswith('6') or mode.endswith('7'):
                        issues.append(SecurityIssue(
                            id=f"perm_{sensitive_file}_{int(time.time())}",
                            severity="high",
                            category="permissions",
                            file_path=str(file_path.relative_to(self.project_root)),
                            line_number=0,
                            description=f"Sensitive file {sensitive_file} is world-writable",
                            recommendation="Remove world-write permissions from sensitive files.",
                            found_at=datetime.now()
                        ))
                        
                except Exception as e:
                    print(f"Error verificando permisos de {sensitive_file}: {e}")
                    
        return issues
        
    def _scan_vulnerable_dependencies(self) -> List[SecurityIssue]:
        """Escanea dependencias vulnerables"""
        
        print("📦 Escaneando dependencias vulnerables...")
        
        issues = []
        
        try:
            # Ejecutar npm audit
            result = subprocess.run(
                ["npm", "audit", "--json"],
                cwd=self.project_root,
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if result.stdout:
                audit_data = json.loads(result.stdout)
                vulnerabilities = audit_data.get('vulnerabilities', {})
                
                for level, vulns in vulnerabilities.items():
                    for vuln in vulns:
                        issues.append(SecurityIssue(
                            id=f"dep_{vuln['name']}_{int(time.time())}",
                            severity=self._map_npm_severity(level),
                            category="dependencies",
                            file_path="package.json",
                            line_number=0,
                            description=f"Vulnerable dependency: {vuln['name']}@{vuln['version']} - {vuln.get('title', 'Unknown')}",
                            recommendation=f"Update {vuln['name']} to version {vuln.get('fixAvailable', {}).get('version', 'latest')}",
                            found_at=datetime.now()
                        ))
                        
        except Exception as e:
            print(f"Error en npm audit: {e}")
            
        return issues
        
    def _map_npm_severity(self, npm_severity: str) -> str:
        """Mapea severidad de npm a nuestra escala"""
        
        mapping = {
            'critical': 'critical',
            'high': 'high',
            'moderate': 'medium',
            'low': 'low'
        }
        
        return mapping.get(npm_severity, 'medium')
        
    def _scan_exposed_config_files(self) -> List[SecurityIssue]:
        """Escanea archivos de configuración expuestos"""
        
        print("📄 Buscando archivos de configuración expuestos...")
        
        issues = []
        
        # Archivos que no deberían estar en el repo
        exposed_files = [
            '.env', '.env.local', '.env.production',
            'config.json', 'secrets.json',
            'private.key', 'certificate.pem'
        ]
        
        for exposed_file in exposed_files:
            file_path = self.project_root / exposed_file
            if file_path.exists():
                issues.append(SecurityIssue(
                    id=f"exposed_{exposed_file}_{int(time.time())}",
                    severity="critical",
                    category="exposed_files",
                    file_path=str(file_path.relative_to(self.project_root)),
                    line_number=0,
                    description=f"Sensitive configuration file exposed: {exposed_file}",
                    recommendation=f"Remove {exposed_file} from repository and add to .gitignore.",
                    found_at=datetime.now()
                ))
                
        return issues
        
    def _generate_security_recommendations(self, issues: List[SecurityIssue]) -> List[str]:
        """Genera recomendaciones de seguridad basadas en issues encontrados"""
        
        recommendations = []
        
        if not issues:
            recommendations.append("✅ No security issues found. Continue following security best practices.")
            return recommendations
            
        # Recomendaciones basadas en categorías
        categories = set(issue.category for issue in issues)
        
        if 'credentials' in categories:
            recommendations.extend([
                "🔐 Move all credentials to environment variables or a secure vault.",
                "🔐 Add .env files to .gitignore immediately.",
                "🔐 Use secret management tools like AWS Secrets Manager or HashiCorp Vault."
            ])
            
        if 'dependencies' in categories:
            recommendations.extend([
                "📦 Run 'npm audit fix' to update vulnerable dependencies.",
                "📦 Set up automated dependency scanning in CI/CD pipeline.",
                "📦 Use tools like Snyk or Dependabot for continuous monitoring."
            ])
            
        if 'docker' in categories:
            recommendations.extend([
                "🐳 Use non-root users in Docker containers.",
                "🐳 Scan Docker images for vulnerabilities using tools like Trivy.",
                "🐳 Use multi-stage builds to minimize attack surface."
            ])
            
        if 'permissions' in categories:
            recommendations.extend([
                "🔐 Review and fix file permissions on sensitive files.",
                "🔐 Use umask to set default secure permissions.",
                "🔐 Implement file permission monitoring."
            ])
            
        # Recomendaciones generales
        recommendations.extend([
            "🛡️ Set up automated security scanning in CI/CD.",
            "🛡️ Implement security headers (CSP, HSTS, etc.).",
            "🛡️ Regular security audits and penetration testing.",
            "🛡️ Keep all dependencies and systems updated."
        ])
        
        return recommendations
        
    def _check_credential_vault_status(self) -> str:
        """Verifica estado del vault de credenciales"""
        
        try:
            vault_path = self.project_root / "config" / "api_keys"
            
            if not vault_path.exists():
                return "missing"
                
            # Verificar permisos
            stat = vault_path.stat()
            mode = oct(stat.st_mode)[-3:]
            
            if mode.endswith('7') or mode.endswith('6'):
                return "insecure"
                
            # Verificar si hay archivos sin cifrar
            for file_path in vault_path.iterdir():
                if file_path.is_file() and not file_path.name.endswith('.enc'):
                    return "unencrypted"
                    
            return "secure"
            
        except Exception as e:
            print(f"Error verificando vault: {e}")
            return "error"
            
    def _save_scan_results(self, results: Dict[str, Any]):
        """Guarda resultados del escaneo"""
        
        try:
            security_dir = self.project_root / ".security"
            security_dir.mkdir(exist_ok=True)
            
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            results_file = security_dir / f"security_scan_{timestamp}.json"
            
            with open(results_file, 'w') as f:
                json.dump(results, f, indent=2, default=str)
                
            print(f"📄 Resultados de seguridad guardados en: {results_file}")
            
        except Exception as e:
            print(f"Error guardando resultados: {e}")
            
    def generate_secure_env_template(self) -> str:
        """Genera plantilla de .env seguro"""
        
        template = """# Environment Variables Template
# Copy this file to .env and fill in actual values
# NEVER commit .env to version control

# Database Configuration
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=your_database_name
DATABASE_USER=your_database_user
DATABASE_PASSWORD=your_secure_password_here

# API Configuration
API_PORT=3000
API_SECRET=your_jwt_secret_here_minimum_32_characters
API_ENCRYPTION_KEY=your_encryption_key_here

# ERPNext Configuration
ERPNEXT_API_KEY=your_erpnext_api_key_here
ERPNEXT_API_SECRET=your_erpnext_api_secret_here
ERPNEXT_URL=http://localhost:9000
ERPNEXT_SITE=frutossecos.erp

# NATS Configuration
NATS_URL=nats://localhost:4222
NATS_JETSTREAM=true

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Security
NODE_ENV=development
CORS_ORIGIN=http://localhost:3001
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
"""
        
        env_template_path = self.project_root / ".env.template"
        
        with open(env_template_path, 'w') as f:
            f.write(template)
            
        print(f"📝 Plantilla .env segura creada: {env_template_path}")
        return str(env_template_path)
        
    def setup_git_secrets(self) -> Dict[str, Any]:
        """Configura git secrets para prevenir commits de credenciales"""
        
        print("🔒 Configurando git secrets...")
        
        results = {
            'git_secrets_installed': False,
            'patterns_added': 0,
            'errors': []
        }
        
        try:
            # Instalar git-secrets
            install_result = subprocess.run(
                ["git", "secrets", "--install"],
                cwd=self.project_root,
                capture_output=True,
                text=True,
                timeout=60
            )
            
            if install_result.returncode == 0:
                results['git_secrets_installed'] = True
                
                # Agregar patrones de secrets
                patterns = [
                    "AKIA[0-9A-Z]{16}",
                    "[0-9a-zA-Z/+]{40}",
                    "password\\s*[:=]\\s*[\"']?[\\w]+",
                    "secret\\s*[:=]\\s*[\"']?[\\w]+",
                    "api[_-]?key\\s*[:=]\\s*[\"']?[\\w]+"
                ]
                
                for pattern in patterns:
                    add_result = subprocess.run(
                        ["git", "secrets", "--add", pattern],
                        cwd=self.project_root,
                        capture_output=True,
                        text=True,
                        timeout=30
                    )
                    
                    if add_result.returncode == 0:
                        results['patterns_added'] += 1
                        
            print(f"✅ Git secrets configurado: {results['patterns_added']} patrones agregados")
            
        except Exception as e:
            results['errors'].append(str(e))
            print(f"Error configurando git secrets: {e}")
            
        return results
        
    def rotate_credentials(self) -> Dict[str, Any]:
        """Rota credenciales expuestas"""
        
        print("🔄 Rotando credenciales expuestas...")
        
        results = {
            'credentials_rotated': 0,
            'files_updated': [],
            'errors': []
        }
        
        try:
            # Encontrar credenciales expuestas
            credential_issues = [issue for issue in self.security_issues if issue.category == 'credentials']
            
            for issue in credential_issues:
                try:
                    file_path = self.project_root / issue.file_path
                    
                    # Leer archivo
                    with open(file_path, 'r') as f:
                        content = f.read()
                        
                    # Generar nueva credencial segura
                    if 'password' in issue.description.lower():
                        new_credential = self._generate_secure_password()
                    elif 'key' in issue.description.lower():
                        new_credential = self._generate_secure_key()
                    else:
                        new_credential = self._generate_secure_token()
                        
                    # Reemplazar credencial expuesta
                    # (Esta es una implementación simplificada)
                    placeholder = f"ROTATED_CREDENTIAL_{int(time.time())}"
                    content = content.replace(issue.description.split(':')[1].strip(), placeholder)
                    
                    # Guardar archivo
                    with open(file_path, 'w') as f:
                        f.write(content)
                        
                    results['credentials_rotated'] += 1
                    results['files_updated'].append(str(issue.file_path))
                    
                    # Guardar nueva credencial en vault
                    self._store_credential_in_vault(issue.file_path, new_credential)
                    
                except Exception as e:
                    results['errors'].append(f"Error rotando {issue.file_path}: {e}")
                    
            print(f"🔄 Credenciales rotadas: {results['credentials_rotated']}")
            
        except Exception as e:
            results['errors'].append(f"Error general: {e}")
            
        return results
        
    def _generate_secure_password(self) -> str:
        """Genera contraseña segura"""
        
        import secrets
        import string
        
        alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
        password = ''.join(secrets.choice(alphabet) for _ in range(16))
        
        return password
        
    def _generate_secure_key(self) -> str:
        """Genera clave segura"""
        
        import secrets
        
        return secrets.token_urlsafe(32)
        
    def _generate_secure_token(self) -> str:
        """Genera token seguro"""
        
        import secrets
        
        return secrets.token_hex(32)
        
    def _store_credential_in_vault(self, file_path: str, credential: str):
        """Almacena credencial en vault"""
        
        try:
            vault_path = self.project_root / "config" / "api_keys"
            vault_path.mkdir(parents=True, exist_ok=True)
            
            # Guardar credencial cifrada (implementación básica)
            credential_file = vault_path / f"credential_{hashlib.md5(file_path.encode()).hexdigest()}.enc"
            
            with open(credential_file, 'w') as f:
                f.write(f"encrypted:{credential}")  # Implementación simplificada
                
        except Exception as e:
            print(f"Error guardando credencial en vault: {e}")

# Ejemplo de uso
if __name__ == "__main__":
    agent = SecurityAgent()
    
    # Ejecutar escaneo completo
    scan_results = agent.scan_project()
    
    print(f"\n🛡️ Resultados del Escaneo de Seguridad:")
    print(f"Issues totales: {scan_results['issues_found']}")
    print(f"Críticos: {scan_results['critical_issues']}")
    print(f"Altos: {scan_results['high_issues']}")
    print(f"Medios: {scan_results['medium_issues']}")
    print(f"Bajos: {scan_results['low_issues']}")
    
    print(f"\n📋 Recomendaciones:")
    for rec in scan_results['recommendations'][:5]:  # Mostrar primeras 5
        print(f"  {rec}")
    
    # Generar plantilla .env segura
    agent.generate_secure_env_template()
    
    # Configurar git secrets
    git_secrets_result = agent.setup_git_secrets()
    print(f"\n🔒 Git secrets: {'✅' if git_secrets_result['git_secrets_installed'] else '❌'}")
    
    # Si hay credenciales expuestas, rotarlas
    if scan_results['critical_issues'] > 0:
        print(f"\n🔄 Rotando credenciales críticas...")
        rotation_result = agent.rotate_credentials()
        print(f"Credenciales rotadas: {rotation_result['credentials_rotated']}")
