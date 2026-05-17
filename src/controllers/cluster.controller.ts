import { Request, Response } from 'express';
import { StorageCluster } from '../models';
import { Client } from '@elastic/elasticsearch';

const getEsClientForCluster = (cluster: StorageCluster): Client => {
  const config = cluster.encryptedCredential as any;
  const nodes = (cluster.nodes as string[]).map(n => {
    if (n.startsWith('http')) return n;
    return `http://${n}`;
  });

  const clientConfig: any = { nodes };

  if (cluster.authType === 'basic') {
    clientConfig.auth = {
      username: config.username,
      password: config.password
    };
  } else if (cluster.authType === 'api_key') {
    clientConfig.auth = {
      apiKey: config.apiKey
    };
  }

  return new Client(clientConfig);
};

export const getClusters = async (req: Request, res: Response) => {
  try {
    const clusters = await StorageCluster.findAll({
      order: [['createdAt', 'DESC']]
    });

    res.json(clusters);
  } catch (error) {
    console.error('Error getting clusters:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getCluster = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cluster = await StorageCluster.findByPk(id);

    if (!cluster) {
      return res.status(404).json({ error: 'Storage cluster not found' });
    }

    res.json(cluster);
  } catch (error) {
    console.error('Error getting cluster:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createCluster = async (req: Request, res: Response) => {
  try {
    const {
      name,
      type,
      nodes,
      authType,
      encryptedCredential,
      isDefault
    } = req.body;

    if (isDefault) {
      await StorageCluster.update(
        { isDefault: false },
        { where: { isDefault: true } }
      );
    }

    const cluster = await StorageCluster.create({
      name,
      type: type || 'elasticsearch',
      nodes,
      authType: authType || 'none',
      encryptedCredential,
      isDefault: isDefault || false
    });

    res.status(201).json(cluster);
  } catch (error) {
    console.error('Error creating cluster:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateCluster = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      type,
      nodes,
      authType,
      encryptedCredential,
      isDefault
    } = req.body;

    const cluster = await StorageCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ error: 'Storage cluster not found' });
    }

    if (isDefault) {
      await StorageCluster.update(
        { isDefault: false },
        { where: { isDefault: true, id: { [Symbol.for('ne')]: id } } }
      );
    }

    await cluster.update({
      name,
      type,
      nodes,
      authType,
      encryptedCredential,
      isDefault
    });

    res.json(cluster);
  } catch (error) {
    console.error('Error updating cluster:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteCluster = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const cluster = await StorageCluster.findByPk(id);
    if (!cluster) {
      return res.status(404).json({ error: 'Storage cluster not found' });
    }

    await cluster.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting cluster:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const searchCluster = async (cluster: StorageCluster, searchParams: any) => {
  try {
    const client = getEsClientForCluster(cluster);
    const result = await client.search({
      index: searchParams.index || 'log-*',
      query: searchParams.query,
      size: searchParams.size || 50,
      from: searchParams.from || 0,
      sort: searchParams.sort || [{ '@timestamp': 'desc' }]
    });

    return {
      clusterId: cluster.id,
      clusterName: cluster.name,
      hits: (result.hits.hits as any[]).map((hit: any) => ({
        ...hit,
        _source: {
          ...hit._source,
          _clusterId: cluster.id,
          _clusterName: cluster.name
        }
      })),
      total: result.hits.total,
      took: result.took,
      timed_out: result.timed_out
    };
  } catch (error) {
    console.error(`Error searching cluster ${cluster.name}:`, error);
    return {
      clusterId: cluster.id,
      clusterName: cluster.name,
      hits: [],
      total: 0,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

export const searchClusters = async (req: Request, res: Response) => {
  try {
    const { clusterIds, ...searchParams } = req.body;

    let clusters: StorageCluster[];

    if (clusterIds && clusterIds.length > 0) {
      clusters = await StorageCluster.findAll({
        where: { id: clusterIds }
      });
    } else {
      clusters = await StorageCluster.findAll();
    }

    if (clusters.length === 0) {
      return res.json({
        hits: [],
        total: 0,
        clusters: 0,
        results: []
      });
    }

    const searchPromises = clusters.map(cluster => searchCluster(cluster, searchParams));
    const results = await Promise.all(searchPromises);

    let allHits: any[] = [];
    let totalHits = 0;

    for (const result of results) {
      allHits = allHits.concat(result.hits);
      totalHits += typeof result.total === 'number' ? result.total : (result.total as any)?.value || 0;
    }

    allHits.sort((a: any, b: any) => {
      const timeA = new Date(a._source?.['@timestamp'] || 0).getTime();
      const timeB = new Date(b._source?.['@timestamp'] || 0).getTime();
      return timeB - timeA;
    });

    res.json({
      hits: allHits.slice(0, searchParams.size || 50),
      total: totalHits,
      clustersSearched: clusters.length,
      results: results.map(r => ({
        clusterId: r.clusterId,
        clusterName: r.clusterName,
        total: r.total,
        took: r.took,
        error: r.error
      }))
    });
  } catch (error) {
    console.error('Error in cluster search:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const testClusterConnection = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cluster = await StorageCluster.findByPk(id);

    if (!cluster) {
      return res.status(404).json({ error: 'Storage cluster not found' });
    }

    const client = getEsClientForCluster(cluster);
    const health = await client.cluster.health();

    res.json({
      status: 'connected',
      clusterName: cluster.name,
      health: health.status,
      numberOfNodes: health.number_of_nodes,
      numberOfDataNodes: health.number_of_data_nodes
    });
  } catch (error) {
    console.error('Error testing cluster connection:', error);
    res.json({
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};
