import { Router } from 'express';
import * as routeController from '../controllers/route.controller';
import * as appController from '../controllers/app.controller';
import * as authController from '../controllers/auth.controller';
import * as canaryController from '../controllers/canary.controller';
import * as versionController from '../controllers/version.controller';
import * as registryController from '../controllers/registry.controller';
import * as mirrorController from '../controllers/mirror.controller';
import * as adminAuthMiddleware from '../middleware/adminAuth.middleware';

const router = Router();

router.post('/auth/login', authController.login);

router.use(adminAuthMiddleware.authenticateAdmin);

router.post('/routes', routeController.createRoute);
router.get('/routes', routeController.getAllRoutes);
router.get('/routes/:id', routeController.getRouteById);
router.put('/routes/:id', routeController.updateRoute);
router.patch('/routes/:id', routeController.patchRoute);
router.delete('/routes/:id', routeController.deleteRoute);
router.post('/routes/import', routeController.importRoutes);
router.get('/routes/export', routeController.exportRoutes);

router.post('/apps', appController.createApp);
router.get('/apps', appController.getAllApps);
router.get('/apps/:id', appController.getAppById);
router.put('/apps/:id', appController.updateApp);
router.patch('/apps/:id', appController.patchApp);
router.delete('/apps/:id', appController.deleteApp);
router.post('/apps/:id/regenerate-key', appController.regenerateApiKey);

router.post('/canary-rules', canaryController.createCanaryRule);
router.get('/canary-rules', canaryController.getAllCanaryRules);
router.get('/canary-rules/:id', canaryController.getCanaryRuleById);
router.put('/canary-rules/:id', canaryController.updateCanaryRule);
router.delete('/canary-rules/:id', canaryController.deleteCanaryRule);
router.get('/canary-rules/:id/stats', canaryController.getCanaryStats);
router.post('/canary-rules/:id/pause', canaryController.pauseCanaryRule);
router.post('/canary-rules/:id/resume', canaryController.resumeCanaryRule);
router.post('/canary-rules/:id/rollback', canaryController.rollbackCanaryRule);

router.post('/api-versions', versionController.createApiVersion);
router.get('/api-versions', versionController.getApiVersions);
router.get('/api-versions/:id', versionController.getApiVersionById);
router.put('/api-versions/:id', versionController.updateApiVersion);
router.delete('/api-versions/:id', versionController.deleteApiVersion);
router.post('/api-versions/check-compatibility', versionController.checkCompatibility);
router.post('/api-versions/sync-openapi', versionController.syncOpenApiDocs);
router.get('/api-docs', versionController.getApiDocs);
router.post('/api-docs/debug', versionController.debugApi);

router.post('/registry-configs', registryController.createRegistryConfig);
router.get('/registry-configs', registryController.getAllRegistryConfigs);
router.get('/registry-configs/:id', registryController.getRegistryConfigById);
router.put('/registry-configs/:id', registryController.updateRegistryConfig);
router.delete('/registry-configs/:id', registryController.deleteRegistryConfig);
router.post('/registry-configs/sync', registryController.syncAllRegistries);
router.get('/service-instances', registryController.getServiceInstances);
router.get('/service-names', registryController.getServiceNames);

router.post('/mirror-rules', mirrorController.createMirrorRule);
router.get('/mirror-rules', mirrorController.getAllMirrorRules);
router.get('/mirror-rules/:id', mirrorController.getMirrorRuleById);
router.put('/mirror-rules/:id', mirrorController.updateMirrorRule);
router.delete('/mirror-rules/:id', mirrorController.deleteMirrorRule);
router.post('/mirror-rules/:id/toggle', mirrorController.toggleMirrorRule);

export default router;
