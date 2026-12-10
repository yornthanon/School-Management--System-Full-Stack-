-- Make nullable columns in attendances table that seeder doesn't populate
ALTER TABLE attendances ALTER COLUMN enrollment_id DROP NOT NULL;
ALTER TABLE attendances ALTER COLUMN subject_id DROP NOT NULL;
ALTER TABLE attendances ALTER COLUMN term_id DROP NOT NULL;
