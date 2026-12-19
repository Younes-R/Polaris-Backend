-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'LAB_MEMBER');

-- CreateEnum
CREATE TYPE "ResourceModelTrackingType" AS ENUM ('SERIALIZED', 'BULK');

-- CreateEnum
CREATE TYPE "SerialiazedStockState" AS ENUM ('IN_SERVICE', 'OUT_OF_SERVICE', 'IN_MAINTENANCE');

-- CreateEnum
CREATE TYPE "ResourceRequestType" AS ENUM ('NEW', 'RESTOCKING');

-- CreateEnum
CREATE TYPE "ResourceRequestStatus" AS ENUM ('WAITING_APPROVAL', 'APPROVED', 'NOT_APPROVED');

-- CreateEnum
CREATE TYPE "ResourceEventType" AS ENUM ('BREAKDOWN', 'REPAIR', 'PREVENTIVE_MAINTENANCE');

-- CreateEnum
CREATE TYPE "ResourceAssignmentRequestStatus" AS ENUM ('PENDING', 'PARTIALLY_APPROVED', 'APPROVED', 'REFUSED', 'CANCELED');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('PENDING', 'APPROVED', 'REFUSED');

-- CreateTable
CREATE TABLE "User" (
    "userId" SERIAL NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "phoneNumber" INTEGER NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'LAB_MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ResourceModel" (
    "resourceModelId" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "trackingType" "ResourceModelTrackingType" NOT NULL,
    "lowQuantityThreshold" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceModel_pkey" PRIMARY KEY ("resourceModelId")
);

-- CreateTable
CREATE TABLE "BulkStock" (
    "bulkStockId" SERIAL NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "resourceModelId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BulkStock_pkey" PRIMARY KEY ("bulkStockId")
);

-- CreateTable
CREATE TABLE "SerialiazedStock" (
    "serialiazedStockId" SERIAL NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "state" "SerialiazedStockState" NOT NULL DEFAULT 'IN_SERVICE',
    "resourceModelId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SerialiazedStock_pkey" PRIMARY KEY ("serialiazedStockId")
);

-- CreateTable
CREATE TABLE "Acquisition" (
    "acquisitionId" SERIAL NOT NULL,
    "supplier" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "acquisitionDate" TIMESTAMP(3) NOT NULL,
    "resourceModelId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Acquisition_pkey" PRIMARY KEY ("acquisitionId")
);

-- CreateTable
CREATE TABLE "ResourceRequest" (
    "resourceRequestId" SERIAL NOT NULL,
    "type" "ResourceRequestType" NOT NULL,
    "resourceModelId" INTEGER,
    "status" "ResourceRequestStatus" NOT NULL DEFAULT 'WAITING_APPROVAL',
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceRequest_pkey" PRIMARY KEY ("resourceRequestId")
);

-- CreateTable
CREATE TABLE "ResourceEvent" (
    "resourceEventId" SERIAL NOT NULL,
    "type" "ResourceEventType" NOT NULL,
    "description" TEXT,
    "userId" INTEGER NOT NULL,
    "serialiazedStockId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceEvent_pkey" PRIMARY KEY ("resourceEventId")
);

-- CreateTable
CREATE TABLE "ResourceAssignmentRequest" (
    "ResourceAssignmentRequestId" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "neededByDate" TIMESTAMP(3) NOT NULL,
    "returnDate" TIMESTAMP(3) NOT NULL,
    "reviewedByUserId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResourceAssignmentRequest_pkey" PRIMARY KEY ("ResourceAssignmentRequestId")
);

-- CreateTable
CREATE TABLE "AssignmentRequestItem" (
    "AssignmentRequestItemId" SERIAL NOT NULL,
    "resourceModelId" INTEGER NOT NULL,
    "resourceAssignmentRequestId" INTEGER NOT NULL,
    "requestedQuantity" INTEGER NOT NULL,
    "status" "ItemStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "AssignmentRequestItem_pkey" PRIMARY KEY ("AssignmentRequestItemId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- AddForeignKey
ALTER TABLE "BulkStock" ADD CONSTRAINT "BulkStock_resourceModelId_fkey" FOREIGN KEY ("resourceModelId") REFERENCES "ResourceModel"("resourceModelId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SerialiazedStock" ADD CONSTRAINT "SerialiazedStock_resourceModelId_fkey" FOREIGN KEY ("resourceModelId") REFERENCES "ResourceModel"("resourceModelId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Acquisition" ADD CONSTRAINT "Acquisition_resourceModelId_fkey" FOREIGN KEY ("resourceModelId") REFERENCES "ResourceModel"("resourceModelId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceRequest" ADD CONSTRAINT "ResourceRequest_resourceModelId_fkey" FOREIGN KEY ("resourceModelId") REFERENCES "ResourceModel"("resourceModelId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceRequest" ADD CONSTRAINT "ResourceRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceEvent" ADD CONSTRAINT "ResourceEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceEvent" ADD CONSTRAINT "ResourceEvent_serialiazedStockId_fkey" FOREIGN KEY ("serialiazedStockId") REFERENCES "SerialiazedStock"("serialiazedStockId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceAssignmentRequest" ADD CONSTRAINT "ResourceAssignmentRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResourceAssignmentRequest" ADD CONSTRAINT "ResourceAssignmentRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRequestItem" ADD CONSTRAINT "AssignmentRequestItem_resourceModelId_fkey" FOREIGN KEY ("resourceModelId") REFERENCES "ResourceModel"("resourceModelId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentRequestItem" ADD CONSTRAINT "AssignmentRequestItem_resourceAssignmentRequestId_fkey" FOREIGN KEY ("resourceAssignmentRequestId") REFERENCES "ResourceAssignmentRequest"("ResourceAssignmentRequestId") ON DELETE RESTRICT ON UPDATE CASCADE;
