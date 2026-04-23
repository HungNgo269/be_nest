import { Injectable } from '@nestjs/common';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

type CacheMetricType = 'hit' | 'miss' | 'write' | 'invalidate' | 'bypass';

type CacheMetricRecord = Record<CacheMetricType, number>;

const METRIC_LOG_INTERVAL = 50;

@Injectable()
export class CacheMetricsService {
  private readonly metrics = new Map<string, CacheMetricRecord>();

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(CacheMetricsService.name);
  }

  record(metricName: string, type: CacheMetricType) {
    const record = this.getRecord(metricName);
    record[type] += 1;

    const totalOperations =
      record.hit +
      record.miss +
      record.write +
      record.invalidate +
      record.bypass;

    if (totalOperations % METRIC_LOG_INTERVAL === 0) {
      this.logger.log(
        `Cache metrics ${metricName} hits=${record.hit} misses=${record.miss} writes=${record.write} invalidations=${record.invalidate} bypasses=${record.bypass}`,
      );
    }
  }

  getSnapshot() {
    return Array.from(this.metrics.entries()).map(([metricName, record]) => ({
      metricName,
      ...record,
    }));
  }

  private getRecord(metricName: string): CacheMetricRecord {
    const existing = this.metrics.get(metricName);
    if (existing) {
      return existing;
    }

    const created: CacheMetricRecord = {
      hit: 0,
      miss: 0,
      write: 0,
      invalidate: 0,
      bypass: 0,
    };
    this.metrics.set(metricName, created);
    return created;
  }
}
