# Ogun community candidates

The import in `ogun-community-seed.sql` adds all 20 Ogun local governments and 7,244 named settlement points from [GRID3 NGA – Settlement Names](https://www.arcgis.com/home/item.html?id=73d8522d1c4d4c75be6c10fa790c685c), retrieved 27 November 2026. Dataset provider: GRID3 / eHealth Africa. Licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

LGA names follow GRID3; Yewa North and Yewa South are also known as Egbado North and Egbado South. The dataset dates from 2020. These points are candidates, not a complete or verified register of communities or community boundaries. Repeated names may represent separate places. Every imported entry is marked `needs_review` and has no scores. Ogun LGA map labels are positioned at the average of the dataset's settlement points and are approximate.

Run the seed on the local `commi_dev` database after `commi-local-database-setup.sql`. It is safe to repeat: existing records with the same source IDs are left unchanged. Restart the Go API after updating its code to return state names. The local database is separate from Supabase.
