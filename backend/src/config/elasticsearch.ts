import { Client } from '@elastic/elasticsearch';
import { config } from './index';

const elasticsearchClient = new Client({
  node: config.elasticsearch.node,
  auth: {
    username: config.elasticsearch.username,
    password: config.elasticsearch.password,
  },
});

export default elasticsearchClient;
