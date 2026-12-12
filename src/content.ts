// Anonymised engineering cases. All quantities in the exercises are illustrative.
export const intro = [
  "I lead engineering for a trading system. We price short-duration markets on live events and connect traders to multiple external venues. I’m responsible for how quickly we can respond and how we prove what happened to each trade.",
  "A trader taps one button, but we have two very different jobs behind it. In a live market we set the price and take the other side. On an external venue we have to establish whether an order was accepted and how much filled. One decision I made was to batch the database writes during a burst while still checking each trade in order. That lets us handle more activity without letting two trades spend the same risk budget.",
];

export const chapters = [
  [
    "layers",
    "From engineer to CTO",
    "Explain who owns the price, the order and the result.",
    "Compare a trade on a live event with an order sent to an external venue. Explain who decides the outcome in each case to a new engineer, then to an investor.",
    `A trader sees a price, chooses an amount and taps Buy. On one screen, we are the counterparty. On another, we send an order to an external venue. Start a design review by asking what we can truthfully tell the trader after that tap.
#A market that lasts seconds
Two teams are playing. The line tracks Team A’s advantage over Team B. The trader chooses whether that number will rise or fall over the next interval. A move from −40 to −10 counts as a rise even though Team A is still behind.
The engine prices both directions from the latest eligible reading. At entry it checks the offered terms, balance and remaining exposure, then records the accepted price and starting value. The price on the screen can change again while that trade is open.
Settlement follows the event clock. If the match pauses with four seconds left on the trade, four seconds remain when play resumes. For a normal finish, compare the entry with the first eligible reading at or after expiry. If the line is unchanged, return the stake. If the feed goes missing, apply the published exception rule.
#The same tap on an external venue
The trader chooses an outcome and places a limit order. We record the request, check that the right account can fund it and send it to the selected venue. The venue may accept the order and leave it resting. The trader’s position changes as fills arrive.
#Five ways to explain low latency
##Engineer · Where is the delay?
>Trace a live reading from event time to receipt, pricing and publication. Trace an order separately from the tap to acceptance, venue acknowledgement and first fill.
##Senior engineer · What could fail?
>A healthy socket can carry old data. Show me the age of the reading behind an accepted price and what we do when the clock stops.
##Architect · Who owns the answer?
>Our engine owns the terms of a live trade. The external venue owns the execution record for a routed order. Our ledger must account for both.
##CTO · What would you fund?
>I’d spend a week tracing the two paths before buying another feed. A faster feed can help stale pricing. It won’t shorten a database round trip during order submission.
##Founder · Why should a trader care?
>After the tap, the trader should know whether the terms are locked, an order is waiting, or a trade has actually filled.
#A delegation test
Give another engineer one disputed trade. Can they reconstruct the decision from the original reading or venue evidence, explain the balance change and identify the next action without calling you?`,
  ],
  [
    "message",
    "Structure your thinking",
    "Defend a batching decision when every millisecond matters.",
    "A teammate says batching will make every trade slower. Give a 30-second recommendation, then defend it with a burst example.",
    `A live event moves sharply. Many people submit trades while the engine is still writing the previous trade. Someone proposes parallel writes. Someone else wants to wait for a full batch. What decision do you need from the room?
#Lead with the recommendation
>I’d batch the writes for trades already waiting and check each one in arrival order. A quiet market sends a single trade straight through. During a burst, several trades can share the cost of a commit.
That answer names the change, the benefit and the condition under which it helps. Now show why ordering matters.
#Three requests, one budget
Suppose a market has 100 units of remaining loss capacity. Three requests arrive while the last write is in progress. They would consume 60, 50 and 30 units respectively. Assume the other checks pass and each request must fit in full.
-First request · Accept 60. The remaining capacity is 40.
-Second request · Decline 50. It exceeds the remaining capacity.
-Third request · Accept 30. The remaining capacity is 10.
If every worker read the original 100 independently, all three would appear to fit. A single decision maker carries the balance and exposure changes forward as it checks the batch. The accepted trades and their ledger entries commit together before success goes back to the traders.
#What we wait for
The engine takes the compatible requests already queued when it becomes free. A lone trade forms a batch of one. A feed update between two groups of trades can change the price, so preserve its position in the command stream.
At expiry, a single reading can decide many open trades. Group the resulting writes while keeping the entry, exit and payout for each trade independently explainable.
#The strongest objection
>A very large batch can hold up the next reading. I’d measure the oldest queued command, time spent committing and the age of the price at acceptance. If the feed falls behind, I’d test a smaller cap.
#Close with a decision
>Can we replay a quiet period and a burst against both versions? I’ll bring the median and 99th percentile (p99) acknowledgement times, writes per trade and a comparison of every decision and final balance.
Say what would change your mind. A throughput gain with different payouts fails the trial. A gain that only appears under load may still be worthwhile if quiet-period latency stays within budget.`,
  ],
  [
    "scale",
    "Make better engineering decisions",
    "Find the critical path through multi-venue trading.",
    "A trader has enough total cash but too little at the selected venue. Walk through what can run in parallel and what has to wait.",
    `A trader wants to place an order for 70 units on Venue B. The portfolio shows 100 across two venues. Only 40 are available on B. What can the order ticket promise?
#One portfolio, several balances
For this example, assume no fees or existing holds. Venue A has 60 available. The gap on B is 30. A portfolio total can help the trader plan, but the executor needs evidence that the right account has spendable funds.
If the order needs a transfer, reserve the source amount, track the movement and confirm destination credit. While the transfer is pending, avoid counting the same funds at both ends. Recheck the price and the user’s limits before submitting. If the terms no longer fit, explain what changed.
#Draw the two paths
##Already funded
>Record the intent → check the account and reserve funds → submit to the selected venue → record the response → reconcile fills.
##Funding required
>Record the intent → reserve the shortfall at the source → move funds → verify credit → recheck the order → submit → reconcile.
Measure these paths separately. A change in the proportion of transfers can move the overall median even if neither path got faster.
#Where low latency comes from
Imagine eight serial database calls across a 40 ms network round trip. That costs about 320 ms in network waits alone. Group the same work into three trips and the estimate falls to 120 ms. The 200 ms difference is a hypothesis to test against traces.
##Combine work that must agree
Claim the order and load its account together. Reserve the attempt and the required funds together. Record the outcome and release ownership together when it is safe. Explain how recovery works if the process stops between those steps.
##Overlap independent reads
A read-only venue check can run while the database records the attempt. If those steps take 35 ms and 50 ms, their ideal overlap costs 50 ms instead of 85 ms. Wait for both to succeed before sending an order.
##Keep the differences visible
Two venues may use different tick sizes, available balances and meanings of “accepted”. Give the UI a common vocabulary and retain the original venue evidence. If a limit order for 80 shares fills 25 and rests for 55, show all three quantities.
#The design review
Ask which operations compete for the same balance, which accounts can progress independently and where a restart could cause a second submission. Then ask the owner to trace one order from each path. A single average for the whole system cannot answer those questions.`,
  ],
  [
    "mic",
    "Speak with precision",
    "Explain timeouts, partial fills and stale prices under pressure.",
    "Venue A timed out and Venue B is responding. A trader wants you to send the order again on B. What do you say, and what evidence would change your answer?",
    `A trader submits an order. The screen spins, the connection drops and the first status lookup finds nothing. A teammate asks whether to retry immediately on another venue.
#Give the answer first
>I’d hold the retry. We lost the response, so the first order could still be live. I’ll check the original request and reconcile it with the venue before asking the trader to confirm anything new.
That gives the room a decision, a reason and an owner. The trader needs an even shorter answer.
>We’re checking whether your order reached the venue. Please wait before placing another order. You can leave this screen and check its status later.
#Replace vague claims
##“The order failed.”
>The request timed out. We have no final result yet. We’ll keep the original request ID through the reconnect.
##“There’s no record, so it’s safe.”
>The first lookup came back empty. A late request could still arrive. Recovery must either find the original operation or record a final failure that prevents a delayed copy from executing.
##“The order went through.”
>The venue accepted 80 shares. We have fills for 25. The remaining 55 are still open.
##“The cancel worked.”
>We received the cancellation request. We’re checking whether any more shares filled before the venue confirmed the cancellation.
##“The feed is live.”
>Messages are arriving. The event clock has stopped advancing. We need to distinguish a pause in play from a stalled source before reopening entries.
#When someone pushes back
##“A second venue would be faster.”
>It might respond sooner. It cannot tell us what happened to the first order. If both fill, the trader owns twice the intended position.
##“Can we promise prices are never stale?”
>I can explain when we stop accepting a price and show the reading behind each trade. I can’t guarantee a live event never reaches someone else first.
#Practise the handoff
Give a 15-second update that another engineer can act on. Include the last confirmed state, the next source of evidence and when you’ll update the trader. Record it once. Cut every claim stronger than your evidence.`,
  ],
  [
    "chart",
    "Connect architecture to business",
    "Put a cost on stale prices and fan-out during a live event.",
    "A live event attracts ten times the audience. Would you spend the next sprint on a faster feed, cheaper fan-out or faster order execution? Pick a metric that would change your answer.",
    `During a busy match, the line on screen falls behind the action. A trader also reports a late confirmation. Both complaints sound like “the app is slow”. They may need different owners and different budgets.
#Start with the clock
##Before the engine
A viewer sees the lead change while the pricing engine still sees the old state. If people trade disproportionately when the old terms favour them, the delay changes the mix of trades we accept. That is adverse selection.
Compare the event timestamp with receipt time, allowing for clock error. Replay the same events through both feeds. Count the decisions that would change. A replay cannot tell you which trades people would have chosen under different prices.
##Between the engine and the screen
Fan-out is the work of getting one event to many listeners. Encode a public reading once and let connections share those bytes. Each connection still needs a network delivery. A private balance or trade result goes only to the account that owns it.
We can coalesce leaderboard changes by publishing just the latest ranking at intervals. A public activity feed can show a sample. Keep the complete trade history in the ledger so a trader can recover every outcome even if their socket falls behind.
##At the venue
Trace time to acknowledgement and time to fill separately. A limit order can wait on the book after a fast acknowledgement. Buying more broadcast capacity won’t change whether another participant trades against that order.
#Make the spending decision
Suppose a better feed costs 900 units a month, including support. If 30,000 trades a month are affected, the break-even improvement is 0.03 per affected trade. If only 3,000 are affected, it rises to 0.30. The difficult number to defend is how many trades actually benefit.
>I’d compare feed age, engine queue time and screen lag on the same burst. If the engine already has fresh data while viewers lag, I’d work on delivery first.`,
  ],
  [
    "compass",
    "Develop technical judgment",
    "Rehearse feed gaps, reconnect storms and order recovery.",
    "A live feed stops while a venue order is unresolved. Give two engineers separate responsibilities and tell each what evidence is needed to resume.",
    `Choose one incident every week. Ask an engineer to predict the failure, run a controlled replay and explain the outcome to someone outside the team. Keep the first prediction so you can see where your model was wrong.
#Week one · The clock stops
Pause the match clock while keeping messages flowing. Then repeat with the connection silent. Compare what the trader sees, whether new entries are allowed and what happens to open trades. A missing reading needs a defined resolution rule. A timer on the phone cannot decide the result.
#Week two · Everyone reconnects
A burst of viewers returns at once. Which pieces of the opening snapshot can they share? Which belong to one account? Plan for backpressure. Bound the queue for a slow consumer. If it falls too far behind, have it reconnect and fetch fresh state.
On an external order book, begin with a fresh snapshot and apply compatible updates in order. In a feed with consecutive sequence numbers, try receiving 301 and then 303. Mark the book stale and resynchronise before treating it as current. Check the venue’s sequence rules first.
#Week three · A fill arrives late
An order for 80 shares has filled 25. The trader requests cancellation. Another 10 fill before cancellation takes effect. The final record should show 35 filled and 45 cancelled. Deliver the last fill twice. Verify the position and reserved balance change only once.
#Week four · One decision, two records
Choose a live trade and reconstruct the entry, settlement reading and payout from recorded events. Where the payout is recorded on a separate ledger, trace it through confirmation. A transfer record proves that value moved. You still need the input readings and rule to explain why that amount was due.
Repeat with an external order. Reconcile the local request, venue order, individual fills and final cash movement. Decide who investigates if the two records disagree.
#Monthly review
Write down a decision you would reverse, the evidence that changed your mind and the person who owns the next rehearsal. Give them authority to pause the affected path and explicit criteria for bringing it back.`,
  ],
];
export const books = [
  [
    "The Pyramid Principle",
    "Barbara Minto",
    "Ask for a decision on batching in one sentence. Give one reason and one condition for rolling back.",
  ],
  [
    "The Staff Engineer’s Path",
    "Tanya Reilly",
    "Hand a feed-recovery rehearsal to another engineer. Write down the decisions they can make without you.",
  ],
  [
    "Good Strategy Bad Strategy",
    "Richard Rumelt",
    "Diagnose why one venue feels slower. Choose a policy and two actions before proposing another integration.",
  ],
  [
    "The Software Engineer’s Guidebook",
    "Gergely Orosz",
    "Ask a new engineer to trace a disputed trade from the original tap to the final balance.",
  ],
  [
    "Designing Data-Intensive Applications",
    "Martin Kleppmann",
    "Draw the sequence of a partial fill, a cancel and a duplicate fill. Mark the operation that makes replay safe.",
  ],
  [
    "The Engineering Executive’s Primer",
    "Will Larson",
    "Allocate one month between feed quality, order execution and fan-out. Name the project you would defer.",
  ],
  [
    "Thinking in Systems",
    "Donella Meadows",
    "Draw the feedback loop between slow deliveries, disconnects, fresh snapshots and server load.",
  ],
  [
    "Trading and Exchanges",
    "Larry Harris",
    "Explain who bears the cost of a stale price when we are the counterparty and when we route an order.",
  ],
];
export const sources = [
  [
    "Mitchell Hashimoto",
    "mitchellh.com/writing/building-large-technical-projects",
    "My Approach to Building Large Technical Projects",
  ],
  [
    "Stripe Engineering",
    "stripe.com/blog/engineering",
    "Payment infrastructure and reliability",
  ],
  [
    "Jane Street",
    "blog.janestreet.com",
    "Trading systems and technical reasoning",
  ],
  [
    "AWS Builders’ Library",
    "aws.amazon.com/builders-library/",
    "Failure modes and operating at scale",
  ],
  ["Martin Fowler", "martinfowler.com", "Architecture and design vocabulary"],
  ["Will Larson", "lethain.com", "Technical strategy and organisations"],
  [
    "The Pragmatic Engineer",
    "newsletter.pragmaticengineer.com",
    "Engineering teams and industry practice",
  ],
  [
    "Paul Graham",
    "paulgraham.com/articles.html",
    "Clear essays and founder judgment",
  ],
];
export const people = [
  "Mitchell Hashimoto|How he breaks down a large technical decision and makes the reasoning easy to follow",
  "Patrick Collison|How he qualifies a claim without losing the main point",
  "Guillermo Rauch|How he turns a technical detail into a product benefit",
  "Jensen Huang|How he builds a long-term argument from constraints",
  "Martin Kleppmann|How he teaches a difficult idea through one example",
  "Werner Vogels|How he explains who owns a production failure",
  "Will Larson|How he frames a resource allocation choice",
  "John Carmack|How he challenges an assumption with evidence",
  "Bret Taylor|How he changes depth for different audiences",
];

export const prompts = [
  "A live reading is late. Which trades should pause, and what happens to trades already open?",
  "Why batch writes if the goal is low latency? Explain what happens to a lone trade.",
  "A venue accepted an order but the position is unchanged. What should the trader see?",
  "Which updates can we coalesce during a fan-out spike, and which records must we preserve?",
  "There is enough cash across two venues but too little at the destination. What can we promise now?",
  "A cancellation and a partial fill cross in flight. How do we prove the final position?",
  "One feed is faster but costs more. Which trades belong in the break-even calculation?",
];
export const routine = [
  "Read an engineering essay|10",
  "Summarise it in three sentences|5",
  "Explain one decision’s business impact|5",
  "Record a short investor explanation|5",
  "Replay it and tighten one sentence|5",
];
export const toolsList = ["Meeting prep", "Decision memo", "My intro"];
export const memoTemplate =
  "Decision and owner\n\nContext and constraint\n\nOptions, including doing nothing\n\nRecommendation and evidence\n\nDownside we accept\n\nWhat would change my mind?\n\nReview date\n";
