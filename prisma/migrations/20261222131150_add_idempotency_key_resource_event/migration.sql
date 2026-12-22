/*
  Warnings:

  - A unique constraint covering the columns `[idempotencyKey]` on the table `ResourceEvent` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "ResourceEvent" ADD COLUMN     "idempotencyKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ResourceEvent_idempotencyKey_key" ON "ResourceEvent"("idempotencyKey");
