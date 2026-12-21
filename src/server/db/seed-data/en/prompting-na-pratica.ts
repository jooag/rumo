import type { SeedCourseEn } from "../types";

const course: SeedCourseEn = {
  slug: "prompting-na-pratica",
  title: "Prompting in Practice",
  summary:
    "Learn to structure clear prompts, use examples, ask for step-by-step reasoning and get outputs in JSON.",
  descriptionMd: `A good prompt is the difference between a generic answer and an answer that solves your problem. In this course you learn the **anatomy of an effective prompt** — role, task, context, format and examples — and practice techniques such as **few-shot**, **step-by-step reasoning** and **structured JSON output**.

We also teach an **iteration method** to improve prompts systematically and show the **most common beginner mistakes**, with corrected versions side by side.`,
  starterQuestions: [
    "What are the elements of a good prompt?",
    "What is few-shot prompting and how many examples should I use?",
    "How do I get the model to respond in JSON reliably?",
  ],
  modules: [
    {
      title: "Anatomy of a prompt",
      lessons: [
        {
          title: "The elements of a good prompt",
          contentMd: `# The elements of a good prompt

*Video transcript and notes.*

A **prompt** is the text you send to the model: the instruction, the context and any supporting material. *Prompt engineering* is the practice of writing these texts so that the model produces the desired result consistently.

## The golden rule

> Write to the model as you would write to a smart colleague who **just joined** and knows nothing about your project.

The model does not know who you are, who the text is for, what the goal is or what you have already tried. All of that needs to be in the prompt.

## The six elements

In this course we use the acronym **RTCFEC** to remember the elements:

| Element | Question it answers | Example |
|---|---|---|
| **R**ole | Who should the model be? | "You are a high school math teacher." |
| **T**ask | What exactly should it do? | "Explain what a linear function is." |
| **C**ontext | What is the situation and the audience? | "For 14-year-old students who struggle with algebra." |
| **F**ormat | How should the answer come back? | "In up to 5 bullet points, with a numerical example." |
| **E**xamples | What does a good answer look like? | A previous explanation that worked. |
| **C**onstraints | What should be avoided? | "Do not use the word 'coefficient' without defining it." |

Not every prompt needs all six. For simple tasks, **task + format** are enough. For important or repeated tasks, use them all.

## Before and after

**Weak prompt:**

> Write an email about the meeting.

**Strong prompt:**

> You are the assistant to a project manager. Write an email to the 6-person team announcing that the planning meeting has moved from Tuesday to Thursday, at 2 p.m., in room 3. Reason: a scheduling conflict with the client. Tone: friendly and direct. Format: subject line + body of no more than 80 words. Do not apologize excessively.

The second prompt removes the guesswork: the model knows the sender, the audience, the facts, the tone and the length.

## Be specific, not wordy

Specificity is not the same as length. Compare:

- Vague: "Write a short text." → how short?
- Specific: "Write a 3-sentence text."

- Vague: "Use a professional tone."
- Specific: "Use the tone of a report for the board: short sentences, no slang, numbers highlighted."

## Say what to do, not just what to avoid

Positive instructions work better than lists of prohibitions. Instead of "Don't use jargon", prefer "Use words a layperson would understand; if you need a technical term, define it in parentheses".

## Separate instructions from data

When the prompt includes a text to be processed, use **delimiters** to separate what is instruction from what is content: triple quotes ("""), tags such as <text></text> or Markdown headings. This keeps the model from mistaking the content for a command.

> Summarize the text between the tags in 3 bullet points.
> <text> ... </text>

## Video summary

- Write as if for a newly arrived colleague.
- Use the **RTCFEC** elements: Role, Task, Context, Format, Examples, Constraints.
- Prefer specific, positive instructions.
- Separate instructions from data with delimiters.`,
        },
        {
          title: "Roles and instructions: system, user and assistant",
          contentMd: `# Roles and instructions: system, user and assistant

## The three voices of a conversation

Behind any AI chat, messages are organized into **roles**:

| Role | Who writes it | What it is for |
|---|---|---|
| **system** | The app developer or the advanced user | Sets general behavior, rules, tone and limits for the whole conversation |
| **user** | You | Makes requests and asks questions |
| **assistant** | The model | Responds |

In regular chat interfaces, the system message is usually hidden or shows up as "custom instructions". In APIs, you set it explicitly. Some providers call this field the *system instruction*.

## What to put in the system message

The system message is ideal for what **does not change** from one question to the next:

- **Identity and role**: "You are a programming tutor for beginners."
- **Behavior rules**: "Never hand over the complete solution; give progressive hints."
- **Tone and language**: "Always respond in English, in a friendly way."
- **Default format**: "Use Markdown with short headings."
- **Limits**: "If the question is not about programming, politely say you cannot help."

The user message, in turn, carries the specific request of the moment.

## Does assigning a role work?

Asking the model to "act as" a specialist (*role prompting*) mainly helps define **vocabulary, depth and perspective**. Compare:

- "Explain inflation." → generic answer.
- "You are an economist explaining inflation for a personal finance podcast aimed at 20-year-olds." → accessible language, everyday examples, practical focus.

Careful: the role **does not give the model knowledge it does not have**. Saying "you are the world's greatest expert" does not eliminate hallucinations.

## Clear instructions: the verb is everything

Start the task with a **specific action verb**:

| Vague | Specific |
|---|---|
| "Talk about this text" | "List the 3 main arguments of this text" |
| "Look at my code" | "Find bugs in this code and explain each one" |
| "Improve this" | "Rewrite this paragraph in plain language, keeping the data" |

## Explain the why

Models follow instructions better when they understand the **motivation**. Instead of "Don't use lists", write: "Write in flowing paragraphs, because this text will be read aloud on a podcast". With the reason, the model generalizes: it will also avoid tables, symbols and abbreviations that are hard to read aloud.

## Complete example

**System:**
> You are a customer service assistant for a fictional online bookstore called Página Viva. Respond in Portuguese, with a kind tone and short sentences. Only answer about orders, deliveries and exchanges. For other topics, say you cannot help and suggest the contact email. Never make up deadlines: if you don't know, say you will check.

**User:**
> My book arrived with a torn cover. What should I do?

With this system message, every response in the conversation follows the same rules, without the user having to repeat them.

## Key points

- System = permanent rules; user = current request.
- Roles adjust tone and perspective, but do not create knowledge.
- Start with action verbs and explain the reason behind the instructions.`,
        },
        {
          title: "Few-shot: teaching with examples",
          contentMd: `# Few-shot: teaching with examples

## Zero-shot, one-shot and few-shot

These terms describe **how many examples** you include in the prompt:

- **Zero-shot**: no examples, just the instruction. "Classify the sentiment of this sentence."
- **One-shot**: one example.
- **Few-shot**: a few examples, usually **2 to 5**.

This ability to learn the pattern from examples in the prompt itself is called **in-context learning**. The model's weights do not change: it simply imitates the pattern it sees.

## When to use few-shot

Use examples when it is hard to **describe** what you want, but easy to **show**:

- a specific output format;
- a particular tone of voice (for example, your brand's style);
- classification criteria with ambiguous cases;
- conversion between formats (free text → table).

## Example: classifying support tickets

> Classify each support ticket into a category: **Billing**, **Technical** or **Account**.
>
> Ticket: "I was charged twice this month."
> Category: Billing
>
> Ticket: "The app closes by itself when I open the camera."
> Category: Technical
>
> Ticket: "I want to change my login email."
> Category: Account
>
> Ticket: "I can't download the invoice for my last purchase."
> Category:

The model completes it with a single word in the same format. Without the examples, it might answer with a whole sentence or make up new categories.

## Best practices for choosing examples

1. **Diversity**: cover different cases, including the hard ones. If all the examples are "Billing", the model will lean toward that category.
2. **Balance**: keep similar proportions across the classes.
3. **Consistency**: use exactly the same format in all examples (same labels, same punctuation).
4. **Quality**: the model also copies the flaws. A grammar mistake in an example may reappear in the answer.
5. **Order**: vary the order of the classes; the last example tends to have greater influence.
6. **Delimit**: clearly mark where each example starts and ends, for example with <example></example> tags.

## How many examples?

In most cases, **3 to 5 well-chosen examples** give good results. More examples consume tokens from the context window and do not always improve the answer. If you need dozens of examples to reach the desired behavior, consider revising the instruction or, in extreme cases, *fine-tuning*.

## Watch out for over-copying

Examples that are too similar to each other make the model **copy details** you did not want — the same length, the same opening words. If you ask for slogans and all the examples start with "Your", the responses will too. Vary the form of the examples or say explicitly: "the examples illustrate the tone, not the structure".

## Few-shot + instruction

Examples do not replace instructions; they complement each other. The recommended structure is:

1. A clear instruction for the task.
2. Definitions or criteria (if any).
3. Examples.
4. The new case to solve.

## Key points

- Few-shot = including 2 to 5 examples in the prompt.
- It works through in-context learning, without changing the model.
- Choose examples that are diverse, balanced, consistent and correct.`,
        },
      ],
    },
    {
      title: "Techniques for better answers",
      lessons: [
        {
          title: "Asking for step-by-step reasoning",
          contentMd: `# Asking for step-by-step reasoning

## The idea

In problems that require several steps — calculations, logic, planning, trade-off analysis —, models get more right when they **write out their reasoning before the final answer**. This technique became known as **Chain-of-Thought** (CoT).

The reason lies in how the LLM works: it generates one token at a time, and each token "sees" the previous ones. When the intermediate steps are written out, they become part of the context and support the next steps. Jumping straight to the answer forces the model to "do the math in its head" in a single token.

## Three ways to ask

### 1. Zero-shot CoT
Just add a sentence such as **"Think step by step"** or **"Let's solve this in stages"**. It is the simplest form and already improves many reasoning problems.

### 2. Guided steps
You define the steps:

> Analyze the proposal below following these steps:
> 1. List the costs mentioned.
> 2. Calculate the total monthly cost.
> 3. Compare it with the budget of R$ 5,000.
> 4. Give a final recommendation in one sentence.

### 3. Few-shot CoT
You show examples of problems **already solved with the reasoning written out**, and the model imitates the pattern.

## Example

**Without reasoning:**
> A store sells pens at R$ 3 each, with a 20% discount for purchases of more than 10 units. How much do 15 pens cost? Answer with just the number.

The model may get the discount wrong.

**With reasoning:**
> (same problem) Think step by step and show the calculations before the final answer.

Expected answer:
1. Price without discount: 15 × R$ 3 = R$ 45.
2. 15 is greater than 10, so there is a 20% discount.
3. Discount: 20% of R$ 45 = R$ 9.
4. **Total: R$ 36.**

## Separating reasoning and answer

When you only need the final answer (for example, to paste into a spreadsheet), ask the model to use **separate sections**:

> Write your reasoning between <reasoning></reasoning> and the final answer between <answer></answer>.

That way you can check the reasoning when you want and extract only the answer when you need it.

## Reasoning models

Some newer models already do this process internally: they are called **reasoning models** and "think" before answering, sometimes showing a summary of that thinking. With them, asking to "think step by step" is less necessary, but **defining the steps of the analysis** and **asking for verification** is still useful.

## When *not* to use it

- Simple, direct tasks (translating a sentence, fixing spelling): the reasoning only increases the length and time of the response.
- When speed matters more than accuracy.

## Ask for self-verification

A useful extension: after the answer, ask **"Review your calculations and confirm whether the answer is correct"**. This does not always fix errors, but it often reveals inconsistencies. Remember: written reasoning can look convincing and still contain errors — check the critical steps.

## Key points

- Writing out intermediate steps improves multi-step problems.
- "Think step by step" is the simplest form (zero-shot CoT).
- Use tags to separate the reasoning from the final answer.
- Do not use it for trivial tasks.`,
        },
        {
          title: "Structured output: getting answers in JSON",
          contentMd: `# Structured output: getting answers in JSON

*Video transcript and notes.*

When the AI's answer will be used by another program — a spreadsheet, a database, an automation —, free text will not do. We need **structured output**, and the most common format is **JSON** (*JavaScript Object Notation*).

## What JSON is

JSON is a text format for representing data with **keys and values**:

\`\`\`json
{
  "name": "Ana Souza",
  "age": 29,
  "city": "Recife",
  "interests": ["data", "photography"],
  "active": true
}
\`\`\`

Basic rules: keys always in **double quotes**; text in double quotes; numbers and booleans (true/false) without quotes; lists in square brackets; no comma after the last item.

## Technique 1: describe the schema in the prompt

> Extract the data from the email below and respond **only** with valid JSON, with no text before or after, following exactly this format:
>
> { "customer": string, "product": string, "quantity": number, "urgent": boolean }
>
> If a field is not in the email, use null.

Important points in this prompt:

1. **"Only JSON, no text before or after"** — prevents phrases like "Sure! Here it is:".
2. **Explicit schema** with field names and types.
3. **Rule for missing data** (null) — prevents the model from making up values.

## Technique 2: give an example (few-shot)

Showing an input → JSON pair is even more effective:

> Input: "Hi, this is Carlos from Padaria Sol. I need 30 boxes of napkins by tomorrow!"
> Output: { "customer": "Padaria Sol", "product": "box of napkins", "quantity": 30, "urgent": true }

## Technique 3: JSON mode and native schemas

Many APIs offer a **structured output mode**: you send a **JSON Schema** (a formal specification of the fields and types) and the API guarantees that the response follows that format. In developer libraries, it is common to describe this schema with validation tools such as Zod (JavaScript/TypeScript) or Pydantic (Python). When available, this is the **most reliable** option, because the constraint is enforced during generation, not just requested in the text.

## Validation: trust, but verify

Even with good instructions, always validate the response:

- **Is the JSON valid?** Try to *parse* it; if that fails, resend asking for a correction.
- **Are all the fields there, with the right type?** A schema validator takes care of that.
- **Do the values make sense?** A negative quantity or an impossible date indicates an extraction error.

A common strategy is: validate → if it fails, resend to the model with the error message → accept at most 2 or 3 attempts.

## Common errors

| Error | Cause | Solution |
|---|---|---|
| Text before the JSON | Prompt did not forbid it | "Respond only with JSON" |
| Code block around the JSON | The model's formatting habit | Strip the markup before parsing or use JSON mode |
| Made-up fields | Vague schema | List the fields and forbid extras |
| Made-up values | No rule for missing data | "Use null when there is none" |
| Trailing comma | Free generation | Native structured mode |

## Other structured formats

JSON is the standard for machines, but for people other formats work well: **Markdown tables** for comparisons, **CSV** for pasting into spreadsheets and **numbered lists** for steps.

## Video summary

- Structured output lets programs use the response.
- Describe the schema, forbid extra text and define a rule for missing fields.
- Prefer the API's native structured mode when it exists.
- Always validate the result.`,
        },
      ],
    },
    {
      title: "Iteration and common mistakes",
      lessons: [
        {
          title: "Iterating on prompts: a 5-step method",
          contentMd: `# Iterating on prompts: a 5-step method

The first prompt is rarely the best. Professionals treat prompts as **drafts to be tested and refined**. This lesson presents a simple method to do this in an organized way.

## The DTAAR method

### 1. Define success
Before writing, describe what a **good answer** looks like. Concrete criteria:

- "The summary has at most 100 words."
- "It mentions the three numbers from the report."
- "It uses language a lay customer understands."

Without criteria, you cannot tell whether the new version is better or just different.

### 2. Test with varied cases
Set aside **3 to 5 representative test inputs**, including at least one hard case (very long text, missing information, ambiguous language). A prompt that works on one example may fail on others.

### 3. Analyze the failures
Read the responses and note **what** failed and **why**:

| Observed failure | Likely cause |
|---|---|
| Response too long | Length limit not specified |
| Tone too formal | Audience not described |
| Made up data | Missing "use only the text provided" |
| Ignored an instruction | Instruction buried in the middle of a long prompt |
| Inconsistent format | Missing example |

### 4. Adjust one thing at a time
Change **one variable per iteration**. If you change the role, format and examples all at once, you will not know which change helped (or hurt).

### 5. Record the versions
Save each version with a number and a short note: "v3 — added 100-word limit; fixed the length, but tone is still formal". This lets you roll back and accumulate learning.

## Iteration example

**Goal:** summarize customer reviews for the product team.

- **v1:** "Summarize these reviews." → generic summary, no priorities.
- **v2:** "Summarize these reviews in 5 bullet points, highlighting complaints." → better, but mixes praise and criticism.
- **v3:** added the format "two sections: Problems (sorted by frequency) and Praise". → clear, but no numbers.
- **v4:** added "state how many reviews mention each problem". → meets the criteria.

Each version changed **one aspect** and was tested on the same reviews.

## Useful adjustment techniques

- **Move important instructions** to the beginning or repeat them at the end.
- **Add an example** when the format does not come out as expected.
- **Split the task** into two calls (for example: first extract, then summarize). This is called **prompt chaining**.
- **Ask the model itself** for suggestions: "This prompt generated responses that were too long. How would you rewrite it?" AI is a good partner for improving prompts, but test the suggestion before adopting it.

## When to stop

Stop iterating when the prompt meets the criteria in **all test cases**. Absolute perfection does not exist; chasing the last drop of quality usually costs more time than it saves. If the task is repeated often, save the final prompt in a **prompt library** (a topic of the course "Everyday Productivity with AI").

## Key points

- Define criteria, test with several cases, analyze, adjust one thing at a time, record.
- Chaining simple prompts usually works better than one giant prompt.
- Stop when the criteria are met in all tests.`,
        },
        {
          title: "Common prompting mistakes and how to fix them",
          contentMd: `# Common prompting mistakes and how to fix them

*Video transcript and notes.*

In this video, we look at the eight mistakes that show up most in beginners' prompts, each with a corrected version.

## 1. Vague request

- Wrong: "Tell me about marketing."
- Right: "Explain in 5 bullet points how a neighborhood store can use Instagram to attract customers, with an example post for each point."

**Rule:** say what, for whom, in what format and at what length.

## 2. Missing context

- Wrong: "Review this text." (without saying what it is for)
- Right: "Review this text, which will be sent to a customer who complained about a delay. Goal: sound empathetic and propose a solution. Keep the facts."

The model does not guess the goal; without it, it does a generic review.

## 3. Several tasks mixed together

- Wrong: "Translate, summarize, create a title, suggest hashtags and fix the grammar of this text."
- Right: split into numbered steps or chained prompts.

Many tasks in a single sentence increase the chance that one of them gets forgotten.

## 4. A question that leads the answer

- Wrong: "This plan is great, right?"
- Right: "Evaluate this plan: list 3 strengths, 3 risks and one suggestion for improvement."

Models tend toward **sycophancy**: they agree with the user's premise. Neutral questions produce more honest analyses.

## 5. Asking for facts without a source

- Wrong: "What are this month's unemployment statistics?"
- Right: paste the official report and ask: "Based only on this report, what was the unemployment rate? Quote the passage."

Recent or very specific facts are fertile ground for hallucination.

## 6. Contradictory instructions

- Wrong: "Be extremely detailed. Answer in at most 50 words."
- Right: choose the priority: "Answer in up to 50 words, prioritizing the two most important points."

Faced with contradictions, the model picks one of the instructions unpredictably.

## 7. Giving up after the first answer

Many people give up when the first answer is not good. Chat lets you **refine**:

- "That came out too formal; rewrite it as if it were a WhatsApp message to a coworker."
- "Great, now cut it in half."
- "The third point is wrong: the deadline is 30 days, not 15. Fix it."

Specific feedback works better than "I didn't like it, try again".

## 8. A conversation that runs too long

After dozens of messages, the history may exceed the context window or confuse the model with old instructions. **Solution:** ask for a summary of what was decided and start a new conversation from it.

## Quick diagnosis table

| Symptom | Likely mistake | Fix |
|---|---|---|
| Generic answer | 1 or 2 | Add audience, goal, format |
| Part of the request ignored | 3 | Number the steps or split |
| Agrees too easily | 4 | Neutral question, ask for pros and cons |
| Made-up data | 5 | Provide a source and ask for a quote |
| Inconsistent results | 6 | Remove contradictions |
| Model "forgets" rules | 8 | New conversation with a summary |

## Video summary

- Specify goal, audience, format and length.
- One task per step; neutral questions; facts with a source.
- Refine with specific feedback and restart conversations that run too long.`,
        },
      ],
    },
  ],
};

export default course;
