import { Request, Response } from 'express';
import { ArchiveConfig, ArchiveRecord } from '../models';
import esClient from '../config/elasticsearch';
import { Client as MinioClient } from 'minio';

const getMinioClient = (config: any) => {
  return new MinioClient({
    endPoint: config.endpoint,
    port: config.port || 9000,
    useSSL: config.useSSL || false,
    accessKey: config.accessKey,
    secretKey: config.secretKey
  });
};

export const getArchiveConfigs = async (req: Request, res: Response) => {
  try {
    const configs = await ArchiveConfig.findAll({
      order: [['createdAt', 'DESC']]
    });

    res.json(configs);
  } catch (error) {
    console.error('Error getting archive configs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getArchiveConfig = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const config = await ArchiveConfig.findByPk(id);

    if (!config) {
      return res.status(404).json({ error: 'Archive config not found' });
    }

    res.json(config);
  } catch (error) {
    console.error('Error getting archive config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const createArchiveConfig = async (req: Request, res: Response) => {
  try {
    const {
      name,
      indexPattern,
      archiveBeforeDays,
      storageType,
      storageConfig,
      compressionFormat,
      enabled
    } = req.body;

    const config = await ArchiveConfig.create({
      name,
      indexPattern: indexPattern || 'log-*',
      archiveBeforeDays: archiveBeforeDays || 30,
      storageType: storageType || 'minio',
      storageConfig,
      compressionFormat: compressionFormat || 'gz',
      enabled: enabled !== false
    });

    res.status(201).json(config);
  } catch (error) {
    console.error('Error creating archive config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateArchiveConfig = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      name,
      indexPattern,
      archiveBeforeDays,
      storageType,
      storageConfig,
      compressionFormat,
      enabled
    } = req.body;

    const config = await ArchiveConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ error: 'Archive config not found' });
    }

    await config.update({
      name,
      indexPattern,
      archiveBeforeDays,
      storageType,
      storageConfig,
      compressionFormat,
      enabled
    });

    res.json(config);
  } catch (error) {
    console.error('Error updating archive config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteArchiveConfig = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const config = await ArchiveConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ error: 'Archive config not found' });
    }

    await config.destroy();
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting archive config:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getArchiveRecords = async (req: Request, res: Response) => {
  try {
    const { configId, status, limit = 100 } = req.query;
    
    const where: any = {};
    if (configId) where.configId = configId;
    if (status) where.status = status;

    const records = await ArchiveRecord.findAll({
      where,
      order: [['archivedAt', 'DESC']],
      limit: Number(limit)
    });

    res.json(records);
  } catch (error) {
    console.error('Error getting archive records:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const getOldIndices = async (days: number, pattern: string): Promise<string[]> => {
  try {
    const indices = await esClient.cat.indices({
      index: pattern,
      format: 'json',
      h: ['index', 'creation.date']
    });

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    const cutoffTime = cutoffDate.getTime();

    const oldIndices: string[] = [];

    for (const idx of indices as any[]) {
      const creationDate = parseInt(idx['creation.date']);
      if (creationDate < cutoffTime) {
        oldIndices.push(idx.index);
      }
    }

    return oldIndices;
  } catch (error) {
    console.error('Error getting old indices:', error);
    return [];
  }
};

const exportIndexToObjectStorage = async (
  indexName: string,
  config: any
): Promise<{ size: number; documentCount: number; path: string }> => {
  const storageConfig = config.storageConfig as any;
  const minioClient = getMinioClient(storageConfig);

  const bucketExists = await minioClient.bucketExists(storageConfig.bucket);
  if (!bucketExists) {
    await minioClient.makeBucket(storageConfig.bucket, 'us-east-1');
  }

  let scrollId: string | null = null;
  let documentCount = 0;
  const documents: any[] = [];

  try {
    const initialResponse = await esClient.search({
      index: indexName,
      scroll: '1m',
      size: 1000
    });

    scrollId = initialResponse._scroll_id;
    let hits = (initialResponse.hits.hits as any[]).map(h => h._source);
    documentCount += hits.length;
    documents.push(...hits);

    while (hits.length > 0) {
      const scrollResponse = await esClient.scroll({
        scroll_id: scrollId,
        scroll: '1m'
      });
      scrollId = scrollResponse._scroll_id;
      hits = (scrollResponse.hits.hits as any[]).map(h => h._source);
      documentCount += hits.length;
      documents.push(...hits);
    }

    const jsonData = JSON.stringify(documents);
    const compressedData = Buffer.from(jsonData);
    const objectPath = `archives/${indexName}-${Date.now()}.json.gz`;

    await minioClient.putObject(
      storageConfig.bucket,
      objectPath,
      compressedData
    );

    return {
      size: compressedData.length,
      documentCount,
      path: objectPath
    };
  } finally {
    if (scrollId) {
      await esClient.clearScroll({ scroll_id: scrollId }).catch(console.error);
    }
  }
};

export const executeArchiveJob = async () => {
  console.log('Starting archive job...');

  try {
    const configs = await ArchiveConfig.findAll({
      where: { enabled: true }
    });

    for (const config of configs) {
      console.log(`Processing archive config: ${config.name}`);

      const oldIndices = await getOldIndices(config.archiveBeforeDays, config.indexPattern);
      console.log(`Found ${oldIndices.length} indices to archive`);

      for (const indexName of oldIndices) {
        const existingRecord = await ArchiveRecord.findOne({
          where: { configId: config.id, indexName, status: 'completed' }
        });

        if (existingRecord) {
          console.log(`Index ${indexName} already archived, skipping`);
          continue;
        }

        const record = await ArchiveRecord.create({
          configId: config.id,
          indexName,
          archivedAt: new Date(),
          dataSize: 0,
          status: 'running'
        });

        try {
          const result = await exportIndexToObjectStorage(indexName, config);

          await record.update({
            dataSize: result.size,
            objectPath: result.path,
            documentCount: result.documentCount,
            status: 'completed'
          });

          console.log(`Successfully archived index ${indexName}: ${result.documentCount} documents, ${result.size} bytes`);
        } catch (error) {
          console.error(`Error archiving index ${indexName}:`, error);
          await record.update({
            status: 'failed',
            errorMessage: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }
    }

    console.log('Archive job completed');
  } catch (error) {
    console.error('Error in archive job:', error);
  }
};

export const restoreArchive = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const record = await ArchiveRecord.findByPk(id);

    if (!record) {
      return res.status(404).json({ error: 'Archive record not found' });
    }

    const config = await ArchiveConfig.findByPk(record.configId);
    if (!config) {
      return res.status(404).json({ error: 'Archive config not found' });
    }

    const storageConfig = config.storageConfig as any;
    const minioClient = getMinioClient(storageConfig);

    const stream = await minioClient.getObject(storageConfig.bucket, record.objectPath!);
    
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }

    const compressedData = Buffer.concat(chunks);
    const jsonData = compressedData.toString();
    const documents = JSON.parse(jsonData);

    const tempIndex = `restored-${record.indexName}-${Date.now()}`;

    await esClient.indices.create({ index: tempIndex });

    const batchSize = 1000;
    for (let i = 0; i < documents.length; i += batchSize) {
      const batch = documents.slice(i, i + batchSize);
      const operations = batch.flatMap((doc: any) => [
        { index: { _index: tempIndex } },
        doc
      ]);
      
      await esClient.bulk({ operations, refresh: false });
    }

    await record.update({
      restored: true,
      restoredAt: new Date(),
      restoreExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    res.json({
      message: 'Archive restored successfully',
      index: tempIndex,
      documentCount: documents.length,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    });
  } catch (error) {
    console.error('Error restoring archive:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const runArchiveNow = async (req: Request, res: Response) => {
  try {
    const { configId } = req.params;

    const config = await ArchiveConfig.findByPk(configId);
    if (!config) {
      return res.status(404).json({ error: 'Archive config not found' });
    }

    executeArchiveJob();

    res.json({ message: 'Archive job started', configId: config.id });
  } catch (error) {
    console.error('Error starting archive job:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
