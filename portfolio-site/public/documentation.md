The Right Way to Learn AI Coding in 2026
“Vibe coding is ruining a generation of developers.”
John Kim
Dec 11, 2025



That’s what everyone keeps saying. Twitter, Threads, Reddit posts, senior engineers complaining that juniors can’t code without ChatGPT holding their hand.

And honestly? They’re not wrong. I’ve interviewed candidates who built entire portfolios with AI and couldn’t explain a single line of their own code. That’s terrifying.

But here’s where it gets weird.

The engineers at Anthropic - the company that built Claude - write 90% of their code with AI. In fact, 90% of Claude Code itself was written by Claude. The AI literally built itself.

So what’s going on? Are the best engineers in the world shipping garbage? Or is there something about HOW they use AI that’s completely different from how everyone else uses it?

That’s what I figured out. And it changed everything about how I code.

My Experience With AI Coding



Let me tell you about the moment it clicked for me.

A year ago, I was skeptical about AI coding tools. I’m a Staff Engineer at Meta. I’ve been doing this for years. And every time I tried Cursor or ChatGPT for code,

it felt... off.

Like I was babysitting a junior engineer who kept making the same mistaKES. Always losing its context and forgetting what I told it.

I’m sure you experience the same.

So I’d use it for boilerplate. Generate some tests maybe. But for anything real? I’d just write it myself. It was just faster that way.

Then I tried Claude Code.

And at first, I used it the same way. “Build me this component.”

Wait for the Code to Generate,

It fails to Build

Re-prompt it

Debug the inevitable errors.

Repeat.

But then I saw a talk from Boris Cherny from Anthropic, the creator of Claude Code, on best practices with Claude Code.


And it really inspired me to give Claude Code a try and then everything changed for me.

That’s when I realized I had been doing AI coding completely wrong.

And when I deep dived into learning the proper way to use these tools, everything just clicked.

I am no longer skeptical of AI coding.

Now 90% of my coding workflow involves AI. At Meta’s scale. Massive codebases. Complex systems serving billions of users.

And I’ve never been more productive in my entire career.

But here’s the thing - I’m not only productive because AI writes my code. I’m more productive because AI is making me a better engineer.

Let me show you the difference.

Wrong Way




Here’s what most people do. And if you’re honest with yourself, you’ve probably done this too.

You’re building something. You get stuck. You paste the problem into ChatGPT. It spits out code. You copy it. It works. You move on.

You didn’t learn anything. But hey, the feature is shipped.

Then something breaks. And you’re staring at code you don’t understand, written by a model you can’t ask follow-up questions to, solving a problem you never fully grasped in the first place.

I call this “tutorial hell 2.0.”

The old tutorial hell was: watch videos, follow along, feel smart, try to build your own thing, realize you learned nothing.

The new tutorial hell is: prompt AI, copy code, feel productive, something breaks, realize you have no idea how any of it works.

Same trap. Shinier wrapper.

And look - I get it. When you’re stuck and the deadline is tomorrow, of course you’re going to copy that code. I’ve done it. Everyone has.

But if that’s your entire learning strategy? You’re not becoming an engineer. You’re becoming a very expensive copy-paste machine.

And here’s the uncomfortable truth: copy-paste machines are about to get very cheap.

Real Skill



So what separates the engineers who are thriving with AI from the ones who are arguably getting dumber from it?

It’s not talent. It’s not experience. It’s not even how much they use AI - the best engineers I know use it constantly.

The difference is what they’re trying to get out of it.

Most people use AI to get code.

The best engineers use AI to get understanding.

Think about it like this. Imagine you had a senior engineer sitting next to you. Someone with 20 years of experience who knows every pattern, every pitfall, every best practice.

Would you just say “write this for me” and walk away?

No. You’d ask questions. You’d watch how they think. You’d try to understand WHY they’re making certain decisions.

That’s how you use AI to actually learn.

The generated code is not the goal. The understanding is the goal. The code is just the artifact of that understanding.

Once I internalized this, everything changed.

How I Actually Use It




Let me walk you through what this looks like in practice.

Starting with conversation, not commands.

When I open Claude Code, I don’t immediately start building. I start thinking out loud.

“I need to add real-time notifications to this feature. What are the approaches? WebSockets? Server-sent events? Polling? What are the tradeoffs for a system at this scale?”

And then I argue. “But wouldn’t WebSockets be overkill for this use case?” “What about connection management at scale?” “How does this interact with our existing infrastructure?”

One of Anthropic’s engineers said this is exactly how they use it internally: “Instead of diving in, I’ll say ‘search around, figure out how we’d do it, report back with 2-3 options. Don’t start working yet.’”

This conversation - before a single line of code - is where the real learning happens. You’re not just getting a solution. You’re understanding the problem space.

Reading everything. Questioning everything.

When AI does generate code, I read every line. Not skim - read.

“Why useCallback here instead of useMemo?” “What does this regex actually do? Walk me through it.” “Why are you catching this specific error?”

Sometimes the AI is right and I learn something new. Sometimes the AI is wrong and I catch it before it becomes a bug. Either way, I understand what’s happening.

This sounds slow, but in the long run it’s actually faster and it’s not even close.

Because you know what’s really slow? Debugging code you don’t understand three weeks later when it breaks in production.

But here’s the thing - understanding code in the moment isn’t enough. You need to actually retain it.

Building a second brain.

After every significant coding session, I have Claude create a summary. What we built. What concepts came up. What I should review later.

I keep these docs. And periodically, I ask Claude to quiz me. “What was that pattern we used for handling race conditions?” “Why did we choose that approach for caching?”

It’s basically spaced repetition for engineering concepts. And it works. I retain more now than I ever did just writing code and moving on.

That handles what you’re building. But there’s another source of learning most people completely ignore.

Learning from everyone else’s code.

Here’s something counterintuitive: I read way more code now than I write.

At Meta, our codebase is massive. Previously, I’d rarely dig into parts I didn’t absolutely need to touch. Too much friction. Too time-consuming.

Now? I’m constantly exploring. Diving deep into architectures I was always curious about. Reading cross orgs teammates’ PRs to learn better practices. Looking for improvement opportunities in systems I never would have touched before.

The entire codebase became accessible in a way it never was. Claude pulls out the relevant source material, explains it in a digestible way, and I can rabbit hole into anything. What used to take hours of archaeology now taKES minutes.

But here’s the real value - you’re absorbing patterns from engineers way more experienced than you. You’re building taste. You’re learning what good looks like.

Wait Objection!




Now I know what some of you are thinking.

“But shouldn’t I learn the fundamentals without AI first? Isn’t this just cheating?”

Here’s my take.

You wouldn’t learn to drive by only practicing without a car, then adding the car later. The car is the tool. You learn with the tool.

AI is the new tool. And yes - the fundamentals still matter. You still need to understand data structures. You still need to grasp algorithms. You still need to know how systems fit together.

But the way you learn those fundamentals? It can absolutely involve AI. In fact, AI might be the best teacher you’ve ever had - infinitely patient, always available, and actually willing to explain things seventeen different ways until you get it.

The key is using it as a learning accelerator, not a learning replacement.

There’s a difference between asking “write me a binary search” and asking “explain how binary search works, then walk me through implementing it step by step, and quiz me on where I might make mistaKES.”

One maKES you dependent. One maKES you actually the mythical 10x engineer in the long run.

And look - I’m not saying never code manually. I still do. It’s fun. There’s nothing like solving a hard problem yourself.

And this whole “juniors are cooked because they never learned to code manually” thing? That’s old thinking. The tools changed. The way we learn has to change with it.

Fundamentals



That said, some things haven’t changed. And if you don’t get these right, no amount of AI is going to save you.

You need to stop doing tutorials. Seriously. Tutorials give you the illusion of progress while teaching you nothing. The learning happens when YOU solve the problem. When you’re stuck. When you’re frustrated. When you finally figure it out. AI can help you through that process - but you have to be the one doing the struggling.

You need to pick one stack and go deep. I see people all the time saying “I know a little React, a little Vue, a little Angular, some Python, some JavaScript.” Cool. You know a little bit of everything and a lot of nothing. That’s not a skill set. See my last video on T-shaped portfolios. So pick one. Go deep. Actually understand how it works.


Next you need to build real projects to completion. Not todo apps. Real things. And you need to finish them. The last 20% is where all the learning happens. That’s the edge cases. The deployment. The bugs that only appear in production. Anyone can start a project. AI can teach you all of this so leverage it.

And you need to show up every day. 30 minutes daily beats 4 hours once a week. Your brain needs repetition. It needs consistency. Even when you don’t feel like it. Especially when you don’t feel like it.

These fundamentals work for any skill. They worked before AI. They’ll work after whatever comes next.

But here’s the part nobody’s talking about.

Hidden Truth



We’re all going to use AI. That’s not the divide. In two years, not using AI for coding will be like not using Google for research. You can do it, but why would you?

The real divide is this: some people will use AI and get worse. And some people will use AI and get dramatically better.

Same tool. Completely different outcomes.

The difference isn’t intelligence. It’s intention.

If you use AI to avoid thinking, you’ll slowly lose the ability to think. If you use AI to enhance thinking - to explore ideas faster, to understand concepts deeper, to learn from more code than you could ever read alone - you’ll become something new.

Not a worse engineer. Not a 10x engineer whatever that is.

A different kind of engineer. One that’s never existed before.

That’s what’s actually happening right now. And you get to choose which side of that divide you’re on.

What To Do Next



So here’s what I want you to do.

Next time you open an AI coding tool, try something different. Don’t start with “build me X.” Start with “I want to build X - what should I be thinking about?”

Have the conversation first. Understand the problem space. Then build.

And when the code appears, read it. Question it. Make sure you could explain every line to someone else.

That’s the practice. That’s how you get better instead of worse.

Now - this post was the philosophy. The mindset. But I know you want to see the actual workflow.

So I’m creating an entire series on how I use Claude Code at large tech companies like Meta. My personal rules, skills, and how I run multiple agents at once - one exploring the codebase, one writing tests, one implementing, one reviewing, whatever you can think of.

You become the orchestrator. You’re not writing code. You’re directing an engineering team.

That’s the level we’re building toward.

Subscribe so you don’t miss it.

The game changed.


---

## The Vibe Coder's Guide to Success (2026)

### What is a "Vibe Coder"?
A Vibe Coder is a new breed of developer who prioritizes **intent, architecture, and orchestration** over manual syntax. They use AI as an extension of their cognitive process, moving from "writing code" to "directing engineering systems."

### How to Succeed in Software Engineering
To transition from a "copy-paste machine" to a successful engineer in the AI era, focus on these pillars:

1.  **Master the "Why," Not the "How"**: AI knows how to write a loop in 50 languages. You need to know *why* you're using a specific data structure or architectural pattern.
2.  **Be the Architect**: Your value lies in connecting systems. Focus on how the frontend talks to the backend, how data flows through your app, and how to scale.
3.  **The "Judge" Mentality**: Never accept AI code without being its harshest critic. If you can't explain why every line is there, you haven't finished the task.

### Prompt Engineering for Vibe Coders
Prompting is no longer about "magic words"—it's about **context management**.

*   **Knowledge Injection**: Don't just ask a question. Provide the relevant files, documentation, and previous context. 
*   **Chain of Thought**: Ask the AI to "think step-by-step" or "outline the plan before writing code." This forces the model to verify its logic.
*   **Role Playing**: Assign roles. "You are a Senior Security Engineer reviewing this PR." "You are a Staff Engineer at Meta optimizing for scale."
*   **Constraint Setting**: Be explicit about what *not* to do. "Avoid using external libraries for this," or "Ensure no side effects in this function."

### What to Avoid (The Red Flags)
*   **Tutorial Hell 2.0**: Prompting for a whole feature and moving on without understanding it.
*   **Context Bloat**: Feeding the AI too much irrelevant information, which leads to hallucinations.
*   **The "One-Shot" Fallacy**: Expecting the perfect result in the first prompt. Engineering is iterative; so is prompting.
*   **Ignoring Fundamentals**: If you don't understand Git, basic networking, or how the DOM works, you'll be helpless when the AI maKES a fundamental error.

### Parts You Should Always Look Into
*   **System Design**: Learn how to draw diagrams and map out infrastructure.
*   **Testing & CI/CD**: Learn how to automate the verification of your "vibes."
*   **Performance Profiling**: Learn how to use dev tools to prove your code is actually fast.
*   **Code Review**: Read PRs from top-tier open-source projects (like React, Next.js, or VS Code) to build your "taste" for good code.


---

## Recommended Learning

### Mastering AI Tools
Gain a deep understanding of advanced prompting and model capabilities with this intensive guide.

<div class="video-container">
  <iframe width="560" height="315" src="https://www.youtube.com/embed/6eBSHbLKuN0?si=p2_sO2SR23NlvOzq" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
</div>

### Engineering Careers in 2026
What does the job market look like in the age of Vibe Coding? This video explores how to stay ahead and get hired.

<div class="video-container">
  <iframe width="560" height="315" src="https://www.youtube.com/embed/rJgss-6ntis?si=iMfvt4VJqrH5iW8k" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
</div>

---


*“The goal isn’t to code faster. The goal is to build better things that actually matter.”*
