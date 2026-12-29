import { Module } from '@nestjs/common';
import { VectorStoreModule } from '../store/store.module';
import { RetrieverService } from './retriever.service';

@Module({
  imports: [VectorStoreModule],
  providers: [RetrieverService],
  exports: [RetrieverService],
})
export class RagModule {}
