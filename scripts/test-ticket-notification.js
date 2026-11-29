// scripts/test-ticket-notification.js
//
// Test the ADMIN_TICKET_CREATED notification flow.
// Creates a support ticket via the real service, waits 2s, then
// queries notifications that were created.
//
// Usage:
//   node scripts/test-ticket-notification.js

import 'dotenv/config';
import prisma from '../src/database/postgres/prisma.js';
import ticketService from '../src/modules/platform/support/services/ticket.service.js';

const main = async () => {
  // 1. Find a category
  const category = await prisma.supportCategory.findFirst({
    where: { isActive: true },
    select: { id: true, name: true },
  });
  if (!category) {
    console.log('No active support category found.');
    return;
  }
  console.log(`Category: ${category.name} (${category.id})`);

  // 2. Find a test org + a member who isn't the owner
  const membership = await prisma.membership.findFirst({
    where: {
      isActive: true,
      organization: { slug: { not: 'kxbyte' } },
    },
    select: {
      userId: true,
      organizationId: true,
      user: { select: { firstName: true, email: true } },
      organization: { select: { name: true, ownerId: true } },
    },
  });
  if (!membership) {
    console.log('No test org member found.');
    return;
  }

  const actorId = membership.userId;
  const orgId = membership.organizationId;

  console.log(`Org:   ${membership.organization.name} (${orgId})`);
  console.log(`Actor: ${membership.user?.firstName} <${membership.user?.email}> (${actorId})`);
  console.log(`Owner: ${membership.organization.ownerId}`);

  // 3. Count before
  const before = await prisma.notification.count({
    where: { type: 'ADMIN_TICKET_CREATED' },
  });
  console.log(`\nNotifications before: ${before}`);

  // 4. Create the ticket
  console.log('\nCreating ticket...');
  let ticket;
  try {
    ticket = await ticketService.createTicket(actorId, orgId, {
      title: 'Test ticket — printer not printing',
      description: 'This is a test ticket created by a script to verify notifications.',
      categoryId: category.id,
      priority: 'HIGH',
    });
    console.log(`✓ Ticket created: ${ticket.id}`);
    console.log(`  title:    ${ticket.title}`);
    console.log(`  priority: ${ticket.priority}`);
    console.log(`  status:   ${ticket.status}`);
  } catch (err) {
    console.error('✗ Ticket creation failed:', err.message);
    return;
  }

  // 5. Wait for email + write
  await new Promise((r) => setTimeout(r, 2000));

  // 6. Count after
  const after = await prisma.notification.count({
    where: { type: 'ADMIN_TICKET_CREATED' },
  });
  console.log(`\nNotifications after: ${after}`);
  console.log(`Delta: ${after - before}`);

  // 7. List latest
  const latest = await prisma.notification.findMany({
    where: { type: 'ADMIN_TICKET_CREATED' },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: {
      userId: true,
      title: true,
      message: true,
      sentAt: true,
      readAt: true,
      createdAt: true,
    },
  });

  console.log('\nLatest ADMIN_TICKET_CREATED notifications:');
  console.table(latest);

  // 8. Also check the tenant-owner notification (if actor != owner)
  const ownerNotifs = await prisma.notification.findMany({
    where: { type: 'SUPPORT_TICKET_NEW', resourceId: ticket.id },
    select: { userId: true, title: true, message: true, sentAt: true },
  });
  if (ownerNotifs.length > 0) {
    console.log('\nTenant-owner notifications (SUPPORT_TICKET_NEW):');
    console.table(ownerNotifs);
  }
};

main()
  .catch((err) => {
    console.error('FATAL:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());