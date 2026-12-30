-- Ensure at most one active IN_PROGRESS weekly exam session per user across multi-instance serverless workers
CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyExamSession_one_active_per_user_idx"
ON "WeeklyExamSession"("userId")
WHERE "status" = 'IN_PROGRESS';
