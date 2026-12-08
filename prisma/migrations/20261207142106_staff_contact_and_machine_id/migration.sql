-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "address" TEXT,
ADD COLUMN     "machineUserId" TEXT,
ADD COLUMN     "nextOfKinName" TEXT,
ADD COLUMN     "nextOfKinPhone" TEXT,
ADD COLUMN     "nextOfKinRelation" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Staff_machineUserId_key" ON "Staff"("machineUserId");

