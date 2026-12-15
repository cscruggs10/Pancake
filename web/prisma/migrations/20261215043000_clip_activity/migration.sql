CREATE TABLE "ClipActivity" (
    "id" TEXT NOT NULL,
    "familyId" TEXT NOT NULL,
    "clipId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "platform" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClipActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClipActivity_clipId_createdAt_idx" ON "ClipActivity"("clipId", "createdAt");
CREATE INDEX "ClipActivity_familyId_idx" ON "ClipActivity"("familyId");

ALTER TABLE "ClipActivity" ADD CONSTRAINT "ClipActivity_clipId_fkey" FOREIGN KEY ("clipId") REFERENCES "Clip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClipActivity" ADD CONSTRAINT "ClipActivity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
