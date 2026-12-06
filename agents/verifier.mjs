#!/usr/bin/env node
/**
 * 🔒 VERIFIER AGENT — Chaos Monkey + Gatekeeper (Agente 10)
 *
 * Valida TODO el código implementado contra las reglas definidas en:
 *   .cursor/rules/*.md
 *
 * Categorías validadas:
 *   🔴 CRITICAL   — BFF obligatorio, ERPNext auth, no Clerk, no duplicar entidades
 *   🟡 ARCHITECTURE — Clean Architecture, SOLID, DI, no layer jumping
 *   🟢 FRONTEND    — Responsive, accesibilidad, TypeScript estricto, Tailwind
 *   🔵 QUALITY     — Anti-patterns, Zod, compliance metrics
 *   🛡️ SECURITY    — Credenciales, .env, .gitignore, CORS
 *   🐳 DOCKER      — Env vars parametrizadas, servicios, networking
 *
 * Ejecución:  node agents/verifier.mjs
 * Dentro de Docker:  docker exec erp-bff node /app/../agents/verifier.mjs
 */

import { readFileSync, readdirSync, existsSync, writeFileSync, statSync, mkdirSync } from 'fs';
import { join, extname, relative } from 'path';

// ─── CONFIG ────────────────────────────────────────────────────────────────────
const PROJECT_ROOT = process.env.PROJECT_ROOT || process.cwd().replace(/\\/g, '/');
const FRONTEND_SRC = join(PROJECT_ROOT, 'frontend', 'src');
const BFF_SRC = join(PROJECT_ROOT, 'bff', 'src');
const DOCKER_COMPOSE = join(PROJECT_ROOT, 'docker-compose.yml');
const GITIGNORE = join(PROJECT_ROOT, '.gitignore');
const ENV_FILE = join(PROJECT_ROOT, '.env');
const RULES_DIR = join(PROJECT_ROOT, '.cursor', 'rules');
const REPORT_DIR = join(PROJECT_ROOT, 'reports');

// ─── UTILITIES ─────────────────────────────────────────────────────────────────

function getAllFiles(dir, extensions = ['.ts', '.tsx'], result = []) {
  if (!existsSync(dir)) return result;
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === 'dist') continue;
      getAllFiles(fullPath, extensions, result);
    } else if (extensions.includes(extname(entry.name))) {
      result.push(fullPath);
    }
  }
  return result;
}

function readFileSafe(filePath) {
  try {
    return readFileSync(filePath, 'utf-8');
  } catch {
    return '';
  }
}

function grepFiles(files, pattern, options = {}) {
  const matches = [];
  const regex = pattern instanceof RegExp ? pattern : new RegExp(pattern, options.flags || 'gi');
  for (const file of files) {
    const content = readFileSafe(file);
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (regex.test(lines[i])) {
        matches.push({
          file: relative(PROJECT_ROOT, file).replace(/\\/g, '/'),
          line: i + 1,
          content: lines[i].trim().substring(0, 120),
        });
      }
      regex.lastIndex = 0; // reset for global regex
    }
  }
  return matches;
}

function countMethods(content) {
  // Count method-like patterns in a class
  const methodPatterns = /(?:async\s+)?(?:private\s+|public\s+|protected\s+)?(?:static\s+)?[a-zA-Z_]\w*\s*\([^)]*\)\s*(?::\s*[^{]+)?\s*\{/g;
  return (content.match(methodPatterns) || []).length;
}

function getFunctionLengths(content, filePath) {
  const violations = [];
  const lines = content.split('\n');
  let braceCount = 0;
  let funcStart = -1;
  let funcName = '';
  const funcPattern = /(?:function\s+(\w+)|(?:async\s+)?(\w+)\s*(?:=\s*(?:async\s*)?\([^)]*\)\s*=>|(?:\([^)]*\))\s*(?::\s*[^{]+)?\s*\{))/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (funcStart === -1) {
      const match = line.match(funcPattern);
      if (match && (line.includes('{') || line.includes('=>'))) {
        funcName = match[1] || match[2] || 'anonymous';
        funcStart = i;
        braceCount = 0;
      }
    }
    if (funcStart !== -1) {
      for (const ch of line) {
        if (ch === '{') braceCount++;
        if (ch === '}') braceCount--;
      }
      if (braceCount <= 0 && funcStart !== i) {
        const length = i - funcStart + 1;
        if (length > 20) {
          violations.push({
            file: relative(PROJECT_ROOT, filePath).replace(/\\/g, '/'),
            function: funcName,
            lines: length,
            startLine: funcStart + 1,
          });
        }
        funcStart = -1;
      }
    }
  }
  return violations;
}

// ─── CHECK DEFINITIONS ─────────────────────────────────────────────────────────

class Verifier {
  constructor() {
    this.results = {};
    this.frontendFiles = getAllFiles(FRONTEND_SRC, ['.ts', '.tsx']);
    this.bffFiles = getAllFiles(BFF_SRC, ['.ts']);
    this.allFiles = [...this.frontendFiles, ...this.bffFiles];
    this.dockerCompose = readFileSafe(DOCKER_COMPOSE);
    this.gitignore = readFileSafe(GITIGNORE);
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🔴 CRITICAL RULES (.cursor/rules/🔴_CRITICAL.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkCritical() {
    const checks = {};

    // 1. No @clerk imports in frontend
    const clerkMatches = grepFiles(this.frontendFiles, /@clerk/);
    checks['no_clerk_imports'] = {
      rule: '🔴 CRITICAL: No Clerk dependencies',
      passed: clerkMatches.length === 0,
      details: clerkMatches.length === 0
        ? '0 references to @clerk found'
        : `${clerkMatches.length} Clerk references found`,
      violations: clerkMatches,
      severity: 'critical',
    };

    // 2. Frontend NEVER accesses ERPNext directly
    const directErpnext = grepFiles(this.frontendFiles, /erpnext[:\s]*[89]000|http:\/\/erpnext/);
    // Filter out text-only mentions (UI strings)
    const realDirectAccess = directErpnext.filter(m =>
      m.content.includes('fetch') || m.content.includes('axios') ||
      m.content.includes('http://erpnext') || m.content.includes('import')
    );
    checks['no_direct_erpnext'] = {
      rule: '🔴 CRITICAL: Frontend NUNCA accede directamente a ERPNext',
      passed: realDirectAccess.length === 0,
      details: realDirectAccess.length === 0
        ? 'Frontend does not connect directly to ERPNext'
        : `${realDirectAccess.length} direct ERPNext access found`,
      violations: realDirectAccess,
      severity: 'critical',
    };

    // 3. All frontend API calls go through BFF (apiClient or NEXT_PUBLIC_API_URL)
    const directFetches = grepFiles(this.frontendFiles, /fetch\s*\(\s*['"`]http/);
    const nonBffFetches = directFetches.filter(m =>
      !m.content.includes('NEXT_PUBLIC_API_URL') &&
      !m.content.includes('localhost:3000') &&
      !m.content.includes('github.com') // template code exception
    );
    checks['bff_only_gateway'] = {
      rule: '🔴 CRITICAL: BFF es la ÚNICA puerta de entrada',
      passed: nonBffFetches.length === 0,
      details: nonBffFetches.length === 0
        ? 'All API calls route through BFF'
        : `${nonBffFetches.length} calls bypass BFF`,
      violations: nonBffFetches,
      severity: 'critical',
    };

    // 4. Auth uses ERPNext (check auth types reference erpnextSid)
    const authTypes = readFileSafe(join(FRONTEND_SRC, 'features', 'auth', 'types', 'auth.types.ts'));
    const hasErpnextAuth = authTypes.includes('erpnextSid') || authTypes.includes('ERPNext');
    checks['erpnext_auth_source'] = {
      rule: '🔴 CRITICAL: ERPNext es fuente única de autenticación',
      passed: hasErpnextAuth,
      details: hasErpnextAuth
        ? 'Auth types reference ERPNext (erpnextSid)'
        : 'Auth types do NOT reference ERPNext',
      violations: hasErpnextAuth ? [] : [{ file: 'frontend/src/features/auth/types/auth.types.ts', line: 0, content: 'Missing erpnextSid' }],
      severity: 'critical',
    };

    // 5. No duplicate ERPNext entities in PostgreSQL (no users/items/stock tables in BFF entities)
    const entityFiles = getAllFiles(join(BFF_SRC, 'modules'), ['.ts']).filter(f =>
      f.includes('entity') || f.includes('entities')
    );
    const forbiddenEntities = [];
    for (const file of entityFiles) {
      const content = readFileSafe(file);
      const forbidden = ['users', 'items', 'products', 'stock', 'customers', 'suppliers'];
      for (const entity of forbidden) {
        const tableMatch = content.match(new RegExp(`@Entity\\(['"\`]${entity}['"\`]\\)`, 'i'));
        if (tableMatch) {
          forbiddenEntities.push({
            file: relative(PROJECT_ROOT, file).replace(/\\/g, '/'),
            line: 0,
            content: `Duplicates ERPNext entity: ${entity}`,
          });
        }
      }
    }
    checks['no_duplicate_entities'] = {
      rule: '🔴 CRITICAL: NO duplicar entidades de ERPNext en PostgreSQL',
      passed: forbiddenEntities.length === 0,
      details: forbiddenEntities.length === 0
        ? 'No ERPNext entities duplicated in BFF DB'
        : `${forbiddenEntities.length} duplicated entities found`,
      violations: forbiddenEntities,
      severity: 'critical',
    };

    // 6. Credentials NOT hardcoded in docker-compose
    const hardcodedCreds = [];
    const credPatterns = [
      /password:\s+[^${\s]/i,
      /PASSWORD[=:]\s*[^${\s]/i,
      /SECRET[=:]\s*[^${\s]/i,
      /API_KEY[=:]\s*[^${\s]/i,
    ];
    const composeLines = this.dockerCompose.split('\n');
    for (let i = 0; i < composeLines.length; i++) {
      const line = composeLines[i];
      for (const pat of credPatterns) {
        if (pat.test(line) && !line.trim().startsWith('#')) {
          hardcodedCreds.push({
            file: 'docker-compose.yml',
            line: i + 1,
            content: line.trim().substring(0, 80),
          });
          break;
        }
      }
    }
    checks['no_hardcoded_credentials'] = {
      rule: '🔴 CRITICAL: Credenciales en variables de entorno, no hardcodeadas',
      passed: hardcodedCreds.length === 0,
      details: hardcodedCreds.length === 0
        ? 'All credentials use ${VAR} references'
        : `${hardcodedCreds.length} hardcoded credentials in docker-compose`,
      violations: hardcodedCreds,
      severity: 'critical',
    };

    this.results['🔴 CRITICAL'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🟡 ARCHITECTURE (.cursor/rules/🟡_ARCHITECTURE.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkArchitecture() {
    const checks = {};

    // 1. SRP: Functions < 20 lines
    const longFunctions = [];
    for (const file of this.bffFiles) {
      const content = readFileSafe(file);
      longFunctions.push(...getFunctionLengths(content, file));
    }
    checks['srp_function_length'] = {
      rule: '🟡 SOLID/SRP: Funciones < 20 líneas',
      passed: longFunctions.length === 0,
      details: longFunctions.length === 0
        ? 'All BFF functions are under 20 lines'
        : `${longFunctions.length} functions exceed 20 lines`,
      violations: longFunctions.map(v => ({
        file: v.file,
        line: v.startLine,
        content: `${v.function}() has ${v.lines} lines (max 20)`,
      })),
      severity: 'warning',
    };

    // 2. DIP: Constructor injection (check for `new SomeService()` anti-pattern)
    const concreteInstances = grepFiles(this.bffFiles, /private\s+\w+\s*=\s*new\s+/);
    checks['dependency_injection'] = {
      rule: '🟡 SOLID/DIP: Inyección de dependencias (no instancias concretas)',
      passed: concreteInstances.length === 0,
      details: concreteInstances.length === 0
        ? 'No concrete instantiations found (DI compliant)'
        : `${concreteInstances.length} concrete instantiations found`,
      violations: concreteInstances,
      severity: 'warning',
    };

    // 3. No Layer Jumping (controllers importing repositories directly)
    const controllerFiles = this.bffFiles.filter(f =>
      f.includes('controller') && !f.includes('.spec.')
    );
    const layerJumps = grepFiles(controllerFiles, /Repository|TypeOrmModule|InjectRepository|\.query\(/);
    checks['no_layer_jumping'] = {
      rule: '🟡 ARCHITECTURE: No Layer Jumping (Controller → UseCase → Repository)',
      passed: layerJumps.length === 0,
      details: layerJumps.length === 0
        ? 'Controllers do not access repositories directly'
        : `${layerJumps.length} layer jumps detected`,
      violations: layerJumps,
      severity: 'warning',
    };

    // 4. BFF module structure exists
    const bffModuleDirs = ['modules', 'common'].map(d => join(BFF_SRC, d));
    const missingDirs = bffModuleDirs.filter(d => !existsSync(d));
    checks['bff_module_structure'] = {
      rule: '🟡 ARCHITECTURE: Estructura de módulos BFF',
      passed: missingDirs.length === 0,
      details: missingDirs.length === 0
        ? 'BFF has modules/ and common/ directories'
        : `Missing: ${missingDirs.map(d => relative(PROJECT_ROOT, d)).join(', ')}`,
      violations: missingDirs.map(d => ({
        file: relative(PROJECT_ROOT, d).replace(/\\/g, '/'),
        line: 0,
        content: 'Directory missing',
      })),
      severity: 'warning',
    };

    this.results['🟡 ARCHITECTURE'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🟢 FRONTEND (.cursor/rules/🟢_FRONTEND.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkFrontend() {
    const checks = {};

    // 1. No `any` type in frontend
    const anyTypes = grepFiles(this.frontendFiles, /:\s*any\b/);
    // Filter false positives (comments, type guards)
    const realAny = anyTypes.filter(m =>
      !m.content.trimStart().startsWith('//') &&
      !m.content.trimStart().startsWith('*') &&
      !m.content.includes('// eslint') &&
      !m.content.includes('as any') === false // keep `as any` as violation
    );
    checks['no_any_type'] = {
      rule: '🟢 FRONTEND: Tipado estricto (no `any`)',
      passed: realAny.length === 0,
      details: realAny.length === 0
        ? 'No `any` types found in frontend'
        : `${realAny.length} \`any\` type usages found`,
      violations: realAny.slice(0, 10), // top 10
      severity: 'warning',
    };

    // 2. No inline styles
    const inlineStyles = grepFiles(this.frontendFiles, /style\s*=\s*\{\{/);
    checks['no_inline_styles'] = {
      rule: '🟢 FRONTEND: Usar Tailwind, no inline styles',
      passed: inlineStyles.length === 0,
      details: inlineStyles.length === 0
        ? 'No inline styles found'
        : `${inlineStyles.length} inline styles found (use Tailwind)`,
      violations: inlineStyles.slice(0, 10),
      severity: 'warning',
    };

    // 3. Accessibility: buttons/links have aria-label or aria attributes
    const authComponents = this.frontendFiles.filter(f =>
      f.includes('LoginForm') || f.includes('AuthGuard') || f.includes('LogoutButton')
    );
    const ariaUsage = grepFiles(authComponents, /aria-label|aria-describedby|role=/);
    checks['accessibility_aria'] = {
      rule: '🟢 FRONTEND: Accesibilidad WCAG 2.1 (ARIA labels)',
      passed: ariaUsage.length > 0,
      details: ariaUsage.length > 0
        ? `${ariaUsage.length} ARIA attributes found in auth components`
        : 'No ARIA attributes found in auth components',
      violations: ariaUsage.length > 0 ? [] : [{ file: 'auth components', line: 0, content: 'Missing ARIA' }],
      severity: 'warning',
    };

    // 4. Responsive classes (sm:, md:, lg:)
    const responsiveUsage = grepFiles(this.frontendFiles, /className.*(?:sm:|md:|lg:)/);
    checks['responsive_design'] = {
      rule: '🟢 FRONTEND: Responsive design (mobile first breakpoints)',
      passed: responsiveUsage.length > 0,
      details: `${responsiveUsage.length} responsive class usages found`,
      violations: responsiveUsage.length > 0 ? [] : [{ file: 'frontend', line: 0, content: 'No responsive classes' }],
      severity: 'warning',
    };

    // 5. React Query / TanStack for data fetching
    const reactQueryUsage = grepFiles(this.frontendFiles, /useQuery|useMutation|useQueryClient/);
    checks['react_query_usage'] = {
      rule: '🟢 FRONTEND: TanStack Query para data fetching',
      passed: reactQueryUsage.length > 0,
      details: `${reactQueryUsage.length} React Query hooks found`,
      violations: reactQueryUsage.length > 0 ? [] : [{ file: 'frontend', line: 0, content: 'No React Query usage' }],
      severity: 'warning',
    };

    // 6. Zod validation in frontend
    const zodUsage = grepFiles(this.frontendFiles, /z\.(object|string|number|enum|array)\(/);
    checks['zod_validation'] = {
      rule: '🟢 FRONTEND: Validación con Zod',
      passed: zodUsage.length > 0,
      details: `${zodUsage.length} Zod schema definitions found`,
      violations: zodUsage.length > 0 ? [] : [{ file: 'frontend', line: 0, content: 'No Zod schemas' }],
      severity: 'warning',
    };

    this.results['🟢 FRONTEND'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🔵 QUALITY (.cursor/rules/🔵_QUALITY.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkQuality() {
    const checks = {};

    // 1. No God Objects (classes with > 10 methods)
    const godObjects = [];
    for (const file of this.bffFiles) {
      const content = readFileSafe(file);
      // Find classes
      const classMatch = content.match(/class\s+(\w+)/g);
      if (classMatch) {
        for (const cm of classMatch) {
          const className = cm.replace('class ', '');
          const methodCount = countMethods(content);
          if (methodCount > 10) {
            godObjects.push({
              file: relative(PROJECT_ROOT, file).replace(/\\/g, '/'),
              line: 0,
              content: `${className} has ${methodCount} methods (max 10)`,
            });
          }
        }
      }
    }
    checks['no_god_objects'] = {
      rule: '🔵 QUALITY: No God Objects (< 10 métodos por clase)',
      passed: godObjects.length === 0,
      details: godObjects.length === 0
        ? 'No God Objects detected'
        : `${godObjects.length} God Objects found`,
      violations: godObjects,
      severity: 'warning',
    };

    // 2. TypeScript strict mode
    const tsConfigPath = join(PROJECT_ROOT, 'frontend', 'tsconfig.json');
    const tsConfig = readFileSafe(tsConfigPath);
    const strictMode = tsConfig.includes('"strict"') && tsConfig.includes('true');
    checks['typescript_strict'] = {
      rule: '🔵 QUALITY: TypeScript strict mode',
      passed: strictMode,
      details: strictMode
        ? 'tsconfig.json has strict: true'
        : 'tsconfig.json missing strict: true',
      violations: strictMode ? [] : [{ file: 'frontend/tsconfig.json', line: 0, content: 'strict mode not enabled' }],
      severity: 'warning',
    };

    // 3. No console.log in production code (BFF)
    const consoleLogs = grepFiles(this.bffFiles, /console\.(log|warn|error)\(/);
    const nonTestLogs = consoleLogs.filter(m => !m.file.includes('.spec.') && !m.file.includes('test'));
    checks['no_console_log'] = {
      rule: '🔵 QUALITY: No console.log en código de producción (usar Logger)',
      passed: nonTestLogs.length <= 5, // allow some logging
      details: `${nonTestLogs.length} console.log statements found in BFF`,
      violations: nonTestLogs.slice(0, 10),
      severity: 'info',
    };

    this.results['🔵 QUALITY'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🛡️ SECURITY
  // ════════════════════════════════════════════════════════════════════════════

  checkSecurity() {
    const checks = {};

    // 1. .env in .gitignore
    const envInGitignore = this.gitignore.includes('.env');
    checks['env_in_gitignore'] = {
      rule: '🛡️ SECURITY: .env en .gitignore',
      passed: envInGitignore,
      details: envInGitignore
        ? '.env is listed in .gitignore'
        : '.env is NOT in .gitignore — credentials exposed!',
      violations: envInGitignore ? [] : [{ file: '.gitignore', line: 0, content: 'Missing .env entry' }],
      severity: 'critical',
    };

    // 2. .env file exists
    const envExists = existsSync(ENV_FILE);
    checks['env_file_exists'] = {
      rule: '🛡️ SECURITY: .env file exists with credentials',
      passed: envExists,
      details: envExists
        ? '.env file exists'
        : '.env file missing — docker-compose cannot resolve variables',
      violations: envExists ? [] : [{ file: '.env', line: 0, content: 'File missing' }],
      severity: 'critical',
    };

    // 3. No process.env of secrets in frontend (only NEXT_PUBLIC_* allowed)
    const processEnvUsage = grepFiles(this.frontendFiles, /process\.env\./);
    const nonPublicEnv = processEnvUsage.filter(m =>
      !m.content.includes('NEXT_PUBLIC_') &&
      !m.content.includes('NODE_ENV') &&
      !m.content.includes('NEXT_RUNTIME') &&
      !m.content.includes('SENTRY')
    );
    checks['no_server_secrets_in_frontend'] = {
      rule: '🛡️ SECURITY: No server secrets en frontend (solo NEXT_PUBLIC_*)',
      passed: nonPublicEnv.length === 0,
      details: nonPublicEnv.length === 0
        ? 'Only NEXT_PUBLIC_* env vars used in frontend'
        : `${nonPublicEnv.length} non-public env vars exposed`,
      violations: nonPublicEnv,
      severity: 'critical',
    };

    // 4. JWT_SECRET placeholder check
    const envContent = readFileSafe(ENV_FILE);
    const jwtSecretLine = envContent.split('\n').find(l => l.startsWith('JWT_SECRET='));
    const isPlaceholder = jwtSecretLine && (
      jwtSecretLine.includes('change_me') ||
      jwtSecretLine.includes('CAMBIAR') ||
      jwtSecretLine.includes('your_')
    );
    checks['jwt_secret_set'] = {
      rule: '🛡️ SECURITY: JWT_SECRET configurado (no placeholder)',
      passed: !isPlaceholder && !!jwtSecretLine,
      details: isPlaceholder
        ? 'JWT_SECRET is still a placeholder — change before production!'
        : jwtSecretLine ? 'JWT_SECRET is configured' : 'JWT_SECRET not found in .env',
      violations: isPlaceholder ? [{ file: '.env', line: 0, content: jwtSecretLine }] : [],
      severity: 'warning',
    };

    this.results['🛡️ SECURITY'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🐳 DOCKER
  // ════════════════════════════════════════════════════════════════════════════

  checkDocker() {
    const checks = {};

    // 1. All 7 services defined
    const requiredServices = ['mariadb', 'erpnext', 'redis', 'postgres', 'nats', 'nestjs-bff', 'frontend'];
    const missingServices = requiredServices.filter(s => !this.dockerCompose.includes(`${s}:`));
    checks['all_services_defined'] = {
      rule: '🐳 DOCKER: 7 servicios definidos en docker-compose',
      passed: missingServices.length === 0,
      details: missingServices.length === 0
        ? 'All 7 services defined'
        : `Missing services: ${missingServices.join(', ')}`,
      violations: missingServices.map(s => ({ file: 'docker-compose.yml', line: 0, content: `Missing: ${s}` })),
      severity: 'critical',
    };

    // 2. Network configured
    const hasNetwork = this.dockerCompose.includes('erp-network');
    checks['network_configured'] = {
      rule: '🐳 DOCKER: Red erp-network configurada',
      passed: hasNetwork,
      details: hasNetwork ? 'erp-network bridge defined' : 'Missing erp-network',
      violations: hasNetwork ? [] : [{ file: 'docker-compose.yml', line: 0, content: 'Missing network' }],
      severity: 'critical',
    };

    // 3. Frontend port mapping 3001:3000
    const frontendPort = this.dockerCompose.includes('3001:3000');
    checks['frontend_port'] = {
      rule: '🐳 DOCKER: Frontend accesible en localhost:3001',
      passed: frontendPort,
      details: frontendPort ? 'Port mapping 3001:3000 configured' : 'Frontend port mapping missing',
      violations: frontendPort ? [] : [{ file: 'docker-compose.yml', line: 0, content: 'Missing 3001:3000' }],
      severity: 'warning',
    };

    // 4. BFF port mapping 3000:3000
    const bffPort = this.dockerCompose.includes('3000:3000');
    checks['bff_port'] = {
      rule: '🐳 DOCKER: BFF accesible en localhost:3000',
      passed: bffPort,
      details: bffPort ? 'Port mapping 3000:3000 configured' : 'BFF port mapping missing',
      violations: bffPort ? [] : [{ file: 'docker-compose.yml', line: 0, content: 'Missing 3000:3000' }],
      severity: 'warning',
    };

    // 5. Env vars use ${} interpolation (no hardcoded in compose)
    const envVarPattern = /\$\{[A-Z_]+\}/g;
    const envVarCount = (this.dockerCompose.match(envVarPattern) || []).length;
    checks['env_var_interpolation'] = {
      rule: '🐳 DOCKER: Variables de entorno parametrizadas con ${}',
      passed: envVarCount >= 10,
      details: `${envVarCount} parametrized env vars found in docker-compose`,
      violations: envVarCount < 10 ? [{ file: 'docker-compose.yml', line: 0, content: 'Too few ${} vars' }] : [],
      severity: 'warning',
    };

    this.results['🐳 DOCKER'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🟢 AGENTS (.cursor/rules/🟢_AGENTS.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkAgents() {
    const checks = {};

    // 1. All 13 agents have files
    const agentsDir = join(PROJECT_ROOT, 'agents');
    const agentFiles = existsSync(agentsDir)
      ? readdirSync(agentsDir).filter(f => f.endsWith('.py') || f.endsWith('.ts') || f.endsWith('.mjs'))
      : [];
    checks['agents_defined'] = {
      rule: '🟢 AGENTS: Agentes implementados en /agents',
      passed: agentFiles.length >= 10,
      details: `${agentFiles.length} agent files found: ${agentFiles.join(', ')}`,
      violations: agentFiles.length < 10 ? [{ file: 'agents/', line: 0, content: `Only ${agentFiles.length} agents` }] : [],
      severity: 'info',
    };

    // 2. AGENTS.md exists
    const agentsMd = existsSync(join(PROJECT_ROOT, 'AGENTS.md'));
    checks['agents_md'] = {
      rule: '🟢 AGENTS: AGENTS.md definido',
      passed: agentsMd,
      details: agentsMd ? 'AGENTS.md exists' : 'AGENTS.md missing',
      violations: agentsMd ? [] : [{ file: 'AGENTS.md', line: 0, content: 'File missing' }],
      severity: 'info',
    };

    // 3. Specs directory has content
    const specsDir = join(PROJECT_ROOT, 'specs');
    const specFiles = existsSync(specsDir) ? readdirSync(specsDir).filter(f => f.endsWith('.md')) : [];
    checks['specs_defined'] = {
      rule: '🟢 AGENTS: SPECs definidos en /specs',
      passed: specFiles.length > 0,
      details: specFiles.length > 0
        ? `${specFiles.length} spec files: ${specFiles.join(', ')}`
        : 'No spec files found',
      violations: specFiles.length === 0 ? [{ file: 'specs/', line: 0, content: 'Empty' }] : [],
      severity: 'warning',
    };

    this.results['🟢 AGENTS'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // 🟣 DOMAIN (.cursor/rules/🟣_DOMAIN.md)
  // ════════════════════════════════════════════════════════════════════════════

  checkDomain() {
    const checks = {};

    // 1. Zod schemas exist in BFF for validation
    const bffZod = grepFiles(this.bffFiles, /z\.(object|string|number|enum)\(/);
    checks['bff_zod_validation'] = {
      rule: '🟣 DOMAIN: Validación Zod en BFF',
      passed: bffZod.length > 0,
      details: `${bffZod.length} Zod schemas found in BFF`,
      violations: bffZod.length === 0 ? [{ file: 'bff/src', line: 0, content: 'No Zod schemas' }] : [],
      severity: 'info',
    };

    // 2. Auth module exists in BFF
    const authModule = existsSync(join(BFF_SRC, 'modules', 'auth'));
    checks['auth_module_exists'] = {
      rule: '🟣 DOMAIN: Módulo auth existe en BFF',
      passed: authModule,
      details: authModule ? 'Auth module exists at bff/src/modules/auth' : 'Auth module missing',
      violations: authModule ? [] : [{ file: 'bff/src/modules/auth', line: 0, content: 'Directory missing' }],
      severity: 'critical',
    };

    this.results['🟣 DOMAIN'] = checks;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RUN ALL + REPORT
  // ════════════════════════════════════════════════════════════════════════════

  run() {
    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  🔒 VERIFIER AGENT — Validación completa de reglas');
    console.log('  📁 Proyecto: ERP Frutos Secos');
    console.log(`  📂 Root: ${PROJECT_ROOT}`);
    console.log(`  📅 ${new Date().toISOString()}`);
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');

    console.log(`📄 Archivos escaneados: ${this.frontendFiles.length} frontend + ${this.bffFiles.length} BFF`);
    console.log('');

    this.checkCritical();
    this.checkArchitecture();
    this.checkFrontend();
    this.checkQuality();
    this.checkSecurity();
    this.checkDocker();
    this.checkAgents();
    this.checkDomain();

    this.printReport();
    this.saveReport();
  }

  printReport() {
    let totalChecks = 0;
    let passedChecks = 0;
    let criticalFails = 0;

    for (const [category, checks] of Object.entries(this.results)) {
      console.log(`\n┌─── ${category} ${'─'.repeat(Math.max(0, 55 - category.length))}┐`);

      for (const [name, check] of Object.entries(checks)) {
        totalChecks++;
        const icon = check.passed ? '✅' : (check.severity === 'critical' ? '🔴' : check.severity === 'warning' ? '🟡' : '🔵');
        if (check.passed) passedChecks++;
        if (!check.passed && check.severity === 'critical') criticalFails++;

        console.log(`  ${icon} ${check.rule}`);
        console.log(`     ${check.details}`);

        if (check.violations.length > 0 && !check.passed) {
          for (const v of check.violations.slice(0, 3)) {
            console.log(`     ↳ ${v.file}:${v.line} — ${v.content}`);
          }
          if (check.violations.length > 3) {
            console.log(`     ↳ ... y ${check.violations.length - 3} más`);
          }
        }
      }

      console.log(`└${'─'.repeat(60)}┘`);
    }

    // Summary
    const score = Math.round((passedChecks / totalChecks) * 100);
    const canMerge = criticalFails === 0 && score >= 85;

    console.log('');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  📊 RESUMEN FINAL');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Total checks:     ${totalChecks}`);
    console.log(`  Passed:           ${passedChecks} ✅`);
    console.log(`  Failed:           ${totalChecks - passedChecks} ❌`);
    console.log(`  Critical fails:   ${criticalFails} 🔴`);
    console.log(`  Score:            ${score}%`);
    console.log('');
    console.log(`  🎯 PUEDE HACER MERGE: ${canMerge ? '✅ SÍ' : '❌ NO'}`);
    if (!canMerge) {
      console.log(`     Razón: ${criticalFails > 0 ? `${criticalFails} falla(s) crítica(s)` : `Score ${score}% < 85%`}`);
    }
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('');
  }

  saveReport() {
    try {
      if (!existsSync(REPORT_DIR)) {
        mkdirSync(REPORT_DIR, { recursive: true });
      }
    } catch {}

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportPath = join(PROJECT_ROOT, `verification_report_${timestamp}.json`);

    const report = {
      timestamp: new Date().toISOString(),
      project: 'ERP Frutos Secos',
      root: PROJECT_ROOT,
      filesScanned: {
        frontend: this.frontendFiles.length,
        bff: this.bffFiles.length,
      },
      results: this.results,
      summary: this.getSummary(),
    };

    try {
      writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`📄 Reporte guardado: ${reportPath}`);
    } catch (e) {
      console.log(`⚠️ No se pudo guardar reporte: ${e.message}`);
    }
  }

  getSummary() {
    let totalChecks = 0;
    let passedChecks = 0;
    let criticalFails = 0;
    const failedRules = [];

    for (const [category, checks] of Object.entries(this.results)) {
      for (const [name, check] of Object.entries(checks)) {
        totalChecks++;
        if (check.passed) passedChecks++;
        if (!check.passed) {
          if (check.severity === 'critical') criticalFails++;
          failedRules.push(check.rule);
        }
      }
    }

    const score = Math.round((passedChecks / totalChecks) * 100);
    return {
      totalChecks,
      passedChecks,
      failedChecks: totalChecks - passedChecks,
      criticalFails,
      score,
      canMerge: criticalFails === 0 && score >= 85,
      failedRules,
    };
  }
}

// ─── MAIN ──────────────────────────────────────────────────────────────────────

const verifier = new Verifier();
verifier.run();
