-- Additive only: all three tables already exist, and every default is correct for existing rows.
ALTER TABLE "Household" ADD COLUMN "robuxPerNis" REAL NOT NULL DEFAULT 20;
ALTER TABLE "Wallet" ADD COLUMN "robuxBalance" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "WalletTransaction" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'NIS';
