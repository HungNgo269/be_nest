import { Client } from '@elastic/elasticsearch';
import { ElasticsearchService } from './elasticsearch.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

const existsMock = jest.fn();
const createMock = jest.fn();
const searchMock = jest.fn();
const indexMock = jest.fn();
const deleteMock = jest.fn();

jest.mock('@elastic/elasticsearch', () => ({
  Client: jest.fn().mockImplementation(() => ({
    indices: {
      exists: existsMock,
      create: createMock,
    },
    search: searchMock,
    index: indexMock,
    delete: deleteMock,
  })),
}));

describe('ElasticsearchService', () => {
  const loggerMock: Pick<
    MyLoggerService,
    'setContext' | 'log' | 'warn' | 'error'
  > = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const originalNode = process.env.ELASTICSEARCH_NODE;
  const originalUsername = process.env.ELASTICSEARCH_USERNAME;
  const originalPassword = process.env.ELASTICSEARCH_PASSWORD;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ELASTICSEARCH_NODE = originalNode;
    process.env.ELASTICSEARCH_USERNAME = originalUsername;
    process.env.ELASTICSEARCH_PASSWORD = originalPassword;
  });

  afterAll(() => {
    process.env.ELASTICSEARCH_NODE = originalNode;
    process.env.ELASTICSEARCH_USERNAME = originalUsername;
    process.env.ELASTICSEARCH_PASSWORD = originalPassword;
  });

  it('creates client with default node', () => {
    delete process.env.ELASTICSEARCH_NODE;
    delete process.env.ELASTICSEARCH_USERNAME;
    delete process.env.ELASTICSEARCH_PASSWORD;

    const service = new ElasticsearchService(loggerMock as MyLoggerService);

    expect(service.getClient()).toBeDefined();
    expect(Client).toHaveBeenCalledWith({
      node: 'http://localhost:9200',
      auth: undefined,
    });
  });

  it('creates client with credentials when env exists', () => {
    process.env.ELASTICSEARCH_NODE = 'http://elastic.example:9200';
    process.env.ELASTICSEARCH_USERNAME = 'elastic';
    process.env.ELASTICSEARCH_PASSWORD = 'secret';

    new ElasticsearchService(loggerMock as MyLoggerService);

    expect(Client).toHaveBeenCalledWith({
      node: 'http://elastic.example:9200',
      auth: { username: 'elastic', password: 'secret' },
    });
  });

  it('ensures both indexes on module init', async () => {
    existsMock
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce({ body: false });

    const service = new ElasticsearchService(loggerMock as MyLoggerService);
    await service.onModuleInit();

    expect(existsMock).toHaveBeenNthCalledWith(1, { index: 'posts' });
    expect(existsMock).toHaveBeenNthCalledWith(2, { index: 'users' });
    expect(createMock).toHaveBeenCalledTimes(2);
    expect(createMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ index: 'posts' }),
    );
    expect(createMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ index: 'users' }),
    );
  });

  it('skips create when indexes already exist', async () => {
    existsMock
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce({ body: true });

    const service = new ElasticsearchService(loggerMock as MyLoggerService);
    await service.onModuleInit();

    expect(createMock).not.toHaveBeenCalled();
  });

  it('runs search with query options', async () => {
    searchMock.mockResolvedValueOnce({ hits: { total: 0, hits: [] } });
    const service = new ElasticsearchService(loggerMock as MyLoggerService);

    await service.search('posts', { match_all: {} }, { from: 5, size: 10 });

    expect(searchMock).toHaveBeenCalledWith({
      index: 'posts',
      query: { match_all: {} },
      from: 5,
      size: 10,
    });
  });

  it('indexes document with refresh true', async () => {
    indexMock.mockResolvedValueOnce({ result: 'created' });
    const service = new ElasticsearchService(loggerMock as MyLoggerService);

    await service.indexDocument('posts', 'post_1', { content: 'hello' });

    expect(indexMock).toHaveBeenCalledWith({
      index: 'posts',
      id: 'post_1',
      document: { content: 'hello' },
      refresh: 'true',
    });
  });

  it('deletes document with refresh true', async () => {
    deleteMock.mockResolvedValueOnce({ result: 'deleted' });
    const service = new ElasticsearchService(loggerMock as MyLoggerService);

    await service.deleteDocument('posts', 'post_1');

    expect(deleteMock).toHaveBeenCalledWith({
      index: 'posts',
      id: 'post_1',
      refresh: 'true',
    });
  });
});
