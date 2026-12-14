import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export async function isWebhookEventProcessed(eventId: string): Promise<boolean> {
  const event = await prisma.webhookEvent.findUnique({ where: { id: eventId }, select: { id: true } });
  return event !== null;
}

// Two deliveries of the same event can finish together; the second one finds it already recorded
export async function recordWebhookEvent(eventId: string, event: string): Promise<void> {
  try {
    await prisma.webhookEvent.create({ data: { id: eventId, event } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return;
    throw error;
  }
}
