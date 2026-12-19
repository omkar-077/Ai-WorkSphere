import mongoose from 'mongoose';
import env from './env.js';

export async function connectDatabase() {
  mongoose.set('strictQuery', true);
  const connection = await mongoose.connect(env.mongodbUri);
  console.log(`MongoDB connected: ${connection.connection.host}/${connection.connection.name}`);
  return connection;
}
