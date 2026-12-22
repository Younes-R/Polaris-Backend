-- CreateTable
CREATE TABLE "AssignmentUnit" (
    "unitId" SERIAL NOT NULL,
    "assignmentReqItemId" INTEGER NOT NULL,
    "serializedStockId" INTEGER,
    "bulkStockId" INTEGER,
    "allocatedQuantity" INTEGER NOT NULL DEFAULT 1,
    "returnedQuantity" INTEGER NOT NULL DEFAULT 0,
    "returnedByDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssignmentUnit_pkey" PRIMARY KEY ("unitId")
);

-- AddForeignKey
ALTER TABLE "AssignmentUnit" ADD CONSTRAINT "AssignmentUnit_assignmentReqItemId_fkey" FOREIGN KEY ("assignmentReqItemId") REFERENCES "AssignmentRequestItem"("AssignmentRequestItemId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentUnit" ADD CONSTRAINT "AssignmentUnit_serializedStockId_fkey" FOREIGN KEY ("serializedStockId") REFERENCES "SerialiazedStock"("serialiazedStockId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssignmentUnit" ADD CONSTRAINT "AssignmentUnit_bulkStockId_fkey" FOREIGN KEY ("bulkStockId") REFERENCES "BulkStock"("bulkStockId") ON DELETE SET NULL ON UPDATE CASCADE;
