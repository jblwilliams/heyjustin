---
slug: death-of-software-engineering
title: Death of software engineering. Long live the software engineer.
date: 2026-07-29
preview: There has never been a better time to think like a software engineer.
---

No profession has changed more than how software engineering has in the last ~18 months. This used to be [nerve wracking for me](https://substack.com/home/post/p-184344716) but I reframed my position earlier this year. Much ink has been spilled about how software engineers are now obsolete. I not only disagree with that vehemently but one of the radical things that clicked for me was that software engineers can do any job now. The world (*read: white collar work*) is literally mostly just software.

[Will keep saying this, but software jobs aren’t going away. Agents are the single biggest form of leverage for anyone technical in history. Probably has never been a better time to be technical in terms of being able to accomplish something solo, in a team, or company.](https://x.com/levie/status/2049333853777764495)

[I found the escape route for software engineers. Stop being just a software engineer. Use your engineering skills in every other industry – you'll dominate everyone else.](https://x.com/quxiaoyin/status/2044461267058880568)

Admittedly, I didn’t know about the late 90s English craze in China but it fits this post well so lets assume that’s true for all intents and purposes.

I recently gave a talk titled “[Building an AI-Native Company](https://heyjustin.dev/talks/building-an-ai-native-company)” and through the development of the talk, it crystallized that the principles that come naturally to me as an engineer are applicable to anyone as we look to shift the mindset and adapt to working with AI and agents. The ability to decompose a problem and identify the common set of primitives that make up the whole are two core engineering concepts that translate to every domain now. When originally giving this talk, there wasn’t a new buzzword yet in the industry but my Twitter feed always comes through and now we’re starting to gravitate towards “Systems Thinking”.

[My biggest takeaways from @netflix's Chief Product and Technology Officer Elizabeth Stone: 1. Elizabeth believes that “systems thinking” is becoming the most important skill in the AI era.](https://x.com/lennysan/status/2079276650307723431)

Before basking in the glory of the skillsets of software engineers, I want to talk about engineering interviews for a moment. Let me be clear, engineering interviews have always sucked! However, the system architecture interview is a type of interview where I’ve always felt it gave the best insight into how someone thinks about problems and engages with an assortment of technical topics. If you’re not familiar with what this looks like, [Hello Interview](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery) is a great resource to see examples of the types of problems a candidate might face. They give a really good framework for how to approach these types of problems which fundamentally decomposes to the following:

- **Functional Goals** - what are the core features?
- **Non-functional Goals** - what qualities of the system are important to the user, e.g., can it respond slowly? is security an imperative?
- **Core Entities** - what are the main actors in this system?
- **API or System Interface** - how can this be interacted with?
- **High Level Design** - what is the simplest way to achieve this goal?
- **Deep Dives** - how can I go deeper to optimize more use cases or complexity?

The goal of any engineer is not to memorize these steps but to walk away with a general-purpose thinking loop to form the right outcome. This is the exact same mindset required to building anything in AI today! Let’s walk through some examples.

As a technical founder it’s easy for me to build strong engineering solutions but I came to that pesky moment where I needed my first brand and product design assets. Design is one of those eye sores where there are clear AI smells and is a clear example of something you shouldn’t just one shot if you want to make an impression on someone. As a user, I want to see you’ve put thought and care with the customer in mind.

I've partnered with enough designers to develop respect for the craft and see different variations of the design process, even if I'd never run it myself. I came across an episode of [How I AI](https://www.youtube.com/watch?v=2RD3FP5iWJY&t=26s) where Jamey Gannon walked through building consistent brand assets with Midjourney. Its an excellent deep dive on creating mood boards, style references, and iteratively refining. The video gave me the shape of the process and it still took a quite a few passes to get something I didn’t cringe at.

I didn’t start with what it should look like, mostly because I had no idea. The first question in design isn’t necessarily what it should look like but what it has to do for the user. What emotions does the brand evoke when it stands alone? What does the brand absolutely avoid? These are the core **functional and non-functional requirements.** Next, we have to decide what a brand is actually made of: color, type, photography, voice, motion. These are the **entities** in our system that persist and that everything downstream points at. The **interface** is the set of guidelines packaged tightly enough that someone else, or an agent, can generate something new and correct. I grouped the exploration into clusters via the mood boarding exercise (emotional register, energy, palette, texture) which were pure scaffolding, and scaffolding comes down. What made them useful was that every image had to name which entity it informed to visualize how the **design** would come together. As I started to cull and curate my imagery, I gained a **deeper** understanding of the overall direction I wanted to land in.

So that’s design but what about somewhere where getting it wrong actually hurts someone? An area I had been focusing on recently was consistency in processing medical lab records. The core entities are lab analytes, reference intervals and comments from the technician. However, this data shows up in radically different ways depending on the lab company and what is actually being tested. While parsing these values is our functional requirement, the stakes are a lot higher for the parsing to be accurate because if we make a mistake the doctor could put the patient down the wrong path. This is our non-functional requirement (*are you seeing the connective tissue yet?).* I tried many different parsers, some agentic and some not, but ultimately the design leads to a routing decision per bucket. For things that are deterministically verifiable, we can use code that doesn’t change to parse it. For those that aren’t we require multiple agentic passes with templates to assist the model and audits to catch regressions while also enabling a human verification pass. We can go a bit deeper on the experience here too because we might want to recompose the parsed labs in different contexts, for the patient and the doctor. We have an interface to deal with the structured data and can reformat it depending on the needs of the user.

These exercises don’t mean that I can one-shot my way to building a unicorn or foolishly walk into a meeting with any function and perform their job. However, if I’m curious enough and think about what the essence of what a job is, I can teach myself new skills. One-shotting also doesn’t allow you to experience the friction you need to have a healthy learning experience. It’s not always the final output but the process of getting to there which is what is the most important component. You have to consider if you want to always just converge on the training data or truly figure out how you can differentiate yourself.

[At the end of the day, the value isn't in the 'roadmap' itself. It's in the process of roadmapping, which is inherently a discovery process.](https://x.com/simplybastow/status/1168531750190047233)

So contrary to all the rhetoric out there, software engineering is going to be just fine. The job has changed (*it has for everyone frankly)* but the mindset hasn’t. Systems thinking, decomposition and understanding primitives will enable anyone to navigate this ever-changing world going forward.

What problem will you apply this framework to? Pick one you have no business being good at yet.
