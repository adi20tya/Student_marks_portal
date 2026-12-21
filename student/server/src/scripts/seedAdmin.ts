import bcrypt from 'bcrypt';

async function main(): Promise<void> {
  const password = process.argv[2];
  if (!password) {
    console.error('Usage: npm run seed:admin -- <your-admin-password>');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  console.log('\nAdd these to your server/.env file:\n');
  console.log(`ADMIN_USERNAME=Kalpana`);
  console.log(`ADMIN_PASSWORD_HASH=${hash}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
