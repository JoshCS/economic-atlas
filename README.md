# Economic Atlas

**This is an early draft. No outside expert has checked the numbers yet.**

Economic Atlas is a map that answers questions about money and the cost of living in the United States. You pick a question and a place. It shows the answer in words and charts, and it names the source of each number.

**[Explore the Atlas](https://joshcs.github.io/economic-atlas/app/)** or [read the project overview](https://joshcs.github.io/economic-atlas/).

**Try a local story.** Take Mecklenburg County, North Carolina, in the 2020 to 2024 Census survey. About 49% of eligible renter households spent at least 30% of their income on rent and utilities. Among those earning under $50,000, about 91% did. [Compare the two groups](https://joshcs.github.io/economic-atlas/app/?example=mecklenburg#rent-groups) or [inspect the counts and margin of error](https://joshcs.github.io/economic-atlas/app/?example=mecklenburg-source#rent-groups).

The code is under the MIT licence: anyone may use, copy and change it if they keep the copyright notice. The data comes from public sources and keeps their terms. See [Licence and credits](#licence-and-credits).

![The opening screen. A map of the United States shaded by state, and beside it the question "How hard does rent hit renters?" with its answer.](docs/img/atlas-opening.png)

## What you can ask

The Atlas has 27 questions in five groups. Here are some of them. In the app, each question ends with the place you pick.

| Group | Example questions |
| --- | --- |
| Housing | How hard does rent hit renters? What does it cost to cover the basics? How hard was it to buy a new home then and now? |
| Prices and food | What does a week of groceries cost? What happened to the cost of gas? Did prices rise faster for lower-income families? |
| Pay & income | How much money does the middle household bring in? Did earnings keep up with rising prices? |
| Wealth & opportunity | How often did children from low-income families reach the top? |
| Work & financial security | Does working full time mean you have health insurance? |

You can ask many of the questions for the whole country, one state or one county. Some only have numbers for the whole country.

## How to use it

1. Open the Atlas. It starts on the rent question for the United States. The top bar has four buttons: **Investigation** is the map and the answer, and the other three are below.
2. Type a state or county in the search box at the top. The map moves there and the answer changes to that place.
3. Click **Questions** at the top to pick a different question.
4. Each answer has up to four tabs. **Answer** gives the short answer. **Break it down** splits it by group. **Over time** shows how it changed. **Sources** says where each number comes from and who is left out. Every answer has **Answer** and **Sources**. The other two show up only when there is something to show.

[How to read a screen](docs/how-to-read-a-screen.md) shows each part of the screen with a picture.

## Where the numbers come from

Every number is built from public sources. Some, like the basic budget, are this project's own estimates made from them. Most sources are United States government agencies: the Census Bureau, the Bureau of Labor Statistics, the Department of Housing and Urban Development, the Department of Agriculture, the Department of Labor and the Federal Reserve.

The Atlas keeps its data in its own files. It does not send your questions or the places you pick to the agencies or to any tracking service.

[Where the numbers come from](docs/where-the-numbers-come-from.md) lists the main sources, the years they cover and what you should know about them. The **Sources** tab of each answer lists every source behind that answer.

## What it cannot tell you

**Can it tell me why a number changed?** Mostly no. It shows what changed, for whom and where. On the rent question it can say when a change in who rents explains part of a change. It says this only when the survey is clear enough. It cannot tell you why rents or incomes moved.

**Is a county number for one year?** Often it is not. Many county numbers come from a Census survey that collects answers over five years, and the newest covers 2020 to 2024. A number from it is an average over those five years. Each answer names its years beside the place.

**Does the rent number count every renter?** No. It counts 41.9 million renter households. About 3.1 million more paid no rent in money or had no income, so the survey cannot say what share of income went to rent. They are left out.

**Why does my county show a rent number for a group of counties?** On the rent question, an income group's number needs at least 100 surveyed households. Its margin of error must also be 10 percentage points or less. Most counties are too small for that. They show the number for a group of nearby counties, and the Atlas names the group.

**Is the basic budget an official number?** No. It is this project's own estimate. It adds up public figures for rent, food, health care, transport, phone and internet, child care, other needs and taxes. It does this for four example households. No outside group made it or checked it. It is not a poverty line.

**Does the basic budget cover my county?** It covers 3,091 of the 3,144 counties in the 50 states and the District of Columbia. Alaska and Hawaii are left out, because the Department of Agriculture's food plans, the grocery budgets the Atlas uses, have no amount there for most of the example households. 18 more counties are left out because they cross several of the housing department's rent areas, so there is no one rent for them.

**Why does my county have no child care price?** The Labor Department has a price for child care at a center for 2,614 of those 3,091 counties, for a school-age child. For the other counties the Atlas shows the budget without child care and says so.

**Why does a question stay national when I pick a county?** Some questions only have national data. The answer then stays national, and the Atlas says so.

## What is unfinished

- No outside expert has reviewed the numbers. If you plan to rely on a number, open its **Sources** tab and check it against the agency's own table.
- The rent question is the most finished. The other questions have fewer charts and notes.
- On the rent question, the chart on the **Answer** tab and the other tabs read two different Census files. So the same group can differ by one point between tabs, such as 90 in 100 on one and 91 in 100 on another.
- The data is a snapshot. The newest numbers are prices for October 2026. It does not update itself.
- The scripts that turn the agencies' files into the Atlas data files are not in this repo yet. You can read the data, but you cannot rebuild it from here.

## Run it on your own computer

You do not need to install anything.

1. Click the green **Code** button on this page and choose **Download ZIP**. Unzip the file.
2. Open the `app` folder and open `index.html` in your web browser.

That is all. The Atlas then runs without an internet connection. So far it has been tested in Chrome only.

If the page does not load, this is a second way. It needs Python, which is already on most Mac and Linux computers. Open a terminal and type:

```sh
cd app
python3 -m http.server --bind 127.0.0.1 8000
```

Then open `http://127.0.0.1:8000/` in your browser.

## Find your way around the files

The Atlas is plain HTML, CSS and JavaScript, the languages of web pages. Your browser reads the files as they are, so nothing needs to be installed or built.

- `app/` holds the whole Atlas. `app/index.html` is the page.
- `app/data/` holds the numbers.
- `app/assets/` holds the map shapes, the terrain pictures and the fonts.
- `index.html` in the top folder is a short page about the project.

[A guide to the files](docs/files.md) says what each group of files does.

## How to cite it

Please name the agency behind the number, then the Atlas. For example: Census Bureau, American Community Survey, 2020 to 2024, as shown in Economic Atlas (draft), by Josh Cottrell-Schloemer, https://github.com/JoshCS/economic-atlas.

## Found a mistake?

Please [open an issue](https://github.com/JoshCS/economic-atlas/issues). Say which question and place you were looking at, and what looks wrong.

## Licence and credits

- **Code:** MIT licence. See [LICENSE](LICENSE).
- **Data:** each number keeps the terms of the source it comes from. Most sources are United States government works that anyone may use.
- **Map libraries, map data, fonts and terrain:** each keeps its own licence and credit.

[CREDITS.md](CREDITS.md) lists every source and the credit it asks for.

No agency named here has endorsed or checked this project.

## Who made it

Josh Cottrell-Schloemer.
