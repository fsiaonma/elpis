import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { LoggerProvider } from '../../extend/logger.provider';

function viewPageOf(url: string): string | undefined {
  const pathname = url.split(/[?#]/)[0] ?? '';
  return pathname.match(/^\/view\/([^/]+)/)?.[1];
}

/** 请求的页面与 homePage 是否指向同一个页面模板（/view/<page>）。 */
export function isSameViewPage(requestPath: string, homePage: string): boolean {
  const requested = viewPageOf(requestPath);
  return requested !== undefined && requested === viewPageOf(homePage);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTemplateMissingPage(requestPath: string, detail: string): string {
  return [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8"><title>Page template not found</title></head>',
    '<body style="font-family: sans-serif; padding: 40px; line-height: 1.6;">',
    '<h2>Page template not found / 页面模板不存在</h2>',
    `<p>Requested: <code>${escapeHtml(requestPath)}</code></p>`,
    `<p><code>${escapeHtml(detail)}</code></p>`,
    '<p>The front end has not been built yet. Run the front-end build of this project ',
    '(the script that calls <code>frontendBuild</code>) and reload this page.</p>',
    '<p>前端产物尚未生成。请先执行本项目的前端构建（调用 <code>frontendBuild</code> 的脚本），再刷新页面。</p>',
    '</body></html>',
  ].join('\n');
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly configService: ConfigService,
    private readonly loggerProvider: LoggerProvider,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    if (response.headersSent || response.writableEnded || response.destroyed) {
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      // 已发送的重定向由上面的判断保护。Guard 仅抛出异常时仍须结束响应。
      if (status === HttpStatus.FOUND) {
        response.status(status).end();
        return;
      }
      if (status === HttpStatus.FORBIDDEN) {
        response.status(status).json({ success: false, code: 40301, message: 'Access denied' });
        return;
      }

      const exceptionResponse = exception.getResponse();
      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'code' in exceptionResponse
      ) {
        response.status(status).json(exceptionResponse);
        return;
      }
    }

    if (
      exception instanceof Error &&
      (exception as NodeJS.ErrnoException).code === 'ERR_HTTP_HEADERS_SENT'
    ) {
      return;
    }

    const logger = this.loggerProvider.logger;
    logger.info(JSON.stringify(exception));
    logger.error('[-- exception --]:', exception);

    const { status, message, detail } = this.extractErrorInfo(exception);
    logger.error('[-- exception --]:', status, message, detail);

    if (message && message.indexOf('template not found') > -1) {
      const homePage = this.configService.get('homePage') as string | undefined;
      const requestPath = String(
        (ctx.getRequest() as { path?: string; url?: string }).path ??
          (ctx.getRequest() as { url?: string }).url ??
          '',
      );

      // 没有配置 homePage，或者缺失的正是 homePage 自己的模板：
      // 重定向只会跳到 "undefined" 或原地打转，改为直接说明原因。
      if (!homePage || isSameViewPage(requestPath, homePage)) {
        response
          .status(HttpStatus.INTERNAL_SERVER_ERROR)
          .type('html')
          .send(renderTemplateMissingPage(requestPath, message));
        return;
      }

      response.redirect(302, `${homePage}`);
      return;
    }

    response.status(HttpStatus.OK).json({
      success: false,
      code: 50000,
      message: '网络异常 请稍后重试',
    });
  }

  private extractErrorInfo(exception: unknown): {
    status?: number;
    message?: string;
    detail?: unknown;
  } {
    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();
      const rawMessage = (exceptionResponse as { message?: unknown }).message;
      const message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : Array.isArray(rawMessage)
            ? rawMessage.join(', ')
            : String(rawMessage ?? '');

      return { status: exception.getStatus(), message };
    }

    if (exception instanceof Error) {
      return {
        status: (exception as Error & { status?: number }).status,
        message: exception.message,
        detail: (exception as Error & { detail?: unknown }).detail,
      };
    }

    return {};
  }
}
