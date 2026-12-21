import type { SeedCourseEn } from "../types";

const course: SeedCourseEn = {
  slug: "python-para-analise-de-dados",
  title: "Python for Data Analysis",
  summary:
    "Use Python and pandas to load, clean, combine, and visualize data in a complete analysis.",
  descriptionMd: `Spreadsheets solve a lot, until the day the data gets too big, too messy, or needs to be processed the same way every week. Python with the **pandas** library is the most widely used tool for this work: reproducible analyses that you run again with a single command.

The course starts by reviewing the Python that really matters for data and goes through the fundamentals of pandas: DataFrames, reading CSVs, filters, \`groupby\`, \`merge\`, and handling missing values.

At the end you do an end-to-end mini analysis, investigating where students on a course platform drop off, and learn to choose the right chart to communicate the result.`,
  starterQuestions: [
    "What is the difference between loc and iloc in pandas?",
    "When should I use dropna and when should I use fillna?",
    "What type of chart should I use to show change over time?",
  ],
  modules: [
    {
      title: "Essential Python and pandas",
      lessons: [
        {
          title: "Python for data: the essentials in 15 minutes",
          contentMd: `# Python for data: the essentials in 15 minutes

*Video transcript and notes.*

This course assumes you've seen Python before. In this lesson we review only what shows up most in data analysis.

## Basic types

- \`int\` and \`float\`: integers and floating-point numbers. Watch out: \`0.1 + 0.2\` results in \`0.30000000000000004\`, because of the binary representation. To compare floats, use a tolerance, such as \`math.isclose\`.
- \`str\`: text. Useful methods: \`.strip()\`, \`.lower()\`, \`.split(",")\`, \`.replace()\`.
- \`bool\`: \`True\` and \`False\`.
- \`None\`: absence of a value.

## Lists and dictionaries

\`\`\`python
grades = [7.5, 9.0, 6.0, 8.5]
grades.append(10.0)
print(grades[0], grades[-1])   # first and last
print(grades[1:3])             # slice: indices 1 and 2

student = {"name": "Ana", "city": "Recife", "courses": 3}
print(student["name"])
print(student.get("email", "no email"))  # default value if the key doesn't exist
\`\`\`

Lists are ordered and accessed by position; dictionaries map **keys** to **values**. A list of dictionaries is exactly the format of much of the data that arrives from APIs as JSON — and pandas turns it into a table with \`pd.DataFrame(list)\`.

## List comprehensions

\`\`\`python
passed = [g for g in grades if g >= 7]
squares = {n: n ** 2 for n in range(5)}  # dictionary comprehension
\`\`\`

They replace short loops in a readable way.

## Functions

\`\`\`python
def rate(part, total):
    """Returns part/total in %, or None if total is zero."""
    if total == 0:
        return None
    return round(100 * part / total, 1)

print(rate(30, 120))  # 25.0
\`\`\`

In Python 3, \`/\` always produces a float (\`7 / 2\` is \`3.5\`); \`//\` is integer division. Docstrings (the text between triple quotes) document what the function does.

## f-strings

\`\`\`python
name, pct = "Ana", 87.456
print(f"{name} completed {pct:.1f}% of the course")  # Ana completed 87.5% of the course
\`\`\`

\`:.1f\` formats with one decimal place; \`:,\` adds a thousands separator.

## Why not loops in pandas

In pure Python, going through a million rows with \`for\` is slow. pandas, built on top of **NumPy**, performs **vectorized** operations: the operation is applied to the entire column at once, in compiled code.

\`\`\`python
# Slow and verbose
df["pct"] = [100 * d / t for d, t in zip(df["done"], df["total"])]

# Vectorized: fast and clear
df["pct"] = 100 * df["done"] / df["total"]
\`\`\`

Rule of thumb: if you're writing a \`for\` over the rows of a DataFrame, there's probably a vectorized way. Also avoid \`df.iterrows()\` and row-by-row \`df.apply\` when there's an alternative.

## Environment

Use a **virtual environment** (\`python -m venv .venv\`) to isolate each project's libraries, and install with \`pip install pandas matplotlib\`. Jupyter notebooks are great for exploring; for analyses that run frequently, move the code into \`.py\` scripts.

## Summary

- Lists (position) and dictionaries (key → value) are the foundation; a list of dictionaries becomes a DataFrame.
- \`/\` is true division, \`//\` is integer division.
- Prefer vectorized operations to loops in DataFrames.`,
        },
        {
          title: "DataFrame and Series: the core structure of pandas",
          contentMd: `# DataFrame and Series: the core structure of pandas

pandas has two main structures:

- **Series**: a column — a vector of values with an **index** (the row labels) and a single type (\`dtype\`).
- **DataFrame**: a table — a set of Series that share the same index. Each column can have a different type.

\`\`\`python
import pandas as pd

df = pd.DataFrame({
    "student": ["Ana", "Bruno", "Carla"],
    "course": ["SQL", "Python", "SQL"],
    "lessons_done": [8, 3, 5],
})
df["lessons_done"]   # a Series
df[["student", "course"]]  # a DataFrame (note the double brackets)
\`\`\`

## Reading a CSV

\`\`\`python
enrollments = pd.read_csv(
    "enrollments.csv",
    sep=";",                       # separator; the default is a comma
    encoding="utf-8",              # older files may be in "latin-1"
    decimal=",",                   # numbers in Brazilian format (3,5)
    parse_dates=["enrolled_at"],   # converts the column to datetime
    dtype={"cep": "string"},       # avoids losing leading zeros
)
\`\`\`

Parameters that save time:

- **sep**: CSVs generated by spreadsheets in Portuguese often use semicolons.
- **encoding**: a \`UnicodeDecodeError\` is usually solved with \`encoding="latin-1"\`.
- **decimal** and **thousands**: for numbers like \`1.234,56\`.
- **parse_dates**: without it, dates stay as text (\`object\`) and you can't extract the month or do arithmetic.
- **dtype**: codes such as CEP (Brazilian postal code), a fictitious CPF, or IDs with leading zeros should be read as text.
- **usecols**: reads only the columns you need, saving memory.

## First inspection

Whenever you load a dataset, run:

\`\`\`python
enrollments.shape        # (rows, columns)
enrollments.head()       # first 5 rows
enrollments.info()       # columns, types, and count of non-null values
enrollments.describe()   # statistics for the numeric columns
enrollments["status"].value_counts()  # frequency of each category
\`\`\`

\`info()\` is especially revealing: if a column that should be numeric shows up as \`object\`, there's some odd value in it (for example, \`"n/a"\` or a number with a comma). If the non-null count is smaller than the number of rows, there are missing values.

\`describe()\` shows the count, mean, standard deviation, minimum, quartiles (25%, 50% — the median — and 75%), and maximum. Compare the mean and the median: if they're very different, the distribution is skewed or there are extreme values.

## Common data types (dtypes)

| dtype | Use |
|---|---|
| \`int64\` | integers |
| \`float64\` | decimals (and integers with NaN) |
| \`object\` / \`string\` | text |
| \`bool\` | true/false |
| \`datetime64[ns]\` | dates and times |
| \`category\` | text with few repeated values; saves memory |

Useful conversions:

\`\`\`python
df["grade"] = pd.to_numeric(df["grade"], errors="coerce")   # invalid values become NaN
df["date"] = pd.to_datetime(df["date"], dayfirst=True)      # 31/12/2026
\`\`\`

\`errors="coerce"\` turns values that can't be converted into NaN, instead of raising an error — afterward you count how many became NaN to know the size of the problem.

## Creating columns

\`\`\`python
df["pct"] = 100 * df["lessons_done"] / 10
df["month"] = enrollments["enrolled_at"].dt.month    # .dt accessor for dates
df["course_lower"] = df["course"].str.lower()        # .str accessor for text
\`\`\`

## Summary

- A Series is a column; a DataFrame is a table of Series with a common index.
- Configure sep, encoding, decimal, parse_dates, and dtype when reading CSVs.
- head, info, describe, and value_counts are the mandatory first inspection.`,
        },
      ],
    },
    {
      title: "Data manipulation",
      lessons: [
        {
          title: "Filtering and selecting: loc, iloc, and boolean masks",
          contentMd: `# Filtering and selecting: loc, iloc, and boolean masks

Selecting the right rows and columns is half the work of analysis. pandas offers several ways; these are the essential ones.

## loc versus iloc

- **\`.loc\`** selects by **label**: index names and column names.
- **\`.iloc\`** selects by **integer position**: 0, 1, 2...

\`\`\`python
df.loc[0, "student"]              # row with label 0, column "student"
df.loc[:, ["student", "course"]]  # all rows, two columns
df.iloc[0:3, 0:2]                 # first 3 rows, first 2 columns
\`\`\`

A subtle difference: in \`.loc\`, slices **include** the end (\`df.loc[0:3]\` returns labels 0, 1, 2, and 3); in \`.iloc\`, as in standard Python, the end is **excluded** (\`df.iloc[0:3]\` returns positions 0, 1, and 2).

After a filter or a sort, labels and positions no longer match. If you want to renumber the index, use \`df.reset_index(drop=True)\`.

## Boolean masks

A comparison on a column produces a Series of \`True\`/\`False\` — a **mask**. Using the mask inside brackets keeps only the \`True\` rows:

\`\`\`python
mask = df["lessons_done"] >= 5
df[mask]
# or, directly:
df[df["lessons_done"] >= 5]
\`\`\`

### Combining conditions

Use \`&\` (and), \`|\` (or), and \`~\` (not) — **don't** use Python's \`and\`/\`or\`, which raise an error with Series. And put **each condition in parentheses**, because \`&\` has higher precedence than \`>=\`:

\`\`\`python
df[(df["course"] == "SQL") & (df["lessons_done"] >= 5)]
df[(df["course"] == "SQL") | (df["course"] == "Python")]
df[~df["course"].isin(["SQL", "Python"])]
\`\`\`

### Useful filter methods

\`\`\`python
df[df["course"].isin(["SQL", "Python"])]            # belongs to the list
df[df["student"].str.contains("an", case=False)]    # contains text
df[df["grade"].between(7, 10)]                      # inclusive range
df[df["email"].isna()]                              # missing values
\`\`\`

## query: filters as text

\`\`\`python
df.query("course == 'SQL' and lessons_done >= 5")
threshold = 5
df.query("lessons_done >= @threshold")   # @ references a Python variable
\`\`\`

\`query\` accepts \`and\`/\`or\` and tends to be more readable for long filters.

## Filter and modify: use loc

To modify values in filtered rows, do it all in a single \`.loc\`:

\`\`\`python
# Correct
df.loc[df["lessons_done"] >= 10, "status"] = "completed"

# Problematic: chained indexing
df[df["lessons_done"] >= 10]["status"] = "completed"
\`\`\`

The second form may modify a **temporary copy** instead of the original DataFrame, and pandas emits the \`SettingWithCopyWarning\`. When you want to work on a separate subset, create an explicit copy: \`sql = df[df["course"] == "SQL"].copy()\`.

## Sorting and selecting the largest

\`\`\`python
df.sort_values("lessons_done", ascending=False)
df.sort_values(["course", "lessons_done"], ascending=[True, False])
df.nlargest(3, "lessons_done")    # 3 largest values
\`\`\`

## Summary

- \`.loc\` uses labels (inclusive slices); \`.iloc\` uses positions (exclusive slices).
- Combine masks with &, |, and ~, always with parentheses around each condition.
- To modify filtered values, use \`df.loc[mask, column] = value\`.`,
        },
        {
          title: "groupby and merge: aggregating and combining tables",
          contentMd: `# groupby and merge: aggregating and combining tables

*Video transcript and notes.*

If you took the SQL course, you'll feel right at home: \`groupby\` is pandas' GROUP BY and \`merge\` is the JOIN.

## Split-apply-combine

\`groupby\` follows the **split-apply-combine** pattern:

1. **Split** the rows into groups by the values of one or more columns;
2. **Apply** a function to each group (sum, mean, count);
3. **Combine** the results into a new table.

\`\`\`python
progress.groupby("course")["lessons_done"].mean()
\`\`\`

This returns a Series with the average number of lessons done per course, with \`course\` as the index.

## Several named aggregations

**Named aggregation** keeps the result clean:

\`\`\`python
summary = (
    progress
    .groupby("course", as_index=False)
    .agg(
        students=("student_id", "nunique"),
        avg_lessons=("lessons_done", "mean"),
        max_lessons=("lessons_done", "max"),
        enrollments=("student_id", "size"),
    )
)
\`\`\`

Each argument is \`new_column_name=(source_column, function)\`. \`as_index=False\` keeps \`course\` as a regular column instead of the index.

Important differences:

- **\`size\`** counts rows, including NaN (like \`COUNT(*)\`).
- **\`count\`** counts non-null values (like \`COUNT(column)\`).
- **\`nunique\`** counts distinct values (like \`COUNT(DISTINCT)\`).

## transform: the result goes back to each row

\`transform\` calculates per group, but returns a Series of the original size — the equivalent of a window function in SQL:

\`\`\`python
progress["course_avg"] = (
    progress.groupby("course")["lessons_done"].transform("mean")
)
progress["above_avg"] = progress["lessons_done"] > progress["course_avg"]
\`\`\`

## merge: joining tables

\`\`\`python
full = enrollments.merge(
    students,
    left_on="student_id",
    right_on="id",
    how="left",
    validate="many_to_one",
    indicator=True,
)
\`\`\`

The \`how\` parameter defines the type of join:

| how | SQL equivalent |
|---|---|
| \`"inner"\` (default) | INNER JOIN |
| \`"left"\` | LEFT JOIN |
| \`"right"\` | RIGHT JOIN |
| \`"outer"\` | FULL OUTER JOIN |

When the column has the same name in both tables, simply use \`on="student_id"\`.

### Two parameters that prevent bugs

- **\`validate\`**: checks the expected cardinality. With \`"many_to_one"\`, pandas raises an error if the right table has duplicate keys — which would silently multiply the rows. Other options: \`"one_to_one"\` and \`"one_to_many"\`.
- **\`indicator=True\`**: creates the \`_merge\` column with the values \`"both"\`, \`"left_only"\`, or \`"right_only"\`. Great for finding records without a match:

\`\`\`python
no_record = full[full["_merge"] == "left_only"]
\`\`\`

A healthy habit: compare the number of rows before and after the merge. In a many-to-one left join, it should be **the same**.

## Pivot tables

\`pivot_table\` creates cross-tabulations, like a spreadsheet pivot table:

\`\`\`python
pd.pivot_table(
    progress, index="course", columns="month",
    values="student_id", aggfunc="nunique", fill_value=0,
)
\`\`\`

## Summary

- groupby follows split-apply-combine; use named aggregation with \`.agg\`.
- size counts rows, count ignores NaN, nunique counts distinct values.
- transform returns the group's result to each row.
- In merges, use \`validate\` and \`indicator\` and check the row count.`,
        },
        {
          title: "Missing values: detect, decide, and handle",
          contentMd: `# Missing values: detect, decide, and handle

Real data has holes: an optional field left blank, an integration that failed, a lesson that hasn't been completed yet. Handling missing values is an **analysis decision**, not just a technical step.

## How pandas represents missingness

- **NaN** (*Not a Number*): the default marker in numeric columns. An integer column with a single NaN becomes \`float64\`.
- **None**: in text columns (\`object\`), it is usually treated as missing too.
- **NaT** (*Not a Time*): missingness in date columns.
- **pd.NA**: the marker used by the "nullable" types, such as \`Int64\` (with a capital I) and \`string\`, which allow integers with missing values without turning into float.

An important detail: **NaN is not equal to anything, not even itself**. \`np.nan == np.nan\` is \`False\`. That's why you should never filter with \`df["x"] == np.nan\`; use \`isna()\`.

## Detecting

\`\`\`python
df.isna().sum()                  # number of missing values per column
df.isna().mean().round(3) * 100  # percentage of missing values per column
df[df["grade"].isna()]           # rows with a missing grade
\`\`\`

Watch out for **disguised** missing values: strings like \`""\`, \`"-"\`, \`"n/a"\`, \`"null"\` or sentinel values like \`-1\` and \`999\`. Convert them to missing explicitly:

\`\`\`python
df = pd.read_csv("data.csv", na_values=["-", "n/a", "null"])
df["age"] = df["age"].replace(-1, np.nan)
\`\`\`

## Why is it missing?

Before handling it, ask **why** the value is missing:

- **Missing by meaning**: an empty \`completed_at\` means "didn't complete." It's not an error — it's information. Don't fill it with a made-up date.
- **Missing at random**: a collection failure unrelated to the value. Removing or filling causes little distortion.
- **Missing for a reason related to the value itself**: for example, dissatisfied students stop answering the satisfaction survey. Removing those rows **biases** the average upward.

## Strategies

### Remove: dropna

\`\`\`python
df.dropna()                          # removes rows with any missing value
df.dropna(subset=["grade"])          # only considers the grade column
df.dropna(axis=1, thresh=len(df)*0.5)  # removes columns less than 50% filled
\`\`\`

Use it when missing values are few and random. Always record how many rows were removed.

### Fill: fillna

\`\`\`python
df["city"] = df["city"].fillna("Not provided")
df["lessons_done"] = df["lessons_done"].fillna(0)        # when missing = zero
df["grade"] = df["grade"].fillna(df["grade"].median())   # median imputation
df["grade"] = df["grade"].fillna(
    df.groupby("course")["grade"].transform("median")    # the course's own median
)
\`\`\`

- Prefer the **median** to the mean when there are extreme values.
- Imputing with the mean/median **artificially reduces variability** — many identical values in the middle.
- For time series, \`ffill()\` repeats the last known value, useful for data like "current price."

### Flag

Often the best option is to preserve the information that the value was missing:

\`\`\`python
df["grade_missing"] = df["grade"].isna()
\`\`\`

That way you can check later whether the rows with missing values behave differently.

## Aggregations ignore NaN

\`mean()\`, \`sum()\`, and \`count()\` ignore NaN by default. The mean of \`[10, NaN, 6]\` is 8, not 5.33. This is convenient, but it can hide the problem: always report **over how many values** the mean was calculated.

## Summary

- Detect with \`isna().sum()\` and convert disguised missing values.
- Understand the reason for the missingness before handling it.
- dropna for a few random missing values; fillna with an explicit criterion; flag with a boolean column when the missingness is informative.`,
        },
      ],
    },
    {
      title: "Visualization and end-to-end analysis",
      lessons: [
        {
          title: "Visualization: choosing the right chart",
          contentMd: `# Visualization: choosing the right chart

A good chart answers **one question** immediately. The type of chart should be chosen by the question, not by aesthetics.

## Which question, which chart

| Question | Chart |
|---|---|
| How does something change over time? | **Line** |
| How do categories compare? | **Bars** (horizontal if the labels are long) |
| How are the values distributed? | **Histogram** or **boxplot** |
| Are two numeric variables related? | **Scatter** |
| Where do people give up in a sequence of steps? | **Funnel** (bars ordered by step) |
| What is the composition of a whole with 2 or 3 parts? | Stacked bar (or, with caution, pie) |

### Line

For time on the X axis. Connected points suggest continuity, so **don't use a line for categories** without a natural order (such as course names).

### Bars

The length of the bar encodes the value, so **the Y axis must start at zero**. An axis starting at 80 makes a difference from 82 to 84 look huge. Sort the bars by value (largest to smallest) unless the category has its own order (months, steps).

### Histogram

Splits a numeric variable into ranges (**bins**) and counts how many observations fall into each. The number of bins changes the perceived shape: too few bins hide details; too many create noise. Try a few values.

### Boxplot

Shows the median, quartiles (the box goes from the 25th to the 75th percentile), and outliers. Great for comparing distributions across several groups side by side.

### Scatter

Each point is an observation. It reveals correlations, clusters, and outliers. Remember: **correlation is not causation** — students who watch more videos finish more courses, but that doesn't prove the videos cause completion.

## What to avoid

- **Pie charts with many slices**: humans are bad at comparing angles. Beyond 3 slices, prefer bars.
- **3D**: distorts proportions without adding information.
- **Two Y axes** with different scales: invites misleading conclusions.
- **Too many colors**: use color to highlight what matters (one series highlighted, the others in gray).

## Plotting with pandas and matplotlib

pandas has a \`.plot\` method built on top of **matplotlib**:

\`\`\`python
import matplotlib.pyplot as plt

active.plot(x="week", y="active_students", kind="line", title="Active students per week")
plt.ylim(bottom=0)
plt.tight_layout()
plt.savefig("active.png", dpi=150)
\`\`\`

\`\`\`python
(summary.sort_values("completion_rate")
        .plot(x="course", y="completion_rate", kind="barh", legend=False))
plt.xlabel("Completion rate (%)")
\`\`\`

\`\`\`python
df["grade"].plot(kind="hist", bins=20)
df.plot(x="hours_watched", y="grade", kind="scatter", alpha=0.5)
\`\`\`

\`alpha\` (transparency) helps when many points overlap. Libraries like seaborn and plotly offer ready-made styles and interactive charts, but the principles are the same.

## Checklist before publishing

1. Does the title state the conclusion? ("Completion drops after module 2" is better than "Completion per lesson.")
2. Do the axes have labels and units?
3. Do bars start at zero?
4. Are the period and the data source indicated?
5. Can someone understand the chart in 5 seconds without explanation?

## Summary

- Line for time, bars for categories, histogram/boxplot for distributions, scatter for relationships.
- Bars start at zero; avoid pie charts with many slices and 3D charts.
- A title that states the conclusion makes the chart self-explanatory.`,
        },
        {
          title: "End-to-end mini analysis: where do students drop off?",
          contentMd: `# End-to-end mini analysis: where do students drop off?

*Video transcript and notes.*

Let's bring everything together in a complete analysis, from CSV to conclusion. The data is fictional, from an online course platform.

## 1. The question

Always start with a specific, actionable question: **"In which lessons do students in the SQL course drop off the most, and is this different for those who enrolled in the last 30 days?"** A vague question like "what does the data say?" leads to endless analyses.

## 2. Load and inspect

\`\`\`python
import pandas as pd

lessons = pd.read_csv("lessons.csv")             # lesson_id, course, position, title
enrollments = pd.read_csv("enrollments.csv", parse_dates=["enrolled_at"])
progress = pd.read_csv("progress.csv", parse_dates=["completed_at"])

for name, d in {"lessons": lessons, "enrollments": enrollments, "progress": progress}.items():
    print(name, d.shape)
    print(d.isna().sum(), "\\n")
\`\`\`

During inspection we find: \`completed_at\` has many NaNs (expected: lessons started but not completed) and there are 12 duplicate rows in \`progress\`.

## 3. Clean

\`\`\`python
before = len(progress)
progress = progress.drop_duplicates(subset=["enrollment_id", "lesson_id"])
print(f"Removed {before - len(progress)} duplicates")

progress["completed"] = progress["completed_at"].notna()
\`\`\`

Note that we **don't fill** \`completed_at\`: the missing value means "didn't complete" and became the boolean column \`completed\`. Recording how many rows were removed makes the analysis auditable.

## 4. Combine

\`\`\`python
sql = enrollments[enrollments["course"] == "SQL"]
base = (
    sql.merge(progress, on="enrollment_id", how="left", validate="one_to_many")
       .merge(lessons, on="lesson_id", how="left", validate="many_to_one")
)
\`\`\`

## 5. Calculate the funnel

For each lesson, how many enrollments completed it, as a percentage of the course's total enrollments:

\`\`\`python
total = sql["enrollment_id"].nunique()
funnel = (
    base[base["completed"] == True]
    .groupby(["position", "title"], as_index=False)
    .agg(completers=("enrollment_id", "nunique"))
    .sort_values("position")
)
funnel["pct"] = 100 * funnel["completers"] / total
funnel["drop_pp"] = funnel["pct"].diff()   # change in percentage points
\`\`\`

\`diff()\` calculates the difference from the previous row — the equivalent of SQL's \`LAG\`. The lesson with the most negative \`drop_pp\` is the biggest drop-off point.

## 6. Compare cohorts

\`\`\`python
cutoff = enrollments["enrolled_at"].max() - pd.Timedelta(days=30)
base["cohort"] = base["enrolled_at"].ge(cutoff).map({True: "recent", False: "older"})
\`\`\`

Careful: recent students have had **less time** to progress. Comparing the raw percentage would be unfair. A more honest comparison is "completed lesson X **within 14 days** of enrolling" for both cohorts.

## 7. Visualize

\`\`\`python
ax = funnel.plot(x="position", y="pct", kind="bar", legend=False)
ax.set_ylim(0, 100)
ax.set_xlabel("Lesson (position in the course)")
ax.set_ylabel("% of enrollments that completed it")
ax.set_title("Biggest drop happens at the JOINs lesson")
\`\`\`

Bars because the lessons are discrete steps; axis from 0 to 100; a title with the conclusion.

## 8. Conclude with caveats

In this fictional dataset, the biggest drop (about 18 percentage points) happened between lesson 2 and lesson 3, the first one with JOINs. A good conclusion includes:

- **The finding**: where and how much it drops.
- **The limitations**: data from a single period; we don't know the reason for dropping off.
- **The next action**: for example, testing a version of lesson 3 split into two parts and measuring again.

## Flow summary

Question → load → inspect → clean (recording what changed) → combine (with validate) → calculate → visualize → conclude with caveats and a next action.`,
        },
      ],
    },
  ],
};

export default course;
