-- Align ENROLLMENTS table with ERD
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS grade_level_id BIGINT;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS academic_year_id BIGINT;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS end_date DATE;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS created_by BIGINT;
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS updated_by BIGINT;

ALTER TABLE enrollments ADD CONSTRAINT fk_enrollments_grade_level FOREIGN KEY (grade_level_id) REFERENCES grade_levels(id);