-- CreateEnum
CREATE TYPE "AppraisalStatus" AS ENUM ('PLANNING', 'TARGETS_SENT', 'TARGETS_AGREED', 'SELF_DONE', 'RATED', 'FILED');

-- CreateEnum
CREATE TYPE "VacancyStatus" AS ENUM ('OPEN', 'CLOSED', 'FILLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ApplicantStage" AS ENUM ('APPLIED', 'SHORTLISTED', 'INTERVIEWED', 'APPOINTED', 'NOT_TAKEN', 'WITHDRAWN');

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "secondStepAt" TIMESTAMP(3),
ADD COLUMN     "secondStepFails" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "totpEnabledAt" TIMESTAMP(3),
ADD COLUMN     "totpLastStep" INTEGER,
ADD COLUMN     "totpSecret" TEXT;

-- CreateTable
CREATE TABLE "RecoveryCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecoveryCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appraisal" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "fyStart" INTEGER NOT NULL,
    "status" "AppraisalStatus" NOT NULL DEFAULT 'PLANNING',
    "returnNote" TEXT,
    "targetsSentAt" TIMESTAMP(3),
    "targetsAgreedAt" TIMESTAMP(3),
    "targetsAgreedById" TEXT,
    "selfDoneAt" TIMESTAMP(3),
    "ratedAt" TIMESTAMP(3),
    "ratedById" TEXT,
    "appraiserComment" TEXT,
    "staffComment" TEXT,
    "filedAt" TIMESTAMP(3),
    "filedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appraisal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppraisalTarget" (
    "id" TEXT NOT NULL,
    "appraisalId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "objective" TEXT NOT NULL,
    "measure" TEXT NOT NULL,
    "selfScore" INTEGER,
    "selfNote" TEXT,
    "score" INTEGER,
    "note" TEXT,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "AppraisalTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vacancy" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "salaryScale" TEXT NOT NULL,
    "terms" "Terms" NOT NULL,
    "posts" INTEGER NOT NULL DEFAULT 1,
    "closesOn" DATE NOT NULL,
    "notes" TEXT,
    "status" "VacancyStatus" NOT NULL DEFAULT 'OPEN',
    "statusNote" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Vacancy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Applicant" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "gender" "Gender" NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "qualification" TEXT NOT NULL,
    "cvKey" TEXT,
    "cvMime" TEXT,
    "stage" "ApplicantStage" NOT NULL DEFAULT 'APPLIED',
    "interviewOn" DATE,
    "interviewScore" INTEGER,
    "note" TEXT,
    "staffId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Applicant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecoveryCode_userId_idx" ON "RecoveryCode"("userId");

-- CreateIndex
CREATE INDEX "Appraisal_fyStart_status_idx" ON "Appraisal"("fyStart", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Appraisal_staffId_fyStart_key" ON "Appraisal"("staffId", "fyStart");

-- CreateIndex
CREATE INDEX "AppraisalTarget_appraisalId_idx" ON "AppraisalTarget"("appraisalId");

-- CreateIndex
CREATE INDEX "Vacancy_status_idx" ON "Vacancy"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Applicant_cvKey_key" ON "Applicant"("cvKey");

-- CreateIndex
CREATE UNIQUE INDEX "Applicant_staffId_key" ON "Applicant"("staffId");

-- CreateIndex
CREATE INDEX "Applicant_vacancyId_stage_idx" ON "Applicant"("vacancyId", "stage");

-- AddForeignKey
ALTER TABLE "RecoveryCode" ADD CONSTRAINT "RecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appraisal" ADD CONSTRAINT "Appraisal_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppraisalTarget" ADD CONSTRAINT "AppraisalTarget_appraisalId_fkey" FOREIGN KEY ("appraisalId") REFERENCES "Appraisal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vacancy" ADD CONSTRAINT "Vacancy_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Applicant" ADD CONSTRAINT "Applicant_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "Vacancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

