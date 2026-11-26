# Commi

Commi—short for community—is a map-based application helping
Nigerians explore areas to live based on their priorities.

## Vision

Help people compare locations using preferences such as:

- Electricity supply, including Band A classification
- Flood risk
- Road conditions
- Commute to a chosen destination
- Security indicators
- Neighbourhood infrastructure and amenities

The planned map will visualise how closely areas match a
user’s selected preferences, with a percentage-based match
score and heatmap.

Commi focuses on location suitability, rather than apartment
listings. Listings may be considered in a future expansion.

## Project status

In active development. The maps, comparison tools, research feed and admin are previews. Research feed entries and some scores are simulated; research publishing and moderation are not connected yet. Availability and coverage vary by state.

## Local development

Install the web dependencies with `npm install` and start the web app with `npm run dev`. The local Go API is in `api/` and can be started from that directory with `go run ./cmd/api` after setting up PostgreSQL. See [local database setup](docs/commi-local-database-setup.sql) and [accounts and admin access](docs/accounts-and-admin.md). Copy `.env.example` to `.env.local` and configure the required values; never commit credentials.

## Data approach

Commi will combine existing datasets, original research, and
community contributions.

Data coverage, freshness, and confidence will be communicated
alongside location insights as the product develops.

## Open development

The application is being developed in public. Selected
research, restricted datasets, personal information, and
credentials are excluded from this repository.

## Planned stack

- Web: Next.js and TypeScript
- Backend: Go
- Database: PostgreSQL
- Mobile, later: React Native and Expo

## Contributing

Commi welcomes ideas, bug reports, and improvements.
Please open an issue to discuss substantial changes before
starting work.

## Development updates

Progress and technical decisions will be documented here.
