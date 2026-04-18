import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException
        ? exception.getResponse()
        : { message: 'Internal server error' };

    const normalizedResponse =
      typeof exceptionResponse === 'string'
        ? {
            error:
              HttpStatus[statusCode] ??
              HttpStatus[HttpStatus.INTERNAL_SERVER_ERROR],
            message: exceptionResponse,
          }
        : exceptionResponse;

    const error =
      typeof normalizedResponse === 'object' &&
      normalizedResponse &&
      'error' in normalizedResponse
        ? String(normalizedResponse.error)
        : HttpStatus[statusCode] ??
          HttpStatus[HttpStatus.INTERNAL_SERVER_ERROR];

    const message =
      typeof normalizedResponse === 'object' &&
      normalizedResponse &&
      'message' in normalizedResponse
        ? normalizedResponse.message
        : 'Internal server error';

    response.status(statusCode).json({
      statusCode,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
