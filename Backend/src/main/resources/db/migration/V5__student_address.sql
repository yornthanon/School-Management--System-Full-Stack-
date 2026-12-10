-- Add address to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS address VARCHAR(255);
