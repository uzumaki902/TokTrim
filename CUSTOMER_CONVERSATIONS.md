# Customer Conversations

Notes from real LinkedIn conversations with builders and founders who pay for LLM APIs. Three primary conversations are documented below (150–300 words each), followed by a fourth conversation.

---

## 1. Gautam R. Patil (G.R.P.)

- **Role:** Founder & CEO, TRUSCOR (also AI Security researcher; building SOVA OSS)
- **Company stage:** Early-stage startup (CS@BITS Pilani 2029) with VC-provided credits and employees across multiple projects
- **Approximate monthly LLM spend:** $2,500–$3,000/month (currently on VC credits)
- **Direct quotes:**
  - "Anthropic for day to day" / "Grok for sensitive over the line tasks" / "Biased work - grok"
  - "Yes, we have a harness, but we don't use that much. Because it's a hassle to set up everywhere on all projects for all our employees"
  - "The thing is we are using our vc provided credits, so I think the only annoyance is tracking who or what used how much"
  - "How wud u check? u wud need to have my workflow / Like without checking our workflow from the inside then how will u check?"
  - "So if ur checking from the inside we then we wud know so yes then I will trust it"
- **Most surprising thing he said:** Even at $2.5k–$3k/month, bill pain was muted because spend comes from VC credits—the real annoyance was **attribution** ("who or what used how much") and the **setup hassle** of running an optimization harness across projects, not the sticker price alone.
- **What it changed in `tok-trim`:** Reinforced keeping `tok-trim` zero-setup and line-item based (no harness/SDK required to get an estimate), and surfaced the need to explain _where_ recommendations come from transparently so users can verify against their own workflows before trusting a 30–50% savings claim[cite: 8, 9, 11, 12, 13, 14, 15].

---

## 2. Trilochanprasad B Hilli (T.B.H.)

- **Role:** Founding AI Engineer, xxavi.com
- **Company stage:** Early-stage, moving into funding rounds with active client projects
- **Approximate monthly LLM spend:** "under 20k ish" (depends on client projects; self-hosts Klein for video/image, uses DeepSeek 4.1, GLM, Luna, and nano models)
- **Direct quotes:**
  - "use case + cost effectiveness > other factors for us now hence based on these"
  - "never had / cost, guardrails , limits , log and alerts I take them seriously !"
  - "my operation set up is already at lowest cost possible with custom prompts and tuning , so I wouldn't as of now , no space or time"
  - "but why ? if models quality of output text, image / judgement can clear my evals then I might consider"
- **Most surprising thing he said:** Despite spending up to ~$20k/month, he claimed he had **never** had a surprise API bill because he enforces guardrails, limits, logs, and alerts up front—and wouldn't switch models for a calculator estimate alone unless the replacement cleared his **own evals**.
- **What it changed in `tok-trim`:** Validated two core product rules: (1) don't invent savings when a stack is already tuned—honestly say so and offer a price-drop alert instead, and (2) frame model downgrades as benchmark-backed candidates that still need user evals, rather than guaranteed drop-in replacements[cite: 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].

---

## 3. Abhi Jain (A.J.)

- **Role:** Full Stack AI Engineer @Insurge AI (building Growbook, kissthepdf.space)
- **Company stage:** Employed at an AI org; also runs personal projects out-of-pocket (no longer on free credits)
- **Approximate monthly LLM spend:** ~$10,000–$12,000/month on personal projects (unsure of employer org metrics)
- **Direct quotes:**
  - "I am using gemini models, initially I got free credits for it, / but now goes on my own money"
  - "I use different models for different responsibilities" (e.g., `gemini-3.8-flash` and `hydrogen` across PDF extraction, voice-to-commands, and a 3rd-party integration in progress)
  - "Nothing is stopping / I just started using it, and prompt caching is I have implemented"
  - "Tokens consumption tracking" (when asked about his biggest annoyance/surprise)
  - "One with setting up limit alert in i would try to use / Once to see"
- **Most surprising thing he said:** He already implemented prompt caching and split models by task responsibility, yet still burned $10k–$12k/month on personal projects and flagged **token consumption tracking** and **limit alerts**—not just cheaper pricing—as what would make him actually try a tool.
- **What it changed in `tok-trim`:** Highlighted that users paying out of pocket already think in per-feature workloads (PDF viewer, voice, agents)—confirming `tok-trim`'s multi-line workload model—and reinforced offering an honest low-savings / alert-oriented follow-up rather than assuming every team has zero caching in place[cite: 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42].

---

## 4. Aman Patel (A.P.)

- **Role:** Founder & CEO, Pricium (AI Software Engineer)
- **Company stage:** Pre-launch / building Dotbuy and preparing to launch soon
- **Approximate monthly LLM spend:** ~$100/month
- **Direct quotes:**
  - "I am the Founder & CEO of Pricium. We are currently in the building Dotbuy and preparing for launch soon. Our current monthly spending on LLM APIs is approximately $100."
  - "My suggestion would be to focus on intelligent model routing and token optimization - using cheaper, smaller models. for simple tasks and powerful models only when needed."
  - "one important challenge will be client acquisition"
  - "You'll need to understand how each client's existing AI agents and workflows operate before identifying where costs can be optimized. Figuring out how to approach clients, analyze their workflows, and demonstrate actual savings will be key"
- **Most surprising thing he said:** Even with a modest ~$100/month pre-launch API bill, his advice centered less on raw token math and more on **go-to-market proof**—specifically that you have to understand a client's existing agents and workflows before you can credibly pitch optimization.
- **What it changed in `tok-trim`:** Reinforced framing `tok-trim`'s output around per-workflow assumptions and honest caveats rather than generic "save X%" claims, and kept the intake review step explicit so users can inspect how their workload was mapped[cite: 1, 2, 3, 4, 5, 6, 7].
