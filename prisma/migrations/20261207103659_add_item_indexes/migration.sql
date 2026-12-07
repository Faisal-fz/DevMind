-- CreateIndex
CREATE INDEX "items_fileUrl_idx" ON "items"("fileUrl");

-- CreateIndex
CREATE INDEX "items_userId_updatedAt_idx" ON "items"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "items_userId_itemTypeId_idx" ON "items"("userId", "itemTypeId");
