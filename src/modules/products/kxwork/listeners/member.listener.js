// src/modules/products/kxwork/listeners/member.listener.js

import { memberEvents } from '../../../platform/events/member.events.js';
import linking from '../services/employee-linking.service.js';

let registered = false;

export const registerKxWorkListeners = () => {
  if (registered) return;
  registered = true;

  memberEvents.on('member.joined', async ({ organizationId, userId, email }) => {
    try {
      const result = await linking.tryLink(organizationId, userId, email);
      console.log('[KxWork] member.joined link result:', result.status);
    } catch (err) {
      console.error('[KxWork] link on member.joined failed:', err);
    }
  });
};