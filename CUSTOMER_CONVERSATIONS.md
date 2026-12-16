# Customer Conversations

## 1. Abhi Jain — Full Stack AI Engineer (`@Insurge AI` | Builder of `Growbook`, `kissthepdf.space`)

- **Role & Company Stage:** Full Stack AI Engineer at Insurge AI; solo/indie builder on side projects (`Growbook`, `kissthepdf.space`)
- **Approximate Monthly LLM Spend:** ~$10,000–$12,000/month out-of-pocket on personal projects (company org spend undisclosed)

**Direct Quotes:**

- "actually, the org where I work, not exactly sure about metrics but on my personal projects specifically I burn around 10-12k$ monthly"
- "I am using gemini models, initially I got free credits for it, but now goes on my own money"
- "I use different models for different responsibilities"
- "Tokens consumption tracking" (when asked his biggest annoyance/surprise with his AI API bill)
- "One with setting up limit alert in i would try to use Once to see"

**Most Surprising Insight:**
Even an engineer already routing different workloads (PDF data extraction vs. voice-to-instruction commands) to specialized models and actively using prompt caching still burns $10k–$12k/month out of pocket—and his single biggest frustration isn't model unit price, it's visibility into token consumption and spend limits.

**What It Changed in TokTrim:**
Made per-workload-line token breakdown and monthly/annual spend visibility prominent on the results screen, and added a price-drop/spend-threshold alert signup flow (`"tell me when prices drop for my stack"`) as a core trust hook rather than an afterthought.

---

## 2. Trilochanprasad B Hilli — Founding AI Engineer (`xxavi.com`)

- **Role & Company Stage:** Founding AI Engineer at `xxavi.com` (raising funding rounds, running client AI projects)
- **Approximate Monthly LLM Spend:** Under ~$20,000/month depending on client and product workloads

**Direct Quotes:**

- "Founding Engineer, on to funding rounds, few client projects on. llm spending depends under 20k ish"
- "use case + cost effectiveness > other factors for us now hence based on these"
- "cost, guardrails , limits , log and alerts I take them seriously !"
- "my operation set up is already at lowest cost possible with custom prompts and tuning , so I wouldn't as of now , no space or time"
- "but why ? if models quality of output text, image / judgement can clear my evals then I might consider"

**Most Surprising Insight:**
Teams that already optimize aggressively—mixing DeepSeek, GLM, and self-hosted media models—won't switch models for theoretical savings alone; they will only act if a recommended downgrade clears their own output quality evaluations, and they respect tools that take guardrails and limits seriously.

**What It Changed in TokTrim:**
Reinforced the explicit "already efficient" results state (when savings are under $50/month) so TokTrim never invents fake savings, and shaped each per-line recommendation to highlight quality-tier trade-offs and eval considerations rather than pure price cuts.

---

## 3. Manav Kulshrestha — Founder (`tabbly.io`) _(Follow-up scheduled with Mohammad Niyaz Hashmi, Test Automation Architect, Friday 8:00 PM IST)_

- **Role & Company Stage:** Founder building `tabbly.io` (Global Voice AI Infrastructure), early-stage / thin-margin unit economics
- **Approximate Monthly LLM Spend:** Previously spiked to ~$1,000/month on LLM APIs before migrating to self-hosting (~$150/month max)

**Direct Quotes:**

- "i'm the founder, we self host LLMs and do not pay for APIs."
- "cost optimisations at scale and data privacy."
- "so basically, our LLM costs spiked to roughly $1000/month, today with increased usage as well on self hosting we end up spending $150 / month max"
- "yes we did infact use cheaper options in the market, but we wanted more control as we operate on very thin margins. hence we planned to self host the entire thing so our costs dont scale as we grow our usage."

**Most Surprising Insight:**
Cheaper commercial API models weren't enough once API spend crossed ~$1,000/month on thin margins—data privacy and predictable flat infrastructure costs ($150/month ceiling vs. linear per-token scaling) drove a full switch off third-party APIs.

**What It Changed in TokTrim:**
Validates the $1,000/month threshold as the exact inflection point where teams actively look for committed-capacity discounts or architectural changes—making the Meterline committed-capacity callout above $1,000/month directly aligned with real founder pain.
