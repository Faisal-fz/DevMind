import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { webhookEvent: { findUnique: mocks.findUnique, create: mocks.create } },
}));

import { Prisma } from "@/generated/prisma/client";
import { isWebhookEventProcessed, recordWebhookEvent } from "./webhook-events";

function knownRequestError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("Request failed", { code, clientVersion: "test" });
}

describe("isWebhookEventProcessed", () => {
  it("is true when the event ID is recorded", async () => {
    mocks.findUnique.mockResolvedValue({ id: "evt_1" });

    await expect(isWebhookEventProcessed("evt_1")).resolves.toBe(true);
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { id: "evt_1" }, select: { id: true } });
  });

  it("is false when the event ID isn't recorded", async () => {
    mocks.findUnique.mockResolvedValue(null);

    await expect(isWebhookEventProcessed("evt_1")).resolves.toBe(false);
  });
});

describe("recordWebhookEvent", () => {
  it("records the event ID and name", async () => {
    mocks.create.mockResolvedValue({ id: "evt_1" });

    await expect(recordWebhookEvent("evt_1", "subscription.charged")).resolves.toBeUndefined();
    expect(mocks.create).toHaveBeenCalledWith({
      data: { id: "evt_1", event: "subscription.charged" },
    });
  });

  it("doesn't throw when the event ID is already recorded", async () => {
    mocks.create.mockRejectedValue(knownRequestError("P2002"));

    await expect(recordWebhookEvent("evt_1", "subscription.charged")).resolves.toBeUndefined();
  });

  it("rethrows other database errors", async () => {
    const error = knownRequestError("P1001");
    mocks.create.mockRejectedValue(error);

    await expect(recordWebhookEvent("evt_1", "subscription.charged")).rejects.toBe(error);
  });
});
