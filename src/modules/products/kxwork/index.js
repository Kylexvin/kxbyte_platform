// src/modules/products/kxwork/index.js

import permissions from './permissions.js';
import kxworkRoutes from './routes/kxwork.routes.js';

const KxWork = {
  key: 'kxwork',
  name: 'KxWork',
  version: '1.0.0',

  permissions,

  subscription: {
    plans: [
      {
        key: 'standard',
        name: 'Standard',
        price: 0,
        currency: 'KES',
        interval: 'MONTHLY',
        trialDays: 14,
        features: [],
        limits: null,
      },
    ],
  },

  initialize: async ({ organizationId }) => {
    console.log(`[KxWork] Initializing for organization ${organizationId}`);
    return { success: true };
  },

  register: (app) => {
    app.use('/api/v1/organizations/:organizationId/kxwork', kxworkRoutes);
  },
};

export default KxWork;