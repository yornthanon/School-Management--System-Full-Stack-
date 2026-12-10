-- Align STUDENTS table with ERD
ALTER TABLE students ADD COLUMN IF NOT EXISTS admission_date DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS current_status VARCHAR(30);
ALTER TABLE students ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
ALTER TABLE students ADD COLUMN IF NOT EXISTS created_by BIGINT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS updated_by BIGINT;

UPDATE students SET current_status = status WHERE current_status IS NULL AND status IS NOT NULL;