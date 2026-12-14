-- AlterTable
ALTER TABLE "Clip" ADD COLUMN     "editAspect" TEXT,
ADD COLUMN     "editCaption" TEXT,
ADD COLUMN     "editFraming" TEXT,
ADD COLUMN     "editKey" TEXT,
ADD COLUMN     "editScoreStrip" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "endOffset" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "foundEnd" DOUBLE PRECISION,
ADD COLUMN     "foundStart" DOUBLE PRECISION,
ADD COLUMN     "stage" TEXT NOT NULL DEFAULT 'logged',
ADD COLUMN     "startOffset" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "teamName" TEXT;
