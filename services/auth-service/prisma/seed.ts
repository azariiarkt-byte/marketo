// Résout le paradoxe de l'œuf et la poule : updateUserRole (qui promeut
// quelqu'un en ADMIN) est réservé aux admins — donc le tout premier admin ne
// peut pas être créé par l'application elle-même. Ce script le crée
// directement en base, à lancer une fois après la première migration.
//
// Usage : npx prisma db seed
// (configuré dans package.json → "prisma": { "seed": "ts-node prisma/seed.ts" })

import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@marketo.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "azerty.azerty";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Un compte existe déjà pour ${email}, rien à faire.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.create({
    data: {
      email,
      phone: process.env.SEED_ADMIN_PHONE ?? "+261340000000",
      passwordHash,
      firstName: "Admin",
      lastName: "Marketo",
      role: "ADMIN",
      // Tous les droits par défaut pour ce premier compte — un admin peut
      // ensuite en créer d'autres avec des permissions plus restreintes via
      // updateUserRole + updateAdminPermissions.
      adminPermissions: [
        "MANAGE_USERS",
        "MODERATE_CONTENT",
        "MANAGE_CATEGORIES",
        "MANAGE_PAYMENTS",
        "VERIFY_KYC",
      ],
    },
  });

  console.log(
    `Compte admin créé : ${email} (mot de passe : voir SEED_ADMIN_PASSWORD ou la valeur par défaut)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
