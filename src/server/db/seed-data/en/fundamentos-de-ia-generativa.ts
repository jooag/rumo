import type { SeedCourseEn } from "../types";

const course: SeedCourseEn = {
  slug: "fundamentos-de-ia-generativa",
  title: "Generative AI Fundamentals",
  summary:
    "Understand what LLMs are, how they generate text and what their limits are before you trust them.",
  descriptionMd: `Before you can use a tool well, you need to understand how it works. In this course you will discover what a **large language model (LLM)** is, what **tokens** are, why there is a **context window**, the difference between **training and inference**, and how parameters such as **temperature** change the answers.

In the final part, we study the limitations: **hallucinations**, biases, knowledge cutoff dates and ethical issues. The goal is for you to finish the course knowing exactly when generative AI helps — and when it can get in the way.`,
  starterQuestions: [
    "Roughly how many words fit in 1,000 tokens?",
    "What is the difference between training and inference in an LLM?",
    "Why does a language model hallucinate, and how can I reduce it?",
  ],
  modules: [
    {
      title: "What generative AI is",
      lessons: [
        {
          title: "What an LLM is and how it generates text",
          contentMd: `# What an LLM is and how it generates text

*Video transcript and notes.*

## Generative AI in one sentence

**Generative AI** is the branch of artificial intelligence that creates new content — text, images, audio, code — from patterns learned from large volumes of data. The best-known text systems are **LLMs** (*Large Language Models*).

## What "language model" means

A language model is a program trained for a seemingly simple task: **predicting the next piece of text**. Given the beginning "The sky is", the model calculates the probability of each possible continuation — "blue", "cloudy", "clear" — and picks one of them.

"Large" refers to two factors:

- **Number of parameters**: the internal numbers adjusted during training. Modern LLMs have from billions to hundreds of billions of parameters.
- **Amount of data**: training uses trillions of tokens of text (books, websites, code, articles).

## Autoregressive generation

The LLM does not write the whole answer at once. It works **autoregressively**:

1. It reads the input text (the *prompt*).
2. It predicts the next token.
3. It appends that token to the text.
4. It repeats the process until it reaches a stopping point.

That is why, in many interfaces, you see the answer "appearing" word by word. Each new piece depends on everything that came before.

## The Transformer architecture

Almost all current LLMs use the **Transformer** architecture, introduced in 2017 in the paper "Attention Is All You Need". Its centerpiece is the **attention** mechanism, which lets the model weigh the relevance of each word in the context when generating the next one. In the sentence "The cat climbed onto the roof because **it** was scared", attention helps the model link "it" to "cat".

## What an LLM is *not*

| Myth | Reality |
|---|---|
| "It searches the internet for every answer." | By default, it answers from what it learned in training. It only searches the web if it has a search tool connected. |
| "It understands like a human." | It models statistical patterns of language; it has no experiences or intentions. |
| "It always knows when it is wrong." | It can produce fluent, incorrect text with the same confidence. |

## Practical example

Prompt: *"Complete: The capital of Brazil is"*

The model assigns a high probability to "Brasília" because that sequence appeared many times in the training data. It does not "look up" a database of capitals — it recognizes a very strong pattern.

## Video summary

- An LLM is a model trained to **predict the next token**.
- It generates text **autoregressively**, one token at a time.
- The dominant architecture is the **Transformer**, based on **attention**.
- Fluency is no guarantee of correctness: that will be the topic of the lesson on hallucinations.`,
        },
        {
          title: "Tokens: the unit of measure for models",
          contentMd: `# Tokens: the unit of measure for models

When we talk about an LLM's limits, costs and speed, the unit used is almost never "word" or "character", but **token**.

## What a token is

A **token** is a piece of text that the model treats as a unit. It can be a whole word, part of a word, a punctuation mark or even a space. The process of splitting a text into tokens is called **tokenization**, and the component that does it is the **tokenizer**.

Illustrative example (the exact split varies from model to model):

| Text | Possible split into tokens |
|---|---|
| "gato" ("cat") | \`gato\` (1 token) |
| "inconstitucionalmente" ("unconstitutionally") | \`in\` + \`constitu\` + \`cional\` + \`mente\` (4 tokens) |
| "Olá, mundo!" ("Hello, world!") | \`Olá\` + \`,\` + \` mundo\` + \`!\` (4 tokens) |

Common words tend to become a single token; rare or long words are broken into several parts.

## Rule of thumb for conversion

For texts in **English**, a widely used approximation is:

- **1 token ≈ 4 characters**
- **1 token ≈ 0.75 words**, that is, **100 tokens ≈ 75 words**
- **1,000 tokens ≈ 750 words**

In **Portuguese**, the same amount of text usually consumes **more tokens**, because tokenizers were generally built with more English data and break words with accents and inflections into smaller pieces. A conservative estimate is to expect somewhere between **20% and 50% more tokens** than the same content in English.

## Why tokens matter

1. **Context limit**: a model's context window is measured in tokens (see the next lesson).
2. **Response limit**: most APIs let you set a maximum number of output tokens (for example, the *max output tokens* parameter). If the response hits that limit, it is cut off midway.
3. **Cost**: paid services usually charge per million tokens, separating **input tokens** (what you send) and **output tokens** (what the model generates). Output is usually more expensive.
4. **Usage quotas**: free plans often limit tokens per minute or per day.
5. **Speed**: the more tokens the model needs to generate, the longer the response takes.

## Fun fact: why the model gets letter counts wrong

Because the model sees **tokens**, not individual letters, tasks like "how many letters *r* are there in the word *carro* (Portuguese for 'car')?" or "write this word backwards" can go wrong. The word may have become a single token, and the model does not "see" the separate letters. This is a limitation of the representation, not a lack of "intelligence".

## Exercise

Estimate how many tokens a **3,000-word report in Portuguese** has:

- In English: 3,000 ÷ 0.75 = **4,000 tokens**.
- In Portuguese, with about 30% more: **≈ 5,200 tokens**.

This estimate helps you know whether the text fits in the context window and how much of your quota it will consume.

## Key points

- A token is the basic unit of text for the model.
- In English, **1,000 tokens ≈ 750 words**; in Portuguese, expect more tokens.
- Limits, costs and speed are measured in tokens.`,
        },
        {
          title: "Context window: the model's working memory",
          contentMd: `# Context window: the model's working memory

## Definition

The **context window** is the maximum number of tokens a model can consider at once. It includes **everything**:

- the system instructions;
- the conversation history;
- attached or pasted documents;
- the current question;
- **and the response itself** that the model is generating.

Think of the context window as the model's **working memory**: what is inside it can be used; what was left out simply does not exist for the model at that moment.

## Typical sizes

Sizes vary widely between models: from a few thousand tokens in smaller or older models to hundreds of thousands — and, in some models, more than a million tokens. For reference, using the rule of 750 words per 1,000 tokens (in English):

| Window | Approximate equivalent |
|---|---|
| 8,000 tokens | ~6,000 words (a long article) |
| 128,000 tokens | ~96,000 words (a medium-length book) |
| 1,000,000 tokens | ~750,000 words (several books) |

## The model has no memory between conversations

One point that confuses many beginners: **the LLM itself does not keep memory between calls**. In a chat, the feeling of continuity exists because the application **resends the conversation history** with each new message. When the history grows larger than the window, the application has to discard or summarize old messages — and the model "forgets" the beginning of the conversation.

Some products offer persistent "memory" features, but they work by saving information outside the model and inserting it back into the context when needed.

## "Lost in the middle"

Even when the information fits in the window, the model does not always use it equally well. Research has described the phenomenon known as **"lost in the middle"**: in very long contexts, information placed **in the middle** tends to be used less accurately than information at **the beginning or the end**.

Practical consequences:

- Put the **most important instructions at the beginning** and, if necessary, repeat them at the end.
- Do not paste entire documents if only an excerpt is relevant.
- Prefer sending **only the context needed** for the task.

## Strategies when the content does not fit

1. **Split and summarize** (*chunking*): break the document into parts, summarize each one and then combine the summaries.
2. **Select relevant excerpts**: send only the sections that answer the question. **RAG** (*Retrieval-Augmented Generation*) systems automate this by retrieving the most relevant excerpts before calling the model.
3. **Start a new conversation** with a summary of the previous one, instead of dragging along a huge history.

## Example

You paste a 60-page contract and, after 40 messages, ask about clause 2. The model gives a vague answer. Likely cause: the contract and the history together exceeded the window, or the clause got "lost in the middle". Solution: open a new chat, paste only clause 2 and ask the question.

## Key points

- The context window includes input **and** output.
- The model remembers nothing outside the window; the history is resent by the application.
- Information in the middle of long contexts may be ignored: be selective.`,
        },
      ],
    },
    {
      title: "How models are built and used",
      lessons: [
        {
          title: "Training vs. inference",
          contentMd: `# Training vs. inference

*Video transcript and notes.*

Every AI model goes through two very different phases: **training**, when it learns, and **inference**, when it is used. Confusing the two leads to wrong expectations, such as thinking the model "learns" from every conversation.

## Phase 1: training

Training is the process of adjusting the model's **parameters** (or **weights**) so that it becomes good at predicting text. For LLMs, it usually happens in stages:

### 1. Pre-training

- The model reads a huge collection of texts and learns to predict the next token.
- This is the most expensive stage: it requires thousands of GPUs or specialized chips working for weeks or months.
- The result is a **base model**, which knows how to continue texts but does not necessarily follow instructions.

### 2. Fine-tuning

- The base model is trained on **instruction and response** examples ("Summarize this text" → an appropriate summary).
- This stage, called *instruction tuning* or *supervised fine-tuning* (SFT), turns the model into an assistant.

### 3. Alignment with human preferences

- Evaluators compare pairs of responses and indicate which one is better.
- Techniques such as **RLHF** (*Reinforcement Learning from Human Feedback*) use these preferences to make the model more helpful, honest and safe.

## The knowledge cutoff date

Because training uses data collected up to a certain point, every model has a **knowledge cutoff** date. Facts after it are unknown, unless they are provided in the context or the model has access to a search tool. If you ask about a recent event and the model answers confidently, be suspicious.

## Phase 2: inference

**Inference** is using the already trained model to generate responses. When you send a message in a chat or call an API, you are doing inference.

Characteristics:

- **The weights do not change.** The model does not permanently learn from your conversation.
- Cost is measured **per request** (tokens processed), not in months of computation.
- Quality depends on the **prompt** and the **context** you provide.

## Quick comparison

| | Training | Inference |
|---|---|---|
| Goal | Adjust the weights | Generate responses |
| Frequency | Rarely (once per version) | Millions of times a day |
| Cost | Extremely high, concentrated | Low per call, ongoing |
| Who does it | AI labs and companies | Any user |
| Do the weights change? | Yes | No |

## Three ways to "teach" the model something new

1. **In the prompt (in-context learning)**: include instructions and examples in the message itself. Fast, cheap, valid only for that conversation.
2. **RAG**: retrieve relevant documents and insert them into the context automatically. Good for knowledge that changes often.
3. **Your own fine-tuning**: train a version of the model on your examples. Useful for very specific styles or formats, but requires more data and higher cost.

For most people and companies, the recommended order is: **prompt → RAG → fine-tuning**, moving forward only when the previous step does not solve the problem.

## Video summary

- Training adjusts the weights; inference uses the model without changing them.
- LLM training has pre-training, fine-tuning and alignment (such as RLHF).
- Every model has a knowledge cutoff date.
- To add knowledge, start with the prompt and RAG.`,
        },
        {
          title: "Temperature and generation parameters",
          contentMd: `# Temperature and generation parameters

Have you noticed that the same question can produce different answers? That happens because the model **samples** the next token from among the most likely candidates. Some parameters control this sampling.

## Temperature

**Temperature** controls the degree of randomness in token selection.

- **Low temperature (close to 0)**: the model almost always picks the most likely token. Responses are more **predictable, consistent and conservative**.
- **High temperature (close to 1 or above)**: less likely tokens get a chance. Responses are more **varied and creative**, but also more prone to errors and incoherence.

The allowed range depends on the provider; **0 to 1** or **0 to 2** are common.

### Example

Prompt: *"Suggest a name for a coffee shop."*

| Temperature | Typical responses |
|---|---|
| 0.0 | "Café Central", "Café Central", "Café Central" |
| 0.7 | "Golden Bean", "Corner Café", "Aroma & Chat" |
| 1.5 | "Toasted Nebula", "The Wandering Teapot", sometimes something nonsensical |

Even at temperature 0, some systems may show small variations due to technical execution details; do not treat "temperature 0" as an absolute guarantee of an identical response.

## Top-p (nucleus sampling)

**Top-p** (*nucleus sampling*) limits sampling to the smallest set of tokens whose combined probability reaches **p**. With **top-p = 0.9**, the model considers only the tokens that together add up to 90% of the probability and discards the "tail" of unlikely options.

## Top-k

**Top-k** limits sampling to the **k** most likely tokens. With **top-k = 40**, only the 40 best candidates take part.

> Common recommendation: adjust **temperature or top-p**, not both at the same time, to better understand the effect of each change.

## Maximum output tokens

The **max output tokens** parameter sets the maximum length of the response. If it is too low, the response is cut off midway. It does **not** make the model summarize better — it just stops the generation. For short answers, ask for that in the prompt ("answer in up to 3 sentences").

## Stop sequences

**Stop sequences** are pieces of text that, when generated, end the response. For example, setting "###" as a stop sequence makes the model stop as soon as it writes "###".

## Which settings to use?

| Task | Suggested temperature |
|---|---|
| Data extraction, classification, factual answers | 0 to 0.3 |
| Summaries, emails, explanations | 0.3 to 0.7 |
| Brainstorming, fiction, slogans | 0.7 to 1.0 |

In regular chat interfaces you usually do not control these parameters; they appear in APIs and developer "playgrounds". Even so, understanding temperature explains why **regenerating a response** produces different versions — and why it is worth asking for several options in creative tasks.

## Key points

- Low temperature = consistency; high temperature = variety.
- Top-p and top-k restrict the set of tokens sampled.
- Max output tokens cuts the response off; it does not make it more concise.`,
        },
      ],
    },
    {
      title: "Limitations and responsible use",
      lessons: [
        {
          title: "Hallucinations: why they happen and how to reduce them",
          contentMd: `# Hallucinations: why they happen and how to reduce them

## Definition

A **hallucination** is when a language model generates information that is **false, made up or unfounded**, but presented in a **fluent and confident** way. Common examples:

- citing a book, article or law that does not exist;
- making up numbers, dates or statistics;
- attributing to a person a quote they never said;
- creating nonexistent programming functions or parameters;
- generating links that lead to pages that do not exist.

## Why it happens

1. **The goal is plausibility, not truth.** The model was trained to predict the most likely text. A made-up reference can "sound" as likely as a real one.
2. **Gaps in knowledge.** If the subject is rare, very specific or after the cutoff date, the model fills the gap with generic patterns.
3. **Pressure to answer.** Models tend to give some answer instead of saying "I don't know", especially when the prompt assumes the answer exists ("Which article of law X covers Y?").
4. **Ambiguous or insufficient context.** Without the necessary information, the model guesses.
5. **High temperature.** It increases the chance of unlikely tokens — and of errors.

## Types of hallucination

| Type | Description | Example |
|---|---|---|
| Factual | A false fact about the world | "The Eiffel Tower is in Lyon." |
| Source | A nonexistent reference | A book with a made-up title and author |
| Context (unfaithfulness) | Contradicts the document provided | The summary says "profit" when the text says "loss" |
| Logical | Reasoning with an error | A wrong sum in a multi-step calculation |

## Techniques to reduce them

### 1. Provide the source (grounding)
Paste the document and ask: *"Answer **only** based on the text below."* This is called **grounding** and is the principle behind RAG.

### 2. Give permission not to know
Include: *"If the information is not in the text, answer 'I could not find this information'."* This simple sentence considerably reduces made-up answers.

### 3. Ask for verbatim quotes
*"For each claim, quote the exact passage from the document in quotation marks."* Verbatim quotes can be checked quickly.

### 4. Lower the temperature
For factual tasks, use a low temperature when you have that control.

### 5. Break down complex tasks
Long problems have more points of failure. Ask step by step and check each one.

### 6. Verify what matters
Numbers, names, dates, legal citations, medication doses and code going to production should **always** be checked against reliable sources.

## Example of a hallucination-resistant prompt

> You will answer questions about the internal policy below.
> Rules: use only the policy; quote the verbatim passage that supports the answer; if no passage answers it, say "the policy does not cover this".
> Policy: """ ... """
> Question: How many days of working from home are allowed per week?

## Key points

- A hallucination is false content presented with confidence.
- It stems from the goal of generating **plausible** text, not necessarily **true** text.
- Grounding, permission to say "I don't know" and verbatim quotes are the most effective defenses.`,
        },
        {
          title: "Biases, ethics and the limits of generative AI",
          contentMd: `# Biases, ethics and the limits of generative AI

*Video transcript and notes.*

Using AI responsibly requires knowing its technical limits and its ethical risks. In this lesson, we organize these points into five themes.

## 1. Biases

A **bias** is a systematic tendency in the responses that favors or harms certain groups or points of view. LLMs learn from human texts, and those texts carry stereotypes and imbalances in representation.

Examples of how bias shows up:

- associating professions with genders ("the engineer… he; the nurse… she");
- describing cultures that are more represented in the data, such as the English-speaking one, better, and other cultures superficially;
- evaluating identical résumés differently when only the candidate's name changes.

**Good practice:** never use AI as the final judge in decisions that affect people — hiring, credit, academic assessment, health. Use it as support and keep a **human in the loop**.

## 2. Privacy

Everything you type into an AI service is sent to third-party servers. Depending on the terms of use, the data may be stored or used to improve models. In Brazil, Brazil's data protection law (**LGPD** — Lei Geral de Proteção de Dados) regulates the processing of personal data, and sharing customer or coworker data without a legal basis can be a violation. The course "Everyday Productivity with AI" has an entire lesson on this.

## 3. Intellectual property and authorship

- Models can reproduce passages similar to protected works.
- Legislation on copyright for AI-generated content is still evolving in many countries.
- In academic and professional settings, **disclose your use of AI** when the institution's rules require it, and never present generated text as original research without review.

## 4. Misinformation and malicious use

The same tool that writes a good email can generate fake news, *phishing* scams or texts that impersonate real people. That is why models have **safeguards** (they refuse certain requests). As a user, be wary of very convincing content without a verifiable source.

## 5. Technical limits you should remember

| Limit | What it means in practice |
|---|---|
| Cutoff date | Does not know recent events without a search tool |
| Hallucination | Can make up facts with confidence |
| Exact math | Can get long calculations wrong; prefer a calculator or code |
| Letter counting | Sees tokens, not characters |
| No real memory | Does not remember previous conversations unless the history is resent |
| Sycophancy | Tends to agree with the user, even when the user is wrong |

**Sycophancy** deserves attention: if you ask "This argument of mine is correct, right?", the model may agree just to please you. Prefer neutral questions: "What are the strengths and weaknesses of this argument?"

## A pocket ethics checklist

Before using AI for a task, ask:

1. **Is there personal or confidential data?** If so, anonymize it or do not use AI.
2. **Does the decision affect people?** Keep human review.
3. **Will the result be published?** Check facts and disclose AI use when required.
4. **Could I explain and defend this content?** If not, it is not ready yet.

## Video summary

- Biases come from the data; keep humans in decisions about people.
- Be careful with personal data (LGPD) and intellectual property.
- Know the limits: cutoff date, hallucination, calculations, sycophancy.
- Use the ethics checklist before sensitive tasks.`,
        },
      ],
    },
  ],
};

export default course;
