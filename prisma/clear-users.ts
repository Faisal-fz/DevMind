import "dotenv/config";
import { execSync } from "node:child_process";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEMO_USER } from "./seed-data";

// Neon endpoint of the development branch. The script refuses to run against anything else.
const DEVELOPMENT_ENDPOINT = "ep-sweet-art-bdgot0v6";
const CONFIRM_FLAG = "--confirm";

const connectionString = process.env.DATABASE_URL ?? "";

const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

function assertDevelopmentDatabase() {
  const endpoint = new URL(connectionString).hostname.split(".")[0].replace(/-pooler$/, "");
  if (endpoint !== DEVELOPMENT_ENDPOINT) {
    throw new Error(`Refusing to run: ${endpoint} is not the development database.`);
  }
}

async function printPreview() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { email: true, _count: { select: { items: true, collections: true } } },
  });

  for (const { email, _count } of users) {
    const action = email === DEMO_USER.email ? "RESET " : "DELETE";
    console.log(`${action} ${email} (${_count.items} items, ${_count.collections} collections)`);
  }
}

// Items, collections, folders, accounts and sessions are removed with their user (cascade).
// Uploaded files stay in R2, because development and production share one bucket.
async function clearUsers() {
  const demoUser = { email: DEMO_USER.email };

  const [deleted] = await prisma.$transaction([
    prisma.user.deleteMany({ where: { email: { not: DEMO_USER.email } } }),
    prisma.verificationToken.deleteMany(),
    prisma.item.deleteMany({ where: { user: demoUser } }),
    prisma.collection.deleteMany({ where: { user: demoUser } }),
    prisma.folder.deleteMany({ where: { user: demoUser } }),
    // Back to the free plan
    prisma.user.updateMany({
      where: demoUser,
      data: {
        isPro: false,
        razorpaySubscriptionId: null,
        subscriptionStatus: "NONE",
        subscriptionPlan: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
    }),
  ]);

  console.log(`Deleted ${deleted.count} users and reset ${DEMO_USER.email}`);
}

async function main() {
  assertDevelopmentDatabase();
  await printPreview();

  if (!process.argv.includes(CONFIRM_FLAG)) {
    console.log(`\nPreview only, nothing was changed. Add ${CONFIRM_FLAG} to apply it.`);
    return;
  }

  await clearUsers();
  execSync("npx prisma db seed", { stdio: "inherit" });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
