import { Injectable, OnModuleInit } from '@nestjs/common';
import { Client } from '@elastic/elasticsearch';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

type ElasticPayload = Record<string, unknown>;
type ElasticSearchQuery = Record<string, unknown>;

const POSTS_INDEX = 'posts';
const USERS_INDEX = 'users';

@Injectable()
export class ElasticsearchService implements OnModuleInit {
  private readonly client: Client;

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(ElasticsearchService.name);

    const node = process.env.ELASTICSEARCH_NODE ?? 'http://localhost:9200';
    const username = process.env.ELASTICSEARCH_USERNAME;
    const password = process.env.ELASTICSEARCH_PASSWORD;

    this.client = new Client({
      node,
      auth: username && password ? { username, password } : undefined,
    });
  }

  async onModuleInit() {
    await this.ensureIndex(POSTS_INDEX, {
      mappings: {
        properties: {
          id: { type: 'keyword' },
          content: { type: 'text' },
          authorId: { type: 'keyword' },
          author_id: { type: 'keyword' },
          createdAt: { type: 'date' },
          created_at: { type: 'date' },
        },
      },
    });

    await this.ensureIndex(USERS_INDEX, {
      mappings: {
        properties: {
          id: { type: 'keyword' },
          name: { type: 'text' },
          handle: { type: 'text' },
          username: { type: 'text' },
          bio: { type: 'text' },
        },
      },
    });
  }

  getClient(): Client {
    return this.client;
  }

  async search(
    index: string,
    query: ElasticSearchQuery,
    options?: { from?: number; size?: number },
  ) {
    try {
      return await this.client.search({
        index,
        query,
        from: options?.from,
        size: options?.size,
      });
    } catch (error) {
      this.logger.error(
        `Elasticsearch search failed for index "${index}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  async indexDocument(index: string, id: string, body: ElasticPayload) {
    try {
      return await this.client.index({
        index,
        id,
        document: body,
        refresh: 'true',
      });
    } catch (error) {
      this.logger.error(
        `Elasticsearch index failed for index "${index}" and id "${id}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  async deleteDocument(index: string, id: string) {
    try {
      return await this.client.delete({
        index,
        id,
        refresh: 'true',
      });
    } catch (error) {
      this.logger.error(
        `Elasticsearch delete failed for index "${index}" and id "${id}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  private async ensureIndex(index: string, body: ElasticPayload) {
    try {
      const existsResponse = await this.client.indices.exists({ index });
      const exists =
        typeof existsResponse === 'boolean'
          ? existsResponse
          : Boolean((existsResponse as { body?: boolean }).body);

      if (!exists) {
        await this.client.indices.create({
          index,
          ...body,
        });
        this.logger.log(`Created Elasticsearch index "${index}"`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to ensure Elasticsearch index "${index}"`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }
}
