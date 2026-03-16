import { Module } from '@nestjs/common';
import { InfrastructureStorageModule } from 'src/infrastructure/storage/storage.module';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';

@Module({
  imports: [InfrastructureStorageModule],
  controllers: [StorageController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
