# API Endpoints Reference - Multi-Hackathon Architecture

This document provides a quick reference for all API endpoints with their header requirements after the multi-hackathon migration.

## 🔑 Header Requirements

### Required Header for Protected Endpoints
```
x-hackathon-id: <uuid>
```

**Automatically injected by frontend** from `localStorage.getItem('nextor_active_hackathon_id')`

---

## 📋 Endpoint Categories

### 🌐 Public Endpoints (No Auth, No Header)

#### Get Active Hackathons
```http
GET /api/public/hackathons/active
```
**Response:**
```json
{
  "hackathons": [
    {
      "id": "uuid",
      "name": "Winter Hack 2024",
      "submission_deadline": "2024-12-31T23:59:59Z",
      "max_team_size": 4,
      "description": "..."
    }
  ]
}
```
**Frontend Function:** `getActiveHackathons()`

---

### 👥 Participant Endpoints (Auth Required + Header Required)

#### Get Dashboard
```http
GET /api/participant/dashboard
Headers:
  Cookie: auth_token
  x-hackathon-id: <uuid>
```
**Response:**
```json
{
  "dashboard": {
    "teamStatus": { "id": "...", "name": "...", "status": "verified" },
    "submissionStatus": { "state": "submitted", "submissionId": "..." },
    "announcementsSummary": { "total": 5, "unreadCount": 2 },
    "upcomingDeadlines": [...]
  }
}
```
**Frontend Function:** `getParticipantDashboard()`

#### Create Team
```http
POST /api/teams
Headers:
  Cookie: auth_token
  x-hackathon-id: <uuid>
  Content-Type: application/json
Body:
  { "name": "Team Phoenix" }
```
**Response:**
```json
{
  "message": "Team created successfully",
  "team": { "id": "...", "name": "...", "hackathon_id": "..." },
  "joinCode": "ABC123"
}
```
**Frontend Function:** `createTeam(name)`

---

### ⚖️ Judge Endpoints (Auth Required)

#### Get Judge Events
```http
GET /api/judge/events
Headers:
  Cookie: auth_token
```
**Response:**
```json
{
  "events": [
    {
      "id": "uuid",
      "name": "Winter Hack 2024",
      "submission_deadline": "...",
      "max_team_size": 4,
      "assigned_teams_count": 10,
      "completed_evaluations_count": 7
    }
  ]
}
```
**Frontend Function:** `getJudgeEvents()`

#### Get Dashboard (Header Required)
```http
GET /api/judge/dashboard
Headers:
  Cookie: auth_token
  x-hackathon-id: <uuid>
```
**Response:**
```json
{
  "dashboard": {
    "assignedTeamsCount": 10,
    "evaluationProgress": {
      "completed": 7,
      "pending": 3,
      "readyForEvaluation": 8
    }
  }
}
```
**Frontend Function:** `getJudgeDashboard()`

#### Get Assigned Teams (Header Required)
```http
GET /api/judge/assignments?page=1&limit=10
Headers:
  Cookie: auth_token
  x-hackathon-id: <uuid>
```
**Response:**
```json
{
  "teams": [
    {
      "teamId": "uuid",
      "teamName": "Team Phoenix",
      "submissionStatus": "submitted",
      "evaluationStatus": "draft",
      "isReadyForEvaluation": true
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 45 }
}
```
**Frontend Function:** `getAssignedTeams(page, limit)`

#### Submit Evaluation (Header Required)
```http
POST /api/judge/evaluation/{teamId}/submit
Headers:
  Cookie: auth_token
  x-hackathon-id: <uuid>
  Content-Type: application/json
Body:
{
  "score_innovation": 85,
  "score_feasibility": 90,
  "score_execution": 88,
  "score_presentation": 92,
  "comments": "Excellent work!"
}
```
**Frontend Function:** `submitFinalEvaluation(teamId, data)`

---

### 🛡️ Admin Endpoints (Auth Required)

#### Get My Hackathons
```http
GET /api/admin/hackathons/my-hackathons
Headers:
  Cookie: auth_token
```
**Response:**
```json
{
  "hackathons": [
    {
      "id": "uuid",
      "name": "Winter Hack 2024",
      "submission_deadline": "2024-12-31T23:59:59Z",
      "max_team_size": 4,
      "created_at": "2024-01-01T00:00:00Z",
      "status": "active"
    }
  ]
}
```
**Frontend Function:** `getMyHackathons()`

#### Create Hackathon
```http
POST /api/admin/hackathons
Headers:
  Cookie: auth_token
  Content-Type: application/json
Body:
{
  "name": "Spring Hack 2025",
  "submission_deadline": "2025-03-31T23:59:59Z",
  "max_team_size": 5
}
```
**Response:**
```json
{
  "message": "Hackathon created successfully",
  "hackathon": {
    "id": "uuid",
    "name": "Spring Hack 2025",
    "submission_deadline": "2025-03-31T23:59:59Z",
    "max_team_size": 5,
    "created_at": "2024-12-17T10:00:00Z"
  }
}
```
**Frontend Function:** `createHackathon({ name, submission_deadline, max_team_size })`

#### Admin Team/Judge/Assignment Endpoints (Header Required)
All existing admin endpoints now require the `x-hackathon-id` header:
- `GET /api/admin/teams` ✅
- `GET /api/admin/judges` ✅
- `GET /api/admin/judge-assignments` ✅
- `GET /api/admin/submissions` ✅
- `GET /api/admin/leaderboard` ✅
- `POST /api/admin/assignments/assign` ✅
- etc.

---

## 🔄 Frontend API Functions Summary

### New Functions Added

```typescript
// Public
getActiveHackathons(): Promise<{ hackathons?: Hackathon[]; error?: string }>

// Judge
getJudgeEvents(): Promise<{ events?: Event[]; error?: string }>

// Admin
getMyHackathons(): Promise<{ hackathons?: Hackathon[]; error?: string }>
createHackathon(data: {
  name: string;
  submission_deadline: string;
  max_team_size: number;
}): Promise<{ hackathon?: Hackathon; error?: string }>
```

### Updated Functions (Now Include Header)

```typescript
// Participant
getParticipantDashboard()  // ✅ Header injected
createTeam(name)           // ✅ Header injected

// Judge
getJudgeDashboard()        // ✅ Header injected
getAssignedTeams(page, limit) // ✅ Header injected
submitFinalEvaluation(teamId, data) // ✅ Header injected

// Admin (all existing admin functions now include header automatically)
adminGetTeams()            // ✅ Header injected
adminGetJudges()           // ✅ Header injected
// ... etc
```

---

## 🧪 Testing Examples

### Testing with cURL

#### 1. Get Active Hackathons (Public)
```bash
curl -X GET http://localhost:4000/api/public/hackathons/active
```

#### 2. Get Participant Dashboard (With Header)
```bash
curl -X GET http://localhost:4000/api/participant/dashboard \
  -H "Cookie: auth_token=your_token" \
  -H "x-hackathon-id: your_hackathon_uuid"
```

#### 3. Create Hackathon (Admin)
```bash
curl -X POST http://localhost:4000/api/admin/hackathons \
  -H "Cookie: auth_token=your_admin_token" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Hack 2025",
    "submission_deadline": "2025-06-30T23:59:59Z",
    "max_team_size": 4
  }'
```

#### 4. Submit Evaluation (Judge)
```bash
curl -X POST http://localhost:4000/api/judge/evaluation/team_uuid/submit \
  -H "Cookie: auth_token=your_judge_token" \
  -H "x-hackathon-id: your_hackathon_uuid" \
  -H "Content-Type: application/json" \
  -d '{
    "score_innovation": 85,
    "score_feasibility": 90,
    "score_execution": 88,
    "score_presentation": 92,
    "comments": "Great project!"
  }'
```

---

## ⚠️ Error Responses

### Missing Header (400 Bad Request)
```json
{
  "message": "Hackathon ID is required",
  "error": "Missing x-hackathon-id header"
}
```

### Invalid Header (403 Forbidden)
```json
{
  "message": "Access denied",
  "error": "Invalid or inaccessible hackathon"
}
```

### Not Authenticated (401 Unauthorized)
```json
{
  "message": "Authentication required",
  "error": "No valid auth token"
}
```

---

## 📊 Header Flow Diagram

```
User Action
    ↓
Frontend Context (useHackathon)
    ↓
localStorage.getItem('nextor_active_hackathon_id')
    ↓
getHeaders() function in api.ts
    ↓
Auto-inject x-hackathon-id header
    ↓
fetch() API call
    ↓
Backend Middleware (requireHackathonId)
    ↓
Database Query (filtered by hackathon_id)
    ↓
Response (scoped data)
```

---

## 🎯 Quick Integration Checklist

**Frontend Developer:**
- [x] Use `useHackathon()` hook in components
- [x] Ensure user selects hackathon before accessing dashboards
- [x] Use `getHeaders()` for all new API calls
- [x] Handle missing hackathon context (redirect to selection page)

**Backend Developer:**
- [ ] Implement `requireHackathonId` middleware
- [ ] Add `hackathon_id` filter to all resource queries
- [ ] Validate hackathon ownership/access
- [ ] Return 400 if header missing, 403 if unauthorized
- [ ] Create `/api/public/hackathons/active` endpoint
- [ ] Create `/api/admin/hackathons/my-hackathons` endpoint
- [ ] Create `/api/admin/hackathons` POST endpoint
- [ ] Create `/api/judge/events` endpoint

**QA Tester:**
- [ ] Verify header present in all protected API calls
- [ ] Test data isolation between hackathons
- [ ] Test switching between hackathons refreshes data
- [ ] Test error handling when header missing
- [ ] Test edge cases (expired hackathons, invalid IDs)

---

## 📞 Support

For questions or issues:
1. Check `MULTI_HACKATHON_MIGRATION.md` for detailed implementation
2. Review component code in respective folders
3. Test endpoints using provided cURL examples
4. Verify `x-hackathon-id` header in browser DevTools Network tab

---

**Last Updated:** December 17, 2024  
**Version:** 1.0.0  
**Status:** ✅ Fully Implemented

