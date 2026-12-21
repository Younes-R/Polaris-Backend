-- DropForeignKey
ALTER TABLE "AssignmentRequestItem" DROP CONSTRAINT "AssignmentRequestItem_resourceAssignmentRequestId_fkey";

-- DropForeignKey
ALTER TABLE "ResourceAssignmentRequest" DROP CONSTRAINT "ResourceAssignmentRequest_reviewedByUserId_fkey";

-- AlterTable
ALTER TABLE "ResourceAssignmentRequest" ALTER COLUMN "reviewedByUserId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "ResourceAssignmentRequest" ADD CONSTRAINT "ResourceAssignmentRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRequestItem" ADD CONSTRAINT "AssignmentRequestItem_resourceAssignmentRequestId_fkey" FOREIGN KEY ("resourceAssignmentRequestId") REFERENCES "ResourceAssignmentRequest"("ResourceAssignmentRequestId") ON DELETE CASCADE ON UPDATE CASCADE;
