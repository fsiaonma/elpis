import { Module } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { getMemoryConfig, resolveMemoryPath } from '../memory/internal/load-memory-config';
import {
  resolveQdrantCollection,
  resolveQdrantVectorStoreUrl,
  resolveTraceStorePath,
  resolveVectorStoreDriver,
  resolveVectorStorePath,
} from './internal/load-store-config';
import { FileMemoryStore } from './reference/file-memory.store';
import { FileTraceStore } from './reference/file-trace.store';
import { FileVectorStore } from './reference/file-vector.store';
import { QdrantVectorStore } from './reference/qdrant-vector.store';
import { MEMORY_STORE, type MemoryStore, TRACE_STORE, VECTOR_STORE } from './store.interface';

function createMemoryStore(configService: ConfigService): MemoryStore {
  const { use: Store } = getMemoryConfig(configService);
  if (Store === undefined) {
    return new FileMemoryStore(resolveMemoryPath(configService));
  }
  if (typeof Store !== 'function') {
    throw new TypeError('ai.store.memory.use must be a MemoryStore constructor');
  }

  const store = new Store(configService);
  if (typeof store.load !== 'function' || typeof store.save !== 'function') {
    throw new TypeError('ai.store.memory.use must implement load and save');
  }
  return store;
}

// 单独使用检索时只初始化向量存储。完整运行时复用同一个 Provider。
@Module({
  providers: [
    {
      provide: VECTOR_STORE,
      useFactory: (configService: ConfigService) => {
        const driver = resolveVectorStoreDriver(configService);
        if (driver === 'qdrant') {
          return new QdrantVectorStore(
            resolveQdrantVectorStoreUrl(configService),
            resolveQdrantCollection(configService),
          );
        }

        const vectorPath = resolveVectorStorePath(configService);
        return new FileVectorStore(vectorPath);
      },
      inject: [ConfigService],
    },
  ],
  exports: [VECTOR_STORE],
})
export class VectorStoreModule {}

@Module({
  imports: [VectorStoreModule],
  providers: [
    {
      provide: TRACE_STORE,
      useFactory: (configService: ConfigService) => {
        const Store = configService.get('ai.store.trace.use') as import('./store.interface').TraceStoreOptions['use'];
        if (Store !== undefined) {
          if (typeof Store !== 'function') throw new TypeError('Invalid TraceStore constructor');
          const store = new Store(configService);
          if (typeof store.save !== 'function' || typeof store.load !== 'function') {
            throw new TypeError('TraceStore must implement load and save');
          }
          return store;
        }
        const tracePath = resolveTraceStorePath(configService);
        return new FileTraceStore(tracePath);
      },
      inject: [ConfigService],
    },
    {
      provide: MEMORY_STORE,
      useFactory: createMemoryStore,
      inject: [ConfigService],
    },
  ],
  exports: [TRACE_STORE, MEMORY_STORE, VectorStoreModule],
})
export class StoreModule {}
