import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------
//  Script CLI Darurat: Reset Password User via Terminal VPS / Docker.
//  Aman — TIDAK menghapus data operasional apa pun.
//  Pemakaian:
//    npm run admin:reset-password -- <username> <password_baru>
//  Contoh:
//    npm run admin:reset-password -- superadmin PasswordBaru123!
// ---------------------------------------------------------------------

async function main() {
  const [, , rawUsername, rawPassword] = process.argv;
  const username = (rawUsername ?? "").trim();
  const passwordBaru = rawPassword ?? "";

  if (!username || !passwordBaru) {
    console.error(
      "Pemakaian: npm run admin:reset-password -- <username> <password_baru>"
    );
    process.exit(1);
  }

  if (passwordBaru.length < 8) {
    console.error("❌ Password baru minimal 8 karakter.");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, nama: true, username: true, role: true, isActive: true },
  });

  if (!user) {
    console.error(`❌ User dengan username "${username}" tidak ditemukan.`);
    process.exit(1);
  }

  const passwordHash = await hash(passwordBaru, {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.loginThrottle.deleteMany({
      where: { identifier: username.toLowerCase() },
    }),
  ]);

  console.log("✅ Password berhasil di-reset & blokir login (jika ada) telah dibuka!");
  console.log(`   Nama     : ${user.nama}`);
  console.log(`   Username : ${user.username}`);
  console.log(`   Role     : ${user.role}`);
  console.log(`   Status   : ${user.isActive ? "AKTIF" : "NONAKTIF"}`);
}

main()
  .catch((e) => {
    console.error("❌ Gagal mereset password:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
