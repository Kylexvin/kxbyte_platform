// src/modules/platform/products/db/product.db.js

import prisma from '../../../../database/postgres/prisma.js';


const findAllProducts = async () => {
  return prisma.product.findMany({
    where: {
      isActive: true,
      key: { not: 'admin' },
    },
    orderBy: { name: 'asc' },
  });
};

const findProductByKey = async (key) => {
  return prisma.product.findUnique({
    where: { key },
  });
};

const findProductById = async (id) => {
  return prisma.product.findUnique({
    where: { id },
  });
};

const findOrganizationProduct = async (organizationId, productId) => {
  return prisma.organizationProduct.findUnique({
    where: {
      organizationId_productId: {
        organizationId,
        productId,
      },
    },
    include: {
      product: true,
    },
  });
};

const findOrganizationProducts = async (organizationId) => {
  return prisma.organizationProduct.findMany({
    where: {
      organizationId,
      isActive: true,
    },
    include: {
      product: true,
      instances: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, vertical: true, name: true, isActive: true },
      },
    },
  });
};

const createOrganizationProduct = async (data) => {
  return prisma.organizationProduct.create({ data });
};

const deactivateOrganizationProduct = async (organizationId, productId) => {
  return prisma.organizationProduct.update({
    where: {
      organizationId_productId: {
        organizationId,
        productId,
      },
    },
    data: { isActive: false },
  });
};

const updateOrganizationProduct = async (organizationId, productId, data) => {
  return prisma.organizationProduct.update({
    where: {
      organizationId_productId: {
        organizationId,
        productId,
      },
    },
    data,
  });
};

const isProductActivated = async (organizationId, productKey) => {
  const product = await findProductByKey(productKey);
  if (!product) return false;

  const orgProduct = await findOrganizationProduct(organizationId, product.id);
  return !!orgProduct && orgProduct.isActive;
};

// ============================================================
// PRODUCT INSTANCES (vertical-aware activations)
// ============================================================

const findInstancesByOrganizationProduct = async (organizationProductId) => {
  return prisma.productInstance.findMany({
    where: { organizationProductId },
    orderBy: { createdAt: 'asc' },
  });
};

const findInstance = async (organizationProductId, vertical, name) => {
  return prisma.productInstance.findUnique({
    where: {
      organizationProductId_vertical_name: {
        organizationProductId,
        vertical,
        name,
      },
    },
  });
};

const createProductInstance = async (data) => {
  return prisma.productInstance.create({ data });
};

const createPharmacyConfig = async (data) => {
  return prisma.kxTillPharmacyConfig.create({ data });
};

const upsertProduct = async (data) => {
  return prisma.product.upsert({
    where: { key: data.key },
    update: {
      name: data.name,
      version: data.version,
      description: data.description ?? null,
      icon: data.icon ?? null,
      isActive: true,
    },
    create: {
      key: data.key,
      name: data.name,
      version: data.version,
      description: data.description ?? null,
      icon: data.icon ?? null,
      isActive: true,
    },
  });
};

const createProductIfMissing = async (data) => {
  const existing = await prisma.product.findUnique({ where: { key: data.key } });
  if (existing) return existing;
  return prisma.product.create({
    data: {
      key: data.key,
      name: data.name,
      version: data.version ?? '1.0.0',
      description: data.description ?? null,
      icon: data.icon ?? null,
      isActive: true,
    },
  });
};

export default {
  upsertProduct,
  createProductIfMissing,
  findAllProducts,
  findProductByKey,
  findProductById,
  findOrganizationProduct,
  findOrganizationProducts,
  createOrganizationProduct,
  deactivateOrganizationProduct,
  updateOrganizationProduct,
  isProductActivated,

  // Product instances
  findInstancesByOrganizationProduct,
  findInstance,
  createProductInstance,
  createPharmacyConfig,
};