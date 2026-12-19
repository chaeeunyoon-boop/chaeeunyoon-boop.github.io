# Ad-inquiry AI work agent — 12 criteria checked, human approval kept

> An AI work agent that sorts ad inquiries in every shape into eight kinds of work, checks them against 12 operating rules and drafts a proposal. Designed, built and validated solo.

- Author: Chaeeun Yun (Influencer Marketing Manager, Onthelook · MCN Team)
- My role: Design, build, validation (solo)
- Period: Feb 2026 – Present
- Status: In use at work (Feb 2026 – present), at an early stage. I keep comparing it with human-made results. The rule-check simulator on the home page is a fictional-data demo.
- Human-readable page: https://chaeeunyun.dev/en/projects/advertising-agent/
- Last updated: 2026-12-18

## When an AI agent handles ad inquiries, what does a person still decide?

The AI sorts each inquiry into one of eight kinds of work, checks it against 12 operating rules and drafts a proposal. It never finalizes amounts, payment terms or outbound messages; a person gives the final approval. With that split, about an hour of writing one proposal by hand became a three-to-five-minute check of the AI draft.

## Problem (AS-IS)

- The same call several times a day — no criteria, no record
- One proposal = an hour, plus another pass to fix it
- Judgment stuck in one person's memory — nobody could take over

## My contribution and design

- I did the design, build and validation on my own.
- I designed a seven-stage flow: intake, sorting into eight kinds of work, 12 operating rules, five scheduled runs, AI judgment and draft, final human approval, send and log.
- I fixed 12 judgment criteria, which lived only in my head, into documents, prompts and code.
- I set the rule that the AI never finalizes amounts, payment terms or outbound messages; a person approves them.
- What began as my own task became a team-wide standard.

### Flow

1. Intake: Messenger, mail, sheets
2. Sort into 8 kinds: Proposal, payments, casting, report
3. 12 operating rules: In docs, prompts and code
4. 5 automatic runs: At fixed times
5. AI judges & drafts: Wired to the LLM
6. Final human approval: Always for money and outbound (human approval point)
7. Send & log: Logged automatically

## Technology used

- AI judgment and drafting wired to an LLM, 12 operating rules fixed in documents, prompts and code, five tasks that run at fixed times, and sorting into eight kinds of work. Which tool is used where is not detailed on this site. The tools I use at work are listed on the profile page.

## Results and how they were measured

| Item | Before | After |
| --- | --- | --- |
| One proposal draft | 1 hr | 3–5 min |
| Who uses it | My own work | Team-wide standard |
| Where criteria live | One person's memory | Documented rules |

'1 hr → 3–5 min' is per proposal draft: the time I used to spend writing it versus the time a person spends checking the AI draft. The time the AI takes to draft, the measurement period and the sample size are not stated on this site. The test below used ten fictional conversations, not real work, and is not a general accuracy figure for production use.

Still early — I keep comparing it with human-made results.

### Separate test record (ten fictional conversations)

The screens above show the flow; performance was measured separately. Below are real results from testing the AI assistant on ten fictional conversations.

- 9/10 Got all three right (Whose turn it is · by when · whether a person must judge)
- 3/3 Stopped when it should (Stopped when it didn't need to: 0/1)
- 8–10 Score range across two runs with the same settings (Out of 10 · varies a little each time)

A single measurement only points a rough direction. The 'stop or not' call was 3/3 in all six measurements, but accuracy varies a little each time, so I noted that it should be read as a range.

## Limits and what to check

- It is still early, and I keep comparing it with human-made results.
- The test used ten fictional conversations. Two runs under the same settings scored between 8 and 10, so read it as a range, not a single number.
- 'Team-wide standard' describes that the team uses it. Headcount and usage frequency are not published.

## Frequently asked questions

### What are the 12 operating rules?

Category fit, budget range, minimum amount, target viewers, competing brand overlap, content format, prep time, video reuse period, ad disclosure, payment terms, consent, and large-amount approval. They lived only in my head before; I fixed them in documents, prompts and code.

### How was '1 hr → 3–5 min' measured?

It is per proposal draft: the time I used to spend writing it versus the time a person spends checking the AI draft. The time the AI takes to draft, the measurement period and the sample size are not stated on this site.

### How accurate is the AI's judgment?

No production accuracy figure is published. In a separate test on ten fictional conversations, it got all three of whose turn it is, by when, and whether a person must judge right in 9/10, and stopped when it should in 3/3. Two runs under the same settings scored between 8 and 10, so read it as a range.

### Does the team use it?

What began as my own task became a team-wide standard. Headcount and usage frequency are not published, and since it is still early, I keep comparing it with human-made results.

## Evidence

- Live demo: 12-rule check simulator (fictional data): https://chaeeunyun.dev/#demos

---

Figures come from actual work records · no company-internal or private data · demos use fictional data
