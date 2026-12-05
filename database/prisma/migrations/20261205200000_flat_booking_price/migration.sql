-- A Booking costs the Service price, whatever the number of guests (decision 2026-12-05).
ALTER TABLE "bookings" DROP CONSTRAINT "bookings_total_check";

-- Only demo data exists: bring existing bookings and their charges in line.
UPDATE "bookings"
SET "total_amount" = "unit_price_amount",
    "platform_fee_amount" = ROUND("unit_price_amount" * "commission_bps" / 10000.0)
WHERE "total_amount" <> "unit_price_amount";

UPDATE "payments" AS p
SET "amount" = b."total_amount"
FROM "bookings" AS b
WHERE p."booking_id" = b."id" AND p."amount" <> b."total_amount";

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_total_check" CHECK ("total_amount" = "unit_price_amount");
