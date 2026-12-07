import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { app } from "./app";
import { config, validateConfig } from "./config";
import { User } from "./models/User";

async function seedUser(username: string, password: string, role: "admin" | "assigner"): Promise<void> {
  const normalizedUsername = username.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  await User.updateOne(
    { username: normalizedUsername },
    { $setOnInsert: { username: normalizedUsername, passwordHash, role } },
    { upsert: true },
  );
}

async function start(): Promise<void> {
  validateConfig();
  await mongoose.connect(config.mongoUri);
  await Promise.all([
    seedUser(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!, "admin"),
    seedUser(process.env.ASSIGNER_USERNAME!, process.env.ASSIGNER_PASSWORD!, "assigner"),
  ]);
  app.listen(config.port, () => console.log(`TGN ASSIGNMENTS listening on port ${config.port}`));
}

start().catch((error: unknown) => {
  console.error("Unable to start TGN ASSIGNMENTS:", error);
  process.exitCode = 1;
});
