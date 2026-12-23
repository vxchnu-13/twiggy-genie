# Twiggy Genie
# LIVE LINK :  https://twiggy-genie-iota-three.vercel.app/
## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local` and set your Neon `DATABASE_URL`.
3. Put the challenge files in `data/`.
4. `set -a; . ./.env.local; set +a; npm run db:init && npm run db:seed`
5. `npm run dev`

## Get a test token
    curl -X POST localhost:3000/api/eval/token -d '{"diet":"veg","allergens":[],"city":"<a city from the data>","budget":500}'
