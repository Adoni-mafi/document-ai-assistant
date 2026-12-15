import { db } from '../../db/client.js';

export async function listDocuments(userId) {
  const documents = await db.document.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      type: true,
      status: true,
      characters: true,
      createdAt: true,
    },
  });

  return { documents };
}