-- The "LGBTQ+ friendly" audience tag is no longer offered (decision 2026-12-05).
-- Categories are reference data with no history, so the tag and its links are removed.
DELETE FROM "favorite_categories"
WHERE "category_id" IN (SELECT "id" FROM "categories" WHERE "slug" = 'lgbtq-friendly');

DELETE FROM "service_categories"
WHERE "category_id" IN (SELECT "id" FROM "categories" WHERE "slug" = 'lgbtq-friendly');

DELETE FROM "categories" WHERE "slug" = 'lgbtq-friendly';
