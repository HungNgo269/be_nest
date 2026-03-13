import { Client } from '@elastic/elasticsearch';
import { PrismaClient } from '@prisma/client';
import { config as dotenvConfig } from 'dotenv';
import { resolve } from 'path';

const POSTS_INDEX = 'posts';
const USERS_INDEX = 'users';
const DEFAULT_BATCH_SIZE = 500;

type CliOptions = {
  batchSize: number;
  includeUsers: boolean;
  includePosts: boolean;
  dryRun: boolean;
};

type ElasticPayload = Record<string, unknown>;

dotenvConfig({ path: resolve(process.cwd(), '.env') });

function printUsage() {
  console.log(`
Usage:
  pnpm search:reindex -- [options]

Options:
  --batch=<number>   Batch size for DB reads (default: ${DEFAULT_BATCH_SIZE})
  --users-only       Reindex only users
  --posts-only       Reindex only posts
  --dry-run          Read data only, do not write to Elasticsearch
  --help             Show this help
`);
}

function parseCliOptions(argv: string[]): CliOptions {
  const args = new Set(argv);
  const batchArg = argv.find((arg) => arg.startsWith('--batch='));
  const rawBatchSize = batchArg?.split('=')[1];
  const batchSize = rawBatchSize ? Number(rawBatchSize) : DEFAULT_BATCH_SIZE;

  if (!Number.isInteger(batchSize) || batchSize < 1) {
    throw new Error('Invalid --batch value. Use a positive integer.');
  }

  const usersOnly = args.has('--users-only');
  const postsOnly = args.has('--posts-only');

  if (usersOnly && postsOnly) {
    throw new Error('Use either --users-only or --posts-only, not both.');
  }

  return {
    batchSize,
    includeUsers: usersOnly || !postsOnly,
    includePosts: postsOnly || !usersOnly,
    dryRun: args.has('--dry-run'),
  };
}

async function ensureIndex(
  client: Client,
  index: string,
  body: ElasticPayload,
) {
  const existsResponse = await client.indices.exists({ index });
  const exists =
    typeof existsResponse === 'boolean'
      ? existsResponse
      : Boolean((existsResponse as { body?: boolean }).body);

  if (!exists) {
    await client.indices.create({
      index,
      ...body,
    });
    console.log(`[reindex] Created missing index "${index}".`);
  }
}

async function bulkIndex(
  client: Client,
  index: string,
  documents: Array<{ id: string; source: ElasticPayload }>,
) {
  if (documents.length === 0) {
    return;
  }

  const operations: Array<Record<string, unknown>> = [];
  for (const item of documents) {
    operations.push({ index: { _index: index, _id: item.id } });
    operations.push(item.source);
  }

  const response = (await client.bulk({
    operations,
    refresh: false,
  })) as {
    errors?: boolean;
    items?: Array<{
      index?: {
        error?: { reason?: string; type?: string };
      };
    }>;
  };

  if (response.errors) {
    const firstError = response.items?.find((item) => item.index?.error);
    const reason =
      firstError?.index?.error?.reason ??
      firstError?.index?.error?.type ??
      'Unknown bulk error';
    throw new Error(`Bulk index failed for "${index}": ${reason}`);
  }
}

async function reindexUsers(
  prisma: PrismaClient,
  client: Client,
  batchSize: number,
  dryRun: boolean,
) {
  let cursor: string | undefined;
  let total = 0;

  while (true) {
    const users = await prisma.user.findMany({
      ...(cursor
        ? {
            cursor: { id: cursor },
            skip: 1,
          }
        : {}),
      take: batchSize,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        handle: true,
        bio: true,
      },
    });

    if (users.length === 0) {
      break;
    }

    if (!dryRun) {
      await bulkIndex(
        client,
        USERS_INDEX,
        users.map((user) => ({
          id: user.id,
          source: {
            id: user.id,
            name: user.name,
            handle: user.handle,
            username: user.handle,
            bio: user.bio,
          },
        })),
      );
    }

    total += users.length;
    cursor = users[users.length - 1]?.id;
    console.log(`[reindex] Users processed: ${total}`);
  }

  if (!dryRun) {
    await client.indices.refresh({ index: USERS_INDEX });
  }

  return total;
}

async function reindexPosts(
  prisma: PrismaClient,
  client: Client,
  batchSize: number,
  dryRun: boolean,
) {
  let cursor: string | undefined;
  let total = 0;

  while (true) {
    const posts = await prisma.post.findMany({
      ...(cursor
        ? {
            cursor: { id: cursor },
            skip: 1,
          }
        : {}),
      take: batchSize,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        content: true,
        authorId: true,
        createdAt: true,
      },
    });

    if (posts.length === 0) {
      break;
    }

    if (!dryRun) {
      await bulkIndex(
        client,
        POSTS_INDEX,
        posts.map((post) => ({
          id: post.id,
          source: {
            id: post.id,
            content: post.content,
            authorId: post.authorId,
            author_id: post.authorId,
            createdAt: post.createdAt.toISOString(),
            created_at: post.createdAt.toISOString(),
          },
        })),
      );
    }

    total += posts.length;
    cursor = posts[posts.length - 1]?.id;
    console.log(`[reindex] Posts processed: ${total}`);
  }

  if (!dryRun) {
    await client.indices.refresh({ index: POSTS_INDEX });
  }

  return total;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    printUsage();
    return;
  }

  const options = parseCliOptions(args);
  const prisma = new PrismaClient();

  const node = process.env.ELASTICSEARCH_NODE ?? 'http://localhost:9200';
  const username = process.env.ELASTICSEARCH_USERNAME;
  const password = process.env.ELASTICSEARCH_PASSWORD;
  const client = new Client({
    node,
    auth: username && password ? { username, password } : undefined,
  });

  console.log('[reindex] Starting DB -> Elasticsearch sync');
  console.log(
    `[reindex] mode: users=${options.includeUsers} posts=${options.includePosts} dryRun=${options.dryRun} batch=${options.batchSize}`,
  );
  console.log(`[reindex] elasticsearch node: ${node}`);

  try {
    await client.info();

    if (!options.dryRun) {
      await ensureIndex(client, USERS_INDEX, {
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

      await ensureIndex(client, POSTS_INDEX, {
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
    }

    let usersTotal = 0;
    let postsTotal = 0;

    if (options.includeUsers) {
      usersTotal = await reindexUsers(
        prisma,
        client,
        options.batchSize,
        options.dryRun,
      );
    }
    if (options.includePosts) {
      postsTotal = await reindexPosts(
        prisma,
        client,
        options.batchSize,
        options.dryRun,
      );
    }

    console.log('[reindex] Completed successfully');
    console.log(`[reindex] users: ${usersTotal}`);
    console.log(`[reindex] posts: ${postsTotal}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`[reindex] Failed: ${message}`);
  process.exit(1);
});
