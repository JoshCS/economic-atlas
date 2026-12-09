# Where the numbers come from

Every number in the Atlas comes from a public source. This page lists the main sources. In the app, the **Sources** tab of each answer lists every source behind that answer and links to the exact table.

## How a number gets to the screen

1. A public agency publishes a table or a set of survey records.
2. This project saves that file and works out a small table from it. For example, it adds up the renter households that pay 30% or more of their income in each county.
3. The small table is stored in the `app/data/` folder.
4. Each number carries a record. The record says the place, the people it counts, the period, the source and the kind of number.
5. The words on the screen are written from that record. This keeps the words and the number about the same people, place and time.

## Kinds of number

The **Sources** tab says what kind of number each one is. These are the kinds you will see most.

- **Survey estimate.** An agency asked a sample of people and worked out a number from the answers. The true number may be a little higher or lower.
- **Calculation.** This project worked the number out from published numbers. For example, it divided one count by another to get a share.
- **Model.** A number worked out with a statistical method or a set of rules, by an agency or by this project. The basic budget total is a model.
- **Published statistic** or **published benchmark.** A number an agency publishes as it is, such as a price index or a benchmark rent.
- **Atlas estimate.** A part of the basic budget that this project worked out by putting public figures together.

## The main sources

### Housing

| What the Atlas shows | Source | Years | What you should know |
| --- | --- | --- | --- |
| Renters paying 30% or more, or 50% or more, of income on rent and utilities | Census Bureau, American Community Survey, table B25070 | Five-year surveys from 2005 to 2009 through 2020 to 2024. Also yearly figures from 2005 to 2025 for places of 65,000 people or more. | A survey estimate. Renters who paid no rent in money or had no income are left out. The United States total includes the District of Columbia and leaves out Puerto Rico, as the Census Bureau's own national total does. |
| The same share by income group | Census Bureau, American Community Survey household records | 2015 to 2019 and 2020 to 2024. For the country and for states, the groups go back to 2005 to 2009. | A group is shown only when at least 100 surveyed households stand behind it and its margin is 10 percentage points or less. Most counties are too small for that. They show the number for a group of nearby counties, and the Atlas names the group. This project works out the margins for these groups from the household records. |
| Typical rent | Census Bureau, American Community Survey, table B25064 | Five-year surveys | A survey estimate. |
| Why 30% is the line | Department of Housing and Urban Development | | The department calls housing costs over 30% of income a burden, and over 50% a severe burden. |
| Change in home values | Federal Housing Finance Agency, house price index | Yearly, 2019 to 2025 | An index. It shows change, not the price of a home. |
| Home values compared with income | Census Bureau, American Community Survey | 2020 to 2024 | A survey estimate. |
| What it took to buy a new home | Census Bureau, Department of Housing and Urban Development and Freddie Mac | 1972 to 2025 | National only. An example for a household on the middle income. |
| How buyers paid the down payment | Federal Reserve, Survey of Household Economics and Decisionmaking | 2015 | National only. One table covers everyone who bought their home since 2001. The other covers first-time owners under 35. |
| Homeownership by age and young adults living with a parent, by county | Census Bureau, American Community Survey | Five-year surveys | Survey estimates. |
| Young adults living with a parent, national | Census Bureau, Current Population Survey | Yearly | National only. It counts ages 25 to 34. The county numbers count ages 18 to 34. |

### The basic budget

The basic budget is this project's own estimate. It is for one month, September 2026. It is for four example households:

- one adult
- one adult and a child aged 6 to 8
- one adult and a child who just turned four
- two adults and two children

Every adult in the example works full time.

| Part of the budget | Source | What you should know |
| --- | --- | --- |
| Rent and utilities | Department of Housing and Urban Development, Fair Market Rents, 2026 | A studio for one adult. Two bedrooms for a household with children. 18 counties cross several rent areas, so they have no budget. |
| Food | Department of Agriculture food plans, September 2026 | The Low-Cost plan is used unless you choose the Thrifty plan. The food plans have no amount for Alaska or Hawaii for most of the example households, so those states are left out. |
| Health care | Agency for Healthcare Research and Quality, Medical Expenditure Panel Survey, 2025, and the Bureau of Labor Statistics Consumer Expenditure Survey, 2025 | Mostly the same across a state or a region. |
| Transport | Bureau of Labor Statistics Consumer Expenditure Survey, 2025, and the Location Affordability Index from the housing and transportation departments | A national amount moved up or down by a county index. |
| Phone and internet | Bureau of Labor Statistics Consumer Expenditure Survey, 2025, and the Federal Communications Commission Urban Rate Survey | Mostly national. |
| Civic engagement and other necessities | Bureau of Labor Statistics Consumer Expenditure Survey, 2025 | The same across a Census region. |
| Child care | Department of Labor, National Database of Childcare Prices, 2022 | County prices from 2022, moved to 2026 with a price index. Some counties have no price. |
| Taxes | PolicyEngine US, an open-source tax model, tax year 2026 | Federal and state income tax, Social Security tax and Medicare tax. Local income taxes are not counted. |

The budget is not a poverty line. It is not what a real household spends. It cannot be compared across years.

### Prices and food

| What the Atlas shows | Source | Years | What you should know |
| --- | --- | --- | --- |
| Change in all prices, grocery prices, gas prices and rent | Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers | Monthly | An index measures how prices changed. It does not give a household's bill. |
| Price of eggs and milk | Bureau of Labor Statistics, Average Price Data | Monthly | Average shelf prices in United States cities. |
| Price changes by income group | Bureau of Labor Statistics, Monthly Labor Review, July 2024 | 2006 to 2023 | National only, for households in cities and towns. |
| What each income group's purchases cost over time | Bureau of Economic Analysis, price indexes by income group | Yearly, from 2000 | National only. |
| Gas price per gallon | Energy Information Administration | Monthly | The country, its regions and nine states. |
| Cost of a modest meal, by county | Urban Institute, SNAP Meal Gap | 2023 | Open data under the ODC-BY 1.0 licence. |
| What households spend, by income group | Bureau of Labor Statistics, Consumer Expenditure Surveys | Yearly | National only. |
| Food spending by income group | Department of Agriculture, Economic Research Service | 2024 | National only. Three of the five income groups. |
| Income and spending together | Bureau of Economic Analysis and Bureau of Labor Statistics | 2004 to 2023 | National only. The agencies matched income records and spending records with statistics. |

### Pay and income

| What the Atlas shows | Source | Years | What you should know |
| --- | --- | --- | --- |
| Middle household income, by county | Census Bureau, Small Area Income and Poverty Estimates | 2023 and 2024 | A model-based estimate. |
| Income of each fifth of households, by place | Census Bureau, American Community Survey, table B19082 | Five-year surveys | The households in each place are sorted by income and cut into five equal groups. |
| Household income and income fifths, national | Census Bureau, Current Population Survey, and its historical income tables H-2 and H-3 | Yearly | National only. |
| Typical yearly earnings, by place | Census Bureau, American Community Survey, table B20017 | Five-year surveys | A survey estimate. |
| Typical weekly earnings, national | Bureau of Labor Statistics, usual weekly earnings | Quarterly | Full-time wage and salary workers. |
| Average hourly pay | Bureau of Labor Statistics, Current Employment Statistics | Monthly | An average. A change in the mix of jobs moves it. |
| Average weekly pay per job, by county | Bureau of Labor Statistics, Quarterly Census of Employment and Wages | 2019, 2024 and 2025 | Pay per job, not per person. |
| Tax returns with dividend income, by county | Internal Revenue Service, Statistics of Income | Tax year 2023 | Counts tax returns, not households. |
| Households with Social Security income, by county | Census Bureau, American Community Survey | 2020 to 2024 | Shown when its 90% margin is 10 percentage points or less. |

### Wealth and opportunity

| What the Atlas shows | Source | Years | What you should know |
| --- | --- | --- | --- |
| Family wealth by age, and for owners and renters | Federal Reserve, Survey of Consumer Finances | 1989 to 2025 | National only. Different families are asked each time. It cannot follow one family. |
| Wealth by generation at about age 34 | Federal Reserve Bank of St. Louis | Published article | National only. |
| Wealth and homeownership at age 35 | Gruijters, Van Winkle and Fasang, University of Cambridge | Published study | National only. |
| How children from low-income families did as adults, by county | Census Bureau and Opportunity Insights, Opportunity Atlas | Children born 1978 to 1983 | It describes an earlier generation. |
| Where children of wealthy and poor parents ended up | Pfeffer and Killewald, 2016 | Parents in 1984 and 1989, adult children in 2011 and 2013 | National only. A published study. |

### Work and financial security

| What the Atlas shows | Source | Years | What you should know |
| --- | --- | --- | --- |
| The answers about health insurance and child poverty | Census Bureau, Current Population Survey | 2025 | National only. |
| Map: workplaces that offer health insurance, by size of employer | Agency for Healthcare Research and Quality, Medical Expenditure Panel Survey | 2025 | By state. It counts workers at workplaces that offer insurance, not workers who take it. |
| Map: children below the poverty line, by county | Census Bureau, Small Area Income and Poverty Estimates | 2023 and 2024 | A model-based estimate. |

## How sure is a survey number?

A survey asks a sample of households, not all of them. So each survey number has a margin of error. The Atlas uses 90% margins: the true number is very likely, 9 times in 10, within that many points of the estimate. Most margins come from the agencies. This project works out the others from the survey records. A small county has fewer surveyed households, so its margin is wider.

The Atlas says a number rose or fell only when the change is larger than the margin. If it is not, the Atlas says there is no clear change.

## Checking a number yourself

1. Open the answer and click **Sources**.
2. Follow the link to the agency's table.
3. Find the same place and period in that table.

If the two numbers do not match, please [open an issue](https://github.com/JoshCS/economic-atlas/issues).
