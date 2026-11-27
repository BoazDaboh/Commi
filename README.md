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

The map shows preference scores as a heatmap and lets users compare communities and explore highly rated areas. Scores depend on available research; coverage is incomplete.

Commi focuses on location suitability, rather than apartment
listings. Listings may be considered in a future expansion.

## Project status

In active development, with community coverage across Lagos, Ogun, Oyo, Osun, Ondo and Ekiti. City search supports Lagos, Ikeja, Abeokuta, Ibadan, Osogbo, Akure and Ado-Ekiti.

Community records, preferences, published scores and research submissions use Supabase. Signed-in users can rate a community or their location, review research and save places. Administrators can approve, reject or automatically approve submissions. A user can submit one rating within approximately 500 metres of an existing rating; saved locations are rounded for privacy. Availability and coverage vary by state.

## Local development

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `COMMI_ADMIN_EMAILS`. Install dependencies with `npm install` and run `npm run dev` (use `npm.cmd run dev` if PowerShell blocks scripts). The app uses the configured Supabase project; the local Go/PostgreSQL setup remains available for legacy development. See [accounts and admin access](docs/accounts-and-admin.md).

For Vercel, configure the same environment variables for the deployment and redeploy after changing them. Local and deployed apps using the same Supabase project share data. The legacy Go API is excluded from Vercel builds by `.vercelignore`; the web app connects to Supabase directly. Keep `.env.local` and secret keys out of Git; use only a publishable key in `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Data approach

Commi combines open datasets, original research and community contributions. See [data sources](docs/southwest-community-sources.md) and the in-app data sources page for attribution.

Data coverage, freshness, and confidence will be communicated
alongside location insights as the product develops.

## Open development

The application is being developed in public. Selected
research, restricted datasets, personal information, and
credentials are excluded from this repository.

## Stack

- Web: Next.js and TypeScript
- Data and authentication: Supabase and PostgreSQL
- Legacy backend: Go
- Mobile, later: React Native and Expo

## Contributing

Commi welcomes ideas, bug reports, and improvements.
Please open an issue to discuss substantial changes before
starting work.

## Development updates

Progress and technical decisions will be documented here.
