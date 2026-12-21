-- AlterTable
ALTER TABLE "ResourceAssignmentRequest" ADD COLUMN     "status" "ResourceAssignmentRequestStatus" NOT NULL DEFAULT 'PENDING';
