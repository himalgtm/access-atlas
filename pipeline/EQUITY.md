# Comparing hospital access across Denton County

Select Equity and choose an indicator. Map colors rank tracts from lowest to highest indicator value. The bars show the share of all residents in each group outside the selected threshold. Select a tract for its local estimates. Export CSV for baseline, scenario and newly excluded counts. The scenario total already includes newly excluded residents.

## Reading the estimates

The model assigns each 2020 Census block to a tract by its 11-digit GEOID prefix. All 193 populated tracts match the 2024 geography by ID. Boundaries are simplified for display. Tracts are sorted by the selected indicator, breaking ties by GEOID, then divided into groups of 49, 48, 48 and 48. Each rate divides the group's total outside population by its total population. Rounded ranges can overlap.

[2020–2024 ACS five-year estimates](https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/) describe the surrounding tract. The [2024 TIGER/Line Texas tract file](https://www2.census.gov/geo/tiger/TIGER2024/TRACT/tl_2024_48_tract.zip) supplies polygons.

- B19013 gives median household income in 2024 dollars. Two top-coded values are stored as 250000 with a cap flag. The export includes the 90% margin of error when available.
- B08201 measures households with no vehicle available as a share of all households.
- B01001 measures residents aged 65 or older as a share of the total population.
- B18101 measures disability among the civilian noninstitutionalized population.

These are descriptive comparisons across areas and years. They cannot establish which individuals are outside the threshold or whether a demographic trait causes a gap. ACS sampling uncertainty can change rankings. Percentage margins of error are not calculated. Driving estimates assume access to a car and exclude live traffic.

## Rebuild

With Python 3.12 and curl, run `python -m pip install -r pipeline/requirements.txt` and `python pipeline/equity.py` from the project root after generating src/data.json. National tables are cached in raw/acs. Run `npm test` to check that tract totals match the county model.
