/**
 * 🔐 CURRENT USER DECORATOR - Decorador para extraer usuario del JWT
 * 
 * Extrae el payload del JWT del request actual, incluyendo el sid de ERPNext
 */

import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface CurrentUserPayload {
  user: string;
  fullName: string;
  sid: string;
  iat: number;
  exp: number;
}

export const CurrentUser = createParamDecorator(
  (data: keyof CurrentUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user;

    // Si se especifica un campo específico, devolver solo ese
    if (data && user) {
      return user[data];
    }

    // Devolver todo el payload
    return user;
  },
);

// Decorador específico para obtener solo el sid de ERPNext
export const CurrentSid = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.sid || '';
  },
);

// Decorador específico para obtener el email del usuario
export const CurrentUserEmail = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    return request.user?.user || '';
  },
);
