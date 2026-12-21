import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(): Promise<void> {
  // Work around Node.js on Windows falling back to 127.0.0.1 for c-ares DNS,
  // which breaks mongodb+srv:// SRV lookups.
  const servers = dns.getServers();
  if (servers.length === 1 && servers[0] === '127.0.0.1') {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  await mongoose.connect(env.MONGODB_URI);
  console.log('Connected to MongoDB');
}
