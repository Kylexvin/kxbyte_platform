import 'dotenv/config';
import prisma from '../src/database/postgres/prisma.js';

const main = async () => {
  const kx = await prisma.organization.findUnique({
    where: { slug: 'kxbyte' },
    select: { id: true, ownerId: true },
  });
  if (!kx) {
    console.log('kxbyte org not found');
    return;
  }

  const mems = await prisma.membership.findMany({
    where: { organizationId: kx.id, isActive: true },
    select: {
      userId: true,
      role: { select: { name: true } },
      user: { select: { email: true } },
    },
  });

  console.log('kxbyte owner:', kx.ownerId);
  console.table(
    mems.map((m) => ({
      userId: m.userId,
      email: m.user?.email,
      role: m.role?.name || '(no role)',
      isOwner: m.userId === kx.ownerId ? 'yes' : 'no',
    }))
  );
};

main()
  .catch((err) => {
    console.error('FATAL:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());