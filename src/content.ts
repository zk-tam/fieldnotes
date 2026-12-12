// The examples follow a fictional workshop booking service.
export const intro = [
  "I lead engineering for a workshop booking service. My team helps people find a place and makes sure the last seat goes to just one customer.",
  "We used to lose customers between choosing a workshop and paying for it. I asked the team to pause a calendar redesign and fix checkout first. We tested short seat holds at one venue, then checked whether more customers finished booking and how often a held seat went unused.",
];

export const chapters = [
  [
    "layers",
    "From engineer to CTO",
    "Explain the same decision at five different levels.",
    "Two people try to book the last seat. Explain your solution to a new engineer, then to the venue owner.",
    `Imagine a workshop with one seat left. Two customers select it at the same time. One pays, then receives a cancellation email. You need to explain why this happened and what you want to change.
#Five ways to explain one system
##Engineer · What happens?
>We check availability and reserve a seat in a single database operation. If the seat is gone, we offer the waiting list before asking for payment.
##Senior engineer · What could fail?
>The customer might close the tab, or a payment confirmation could arrive late. A hold expires after five minutes. We need a policy for payments that arrive after expiry.
##Architect · Where does responsibility sit?
>The booking service owns capacity. Search can show approximate availability. Only a confirmed hold lets checkout proceed.
##CTO · What is worth paying for?
>I’d delay the calendar redesign for a week. Every cancellation costs support time and risks losing a venue. We can check whether the change works by counting capacity-related refunds per thousand bookings.
##Founder · What does it make possible?
>A venue can put its most popular classes online without asking someone to reconcile a spreadsheet on launch day.
#Your introduction
>My team helps [customer] achieve [outcome]. I own [decision]. Recently we gave up [alternative] to improve [measure]. Here’s what happened.
For an investor, give one decision that affected the business. For an engineering hire, describe a hard problem they could own. Time both introductions and cut any sentence that serves neither audience.
#A useful delegation test
If every oversold event needs you personally, ask another engineer to lead a rehearsal. Give them the authority to pause bookings, define when to escalate and ask them to explain how they will know it is safe to reopen.`,
  ],
  [
    "message",
    "Structure your thinking",
    "Lead with the answer and make your reasoning easy to follow.",
    "Pitch a change to checkout in 30 seconds. Then defend it in 90.",
    `Before you speak, finish this sentence privately. “By the end of this conversation, I need them to decide ___.” Choose a structure based on what the room needs.
#When you need approval
Use the Pyramid Principle. Give your recommendation first, group the reasons, then offer evidence for the disputed point.
>I’d pilot a five-minute seat hold at one venue. It gives customers time to pay and saves staff from unwinding duplicate bookings. My biggest concern is empty seats when people abandon checkout.
Stop there. If the question is cost, discuss staff time and lost bookings. Save the system diagram for a question about implementation.
#When the room needs to understand a choice
##Context
>Our busiest classes sell out before some customers finish paying.
##Constraint
>A long hold can make a class look sold out while seats are still available.
##Decision
>Try five minutes for two class launches. Keep similar classes on the current flow for comparison.
##Trade-off
>Some customers need more time. We’ll show the deadline, warn before expiry and offer a waiting list.
#When the problem is unclear
Separate the steps. Where did the customer see a seat, when was it reserved, and when did payment finish? Trace a failed booking before picking a fix.
#Close the conversation
Ask for a decision, name the owner and set a review point. “Can we approve the pilot today? I’ll bring completion rates, expired holds and refund counts to Friday’s review.”`,
  ],
  [
    "scale",
    "Make better engineering decisions",
    "Weigh risk, cost and the freedom to change course.",
    "Would you build or buy calendar sync? Name one condition that would reverse your recommendation.",
    `Write down two credible options and the cost of doing nothing. State the strongest case for the option you dislike before making a recommendation.
#Six questions for a design review
##Performance
Where does the time go? Separate the wait for a background job from the time spent calling a calendar provider. Check the slowest requests as well as the median.
##Reliability
If a calendar provider stops responding, can customers still book? Who can see which invitations have yet to arrive?
##Economics
Include on-call time, maintenance and the work you would postpone. Compare the recurring cost with the value at your actual volume.
##Maintainability
Who can debug this during an incident? A design only its author understands carries a staffing cost.
##Security
Which calendar permissions does the feature need? Can it create an invitation without reading a customer’s other events?
##Optionality
Can you switch suppliers without duplicating thousands of invitations? Test what happens to existing events before signing a contract.
#Worked example · Calendar sync
>I’d buy the calendar connectors and keep our own record of bookings. The supplier maintains compatibility across providers. We still decide when to cancel a class, retry an invitation or contact a customer.
The strongest objection is dependency on one vendor. Run a small export and restore exercise. If the vendor cannot preserve event identifiers, price the migration work before approval.
#Record the decision
Capture the date, owner, options, evidence, accepted downside and the signal that would reopen the decision. Revisit it when the signal changes.`,
  ],
  [
    "mic",
    "Speak with precision",
    "Use plain language, handle pushback and express uncertainty.",
    "Answer “Can you guarantee we’ll never oversell a class?” Give a direct answer and one concrete next step.",
    `A useful answer separates what you observed, what you infer and what you’ll do next. Pause for a beat before answering. Give one complete thought, then let the other person respond.
#Replace vague claims
##“This won’t scale.”
>At peak load the queue grows faster than we can drain it. I’d measure the age of the oldest invitation before adding workers.
##“This is overengineered.”
>We’re adding a second datastore for a workload we haven’t measured yet. What would tell us we need it?
##“This could break everything.”
>A failed import could cancel every class at the venue. Can we preview the proposed changes on one class first?
##“We’ll get locked in.”
>Switching suppliers could force every attendee to accept a new invitation. I’d test a migration with a recurring event.
##“We can fix it later.”
>Changing the format is easy while we have one integration. Revisit it before we add a second.
##“It takes too long.”
>Building this internally would push back the launch. What advantage would justify that delay?
#Under pressure
##When you don’t know
>I don’t know yet. We counted failed payments, but we haven’t separated expired holds from bank declines. I’ll bring that breakdown on Friday.
##When you disagree
>I agree that longer holds give buyers more time. My concern is how many seats stay empty. Can we measure both outcomes during the pilot?
##When it depends
>Two things change my recommendation. How many customers need longer to pay, and can the waiting list fill a released seat?
#Listen to your delivery
Replay thirty seconds. Cut a filler word, a repeated point and any claim stronger than the evidence. Say it again slightly slower. End when the question is answered.`,
  ],
  [
    "chart",
    "Connect architecture to business",
    "Explain how reliability, delays and ownership affect margins.",
    "A reminder service costs $480 a month. How would you decide whether to renew it?",
    `Start with a mechanism. Connect a technical change to a user outcome, then to a measurable business effect. Identify what could disprove the connection.
#Why timing matters
A reminder sent the evening before a workshop gives someone time to cancel. If the waiting list fills the seat, the venue serves another customer. A message delivered after the class starts has little value even if the delivery dashboard is green.
>I’d renew if the extra contribution from filled seats covers the service and the time we spend operating it. First I’d check whether the customers who got messages would have attended anyway.
#Illustrative break-even
Suppose the service costs $480 per month and a recovered seat contributes $12 after variable costs. Divide 480 by 12. You need 40 extra filled seats each month just to cover the fee.
With 2,000 eligible bookings that means a two percentage point improvement. If only 500 bookings qualify, you need eight points. At $120 in monthly support time, the target rises to 50 seats.
#What to measure
-Randomly assign comparable classes to the current process or the new reminder. Keep a record of which group each class entered.
-Compare actual attendance per available seat. Count refunds, unsubscribes and support requests alongside attendance.
-Check whether a recovered booking simply displaced another sale. Count the additional contribution once.
#What to own
Ask where learning changes your product. A specialist can deliver messages. Your team can test when to send them and how to make it easy for someone else to take an empty seat.`,
  ],
  [
    "compass",
    "Develop technical judgment",
    "Build a learning plan around the decisions you own.",
    "Which decision still depends on you personally? Give another engineer an outcome and clear escalation criteria.",
    `Use one real decision as your syllabus. Each week choose a question below, produce a short answer and ask someone to challenge it.
#What to study next
##Incentives
Trace what happens to a scarce seat as it moves from open to held, confirmed or released. Who benefits from a long hold? Who bears the cost if it expires?
##Engineering economics
Study marginal cost, opportunity cost and full ownership cost. Compare the next month of vendor fees with a month of engineering time and the feature it displaces.
##Distributed systems
Study consistency, ordering, fault tolerance and backpressure. Sketch what happens when a cancellation arrives before a delayed confirmation.
##Risk management
Study operational risk and correlated failures. Check whether two supposedly independent delivery services share an upstream dependency.
##Strategy
Study defensibility and switching costs. What could a booking service learn from a year of waiting-list data? Design an experiment to see whether that knowledge improves attendance.
##Decision science
Study expected value, asymmetric downside and second-order effects. Ask what behaviour a stricter cancellation policy might encourage.
##Engineering leadership
Study delegation, resource allocation and team design. Give a teammate ownership of an outcome, the constraints and the authority to decide within them.
#Monthly review
Choose one decision that aged poorly. What did you believe at the time? Which signal did you miss? Change one team habit so the signal is visible earlier.`,
  ],
];
export const books = [
  [
    "The Pyramid Principle",
    "Barbara Minto",
    "Rewrite your latest proposal so the first sentence answers the question.",
  ],
  [
    "The Staff Engineer’s Path",
    "Tanya Reilly",
    "Identify a recurring problem you can help someone else own.",
  ],
  [
    "Good Strategy Bad Strategy",
    "Richard Rumelt",
    "Write a diagnosis, a guiding policy and two actions for reducing empty seats.",
  ],
  [
    "The Software Engineer’s Guidebook",
    "Gergely Orosz",
    "Define what a new engineer should deliver independently after a month.",
  ],
  [
    "Designing Data-Intensive Applications",
    "Martin Kleppmann",
    "Map the order of a booking, a cancellation and a delayed confirmation.",
  ],
  [
    "The Engineering Executive’s Primer",
    "Will Larson",
    "Write down where the next month of engineering time should go.",
  ],
  [
    "Thinking in Systems",
    "Donella Meadows",
    "Draw the feedback loop between booking failures, retries and load.",
  ],
  [
    "Trading and Exchanges",
    "Larry Harris",
    "Compare how a waiting list and an auction allocate scarce capacity.",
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
  "Which part of checkout would you insist on owning? Explain why.",
  "A payment arrives after a seat hold expires. What should the customer see?",
  "How would you show that faster checkout pays for itself?",
  "One venue wants a custom workflow. When would you say yes?",
  "What could a competitor copy in a week? What would take a year?",
  "Which infrastructure should we buy, and when would you reconsider?",
  "A popular class attracts 100 times the usual traffic. What breaks first?",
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
