-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ResourceAssignmentRequestStatus" ADD VALUE 'PENDING_SUPERVISOR';
ALTER TYPE "ResourceAssignmentRequestStatus" ADD VALUE 'PENDING_ADMIN';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'WAITING_ASSIGNMENT';
ALTER TYPE "UserRole" ADD VALUE 'INTERN';

-- AlterTable
ALTER TABLE "ResourceAssignmentRequest" ADD COLUMN     "reviewedByUserId2" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "supervisorId" INTEGER;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceAssignmentRequest" ADD CONSTRAINT "ResourceAssignmentRequest_reviewedByUserId2_fkey" FOREIGN KEY ("reviewedByUserId2") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;
