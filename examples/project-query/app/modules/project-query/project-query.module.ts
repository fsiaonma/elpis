import { Controller, Get, Module, Query, Req } from '@nestjs/common';
import { BaseController, CapabilityError } from '@fsiaonma/elpis/nest';
import { ProjectQuery } from './project-query';

export { ProjectQuery };

@Controller('api/project-summary')
class ProjectSummaryController extends BaseController {
  constructor(private readonly query: ProjectQuery) { super(); }

  @Get()
  async get(@Query('proj_key') key: unknown, @Req() request: { userId?: string }) {
    try {
      return this.success(await this.query.capability.invoke(key, request.userId));
    } catch (error) {
      if (!(error instanceof CapabilityError)) throw error;
      const codes = {
        CAPABILITY_INVALID_INPUT: 442, CAPABILITY_FORBIDDEN: 40301,
        CAPABILITY_NO_RESULT: 40401, CAPABILITY_FAILED: 50000,
      };
      return this.fail(error.code, codes[error.code]);
    }
  }
}

@Module({ controllers: [ProjectSummaryController], providers: [ProjectQuery], exports: [ProjectQuery] })
export class ProjectQueryModule {}
