/*
  Warnings:

  - Added the required column `notes` to the `Profile` table with an empty-string default so existing rows can be migrated.

*/
-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '';
