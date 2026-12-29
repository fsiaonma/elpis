import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { knex, type Knex } from 'knex';
import { ConfigService } from '../config/config.service';

@Injectable()
export class DatabaseProvider implements OnModuleDestroy {
  readonly db: Knex | undefined;

  constructor(private readonly configService: ConfigService) {
    const dbConfig = this.configService.get('db');
    if (!dbConfig) {
      return;
    }
    this.db = knex(dbConfig as Knex.Config);
  }

  async onModuleDestroy(): Promise<void> {
    await this.db?.destroy();
  }
}
