import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

const grpcToHttp: Record<number, number> = {
  1: HttpStatus.REQUEST_TIMEOUT,
  2: HttpStatus.INTERNAL_SERVER_ERROR,
  3: HttpStatus.BAD_REQUEST,
  4: HttpStatus.GATEWAY_TIMEOUT,
  5: HttpStatus.NOT_FOUND,
  6: HttpStatus.CONFLICT,
  7: HttpStatus.FORBIDDEN,
  8: HttpStatus.TOO_MANY_REQUESTS,
  9: HttpStatus.BAD_REQUEST,
  10: HttpStatus.CONFLICT,
  11: HttpStatus.BAD_REQUEST,
  12: HttpStatus.NOT_IMPLEMENTED,
  13: HttpStatus.INTERNAL_SERVER_ERROR,
  14: HttpStatus.SERVICE_UNAVAILABLE,
  16: HttpStatus.UNAUTHORIZED,
};

@Catch()
export class GrpcExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GrpcExceptionFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const message = typeof res === 'string' ? res : (res as any).message;
      return response.status(status).json({ message });
    }

    const grpcCode = exception?.code;
    const message = exception?.details || exception?.message || 'Internal server error';
    const httpStatus = grpcToHttp[grpcCode] ?? HttpStatus.INTERNAL_SERVER_ERROR;

    if (httpStatus === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception);
    }

    response.status(httpStatus).json({ message });
  }
}
