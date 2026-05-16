import { Client } from '@elastic/elasticsearch';
import { config } from './index';

const elasticsearchClient = new Client({
  node: config.elasticsearch.node,
  auth: config.elasticsearch.username && config.elasticsearch.password
    ? {
        username: config.elasticsearch.username,
        password: config.elasticsearch.password
      }
    : undefined
});

export const connectElasticsearch = async (): Promise<void> => {
  try {
    await elasticsearchClient.ping();
    console.log('Elasticsearch connection has been established successfully.');
  } catch (error) {
    console.error('Unable to connect to Elasticsearch:', error);
  }
};

export { elasticsearchClient };
export default elasticsearchClient;