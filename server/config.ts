import "dotenv/config";

const required = ["MONGODB_URI", "JWT_SECRET", "ADMIN_USERNAME", "ADMIN_PASSWORD", "ASSIGNER_USERNAME", "ASSIGNER_PASSWORD"] as const;

export function validateConfig(): void {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if ((process.env.JWT_SECRET?.length ?? 0) < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  if (process.env.ADMIN_USERNAME?.trim().toLowerCase() === process.env.ASSIGNER_USERNAME?.trim().toLowerCase()) {
    throw new Error("ADMIN_USERNAME and ASSIGNER_USERNAME must be different.");
  }
  if (Boolean(process.env.VAPID_PUBLIC_KEY) !== Boolean(process.env.VAPID_PRIVATE_KEY)) {
    throw new Error("VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be configured together.");
  }
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUri: process.env.MONGODB_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  publicAppUrl: process.env.PUBLIC_APP_URL ?? "http://localhost:5173",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
};
