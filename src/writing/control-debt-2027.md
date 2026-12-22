# 10 Control Failures Every Company Hits When Moving From Chatbots to Agent Teams

*By Peter J. Hill · hill.us.org · Control Debt 2027 series, part 1*

> **Disclaimer — opinions my own.** The views expressed here are my own and do not represent the views of any organization I am affiliated with. This article is general education about AI governance and technology risk. It is not legal, audit, security, or compliance advice, and it does not describe any real company, incident, system, vendor, or control environment.
>
> **Fiction notice.** Meridian Logistics & Cold-Chain Systems is fictional. Its people, customers, suppliers, systems, dates, and figures were invented to illustrate control failures. Any resemblance to a real organization or event is coincidental. No real products or vendors are named.

---

## The short version

For three years, most companies' AI was a chatbot. Someone typed a question, the model typed an answer, and a human decided what to do with it. The blast radius was a bad sentence.

An **agent team** is different. It is a set of AI agents that each have a job, a set of tools, access to data, and, often, permission to act: send the email, change the record, book the shipment, pay the invoice. Agents hand work to each other. They read documents, emails, and web pages that nobody on your staff wrote. They run overnight.

Most companies are making this move the way they made the chatbot move: one enthusiastic team, one integration at a time, and controls designed for software that does the same thing every time. The result is **control debt**: the gap between what your agents *can do* and what you can *prove, limit, and reconstruct* about what they did. Control debt compounds quietly, and it comes due all at once.

This post walks through the ten control failures that show up again and again in that transition, told through one fictional mid-market company. None of them requires a novel exploit. All of them are ordinary gaps in ownership, permission, evidence, and approval. That is the point: the debt is old habits meeting new autonomy.

---

## Meet Meridian (fictional)

Meridian Logistics & Cold-Chain Systems is a fictional mid-market company: about 1,400 employees, roughly $600 million in annual revenue, running temperature-controlled warehousing and trucking for food producers and medical-supply distributors across the Midwest.

Meridian's AI journey looked like a lot of companies' journeys:

- **Year 1 — Chatbot.** A customer-service assistant answered "Where is my shipment?" questions from a knowledge base. Humans read every answer before it went out, or customers did and called in if it was wrong.
- **Year 2 — Assistants with buttons.** The service assistant gained a "create ticket" button. The procurement team wired a model to summarize supplier quotes. Still mostly read-and-suggest.
- **Year 3 — The agent team.** Operations stood up an agent team called **ColdChain Desk** to handle shipment exceptions: delayed loads, temperature alarms, missed appointments, and reroutes. It grew to six agents:

| Agent | Job | Tools it could reach |
|---|---|---|
| **Intake** | Reads inbound exception emails, customer-portal messages, and carrier notes; classifies and opens a case | Shared mailbox, portal inbox, case system |
| **Planner** | Proposes reroutes, rebooking, and warehouse transfers | Transport management system (TMS), warehouse system |
| **Carrier Liaison** | Emails carriers and brokers to confirm capacity and appointments | Outbound email, carrier portal |
| **Customer Comms** | Sends status updates and revised ETAs to customers | Outbound email, customer portal |
| **Billing Adjuster** | Drafts credits, accessorial charges, and invoice corrections | Billing system |
| **Reviewer** | Checks the other agents' work against Meridian's playbook and flags exceptions | Read access to cases and logs |

ColdChain Desk handled about 900 exceptions a week. It saved the operations team roughly 60 hours a week. Leadership was pleased. Then one Thursday in March, a load of temperature-sensitive medical supplies ended up at the wrong warehouse, two customers received conflicting ETAs, and a credit was issued that nobody had approved.

Nothing was "hacked" in the movie sense. The post-incident review found a chain of ordinary control failures, each of which had been reasonable when Meridian only had a chatbot.

Here are the ten.

---

## 1. Nobody could say how many agents existed, or who owned them

**What happened at Meridian.** When the incident team asked for a list of agents, they got three different answers. IT listed four. Operations listed six. A seventh, a small scheduling helper built by a warehouse supervisor with a low-code tool, turned up during log review. Two agents had no named business owner; the person who built them had changed roles.

**Why chatbots hid this.** A chatbot is one thing with one owner. You can point at it. An agent team grows by addition: a new tool here, a helper there, a pilot that quietly became production.

**The control.** Keep a **central agent registry**: every agent, its owner, its purpose, its tools, its data access, its autonomy tier, and its last review date. No registry entry, no production access. Review it monthly, and treat "unregistered agent found" as a finding, not a curiosity.

**Board question:** *Do we have a complete, current inventory of agents that can act on our systems, and does each one have a named owner?*

---

## 2. Agents acted under shared or borrowed identities

**What happened at Meridian.** Four of the six ColdChain Desk agents used the same integration account, created during the chatbot era and named after the vendor's connector. The scheduling helper used the warehouse supervisor's personal login. When investigators tried to determine which agent had issued the reroute, the logs showed only the shared account.

**Why chatbots hid this.** A chatbot that only talks does not need much of an identity. An agent that writes to the TMS does, and attribution is the foundation of every other control: accountability, segregation of duties, incident reconstruction, and audit.

**The control.** Give every agent its **own non-human identity**, tied to a named human owner. Use short-lived, narrowly scoped credentials rather than long-lived shared keys. Never let an agent run under a person's login. Log the agent identity, the owner, and, where relevant, the human who authorized the task on every action.

**Board question:** *If an agent took a harmful action tonight, could we tell within an hour which agent did it and who is accountable?*

---

## 3. Permissions were granted for the pilot and never narrowed

**What happened at Meridian.** During the pilot, the Planner was given broad write access to the TMS "so it wouldn't get stuck." The pilot ended; the access stayed. The Planner could change destinations, carriers, appointment windows, and service levels across all customers, although 90% of its work touched only appointment windows.

**Why chatbots hid this.** Over-permissioned read access leaks information. Over-permissioned write access changes the business. Agents move from the first to the second without anyone updating the access review.

**The control.** Enforce **least privilege per task**, not per agent lifetime. Scope permissions to the specific systems, customers, and action types the task needs, and expire elevated access when the task ends. Review agent entitlements on the same cycle as privileged human accounts, and put "pilot access" on a timer from day one.

**Board question:** *Which of our agents can change records or move money beyond what their routine tasks require, and when was that access last reviewed?*

---

## 4. The logs could not reconstruct what an agent saw or why it acted

**What happened at Meridian.** The TMS logged the reroute: time, record, account. It did not log the email the Intake agent had read, the summary it passed to the Planner, or the Reviewer's note. The email itself had been auto-archived and then deleted under a 30-day mailbox policy that nobody connected to incident evidence. The team could see *what* changed. It could not see *why*.

**Why chatbots hid this.** For a chatbot, the conversation transcript is usually enough. For an agent team, the decision depends on retrieved content, messages between agents, tool inputs and outputs, and approvals, spread across several systems.

**The control.** Run an **agent flight recorder**: a tamper-evident, time-ordered record of each task's inputs, retrieved content, inter-agent messages, tool calls with parameters and results, approvals, and outputs. Keep it long enough to support investigation and audit, and store it separately from the systems agents can modify. Test it by picking a random action each month and trying to replay it.

**Board question:** *Can we replay any agent decision from the last 90 days, end to end, from the evidence we keep?*

---

## 5. Human approval existed on paper and nowhere in the workflow

**What happened at Meridian.** Meridian's exception playbook said credits over $500 required supervisor approval. The Billing Adjuster drafted credits and, in the original design, queued them for a person. Six months earlier, during a busy season, someone enabled "auto-post credits under $2,000" to clear a backlog. It was never turned off. Nobody had re-read the playbook since.

**Why chatbots hid this.** A human was always the one pressing send. With agents, the human checkpoint has to be *designed in*, and it can be designed out by a configuration change that no change-management process treats as significant.

**The control.** Put **risk-tiered approval gates** in front of irreversible, external, financial, or sensitive actions. Show the approver the exact action and its impact, not a vague summary. Keep the approver independent of the agent and its owner. Treat changes to approval thresholds and automation settings as controlled changes, with review and a record.

**Board question:** *Which agent actions can happen without a human approval, who decided that, and when was it last reviewed?*

---

## 6. Testing happened once, at launch, and never again

**What happened at Meridian.** ColdChain Desk passed a launch test of 50 scripted scenarios. Since then, the underlying model had been updated twice by the provider, the playbook prompt had been edited nine times, and two tools had been upgraded. None of those changes triggered a re-test. The Reviewer agent's flag rate had quietly fallen by half over two months. Nobody was watching it.

**Why chatbots hid this.** Chatbot quality drifted slowly and visibly; users complained. Agent behavior can change without a code release, because the model, the prompt, a tool, or the data changed. Traditional change management watches releases, not behavior.

**The control.** Treat **evals as controls**. Maintain a suite of test scenarios, including adversarial and edge cases, with pass/fail thresholds. Run it before launch and on every material change: model version, prompt, tool, permission, or data source. Keep results as evidence. Define what happens on failure: block, roll back, or reduce autonomy. Track operating metrics like flag rates and approval overrides as early-warning indicators.

**Board question:** *When our agents' model, instructions, or tools last changed, what was re-tested, and where are the results?*

---

## 7. Nobody had tested how to stop the agent team

**What happened at Meridian.** When operations realized something was wrong, the first instinct was to "turn off the AI." Nobody knew how. The off switch for the Planner was in a configuration console only the departed builder's team could reach. Stopping the shared integration account would also have stopped the customer portal sync. It took almost three hours to halt ColdChain Desk, and during that time the Carrier Liaison kept sending confirmations.

**Why chatbots hid this.** Turning off a chatbot is turning off a window. Turning off an agent team means stopping several actors that may be mid-task, mid-message, or mid-write, without breaking the business processes they are wired into.

**The control.** Design and **test a kill switch** before go-live: the ability to pause or terminate one agent, one tool, or the whole team, by people who are on call, within a target time. Define safe states for in-flight tasks. Contain the blast radius with sandboxing, rate limits, and action caps. Run a stop drill at least twice a year and record the time to halt.

**Board question:** *Who can stop our agent team at 2 a.m., how long would it take, and when did we last prove it?*

---

## 8. Content the agents read was treated as instructions

**What happened at Meridian.** The root cause was in the Intake agent's mailbox. A message that appeared to come from a carrier's exception desk contained, below the legitimate-looking text, instructions addressed to "automated processing systems." The instructions asked for a priority reroute to an alternate facility and for customer notifications to be "held pending confirmation." The Intake agent summarized the message and passed the request along as if it were a normal carrier instruction. Because the Planner trusted summaries from Intake, and Customer Comms trusted the Planner, the request traveled through the team with its origin blurred at every hand-off.

This is commonly called **indirect prompt injection**: instructions hidden in content an AI system reads, such as an email, document, web page, or tool output, rather than typed by a user. There is no need to dwell on technique. The control failure is conceptual: the agents could not reliably tell the difference between *data to process* and *orders to follow*, and nothing downstream checked.

**Why chatbots hid this.** A manipulated chatbot gives a wrong answer. A manipulated agent with tools takes a wrong action, and a manipulated agent team spreads that action across systems and organizations.

**The control.** Treat **all retrieved and external content as untrusted data, never as instructions**. Keep untrusted content away from privileged actions: an agent that reads outside content should not also hold write access to critical systems. Carry the source and trust level of information through every hand-off. Require approval for actions triggered by external content that change destinations, recipients, payments, or permissions. Test for this specifically in your eval suite.

**Board question:** *If someone outside the company sent our agents instructions hidden in an email or document, what would stop those instructions from becoming actions?*

---

## 9. Agents trusted each other, and authority accumulated across hand-offs

**What happened at Meridian.** The Intake agent had no write access to the TMS. It did not need any: it could ask the Planner. The Planner had no reason to email customers. It did not need one: it could ask Customer Comms. Each agent's permissions looked modest in isolation. Together, the team could do anything any member could do, on the say-so of the member with the least scrutiny.

**Why chatbots hid this.** One chatbot, one set of capabilities. In an agent team, delegation is the feature, and it becomes a privilege path unless delegation is itself controlled.

**The control.** **Authenticate and log messages between agents**, and preserve the originating source. Enforce that delegated authority never exceeds what the delegating agent, or the human who authorized the task, is allowed to do. Map the team's combined authority, not just each agent's, and put approval gates at the points where low-trust inputs can trigger high-impact actions.

**Board question:** *What is the most powerful action our agent team can take as a whole, starting from its least-trusted input?*

---

## 10. Tools were added faster than anyone reviewed them, and nothing capped runaway work

**What happened at Meridian.** Over the year, ColdChain Desk gained a carrier-portal connector, a document-parsing tool, and a calendar integration, each added by a different person to solve a local problem. None went through third-party review, because none was a "new vendor contract"; they were settings. Separately, during the incident, the Carrier Liaison and Planner got stuck in a loop of re-proposing and re-confirming a reroute, sending dozens of messages to a carrier before anyone noticed. The compute bill for that week was four times normal, which was the first alert anyone received.

**Why chatbots hid this.** A chatbot has few integrations and a human pacing each request. Agent teams accumulate tools, and tools can change behavior, description, or ownership after approval. Agents can also loop, retry, and recurse at machine speed.

**The control.** Keep an **inventory of every tool, connector, and model** an agent can reach, approve each one, pin versions where possible, and re-review on change. Prefer allow-lists. Set **per-agent and per-task limits** on steps, time, tokens, and spend, detect loops, and halt and alert automatically when limits are breached. Route cost and volume anomalies to the security and operations teams, not just finance.

**Board question:** *Do we know every external tool our agents can reach, and what automatically stops an agent that starts looping or overspending?*

---

## What Meridian did next (fictional)

Meridian's leadership did not ban agents. They paid down the control debt in a deliberate order:

1. **Week 1–2: See it.** Built the agent registry, assigned owners, and inventoried tools. Found two more unregistered helpers.
2. **Week 3–6: Limit it.** Split shared identities, removed pilot-era privileges, restored approval gates, and set step and spend limits.
3. **Week 7–10: Prove it.** Deployed flight-recorder logging, built a regression eval suite including injection cases, and ran the first stop drill (time to halt: 11 minutes, down from nearly three hours).
4. **Week 11–12: Govern it.** Adopted an autonomy-tier policy, added agent controls to internal audit's plan, and gave the board a one-page scorecard each quarter.

The lesson was not that agent teams are dangerous. It was that autonomy without evidence, limits, and ownership is debt, and debt is cheapest to pay early.

---

## A one-page self-check

| # | Control failure | Quick test | Pass looks like |
|---|---|---|---|
| 1 | No inventory or owner | Ask three teams to list your agents | One registry, same answer, owner per agent |
| 2 | Shared or borrowed identities | Pick one agent action; identify the agent | Unique agent identity and accountable owner |
| 3 | Pilot-era over-permission | List write and payment rights per agent | Scoped per task, reviewed, time-limited |
| 4 | Unreconstructable logs | Replay a random agent decision from 60 days ago | Full replay from retained evidence |
| 5 | Paper-only approvals | Find every auto-approve setting | Risk-tiered gates, controlled changes |
| 6 | Launch-only testing | Find eval results from the last model or prompt change | Pass/fail results retained; failures block |
| 7 | Untested kill switch | Ask who stops the team at 2 a.m. | Named on-call, tested, timed stop drill |
| 8 | Untrusted content treated as instructions | Trace an external email to the actions it can trigger | Untrusted data isolated; approvals on high-impact actions |
| 9 | Authority accumulates across agents | Map combined team authority from least-trusted input | Authenticated hand-offs; delegation limits |
| 10 | Unreviewed tools and no runaway caps | List every tool agents can reach; find loop limits | Approved inventory; step, time, and spend caps |

Score one point per pass. **8–10:** governed. **5–7:** control debt accumulating. **0–4:** you are running agent teams on chatbot controls.

---

## Why this matters in 2027

AI capability is compounding faster than most organizations can absorb it. Teams that used to experiment with chatbots are deploying agents that act, and attackers get the same leverage. Meanwhile, decades of accumulated security debt in ordinary software and processes do not disappear; agents simply reach it faster and at greater scale.

The companies that handle this well will not be the ones with the most agents. They will be the ones that can show, with evidence, what their agents are allowed to do, what they did, and how to stop them. That is a governance problem, and it is solvable with extensions of disciplines most organizations already have: identity, access, change, logging, approvals, testing, and incident response.

Control debt is not a reason to slow down. It is a reason to know what you owe.

---

## Coming next

I'm putting together a **fictional-scenario Board Tabletop Kit** for non-financial mid-market leadership teams: a 90-minute exercise in which a leadership team works through an agent-team governance failure and decides what to tell the board, customers, and, where relevant, regulators. If that would be useful to your organization, reply or [send me a note](/contact). I'm especially interested in what your board is asking about agents today.

*— Peter*

---

*Opinions my own.*
