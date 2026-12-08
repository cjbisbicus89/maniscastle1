import { Injectable, UnauthorizedException, Logger } from "@nestjs/common";
import { HttpService } from "@nestjs/axios";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { firstValueFrom } from "rxjs";
import { AxiosResponse } from "axios";
import { AuthSecurityService } from "./auth-security.service";

const ERPNEXT_HOST = 'erp.frutossecos.local';
const LOGIN_SUCCESS_MESSAGE = 'Logged In';
const SESSION_PREFIX = 'session-';
const API_TIMEOUT = 10000;
const LOGOUT_TIMEOUT = 5000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly erpNextUrl: string;
  private readonly erpNextHost = ERPNEXT_HOST;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly authSecurityService: AuthSecurityService,
  ) {
    this.erpNextUrl = this.configService.get<string>("ERPNEXT_API_URL") || "http://localhost:8000";
    this.logger.log(`ERPNext URL: ${this.erpNextUrl}`);
  }

  async login(credentials: { usr: string; pwd: string }) {
    const { usr, pwd } = credentials;

    // 1. Verificar si la cuenta está bloqueada temporalmente por superar el máximo de intentos
    await this.authSecurityService.assertNotLocked(usr);

    try {
      const response: AxiosResponse = await firstValueFrom(
        this.httpService.post(
          "/api/method/login",
          `usr=${encodeURIComponent(usr)}&pwd=${encodeURIComponent(pwd)}`,
          {
            baseURL: this.erpNextUrl,
            timeout: API_TIMEOUT,
            headers: {
              "Host": this.erpNextHost,
              "Content-Type": "application/x-www-form-urlencoded",
            },
          },
        ),
      );

      if (response.data?.message !== LOGIN_SUCCESS_MESSAGE) {
        await this.authSecurityService.recordFailedLoginAttempt(usr);
      }

      // Login exitoso: limpiar contador de intentos fallidos
      await this.authSecurityService.resetLoginAttempts(usr);

      // Extract sid from Set-Cookie headers
      let sid = SESSION_PREFIX + Date.now();
      const cookies = response.headers["set-cookie"];
      if (cookies) {
        const sidCookie = (Array.isArray(cookies) ? cookies : [cookies])
          .find((c: string) => c.startsWith("sid="));
        if (sidCookie) {
          sid = sidCookie.split(";")[0].split("=")[1];
        }
      }

      const fullName = response.data.full_name || usr;
      const token = this.generateJWT(usr, fullName, sid);

      this.logger.log(`Login successful for ${usr}`);

      return {
        success: true as const,
        data: {
          accessToken: token,
          expiresIn: 7200,
          user: {
            email: usr,
            fullName,
            image: response.data.user_image || undefined,
            erpnextSid: sid,
          },
        },
      };
    } catch (error: any) {
      // Si ya es la respuesta estructurada de AuthSecurityService (401/423 con intentos restantes), propagarla
      if (error?.getResponse?.()?.maxAttempts !== undefined) {
        throw error;
      }
      this.logger.error(`Login failed for ${usr}: ${(error as Error).message}`);
      await this.authSecurityService.recordFailedLoginAttempt(usr);
    }
  }

  getCurrentUser(tokenPayload: { user: string; fullName: string; sid: string }) {
    return {
      success: true as const,
      data: {
        email: tokenPayload.user,
        fullName: tokenPayload.fullName,
        image: undefined,
        erpnextSid: tokenPayload.sid,
      },
    };
  }

  async logout(sid: string) {
    try {
      await firstValueFrom(
        this.httpService.post("/api/method/logout", null, {
          baseURL: this.erpNextUrl,
          timeout: LOGOUT_TIMEOUT,
          headers: {
            "Host": this.erpNextHost,
            "Cookie": `sid=${sid}`,
          },
        }),
      );
    } catch (error) {
      this.logger.warn(`ERPNext logout call failed (non-critical): ${(error as Error).message}`);
    }

    return {
      success: true as const,
      message: "Logged out successfully",
    };
  }

  private generateJWT(user: string, fullName: string, sid: string): string {
    const payload = { user, fullName, sid };
    return this.jwtService.sign(payload);
  }

  decodeToken(token: string): { user: string; fullName: string; sid: string } | null {
    try {
      return this.jwtService.verify(token);
    } catch (error) {
      this.logger.warn(`Invalid token: ${(error as Error).message}`);
      return null;
    }
  }
}