import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { Prisma, User, Session } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
export type AuthRequest = Request & { user: User; session: Session };
export const tokenHash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export function equalSecret(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const cookies: unknown = req.cookies;
    const token =
      cookies && typeof cookies === 'object' && 'myuit_session' in cookies
        ? cookies.myuit_session
        : undefined;
    if (typeof token !== 'string' || token.length !== 64)
      throw new UnauthorizedException('Vui lòng đăng nhập.');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: tokenHash(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date())
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn.');
    req.user = session.user;
    req.session = session;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const csrf = req.header('X-CSRF-Token');
      if (!csrf || !equalSecret(csrf, session.csrfToken))
        throw new ForbiddenException('Mã bảo vệ phiên không hợp lệ.');
    }
    return true;
  }
}
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const requestId = randomUUID();
    const response = host.switchToHttp().getResponse<Response>();
    let status = 500;
    let message: unknown = 'Đã xảy ra lỗi máy chủ.';
    let code = 'INTERNAL_ERROR';
    // Express JSON parser errors occur before controller DTO validation.
    if (error instanceof Error && 'type' in error) {
      if (error.type === 'entity.too.large') status = 413;
      if (error.type === 'entity.parse.failed') status = 400;
    }
    if (error instanceof HttpException) {
      status = error.getStatus();
      const body = error.getResponse();
      message =
        typeof body === 'string'
          ? body
          : 'message' in body
            ? body.message
            : error.message;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        status = 409;
        message = 'Dữ liệu đã tồn tại.';
      }
      if (error.code === 'P2025') {
        status = 404;
        message = 'Không tìm thấy dữ liệu.';
      }
    }
    const codes: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHENTICATED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      413: 'PAYLOAD_TOO_LARGE',
      422: 'VALIDATION_ERROR',
      429: 'RATE_LIMITED',
      503: 'DATA_UNAVAILABLE',
    };
    code = codes[status] ?? code;
    if (status === 400) message = 'Yêu cầu hoặc mã dữ liệu không hợp lệ.';
    if (status === 413)
      message =
        host.switchToHttp().getRequest<Request>().path ===
        '/api/v1/timetable-imports/normalized'
          ? 'Dữ liệu thời khóa biểu vượt giới hạn 10 MB.'
          : 'Tệp vượt quá dung lượng cho phép (tối đa 2 MB).';
    if (status === 500)
      console.error(
        JSON.stringify({ event: 'request_failed', requestId, status }),
      );
    response.status(status).json({
      error: {
        code,
        message: Array.isArray(message) ? 'Dữ liệu không hợp lệ.' : message,
        ...(Array.isArray(message) ? { details: message } : {}),
      },
      requestId,
    });
  }
}
