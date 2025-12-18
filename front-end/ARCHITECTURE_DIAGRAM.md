# 🏗️ Multi-Hackathon Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         FRONTEND APPLICATION                         │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                     Root Layout (layout.tsx)                  │  │
│  │                                                                │  │
│  │                 ┌──────────────────────────┐                  │  │
│  │                 │  HackathonProvider       │                  │  │
│  │                 │  - activeHackathonId     │                  │  │
│  │                 │  - setActiveHackathonId()│                  │  │
│  │                 │  - clearHackathon()      │                  │  │
│  │                 └──────────┬───────────────┘                  │  │
│  └────────────────────────────┼──────────────────────────────────┘  │
│                                │                                      │
│  ┌─────────────────────────────┼─────────────────────────────────┐  │
│  │                             ▼                                  │  │
│  │              ALL PAGES (via useHackathon hook)                │  │
│  │                                                                │  │
│  │  ┏━━━━━━━━━━━━━━━┓  ┏━━━━━━━━━━━━━┓  ┏━━━━━━━━━━━━━━━┓      │  │
│  │  ┃  PARTICIPANT  ┃  ┃   ADMIN     ┃  ┃    JUDGE      ┃      │  │
│  │  ┗━━━━━━━━━━━━━━━┛  ┗━━━━━━━━━━━━━┛  ┗━━━━━━━━━━━━━━━┛      │  │
│  │                                                                │  │
│  │  /discover          /hackathons       /events                │  │
│  │  └─Select Event─┐   └─Select Event─┐  └─Select Event─┐      │  │
│  │                 ▼                  ▼                  ▼       │  │
│  │              /dashboard         /admin            /dashboard  │  │
│  │              /teams             /judges           /assignments│  │
│  │              /submission        /teams            /reviews    │  │
│  │                                 /assignments                  │  │
│  │                                 /submissions                  │  │
│  │                                 /leaderboard                  │  │
│  └────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬───────────────────────────────────────┘
                                │
                                │ API Calls (with headers)
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      API LAYER (lib/api.ts)                          │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  getHeaders() Function                                        │  │
│  │                                                                │  │
│  │  1. Read localStorage.getItem('nextor_active_hackathon_id')  │  │
│  │  2. Inject 'x-hackathon-id' header                           │  │
│  │  3. Merge with other headers                                 │  │
│  │  4. Return complete headers object                           │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  API Functions                                                │  │
│  │                                                                │  │
│  │  • getActiveHackathons()      ───┐                           │  │
│  │  • getParticipantDashboard()  ───┼─► Auto-inject header      │  │
│  │  • createTeam()               ───┤                           │  │
│  │  • getJudgeDashboard()        ───┤                           │  │
│  │  • getAssignedTeams()         ───┤                           │  │
│  │  • submitFinalEvaluation()    ───┤                           │  │
│  │  • getMyHackathons()          ───┤                           │  │
│  │  • createHackathon()          ───┤                           │  │
│  │  • getJudgeEvents()           ───┘                           │  │
│  └──────────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬───────────────────────────────────────┘
                                │
                                │ HTTP Requests
                                │ Headers: {
                                │   Cookie: auth_token,
                                │   x-hackathon-id: uuid
                                │ }
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        BACKEND API                                   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Middleware: requireHackathonId                               │  │
│  │                                                                │  │
│  │  1. Extract 'x-hackathon-id' from headers                    │  │
│  │  2. Validate hackathon exists                                │  │
│  │  3. Verify user has access                                   │  │
│  │  4. Attach to req.hackathonId                                │  │
│  │  5. Return 400/403 if invalid                                │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │  Route Handlers                                               │  │
│  │                                                                │  │
│  │  GET  /api/public/hackathons/active                          │  │
│  │  GET  /api/participant/dashboard  ──┐                        │  │
│  │  POST /api/teams                  ──┤                        │  │
│  │  GET  /api/judge/events           ──┤                        │  │
│  │  GET  /api/judge/dashboard        ──┤  Filter by            │  │
│  │  GET  /api/judge/assignments      ──┤  hackathon_id         │  │
│  │  POST /api/judge/evaluation       ──┤                        │  │
│  │  GET  /api/admin/hackathons/my    ──┤                        │  │
│  │  POST /api/admin/hackathons       ──┤                        │  │
│  │  GET  /api/admin/teams            ──┤                        │  │
│  │  GET  /api/admin/judges           ──┘                        │  │
│  └──────────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬───────────────────────────────────────┘
                                │
                                │ Database Queries
                                │ WHERE hackathon_id = :id
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          DATABASE                                    │
│                                                                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │ hackathons   │  │    teams     │  │ submissions  │             │
│  │              │  │              │  │              │             │
│  │ - id         │  │ - id         │  │ - id         │             │
│  │ - name       │  │ - name       │  │ - title      │             │
│  │ - deadline   │  │ - hackathon_id│  │ - team_id    │             │
│  │ - max_size   │  │ - status     │  │ - status     │             │
│  │ - created_at │  └──────────────┘  └──────────────┘             │
│  │ - admin_id   │                                                  │
│  └──────────────┘  ┌──────────────┐  ┌──────────────┐             │
│                     │ evaluations  │  │ assignments  │             │
│                     │              │  │              │             │
│                     │ - id         │  │ - judge_id   │             │
│                     │ - team_id    │  │ - team_id    │             │
│                     │ - judge_id   │  │ - hackathon_id│             │
│                     │ - scores     │  │ - created_at │             │
│                     │ - status     │  └──────────────┘             │
│                     └──────────────┘                                │
└───────────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Data Flow: Participant Journey

```
┌────────────────────────────────────────────────────────────────┐
│ Step 1: LOGIN                                                   │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 2: CHECK CONTEXT                                           │
│                                                                  │
│  Is activeHackathonId in localStorage?                         │
│  ┌─────────────┬─────────────┐                                │
│  │ YES         │ NO          │                                 │
│  ▼             ▼             │                                 │
│  Go to        Go to          │                                 │
│  Dashboard    Discover       │                                 │
└───┬───────────────┬──────────────────────────────────────────┘
    │               │
    │               ▼
    │  ┌────────────────────────────────────────────────────────┐
    │  │ Step 3: DISCOVER PAGE (/participant/discover)          │
    │  │                                                          │
    │  │  GET /api/public/hackathons/active                     │
    │  │  ┌────────────────────────────────────┐                │
    │  │  │ ┏━━━━━━━━━━━━┓  ┏━━━━━━━━━━━━┓    │                │
    │  │  │ ┃ Winter Hack ┃  ┃ Spring Hack┃    │                │
    │  │  │ ┃ Max: 4     ┃  ┃ Max: 5     ┃    │                │
    │  │  │ ┃ 15 days ⏰ ┃  ┃ 45 days    ┃    │                │
    │  │  │ ┃  [SELECT]  ┃  ┃  [SELECT]  ┃    │                │
    │  │  │ ┗━━━━━━━━━━━━┛  ┗━━━━━━━━━━━━┛    │                │
    │  │  └────────────────────────────────────┘                │
    │  │                                                          │
    │  │  User clicks [SELECT]                                   │
    │  │  ↓                                                       │
    │  │  setActiveHackathonId(hackathon.id)                    │
    │  │  ↓                                                       │
    │  │  localStorage.setItem('nextor_active_hackathon_id', id)│
    │  └──────────────────────┬───────────────────────────────────┘
    │                         │
    ├─────────────────────────┘
    │
    ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 4: DASHBOARD (/participant/dashboard)                     │
│                                                                  │
│  useEffect(() => {                                             │
│    if (!activeHackathonId) redirect('/participant/discover')  │
│  })                                                             │
│                                                                  │
│  GET /api/participant/dashboard                                │
│  Headers: {                                                     │
│    x-hackathon-id: <from localStorage>                        │
│  }                                                              │
│  ↓                                                              │
│  Response: Dashboard data for selected hackathon              │
└────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Data Flow: Admin Journey

```
┌────────────────────────────────────────────────────────────────┐
│ Step 1: LOGIN (as admin)                                        │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 2: MY HACKATHONS (/admin/hackathons)                      │
│                                                                  │
│  GET /api/admin/hackathons/my-hackathons                       │
│                                                                  │
│  ┌───────────────────────────────────────────────┐             │
│  │  My Hackathons                [Create New +]  │             │
│  │                                                │             │
│  │  ┏━━━━━━━━━━━━━━━━━━━━━━━┓                    │             │
│  │  ┃ Winter Hack 2024      ┃ [Active]          │             │
│  │  ┃ Deadline: 2024-12-31  ┃                    │             │
│  │  ┃ Teams: 45  Max: 4     ┃                    │             │
│  │  ┃                       ┃                    │             │
│  │  ┃ [Enter Manager Mode] ┃ ◄─────── Click    │             │
│  │  ┗━━━━━━━━━━━━━━━━━━━━━━━┛                    │             │
│  │                                                │             │
│  │  ┏━━━━━━━━━━━━━━━━━━━━━━━┓                    │             │
│  │  ┃ Spring Hack 2025      ┃ [Ended]           │             │
│  │  ┃ ...                   ┃                    │             │
│  │  ┗━━━━━━━━━━━━━━━━━━━━━━━┛                    │             │
│  └───────────────────────────────────────────────┘             │
│                                                                  │
│  Click [Enter Manager Mode]                                    │
│  ↓                                                               │
│  setActiveHackathonId(hackathon.id)                            │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 3: ADMIN DASHBOARD (/admin)                               │
│                                                                  │
│  All management actions now scoped to selected hackathon:      │
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │   Judges    │  │   Teams     │  │ Assignments │            │
│  │   [View]    │  │   [View]    │  │   [View]    │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
│                                                                  │
│  GET /api/admin/teams                                          │
│  Headers: { x-hackathon-id: <selected_id> }                   │
│  ↓                                                              │
│  Returns only teams for "Winter Hack 2024"                    │
└────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Data Flow: Judge Journey

```
┌────────────────────────────────────────────────────────────────┐
│ Step 1: LOGIN (as judge)                                        │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 2: MY EVENTS (/judge/events)                              │
│                                                                  │
│  GET /api/judge/events                                         │
│                                                                  │
│  ┌───────────────────────────────────────────────┐             │
│  │  My Judging Events                            │             │
│  │                                                │             │
│  │  ┏━━━━━━━━━━━━━━━━━━━━━━━┓                    │             │
│  │  ┃ Winter Hack 2024      ┃ [Active]          │             │
│  │  ┃ Assigned: 10 teams    ┃                    │             │
│  │  ┃ Completed: 7/10 (70%) ┃                    │             │
│  │  ┃ ▓▓▓▓▓▓▓░░░ 70%        ┃                    │             │
│  │  ┃ [View Assignments]    ┃ ◄─────── Click    │             │
│  │  ┗━━━━━━━━━━━━━━━━━━━━━━━┛                    │             │
│  │                                                │             │
│  │  ┏━━━━━━━━━━━━━━━━━━━━━━━┓                    │             │
│  │  ┃ Spring Hack 2025      ┃ [Active]          │             │
│  │  ┃ Assigned: 8 teams     ┃                    │             │
│  │  ┃ Completed: 2/8 (25%)  ┃                    │             │
│  │  ┃ [View Assignments]    ┃                    │             │
│  │  ┗━━━━━━━━━━━━━━━━━━━━━━━┛                    │             │
│  └───────────────────────────────────────────────┘             │
│                                                                  │
│  Click [View Assignments]                                      │
│  ↓                                                               │
│  setActiveHackathonId(event.id)                                │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Step 3: JUDGE DASHBOARD (/judge/dashboard)                     │
│                                                                  │
│  GET /api/judge/assignments                                    │
│  Headers: { x-hackathon-id: <selected_id> }                   │
│  ↓                                                              │
│  Returns only teams for "Winter Hack 2024"                    │
│                                                                  │
│  ┌──────────────────────────────────────────┐                  │
│  │ Assigned Teams                           │                  │
│  │                                           │                  │
│  │ • Team Phoenix    [Submitted] [Evaluate] │                  │
│  │ • Team Dragon     [Submitted] [Evaluate] │                  │
│  │ • Team Eagle      [Draft]     [Wait]     │                  │
│  └──────────────────────────────────────────┘                  │
└────────────────────────────────────────────────────────────────┘
```

---

## 🗂️ File Structure

```
front-end/
├── app/
│   ├── layout.tsx                    ← MODIFIED (Added HackathonProvider)
│   │
│   ├── participant/
│   │   ├── discover/
│   │   │   └── page.tsx              ← NEW (Hackathon selection)
│   │   └── dashboard/
│   │       └── page.tsx              ← MODIFIED (Context check)
│   │
│   ├── admin/
│   │   ├── layout.tsx                ← MODIFIED (Nav link)
│   │   ├── page.tsx                  ← MODIFIED (Context check)
│   │   └── hackathons/
│   │       └── page.tsx              ← NEW (Hackathon management)
│   │
│   └── judge/
│       ├── dashboard/
│       │   └── page.tsx              ← MODIFIED (Context check)
│       └── events/
│           └── page.tsx              ← NEW (Event selection)
│
├── lib/
│   ├── HackathonContext.tsx          ← NEW (Global context)
│   └── api.ts                        ← MODIFIED (Header injection)
│
├── MULTI_HACKATHON_MIGRATION.md      ← NEW (Complete guide)
├── API_ENDPOINTS_REFERENCE.md        ← NEW (API docs)
├── MIGRATION_SUMMARY.md              ← NEW (Summary)
└── ARCHITECTURE_DIAGRAM.md           ← NEW (This file)
```

---

## 🔐 Security Flow

```
┌────────────────────────────────────────────────────────────────┐
│ Frontend: User selects hackathon                                │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ localStorage: Store hackathon ID                                │
│  - Key: 'nextor_active_hackathon_id'                           │
│  - Value: UUID (non-sensitive)                                 │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ API Call: Include x-hackathon-id header                        │
│  - Auto-injected by getHeaders()                               │
│  - Sent with every protected request                           │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Backend Middleware: Validate                                    │
│  1. Check header exists ──────────► 400 if missing            │
│  2. Validate UUID format ─────────► 400 if invalid            │
│  3. Check hackathon exists ───────► 404 if not found          │
│  4. Verify user access ───────────► 403 if denied             │
│  5. Attach to request ────────────► Continue                   │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Database Query: Filter by hackathon_id                         │
│  - WHERE hackathon_id = req.hackathonId                        │
│  - Prevents cross-event data leaks                             │
│  - Returns only scoped data                                    │
└────────────────┬───────────────────────────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────────────────────────┐
│ Response: Scoped data returned to frontend                     │
└────────────────────────────────────────────────────────────────┘
```

---

## 📊 State Management Flow

```
┌───────────────────────────────────────────────────────────────┐
│                     HackathonContext                           │
│                                                                 │
│  State:                                                        │
│  ┌──────────────────────────────────────┐                     │
│  │ activeHackathonId: string | null     │                     │
│  └──────────────────────────────────────┘                     │
│                                                                 │
│  Methods:                                                      │
│  ┌──────────────────────────────────────────────────┐         │
│  │ setActiveHackathonId(id: string | null)         │         │
│  │  ├─► Update state                                │         │
│  │  └─► Save to localStorage                        │         │
│  │                                                   │         │
│  │ clearHackathon()                                 │         │
│  │  ├─► Set state to null                           │         │
│  │  └─► Remove from localStorage                    │         │
│  └──────────────────────────────────────────────────┘         │
│                                                                 │
│  Effects:                                                      │
│  ┌──────────────────────────────────────────────────┐         │
│  │ On Mount:                                         │         │
│  │  └─► Load from localStorage                      │         │
│  │                                                   │         │
│  │ On Change:                                        │         │
│  │  └─► Trigger re-renders in consumers             │         │
│  └──────────────────────────────────────────────────┘         │
└───────────────────────────────────────────────────────────────┘
                              │
                              │ Consumed via useHackathon()
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                      │
        ▼                     ▼                      ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Participant │    │    Admin     │    │    Judge     │
│    Pages     │    │    Pages     │    │    Pages     │
└──────────────┘    └──────────────┘    └──────────────┘
```

---

## 🎯 Component Communication

```
                    ┌──────────────────┐
                    │   User Action    │
                    │ (Select Event)   │
                    └────────┬─────────┘
                             │
                             ▼
                ┌────────────────────────┐
                │  setActiveHackathonId()│
                └────────┬───────────────┘
                         │
         ┌───────────────┴───────────────┐
         │                               │
         ▼                               ▼
┌─────────────────┐           ┌──────────────────┐
│   React State   │           │   localStorage   │
│   (Context)     │           │   (Persistent)   │
└────────┬────────┘           └──────────────────┘
         │
         │ Context propagation
         │
    ┌────┴─────────────────────────┐
    │                              │
    ▼                              ▼
┌────────────┐              ┌────────────┐
│  Dashboard │              │   Other    │
│   Pages    │              │   Pages    │
└──────┬─────┘              └──────┬─────┘
       │                           │
       │ useEffect(() => {         │
       │   if (!activeHackathonId) │
       │     redirect()            │
       │   else                    │
       │     loadData()            │
       │ }, [activeHackathonId])   │
       │                           │
       ▼                           ▼
  Load Data                   Load Data
  with Header                 with Header
```

---

## 🚀 Deployment Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      PRODUCTION                              │
└─────────────────────────────────────────────────────────────┘

┌──────────────┐         ┌──────────────┐         ┌──────────────┐
│   Frontend   │         │   Backend    │         │   Database   │
│              │         │              │         │              │
│ Next.js 14   │◄───────►│   Node.js    │◄───────►│  PostgreSQL  │
│ React 18     │  HTTPS  │   Express    │  SQL    │              │
│              │         │              │         │              │
│ Port: 3000   │         │ Port: 4000   │         │ Port: 5432   │
└──────────────┘         └──────────────┘         └──────────────┘
       │                        │
       │                        │
       ▼                        ▼
┌──────────────┐         ┌──────────────┐
│ localStorage │         │ JWT Tokens   │
│ - hackathon_id│        │ - auth_token │
└──────────────┘         └──────────────┘
```

---

**Last Updated:** December 17, 2024  
**Version:** 1.0.0  
**Status:** ✅ Architecture Complete

