// src/modules/platform/identity/routes/users.routes.js

import express from 'express';
import avatarController from '../controllers/avatar.controller.js';

const router = express.Router();

// Public — avatars are loaded via <img> tags, which don't carry auth headers cross-origin.
// The route is idempotent and read-only; no sensitive data is exposed.
router.get('/:id/avatar', avatarController.getAvatar);

export default router;