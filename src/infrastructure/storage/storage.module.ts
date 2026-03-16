import { Module } from '@nestjs/common';
import { R2StorageAdapter } from './r2-storage.adapter';
import { STORAGE_PORT } from './storage.port';

@Module({
  providers: [
    R2StorageAdapter,
    {
      provide: STORAGE_PORT,
      useExisting: R2StorageAdapter,
    },
  ],
  exports: [STORAGE_PORT],
})
export class InfrastructureStorageModule {}
