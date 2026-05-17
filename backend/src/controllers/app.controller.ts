import { Request, Response } from 'express';
import App from '../models/App';
import { generateApiKey, encrypt, decrypt } from '../utils/encryption';

export const createApp = async (req: Request, res: Response) => {
  try {
    const apiKey = generateApiKey();
    const secretKey = generateApiKey();
    const encryptedSecretKey = encrypt(secretKey);

    const app = await App.create({
      ...req.body,
      apiKey,
      secretKey: encryptedSecretKey,
      createdBy: (req as any).user?.username || 'admin'
    });

    res.status(201).json({
      ...app.toJSON(),
      secretKey
    });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const getAllApps = async (req: Request, res: Response) => {
  try {
    const apps = await App.findAll({
      attributes: { exclude: ['secretKey'] }
    });
    res.json(apps);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getAppById = async (req: Request, res: Response) => {
  try {
    const app = await App.findByPk(req.params.id, {
      attributes: { exclude: ['secretKey'] }
    });
    if (!app) {
      return res.status(404).json({ error: 'App not found' });
    }
    res.json(app);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateApp = async (req: Request, res: Response) => {
  try {
    const app = await App.findByPk(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'App not found' });
    }

    const { apiKey, secretKey, ...updateData } = req.body;
    await app.update(updateData);

    const appJson = app.toJSON() as any;
    delete appJson.secretKey;
    res.json(appJson);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const patchApp = async (req: Request, res: Response) => {
  try {
    const app = await App.findByPk(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'App not found' });
    }

    const { apiKey, secretKey, ...updateData } = req.body;
    await app.update(updateData);

    const appJson = app.toJSON() as any;
    delete appJson.secretKey;
    res.json(appJson);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
};

export const deleteApp = async (req: Request, res: Response) => {
  try {
    const app = await App.findByPk(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'App not found' });
    }
    await app.destroy();
    res.status(204).send();
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const regenerateApiKey = async (req: Request, res: Response) => {
  try {
    const app = await App.findByPk(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'App not found' });
    }

    const newApiKey = generateApiKey();
    const newSecretKey = generateApiKey();
    const encryptedSecretKey = encrypt(newSecretKey);

    await app.update({
      apiKey: newApiKey,
      secretKey: encryptedSecretKey
    });

    res.json({
      apiKey: newApiKey,
      secretKey: newSecretKey
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
