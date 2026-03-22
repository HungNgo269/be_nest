import { Module } from '@nestjs/common';
import { DatabaseModule } from 'src/database/database.module';
import { SearchSyncService } from './search-sync.service';

@Module({
  imports: [DatabaseModule],
  providers: [SearchSyncService],
  exports: [SearchSyncService],
})
export class SearchSyncModule {}
