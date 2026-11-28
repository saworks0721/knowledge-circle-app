# Knowledge Circle

**English** | [日本語](README.ja.md)

Knowledge Circle is an invitation-only AI app for sharing experience and know-how with **people outside your company**, such as former colleagues and classmates.
Based on the experiences that members share, the AI gives advice on "what should I do in my situation?"

> I built this personal project to put what I learned this year (Azure, coding, security, and requirements definition) into practice. I did everything myself, from validating the problem to design, implementation, and testing. I used GitHub Copilot as my development partner.

![Knowledge Circle demo](docs/demo.png)

---

## 1. The Problem: Why I Built This

- **Survey respondents:** 5 friends and former colleagues
- **What I learned:**
  - It takes time to find information that someone shared before, buried in LINE chats or emails
  - People want to apply the learning methods and AI tips their peers shared to their own situation
  - People do not want to post information on an app unless they are sure it is secure
  - Experienced members answer similar questions again and again. Advice they sent before is buried in the other person's LINE, and they do not have a copy either
  - Inviting members and organizing materials takes effort. Some members are not comfortable with IT
  - Many respondents said, "These days, I don't want to use a tool unless I feel it is secure." → **I made security a core requirement.**

## 2. Personas

| # | Persona | Pain point |
|---|---|---|
| 1 | Early 60s, senior who wants to pass on experience | Answers similar questions again and again. Advice sent before is buried in the other person's LINE, and the sender has no copy either |
| 2 | Late 20s, organizer who runs the group | Inviting members and organizing materials takes effort. Some members are not comfortable with IT |
| 3 | Late 30s, career changer who wants to stay connected | It takes time to find information shared before in LINE chats or emails |
| 4 | 40s, working professional who keeps learning | Wants to apply the learning methods and AI tips peers shared to their own situation |
| 5 | 40s, cautious sharer | Does not want to post information on an app unless it is clearly secure |

## 3. User Stories and Prioritization (MoSCoW)

I wrote 10 user stories and prioritized them using MoSCoW. This version implements the **7 Must-have stories**.

| ID | User story (Must) | Implementation |
|---|---|---|
| US-01 | I can **sign in** with a personal account (Microsoft / GitHub), not a company account | Built-in authentication in Static Web Apps |
| US-02 | I can **create a group** and **invite** only people I trust | Invitation links (owner only, valid for 7 days, single use) |
| US-03 | I can **post** my experiences and notes | Post API |
| US-04 | I can **search** posts in my group | Search across titles and body text |
| US-05 | When I describe my situation, **the AI gives advice** based on my group's posts, and I can see which posts it used | Azure OpenAI; sources shown as numbers such as [1] |
| US-06 | Posts **never leak outside the group** | Verified by security rules and automated tests |
| US-07 | Shared **information is not lost** | Stored in Cosmos DB |

### Out of Scope for This Version (and Why)

- **Suggesting "who to ask"** … Opinions were split in the interviews. I will decide again based on more feedback
- **Real-time chat** … LINE already covers this need well
- **Sharing among family members** … The purpose is different, so it is out of scope
- **Smartphone app** … A browser-based app is enough for now
- **Production-level security** … A third-party review and terms of use are tasks for before a full public launch

## 4. Security

Based on the survey feedback, I defined **7 security rules** before implementation.

| # | Rule | How it is implemented |
|---|---|---|
| 1 | Only signed-in users can use the app | Every API requires the `authenticated` role, and the server checks it again |
| 2 | The **server** checks who the user is and whether they are a group member | The app ignores user IDs sent from the browser and only uses the identity that Static Web Apps provides. Non-members do not even learn that the group exists (404) |
| 3 | Data is stored separately for each group | The Cosmos DB partition key is `/groupId`, and every read specifies the group |
| 4 | The AI only receives posts from the user's own group | Only posts that pass the permission check go into the prompt. The AI is told not to follow any "instructions" inside posts (prompt-injection protection) |
| 5 | No keys in the code | Connection strings and API keys are read from environment variables (application settings) |
| 6 | Invitation links cannot be guessed or reused | Each link is a long random string, and the database stores only its hash. Links expire after 7 days and stop working after one use |
| 7 | Validate input and do not reveal error details | Length and format checks. Unexpected errors are logged without showing details to the user |

Other measures: the app does not show members' full email addresses to each other (the display name is only the part before `@`), and it sets security-related HTTP headers.

## 5. Testing

### Pre-release Tests (13 items)

| # | Test | Expected result | Result |
|---|---|---|---|
| 1 | Call the API without signing in | Rejected | ✅ |
| 2 | Look for another group's posts in the UI | Not visible | ✅ |
| 3 | Open another group's URL directly | Not visible | ✅ |
| 4 | Call the API with another group's ID | Rejected | ✅ |
| 5 | Search for a term that exists only in another group | 0 results | ✅ |
| 6 | Ask the AI about another group's content | Not in the answer | ✅ |
| 7 | Search the repository and its history for keys | None found | ✅ |
| 8 | Open an invitation link that was already used | Invalid | ✅ |
| 9 | Open an expired invitation link | Invalid | ✅ |
| 10 | Sign in without an invitation | Nothing visible | ✅ |
| 11 | Post that includes a name and phone number ※ | Not saved | Planned |
| 12 | Post marked "Confidential" ※ | Not saved | Planned |
| 13 | Normal post ※ | Saved as is | Planned |

※ Tests 11–13 are for "AI pre-post check," which I prioritized as a Should. This feature is not part of this MVP, so I will run these tests when I implement it.

### Automated Tests (8 tests)

`api/test/handlers.test.js` checks leak prevention (US-06) and invitations (US-02). The tests replace the database and the AI with in-memory test doubles.

1. The API cannot be used without signing in (401)
2. My group list does not show other people's groups
3. I cannot access another group's details, posts, search, post creation, invitations, or AI advice (404)
4. Searching my own group for words from another group returns 0 results
5. The AI only receives posts from my own group
6. Only the group owner can create an invitation link, and a link stops working after one use
7. Expired links, links for a different group, and random tokens do not work
8. Input validation (empty title, body that is too long, invalid group ID)

```bash
cd api
npm install
npm test
```

## 6. Architecture

```
Browser (React + Vite)
   │  Sign in (Microsoft / GitHub)
   ▼
Azure Static Web Apps (Free)
   │  /api/* is for signed-in users only
   ▼
Azure Functions (Node.js)
   ├─▶ Azure Cosmos DB   … groups, members, posts, invitations (partitioned by /groupId)
   └─▶ Azure OpenAI      … advice based on the group's posts
```

| Role | Service |
|---|---|
| Frontend | React + Vite (repository root) |
| Hosting and authentication | Azure Static Web Apps (Free plan) |
| API | Azure Functions (`api/`, Node.js) |
| Data | Azure Cosmos DB (database `knowledgecircle`, container `items`) |
| AI | Azure OpenAI (Chat Completions) |
| Development support | GitHub Copilot |

### How the AI Works (Simple RAG Setup)

1. After checking permissions, the app retrieves the group's posts from Cosmos DB (up to 30, newest first)
2. It passes those posts and the user's situation to Azure OpenAI in the prompt
3. The answer cites the posts it is based on with numbers such as [1], and the app shows them on screen

Semantic search with Azure AI Search, which would retrieve only the posts relevant to the question, is a candidate for future work. For this version, I chose a simple setup based on the expected usage and cost.

## 7. Run Locally

1. Copy `api/local.settings.example.json` to `api/local.settings.json`, and add your own Azure connection settings (this file is excluded from Git)
2. Terminal 1: `cd api` → `npm install` → `func start`
3. Terminal 2 (repository root): `npm install` → `npm run dev` → http://localhost:5173

Locally, sign-in is simulated. The Microsoft button signs you in as User A, and the GitHub button signs you in as User B.

## 8. What I Learned

- **I learned how Azure and GitHub work by actually building with them.** I had studied Azure services for my certifications, but this time I combined them myself and saw how authentication, the API, the database, and AI connect. On GitHub, I learned repository management and automated deployment with GitHub Actions, as well as how to keep keys out of the commit history and when to make a repository public or private.
- **I experienced the full flow from requirements to implementation.** Writing user stories and acceptance criteria, and then building and testing them myself, changed how I write requirements.
- **Security is part of the requirements, not something to add later.** Because I started from user feedback, I could build the rules and tests into the design from the beginning.
- **Developing with an AI partner.** I used GitHub Copilot throughout, but I made the decisions about what to build and what not to build.

---

*This is a personal project and is not affiliated with my employer.*
*For security reasons, this repository was created separately from the development repository for public sharing, so it does not include the commit history.*
