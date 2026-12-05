#!/usr/bin/env bash
# Jury demo: the main path of spec 0002 through the real API.
#   publish -> reserve -> accept with a failing card -> retry with another card -> contact shown
#   -> reviews on a completed meeting (seeded) -> background jobs.
#
# Needs: a running API (`npm run dev`), a fresh seed (`npm run db:seed`), curl and jq.
# Usage:  ADMIN_EMAIL=... ADMIN_PASSWORD=... ./scripts/demo.sh   (defaults are read from .env)
set -euo pipefail
cd "$(dirname "$0")/.."

API="${API:-http://localhost:4000/api}"
if [[ -f .env ]]; then
  ADMIN_EMAIL="${ADMIN_EMAIL:-$(grep -E '^ADMIN_EMAIL=' .env | cut -d= -f2-)}"
  ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(grep -E '^ADMIN_PASSWORD=' .env | cut -d= -f2-)}"
fi
DEMO_PASSWORD='Demo12345!'
TO_REVIEW_BOOKING='d0000000-0000-4000-8000-000000000303' # seeded completed meeting without reviews

step() { printf '\n\033[1;32m== %s\033[0m\n' "$*"; }

# call METHOD PATH TOKEN [JSON]: prints the body; fails on an unexpected error status.
call() {
  local method=$1 path=$2 token=$3 body=${4:-}
  local args=(-sS -X "$method" "$API$path" -H 'Content-Type: application/json' -w '\n%{http_code}')
  [[ -n $token ]] && args+=(-H "Authorization: Bearer $token")
  [[ -n $body ]] && args+=(--data "$body")
  local out status
  out=$(curl "${args[@]}")
  status=${out##*$'\n'}
  out=${out%$'\n'*}
  echo "$out"
  if [[ $status -ge 400 && $status != 402 ]]; then
    echo "!! $method $path -> $status" >&2
    exit 1
  fi
}

login() { call POST /auth/login '' "{\"email\":\"$1\",\"password\":\"$2\"}" | jq -r .accessToken; }

step 'Log in: Guide, Tourist, Admin'
GUIDE=$(login domacin@demo.local "$DEMO_PASSWORD")
TOURIST=$(login turista@demo.local "$DEMO_PASSWORD")
ADMIN=$(login "$ADMIN_EMAIL" "$ADMIN_PASSWORD")
echo 'ok'

step 'Guide uploads a photo (re-encoded to WebP, EXIF removed)'
PHOTO_FILE=$(mktemp -t demo-photo).png
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' | base64 --decode > "$PHOTO_FILE"
PHOTO=$(curl -sS -X POST "$API/files" -H "Authorization: Bearer $GUIDE" -F purpose=service_photo -F "file=@$PHOTO_FILE" | jq -r .file.id)
rm -f "$PHOTO_FILE"
echo "photo $PHOTO"

step 'Guide creates a draft Service in Barcelona'
CITY=$(call GET '/cities?query=barcelona' '' | jq -r '.cities[0].id')
CATEGORIES=$(call GET /categories '' | jq -c '[.categories[] | select(.slug == "culture-history" or .slug == "photo-walk") | .id]')
SERVICE=$(call POST /services "$GUIDE" "$(jq -nc --arg city "$CITY" --arg photo "$PHOTO" --argjson cats "$CATEGORIES" '{
  title: "Sunrise photo walk through the Gothic Quarter",
  description: "Empty streets, golden light and the stories behind the old stones, before the crowds arrive.",
  priceAmount: 2500, durationMinutes: 120, maxGuests: 5,
  meetingPoint: "Steps of the Cathedral", latitude: 41.3839, longitude: 2.1762,
  cityId: $city, categoryIds: $cats, photoFileIds: [$photo] }')" | jq -r .service.id)
echo "service $SERVICE (draft)"

step 'Guide adds a slot 3 days from now, 08:00 UTC'
STARTS_AT=$(node -e 'const d=new Date();d.setUTCDate(d.getUTCDate()+3);d.setUTCHours(8,0,0,0);console.log(d.toISOString())')
SLOT=$(call POST "/services/$SERVICE/slots" "$GUIDE" "{\"startsAt\":\"$STARTS_AT\"}" | jq -r '.slots[0].id')
echo "slot $SLOT at $STARTS_AT"

step 'Guide publishes: pays the first month (EUR 9.99) with the saved card'
GUIDE_CARD=$(call GET /payments/methods "$GUIDE" | jq -r '.cards[0].id')
call POST "/services/$SERVICE/publish" "$GUIDE" "{\"paymentMethodId\":\"$GUIDE_CARD\"}" | jq '.service | {status, subscription: .subscription | {status, currentPeriodEnd}}'

step 'Tourist finds it on the map search'
call GET "/services?cityId=$CITY&sort=soonest" '' | jq -c '.services[] | {title, priceAmount, nextSlotAt, guide: .guide.firstName}'

step 'Tourist saves a card with insufficient funds (4000 0000 0000 9995) and reserves for 2'
BAD_CARD=$(call POST /payments/methods "$TOURIST" '{"number":"4000000000009995","expMonth":12,"expYear":2034,"cvc":"123"}' | jq -r .card.id)
BOOKING=$(call POST /bookings "$TOURIST" "{\"slotId\":\"$SLOT\",\"guestsCount\":2,\"touristPhone\":\"+491701234567\",\"paymentMethodId\":\"$BAD_CARD\"}" | jq -r .booking.id)
call GET "/bookings/$BOOKING" "$TOURIST" | jq '.booking | {status, totalAmount, respondBy, contact}'

step 'Guide accepts: the charge is declined'
call POST "/bookings/$BOOKING/accept" "$GUIDE" | jq '{status: .booking.status, payBy: .booking.payBy, payment}'

step 'Tourist retries with 4242 4242 4242 4242: paid, contacts revealed'
GOOD_CARD=$(call POST /payments/methods "$TOURIST" '{"number":"4242424242424242","expMonth":12,"expYear":2034,"cvc":"123"}' | jq -r .card.id)
call POST "/bookings/$BOOKING/pay" "$TOURIST" "{\"paymentMethodId\":\"$GOOD_CARD\"}" | jq '.booking | {status, contact}'
echo 'Guide sees:'
call GET "/bookings/$BOOKING" "$GUIDE" | jq '.booking | {status, guideAmount, contact}'

step 'After a completed meeting (seeded): both sides review, both reviews publish at once'
call POST "/bookings/$TO_REVIEW_BOOKING/reviews" "$TOURIST" '{"rating":5,"comment":"Felt like visiting a friend."}' | jq '.review | {direction, rating, publishedAt}'
call POST "/bookings/$TO_REVIEW_BOOKING/reviews" "$GUIDE" '{"rating":4,"comment":"Lovely guest."}' | jq '.review | {direction, rating, publishedAt}'
GUIDE_ID=$(call GET /auth/me "$GUIDE" | jq -r .user.id)
call GET "/users/$GUIDE_ID/profile" '' | jq '.profile | {firstName, rating}'

step 'Guide earnings (after the 10% commission)'
call GET /guides/me/earnings "$GUIDE" | jq '{totalNetAmount, bookings: [.bookings[] | {service: .service.title, netAmount, refunded}]}'

step 'Admin runs the background jobs'
call POST /admin/jobs/run "$ADMIN" | jq .jobs

step 'Done'
