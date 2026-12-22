import { Module } from '@nestjs/common';
import { GuardrailModule } from '../guardrail/guardrail.module';
import { SkillModule } from '../skill/skill.module';
import { ExecutorService } from './executor.service';
import { ToolRegistryService } from './tool-registry.service';

@Module({
  imports: [SkillModule, GuardrailModule],
  providers: [ToolRegistryService, ExecutorService],
  exports: [ToolRegistryService, ExecutorService],
})
export class ToolModule {}
