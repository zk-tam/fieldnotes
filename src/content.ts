// Anonymised design exercises. All figures and traces are illustrative.
export const intro = [
  "I build trading systems. For short live markets we set the price, take the other side and decide the outcome from the event feed. For external markets we move funds and route orders across venues. I lead the engineering behind both.",
  "We started with a question a viewer could answer while watching a match. Will this team gain ground in the next 30 seconds? To offer that trade we need a dependable clock, a price we can stand behind and a record of why we paid one side. The same team also connects external venues. There the venue controls execution, so we have to be precise about the difference between moving funds, placing an order and getting a fill.",
];

export const chapters = [
  [
    "layers",
    "From engineer to CTO",
    "Build an instant market from scratch and defend the first disputed payout.",
    "You have one engineer on the feed, one on the engine and one on the app. Walk them through the first end-to-end demo. What result would make you stop the rollout?",
    `We already know how to send orders to a venue. Now we want a viewer watching a live match to take a position on the next 30 seconds. There is no external order book for that question. Who gives the first customer a price? Who owes the payout? What happens if the match freezes with two seconds left?
#Start with a trade you can settle by hand
Team A’s total in-game wealth is 9,880. Team B’s is 10,000. The line is A minus B, so it starts at −120. A viewer thinks A will gain ground and picks Up. At the end of the interval the difference is −80. A is still losing the match. The viewer wins the trade.
That example settles a design argument before anyone builds a chart. Up means a rise in a signed difference. Fix the identity of both teams for the match. A display that reorders the teams whenever the lead changes can quietly reverse the meaning of an open position.
>For the first version, offer one duration on one kind of match with practice credits. Our engine quotes both sides and takes the other side of every accepted trade, within a fixed exposure limit.
A matching engine would let customers supply the opposing positions. For a new question every few seconds, how often would two people want opposite sides on the same terms at the same instant? Taking the other side lets us test demand with one viewer. It also makes a bad price our problem.
#Build a replay before a live screen
Record a complete match. Keep the source’s match ID, team order, match clock, state and raw values, together with the time each observation reached us. Play it back in arrival order. A sorted file can quietly repair the late messages you need to test.
Write the settlement rule as a function of those observations. In this exercise the trade starts at match time 08:00. The first valid reading at or after 08:30 counts, provided it arrives within the allowed gap in match time. An unchanged line returns the stake. A pause stops the match clock. If the event ends early or the gap is too large, refund under the rule agreed at entry.
There are two clocks. Match time decides when a trade is due. Elapsed time since a trustworthy update tells us whether we should keep offering prices. The feed can go silent during a pause. Define a separate real-time limit for how long to keep an unresolved trade open.
#Decide how to quote the first price
For the first simulation, pay 1.90 times the stake on either winning side, including the stake. Ignore ties for this calculation. If Up wins half the time, 100 one-credit Up trades would return 95 credits on average. If Up wins 60% of the time, the same offer would return 114. A small error repeated across customers who all see the same event matters more than a fast quote calculation.
Before fitting a complicated model, group historical observations by match phase and recent movement. For each group ask how often the line rose over the next 30 seconds among decisive outcomes. Hold out entire matches for evaluation. Adjacent 30-second windows overlap so heavily that randomly splitting individual seconds can put almost the same play in training and testing.
At 60%, a gross multiplier near 1.58 would return about 0.95 credits per credit staked on average under those assumptions. Record the model version and quoted terms. Test separately on the moments people actually choose to enter. Keep using practice credits while you learn how those moments differ from the historical sample.
#Draw the first system
##Feed → ordered engine
Normalise the observations. Put price updates, entry requests and expiry decisions through one ordered owner for the pilot. When a feed update races a tap, the recorded order determines which quote was current. A request names the quote the customer saw. If that quote is no longer valid, offer a new one and ask again.
##Engine → trade record and ledger
Look up the request ID before applying a new trade. Check the match is open, the observation is fresh, the balance covers the stake and the remaining exposure covers a win. Ten credits at 1.90 can cost us nine net. If 100 people take the same side, one play can cost 900. Cap the combined liability even when each customer is comfortably within their limit.
Commit the accepted trade, original observation, expiry, quoted payout and stake debit together. A connection loss after commit must allow the same request to find the same trade. Tell the customer it is open only once that record is durable.
##Settlement → history and live view
When a reading makes trades due, record the deciding observation, result and credit in one transaction per group. Allow only one final result per trade. The live view can miss a message and reload history. It has no authority to award a second payout.
#Run the first acceptance test
Start with 100 practice credits. Use the replay below to predict the final balance, then change one fact. Can you explain the result using only the saved terms and observations?
#What I would ask for in the first demo
The feed owner replays a match that paused, ended early or lost a reading. The engine owner stops the process after a debit and again after a payout, before either response reaches the app. The app owner reconnects with the original request. We should see one trade, one debit and the correct final balance each time.
Run the live feed in parallel with the replay before inviting viewers. Compare every decision using exactly what the engine knew at the time. Report how often we could offer a price, how often we returned stakes and whether the failures clustered around the action. If we can only quote during quiet play, the product question is still open.
#When the next market looks like a simple extension
For a race, try “Will the car behind close the gap?” At entry the gap is 1.20 seconds. At expiry, subtracting the two gaps to the leader gives 0.95 seconds. Adding the intervals between the cars gives 1.35. One calculation pays the customer and the other does not.
A pit stop changed the leader. The two rows still use different reference cars. Both messages are fresh. A later clean reading could include a pass that happened after expiry. Decide how to validate the reference at the original second and what to do if that evidence never arrives.
This is the boundary I would draw as CTO. Reuse the account, ledger and delivery paths. Make each new market earn its own definition of a valid reading and an outcome. Ask for the contradictory replay before agreeing to a launch date.`,
  ],
  [
    "message",
    "Structure your thinking",
    "Make the case for batching when the team wants lower latency.",
    "Explain why a quiet trade should go straight through and a burst should share a commit. Give one trace that would make you investigate something else.",
    `The first version works with a few testers. Put everyone on the same match and confirmations slow down together. A teammate suggests adding workers. Another wants to collect requests for five milliseconds. You’re asked to review the change before either person starts coding.
#Read the trace as a customer would
A database commit takes 8 ms in this simplified trace. At time zero the engine starts writing one trade. Another 12 requests arrive 2 ms later. A new market observation arrives at 4 ms. The engine processes commands in order. Assume for now that the cost of checking the requests is small.
At 8 ms the first write completes. With one commit per request the last of the 12 finishes at 104 ms. The observation that arrived at 4 ms has waited 100 ms before we even start processing it. Now a customer looking at the old price taps again.
#Give the recommendation in one breath
>Keep one owner for trade decisions. Whenever a write completes, take the consecutive entries already waiting and commit them together. Send a lone entry immediately. We’ll know it helped if both the last customer and the next price update spend less time waiting.
If the 12 entries take 10 ms to commit together, the last confirmation is ready at 18 ms. The observation waits 14 ms. The 86 ms difference comes from sharing work that was already queued. Adding a five-millisecond timer would also charge people trading alone.
#Explain why the obvious alternative is attractive
Independent workers would help if expensive calculations on unrelated markets were blocking one another. They would also let the same customer or market appear in two simultaneous checks. The database would have to enforce the shared limits under contention. Measure how much work is actually independent before you pay for that coordination.
Suppose the match can absorb nine more credits of loss. Two requests each need six. Check them in order against a working balance that includes earlier decisions in this group. Accept the first and decline the second. If the commit fails, discard the proposed changes. If the commit outcome is unknown, recover it by request ID before acknowledging or reapplying anything.
#Move one message in the trace
Put the new observation between requests four and five. Now a single write for all 12 can change which terms the last eight receive. End the first group at the observation, apply the update and check the remaining requests against the terms each person actually approved.
The same issue comes up when one reading settles a crowd of trades. A balance released by settlement may fund the next entry. Write down which action goes first before you split the work across queues.
#What I’d put in the review
Replay the same quiet minute, entry burst and mass expiry against both versions. Compare each accepted quote, refusal, payout and ending balance. Keep arrival times fixed and model elapsed time separately so you can explain when a freshness check legitimately changes an outcome.
Measure queue wait, commit time and observation age separately. Count rejected requests alongside latency. A system can appear fast by refusing work. If the oldest command is still a settlement write when entry batches are small, tune that path next.
For your next proposal, give the room the recommendation, the trace that supports it and the observation that would send you in another direction. Save the design details for the first serious objection.`,
  ],
  [
    "scale",
    "Make better engineering decisions",
    "Move the database without slowing down order submission across venues.",
    "One proposal keeps a single database. Another puts a writer at each venue. Defend a migration sequence and the condition that would stop it.",
    `You want the main database closer to the services that use it all day. The order executors still need to run near their respective venues. Account pages may get faster while submitting an order gets slower. Before moving anything, the team asks you to review the path from a tap to a venue acknowledgement.
#Start with a prediction that can be wrong
For an already funded order, the product team wants the venue acknowledgement recorded within 600 ms for 95% of submissions. This clock starts at our gateway. It stops when we can recover the venue response after a restart. A resting limit order may take much longer to fill.
Take one representative trace. Nine serial database round trips at 20 ms cost 180 ms. Signing, venue work and other processing take another 190 ms. After the move, a trip from A would take 45 ms. From B it would take 115 ms.
-A would take about 595 ms on that trace. There is almost no margin.
-B would take about 1,225 ms. Even cutting the venue’s own processing time to zero cannot recover the missing budget.
-Three trips from B would bring the estimate to 535 ms. The remaining 65 ms has to cover variation, queueing and extra work.
These are estimates for a single trace. You cannot derive the 95th percentile by adding a set of separate percentiles. Time complete requests at each venue, including timeouts. A fast venue with most of the volume can hide a regression on the other.
#Decide which waits buy you something
##Before we can act
Claim the command and read the account under the same ownership check. A retried command must find its prior result. If the account has moved to a different owner, an old executor must lose the right to proceed.
##Before we can cause an external effect
Reserve the funds and record the pending attempt together. Overlap an independent, read-only venue check with that commit. If the check fails first, the reservation may still succeed. Wait for its outcome and close the attempt deliberately. Sending early creates an order for which we may have no durable recovery record.
##After the venue responds
Save the response and the resulting hold changes together. If the process dies just after the venue accepts, the next worker finds an uncertain attempt. It must reconcile before it can send another order. Releasing a worker lock does not release the customer’s obligation on a resting order.
#Give the second design a fair hearing
Local writers make sense when accounts have independent balances and an outage in one region must leave the other trading. But suppose a customer can spend the same 100 from either venue. During a partition both regions could independently approve 80. Separate writers require preallocated spending limits or a single authority for that money. Splitting funds strands buying power when demand moves.
#How I would stage the move
First reduce the serial waits in the current region. Inject the longer link delays in a replay and kill the executor on both sides of the venue call. Then move a small set of independent accounts with one writer per account. Never replay a real order into a second live venue to measure it.
>I’d keep the old capacity while we test whether three trips are enough. I’ll release the old region only after each venue meets the target under peak load and we can recover every interrupted attempt. If B still misses, we’ll price local ownership for B against the cost of keeping the current layout.
Bring the migration review a failed trace as well as a fast one. Ask which state would survive a rollback. Moving traffic back to the old writer while it has a stale view of pending orders is a second migration.`,
  ],
  [
    "mic",
    "Speak with precision",
    "The buy button timed out. Can the customer try again on another venue?",
    "A partner engineer says they already use an idempotency key and a status lookup. Walk them through the one race their proposed retry flow still allows.",
    `A customer sent a limit order, lost the connection and reopened the ticket with a different quantity. The portfolio is unchanged. The first status lookup returns “not found”. The frontend engineer asks whether the app can enable Buy again. You need one answer for the customer and a much more precise one for the engineer.
#Say the useful part first
>We’re still checking your first order. It may have reached the venue. We’ve kept your changes as a draft and won’t place another order without your confirmation.
That sentence commits the team to preserving the draft and the original request separately. If a page refresh loses the original request ID, the product cannot keep that promise. Put the ID in durable storage before sending anything. Scope it to the account. Changing the ticket or opening a second tab must not silently replace it.
#Reproduce the bug in three steps
Hold the original request in transit before the service records it. Let the status lookup pass it and read an empty result. Now release the request just after the customer confirms the edited ticket.
The service sees two valid requests with different IDs. It can process each exactly once and still give the customer twice the intended exposure. A faster lookup might actually make this sequence easier to reproduce.
#Which answer can we prove?
##The service has never claimed the request
If every route to execution must claim the same unique account and request ID, recovery can attempt to record a final refusal under that ID. The database decides the race. If recovery wins, the delayed submission finds the refusal and cannot trade. If submission wins, recovery returns the existing command. An empty read on its own gives neither guarantee.
>We’ve confirmed that your first order can no longer be placed. Review the updated quantity and price before you confirm.
Use that wording only after the refusal is durable. Keep the refusal so an old request cannot become executable later.
##The service recorded a send attempt
The venue may have accepted the order even if its response disappeared. Keep the hold and reconcile the original attempt against venue orders and fills. Replacing it on another venue would create a separate obligation. A timeout can end the spinner while the investigation continues.
##The venue acknowledged a resting order
An 80-share order has 25 confirmed fills. The customer asks to cancel. Another 10 fill before the cancellation takes effect. A late copy of that fill arrives after reconnect. Reconcile the fills by their venue identities and verify the final unfilled quantity.
>35 shares filled. The venue cancelled the remaining 45. The final 10 filled before cancellation took effect.
#Practise the disagreement
A partner says, “Our customer has waited long enough.” Agree on what the waiting limit controls. The interface can stop polling, show the last known state and let the customer leave. The execution service needs evidence before it can release funds or allow an automatic replacement.
Take your own order status labels into the next review. For each one, ask what action a customer would reasonably take after reading it. Then point to the record that makes that action safe.`,
  ],
  [
    "chart",
    "Connect architecture to business",
    "Design fan-out for a live market when thousands of viewers reconnect.",
    "The team wants more servers before inviting more viewers. Explain what one extra server would fix, what it would leave unchanged and how you would test that distinction.",
    `The instant market now has a live chart, recent activity, personal results and a leaderboard. During testing you restart the web service. Viewers reconnect together. A customer sees the chart moving again while their last trade still says “open”. The ledger already shows a payout.
#Follow one result all the way to the phone
Record when the deciding observation arrived, when the ledger committed, when the result entered the customer’s queue and when the app displayed it. If the first two are close together and the last two are far apart, tuning the pricing model or buying a faster feed will barely change what the customer experiences.
Reproduce this with the same recorded match and trade requests. First run with no spectators. Add steady viewers, then have them reconnect together. If commit time grows with viewers, look for work the engine is doing for each connection. If commit time stays flat, follow the result through the delivery path.
#Design the fan-out around what each viewer needs
##The chart
A public reading is the same for everyone. Encode it once, compress it once for each supported format and share the bytes. Each connection still has to carry them. On a slow device, recover the chart from a fresh snapshot when the backlog becomes too old to display.
##The leaderboard
Most people see the same leaders. Someone in 83rd place also wants their own row. Calculate the ranking once, keep the common rows together and add the correct personal row for each viewer. Compare the result with a simple implementation that builds the whole board for one person. Test someone in the top group, someone below it and someone who never entered.
##The activity feed and the customer’s own trade
A busy public feed can show a sample of recent activity. That sampling decision must never determine whether a customer receives their own result. Deliver it privately. If a slow connection fills its queue, disconnect it and recover from durable history. A missed notification should cost a refresh, never a missing credit.
#Why a restart can be worse than a full audience
Suppose 5,000 connections ask the engine for a snapshot just after a restart. Moving the sockets to more servers can deliver those requests to the same engine faster. Share one recent public snapshot across the reconnecting group. Invalidate it when a market disappears. Read personal balances separately.
There is a race between reading the snapshot and subscribing to new messages. Subscribe first, buffer changes, then apply those newer than the snapshot’s sequence. If the buffer overflows or there is a gap, start again. Check that duplicates cannot undo a newer result. Spread out retries so the recovery path does not keep recreating the surge.
#Put a number on the decision
At 5,000 viewers and 40 ranking changes per second, there are 200,000 deliveries each second. If the shared board is 2 KB on the wire, that’s roughly 400 MB per second before overhead. Sharing the encoding saves CPU. Showing only the latest ranking every 100 ms also cuts the traffic to roughly 100 MB per second.
Those are sizing estimates for the common board. Measure compressed message sizes and the cost of the personal rows. If the board was already updating only a few times a second, the saving largely disappears. If the chart dominates traffic, changing the board may barely move the bill.
#What I would tell the team
>Keep prices and private results current. Let the ranking catch up on a short interval. Before paying for more capacity, show me the time from payout to display during a reconnect, the number of stale sessions and the cost per thousand viewer-minutes.
That lets you compare two releases at different audience sizes. A drop in server CPU is useful if it buys more viewers on the same hardware or protects the time it takes a customer to see a result. If neither changes, ask what problem the next optimisation would solve.`,
  ],
  [
    "compass",
    "Develop technical judgment",
    "Build a single order ticket across venues that hold separate balances.",
    "A transfer arrived after the order deadline. Explain where the customer’s money is, what the system may still do and which evidence you need before enabling this flow for more people.",
    `Today a customer can see a combined cash balance, but a buy can fail because the selected venue holds too little of it. You want one confirmation that moves the shortfall and places a limit order. The product question sounds simple. What exactly has the customer given us permission to do if the market moves while their funds are in transit?
#Write the receipt first
A customer has 80 credits on A and 20 on B. They want 100 shares on B with a maximum price of 0.60. Ignore fees for this first trace. The maximum order cost is 60. We need 40 more on B.
>Move up to 40 credits from A to B. Place a limit order for 100 shares at 0.60 or better if funding completes within the agreed placement window. If we miss that window, the transferred funds stay on B. Once placed, the order can remain open until filled or cancelled.
The placement deadline and the lifetime of a resting order are different promises. A limit buy can rest below the current ask. A price move alone does not authorise us to raise the limit, shrink the quantity or turn the instruction into a market order.
#Build one path through both venues
##Review
Check the destination’s price increments, size rules, available cash and fees. Quote the amount that must arrive and the most the customer will spend at the source. If fees mean sending 40 only delivers 39.80, the review must change before the customer confirms.
##Move funds
Reserve the amount at A under one durable intent. Keep a record of the movement that survives a restart. While 40 is in transit the customer has 40 available at A, 20 at B and 40 moving. Adding a pending credit at B to a stale 80 at A would invent spendable cash.
##Place the order
Verify destination credit, market status, deadline and the original limits again. Record the attempt before sending. On acceptance, hand the temporary reservation to the ordinary open-order accounting. A resting order can finish the funding workflow while the position is still zero.
#Test the case where the customer got halfway
Restart the worker after A has debited the account and before B reports the credit. Reopen the app on another device. Make B credit the funds after the placement deadline. The final balances should be 40 on A and 60 on B. No order should exist. A repeat confirmation with the old ID must recover that result.
>We moved 40 credits to B. They arrived after the placement deadline, so no order was sent. You have 60 available on B. Review the current terms to place a new order.
Now crash just after B accepts a live order. The same balances may appear briefly in a stale portfolio, but the 60 on B could already be committed. This time a deadline check cannot prove there is no order. Follow the recorded attempt through venue reconciliation.
#How to decide whether to roll it out
Two successful demos in opposite directions demonstrate reachability. They tell you very little about the slowest customers. Time review, confirmation, transfer, venue response and rendered result separately. Keep orders that already had funds, orders that moved funds and deliberate restart tests in separate groups.
Run a small pilot with explicit confirmation. Count how often cash moves without an order, how long it stays unavailable and how often someone has to intervene manually. Compare those costs with the manual transfers and abandoned orders this feature was supposed to remove.
If placement deadlines are missed frequently, offer a separate “Move funds” step for that route. If you disable new automatic transfers, keep the recovery workers running for accepted ones. Being able to stop starting work while finishing old work is part of the design.
#The review question to keep
Ask the team to show a successful order, a completed transfer with no order and an order whose result is unknown. Ask a support teammate to explain the available balance in each. You will learn more from the second and third screens than from another successful demo.`,
  ],
];
export const books = [
  [
    "The Pyramid Principle",
    "Barbara Minto",
    "Pitch the batching change in a single sentence. Then use the delayed observation to explain your reasoning.",
  ],
  [
    "The Staff Engineer’s Path",
    "Tanya Reilly",
    "Hand a feed-recovery rehearsal to another engineer. Write down the decisions they can make without you.",
  ],
  [
    "Good Strategy Bad Strategy",
    "Richard Rumelt",
    "Decide which part of the instant market you need to prove before adding a second sport. Name a feature you would defer.",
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
    "Split the first instant market demo between three engineers. Name the decision you would keep and the decisions they own.",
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
  "Build the first 30-second Up or Down market. Who takes the other side and how do we know what to pay?",
  "A burst slows both confirmations and market updates. Explain how to batch the writes without making a lone trade wait.",
  "A database move helps account reads and slows venue orders. What would you measure before agreeing to move?",
  "A customer edits a timed-out order. The lookup is empty. When is it safe to submit the new quantity?",
  "A reconnect makes the chart recover before the customer sees a payout. Which work should be shared across viewers?",
  "The cash reached the other venue after the placement deadline. Explain the balance and the next step to the customer.",
  "Two fresh race timings imply opposite payouts. Which parts of the original market engine can you reuse?",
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
