import esClient from '../config/elasticsearch';

const INDEX_TEMPLATE_NAME = 'log-template';
const ILM_POLICY_NAME = 'log-ilm-policy';

export const createILMPolicy = async () => {
  try {
    await esClient.ilm.putLifecycle({
      name: ILM_POLICY_NAME,
      policy: {
        phases: {
        hot: {
          min_age: '0ms',
          actions: {
            rollover: {
              max_size: '50gb',
              max_age: '1d'
            },
            set_priority: {
              priority: 100
            }
          }
        },
        warm: {
          min_age: '7d',
          actions: {
            set_priority: {
              priority: 50
            },
            shrink: {
              number_of_shards: 1
            },
            forcemerge: {
              max_num_segments: 1
            }
          }
        },
        delete: {
          min_age: '60d',
          actions: {
            delete: {}
          }
        }
      }
    }
    });
    console.log('ILM policy created successfully');
  } catch (error) {
    console.error('Error creating ILM policy:', error);
    throw error;
  }
};

export const createIndexTemplate = async () => {
  try {
    await esClient.indices.putIndexTemplate({
      name: INDEX_TEMPLATE_NAME,
      index_patterns: ['log-*'],
      template: {
        settings: {
          number_of_shards: 3,
          number_of_replicas: 1,
          refresh_interval: '5s',
          'index.lifecycle.name': ILM_POLICY_NAME,
          'index.lifecycle.rollover_alias': 'logs'
        },
        mappings: {
          dynamic: true,
          properties: {
            '@timestamp': {
              type: 'date'
            },
            hostname: {
              type: 'keyword'
            },
            level: {
              type: 'keyword'
            },
            service: {
              type: 'keyword'
            },
            message: {
              type: 'text',
              analyzer: 'standard'
            },
            raw_message: {
              type: 'text',
              index: false
            },
            filePath: {
              type: 'keyword'
            },
            taskId: {
              type: 'keyword'
            }
          }
        }
      }
    });
    console.log('Index template created successfully');
  } catch (error) {
    console.error('Error creating index template:', error);
    throw error;
  }
};

export const getCurrentIndexName = (): string => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `log-${year}-${month}-${day}`;
};

export const ensureIndexExists = async (indexName: string) => {
  try {
    const exists = await esClient.indices.exists({ index: indexName });
    if (!exists) {
      await esClient.indices.create({ index: indexName });
      console.log(`Index ${indexName} created successfully');
    }
  } catch (error) {
    console.error(`Error ensuring index ${indexName} exists:', error);
    throw error;
  }
};

export const initializeElasticsearch = async () => {
  try {
    await createILMPolicy();
    await createIndexTemplate();
    const todayIndex = getCurrentIndexName();
    await ensureIndexExists(todayIndex);
    console.log('Elasticsearch initialization completed');
  } catch (error) {
    console.error('Elasticsearch initialization failed:', error);
    throw error;
  }
};

export const bulkInsertLogs = async (logs: any[]) => {
  const indexName = getCurrentIndexName();
  await ensureIndexExists(indexName);

  const operations = logs.flatMap(log => [
    { index: { _index: indexName } },
    log
  ]);

  await esClient.bulk({ operations });
};
