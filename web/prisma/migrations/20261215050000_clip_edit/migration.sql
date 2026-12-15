CREATE TABLE "ClipEdit" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "clipId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "aspect" TEXT NOT NULL,
    "framing" TEXT NOT NULL DEFAULT 'center',
    "title" TEXT,
    "startSec" DOUBLE PRECISION NOT NULL,
    "endSec" DOUBLE PRECISION NOT NULL,
    "options" JSONB NOT NULL DEFAULT '{}',
    "videoKey" TEXT,
    "posterKey" TEXT,
    "durationSec" DOUBLE PRECISION,
    "width" INTEGER,
    "height" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClipEdit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClipEdit_clipId_deletedAt_idx" ON "ClipEdit"("clipId", "deletedAt");
CREATE INDEX "ClipEdit_familyId_createdAt_idx" ON "ClipEdit"("familyId", "createdAt");

ALTER TABLE "ClipEdit" ADD CONSTRAINT "ClipEdit_clipId_fkey" FOREIGN KEY ("clipId") REFERENCES "Clip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ClipActivity" ADD COLUMN "editId" TEXT;
CREATE INDEX "ClipActivity_editId_createdAt_idx" ON "ClipActivity"("editId", "createdAt");
ALTER TABLE "ClipActivity" ADD CONSTRAINT "ClipActivity_editId_fkey" FOREIGN KEY ("editId") REFERENCES "ClipEdit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
