ALTER TABLE "AssignmentUnit"
ADD CONSTRAINT "chk_assignment_unit_exactly_one_stock"
CHECK (
  (CASE WHEN "serializedStockId" IS NOT NULL THEN 1 ELSE 0 END) +
  (CASE WHEN "bulkStockId" IS NOT NULL THEN 1 ELSE 0 END) = 1
);

ALTER TABLE "AssignmentUnit"
ADD CONSTRAINT "chk_assignment_unit_returned_qty_bounds"
CHECK (
  "allocatedQuantity" >= 0
  AND "returnedQuantity" >= 0
  AND "returnedQuantity" <= "allocatedQuantity"
);