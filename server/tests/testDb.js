import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod = null;

export async function initTestDb() {
  if (!mongod) {
    mongod = await MongoMemoryServer.create({
      instance: {
        launchTimeout: 30000,
      },
    });
    const uri = mongod.getUri();
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(uri);
    }
  }
  return mongod;
}

export async function clearTestDb() {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  }
}

export async function stopTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}
