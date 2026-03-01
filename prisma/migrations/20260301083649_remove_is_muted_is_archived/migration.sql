/*
  Warnings:

  - You are about to drop the column `isArchived` on the `ConversationParticipant` table. All the data in the column will be lost.
  - You are about to drop the column `isMuted` on the `ConversationParticipant` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "ConversationParticipant_userId_isArchived_idx";

-- AlterTable
ALTER TABLE "ConversationParticipant" DROP COLUMN "isArchived",
DROP COLUMN "isMuted";
