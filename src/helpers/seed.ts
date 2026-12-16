import { UserRole, UserStatus } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import envVars from "../config/env";
import { prisma } from "../shared/prisma";

export const seedAdmin = async () => {
  const isAdminExist = await prisma.user.findFirst({
    where: {
      role: UserRole.SUPER_ADMIN,
      email: envVars.admin.ADMIN_EMAIL,
    },
    select: { id: true },
  });

  if (isAdminExist) {
    return;
  }

  const hashedPassword = await bcrypt.hash(
    envVars.admin.ADMIN_PASSWORD,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  await prisma.user.create({
    data: {
      email: envVars.admin.ADMIN_EMAIL,
      password: hashedPassword,
      name: "Admin",
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      isVerified: true,
    },
  });
};
