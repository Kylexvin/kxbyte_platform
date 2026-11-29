// scripts/test-product-activated-notification.js
//
// Test the ADMIN_PRODUCT_ACTIVATED notification flow.
// Deactivates a test org's KxTill, reactivates via product.service,
// then queries notifications that were created.
//
// Usage:
//   node scripts/test-product-activated-notification.js

import 'dotenv/config';
import prisma from '../src/database/postgres/prisma.js';
import productService from '../src/modules/platform/products/services/product.service.js';

const main = async () => {
  const op = await prisma.organizationProduct.findFirst({
    where: {
      product: { key: 'kxtill' },
      organization: { slug: { not: 'kxbyte' } },
    },
    select: {
      id: true,
      organizationId: true,
      organization: { select: { name: true, ownerId: true } },
    },
  });

  if (!op) {
    console.log('No test org with KxTill found.');
    return;
  }

  console.log(`\nOrg: ${op.organization.name}`);
  console.log(`  orgId:   ${op.organizationId}`);
  console.log(`  ownerId: ${op.organization.ownerId}`);

  await prisma.organizationProduct.update({
    where: { id: op.id },
    data: { isActive: false },
  });
  console.log('\n✓ Deactivated KxTill for this org');

  const before = await prisma.notification.count({
    where: { type: 'ADMIN_PRODUCT_ACTIVATED' },
  });
  console.log(`  Notifications before: ${before}`);

  console.log('\nTriggering reactivation...');
  try {
    const result = await productService.activateProduct(
      op.organizationId,
      op.organization.ownerId,
      'kxtill',
      'retail'
    );
    console.log(`✓ Reactivated: ${result.productKey} (${result.subscriptionStatus})`);
  } catch (err) {
    console.error('✗ Activation error:', err.message);
    return;
  }

  await new Promise((r) => setTimeout(r, 2000));

  const after = await prisma.notification.count({
    where: { type: 'ADMIN_PRODUCT_ACTIVATED' },
  });
  console.log(`\n  Notifications after: ${after}`);
  console.log(`  Delta: ${after - before}`);

  const latest = await prisma.notification.findMany({
    where: { type: 'ADMIN_PRODUCT_ACTIVATED' },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: {
      userId: true,
      title: true,
      message: true,
      sentAt: true,
      readAt: true,
      createdAt: true,
    },
  });

  console.log('\nLatest ADMIN_PRODUCT_ACTIVATED notifications:');
  console.table(latest);

  const uniqueRecipients = new Set(latest.map((n) => n.userId));
  console.log(`\nUnique recipients: ${uniqueRecipients.size}`);
};

main()
  .catch((err) => {
    console.error('FATAL:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());