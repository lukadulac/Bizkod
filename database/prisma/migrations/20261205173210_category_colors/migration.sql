-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "color" TEXT;

-- Hand-written (docs/database.md, "Database-enforced rules"): colours are "#RRGGBB", uppercase.
ALTER TABLE "categories"
  ADD CONSTRAINT "categories_color_check" CHECK ("color" IS NULL OR "color" ~ '^#[0-9A-F]{6}$');
