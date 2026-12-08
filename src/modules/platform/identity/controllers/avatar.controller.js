// src/modules/platform/identity/controllers/avatar.controller.js

import prisma from '../../../../database/postgres/prisma.js';
import {
  ERROR_CODES,
  AppError,
  sendError,
} from '../utils/errors.js';

const getAvatar = async (req, res) => {
  const { id } = req.params;

  if (!id || typeof id !== 'string' || id.length > 64) {
    return sendError(res, new AppError(ERROR_CODES.VALIDATION_ERROR, 'Invalid user id'));
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, avatarUrl: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      return res.status(404).end();
    }

    // Uploaded avatar exists — redirect. The image itself is long-cached by the browser
    // and by the storage provider; the 302 is short-cached to allow future updates.
    if (user.avatarUrl) {
      return res.redirect(302, user.avatarUrl);
    }

    // Fallback: deterministic SVG from the immutable user id
    const { default: multiavatar } = await import('@multiavatar/multiavatar');
    const svg = multiavatar(user.id);

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(svg);
  } catch (error) {
    console.error('Avatar generation error:', error);
    return sendError(res, new AppError(ERROR_CODES.INTERNAL_ERROR, 'Internal server error'));
  }
};

export default { getAvatar };