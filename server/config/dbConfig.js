import mongoose from "mongoose";
import "colors";
import { env } from "./env.js";

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.DATABASE_URI);
    console.log(`SGS DB CONNECTION SUCCESS  ${conn.connection.name}`.bgBlue);
    return conn;
  } catch (error) {
    console.log(`SGS DB CONNECTION FAILED ${error.message}`.bgRed);
    throw error;
  }
};

export default connectDB;
