# Southwest settlement candidates

The Osun, Ondo and Ekiti seeds use [GRID3 NGA – Settlement Names](https://www.arcgis.com/home/item.html?id=73d8522d1c4d4c75be6c10fa790c685c), GRID3 / eHealth Africa, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted 27 November 2026; the named-points dataset dates from 2020. Records were filtered by state, retaining their original name, LGA and coordinates. No scores are included. State totals: Osun 30 LGAs and 5,310 points; Ondo 18 LGAs and 2,987 points; Ekiti 16 LGAs and 2,188 points.

These are candidates for review, not a complete or verified register. Some names may be repeated or out of date. Markers do not represent community boundaries. LGA labels are approximate averages of settlement points. Seeds are repeatable and preserve records already imported.

Run the scripts in this order against the local `commi_dev` database: `osun-community-seed.sql`, `ondo-community-seed.sql`, then `ekiti-community-seed.sql`. Restart the Go API after the code update. See the public Data sources page and preserve the dataset credits and licenses when publishing.
