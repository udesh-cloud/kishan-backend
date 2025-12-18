# Backend-Frontend Alignment Issues

## Critical Backend Issues (Need Backend Fixes)

### 1. **CRITICAL**: `/api/admin/hackathons/my-hackathons` - Incorrect Middleware

**Issue**: This endpoint currently requires `x-hackathon-id` header (line 57 in `hackathon.controller.ts`):

```typescript
const hackathonId = req.headers['x-hackathon-id'] as string;
if (!hackathonId) {
  return res.status(400).json({ message: "Hackathon ID is required." });
}
```

**Problem**: This is a "hackathon selection" endpoint. Users call it to GET the list of hackathons they can choose from. Requiring a hackathon ID defeats the purpose - it's a circular dependency.

**Impact**: Admin users cannot load their hackathons page. The frontend can't send an ID it doesn't have yet.

**Required Backend Fix**:
```typescript
// Remove the hackathonId requirement and filter check
export const getMyHackathonsController = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const adminId = req.user?.id;

    // Return ALL hackathons for this admin (no hackathon_id filter)
    const { data, error } = await supabase
      .from('HackathonAdmins')
      .select(`
        hackathon:Hackathons (
          id, name, status, submission_deadline, max_team_size, created_at
        )
      `)
      .eq('admin_id', adminId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const hackathons = data.map((entry: any) => entry.hackathon).filter(Boolean);

    return res.status(200).json({
      message: "Hackathons retrieved successfully.",
      hackathons: hackathons
    });

  } catch (error: any) {
    console.error("Get Hackathons Error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
};
```

---

### 2. **CRITICAL**: `/api/judge/events` - Missing Endpoint

**Issue**: The frontend requires `GET /api/judge/events` to list hackathons where the judge is assigned.

**Problem**: This endpoint does NOT exist in `nextor-backend/src/routes/judge/judge.routes.ts` or the controller.

**Impact**: Judge users cannot see their events page. They get a 404 error.

**Required Backend Fix**: Add this controller to `judge.controller.ts`:

```typescript
export const getJudgeEventsController = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const judgeId = req.user!.id;

    const { data, error } = await supabase
      .from('JudgeAssignments')
      .select(`
        hackathon_id,
        hackathon:Hackathons (
          id, name, submission_deadline, status, max_team_size
        )
      `)
      .eq('judge_id', judgeId);

    if (error) throw error;

    // Aggregate by hackathon
    const eventsMap = new Map();
    data.forEach((assignment: any) => {
      const h = assignment.hackathon;
      if (!h) return;
      if (!eventsMap.has(h.id)) {
        eventsMap.set(h.id, {
          id: h.id,
          name: h.name,
          submission_deadline: h.submission_deadline,
          status: h.status,
          max_team_size: h.max_team_size,
          totalAssignments: 0,
        });
      }
      eventsMap.get(h.id).totalAssignments++;
    });

    return res.status(200).json({
      message: "Judge events retrieved successfully.",
      events: Array.from(eventsMap.values())
    });

  } catch (error: any) {
    console.error("getJudgeEventsController Error:", error.message);
    return res.status(500).json({ message: "Failed to retrieve judge events" });
  }
};
```

And add to `judge.routes.ts`:
```typescript
// Add to imports
import { getJudgeEventsController } from "../../controllers/judge/judge.controller";

// Add route (should NOT require hackathon_id - it's a selection endpoint)
router.get("/events", getJudgeEventsController);
```

---

### 3. **CRITICAL**: `/api/participant/dashboard` - Missing Middleware

**Issue**: According to your requirements, this endpoint should require `x-hackathon-id` header, but the route definition is:

```typescript
router.get("/dashboard", verifyAuthToken, requireRole(["participant"]), getParticipantDashboardController);
```

It's missing the `requireHackathonId` middleware.

**Problem**: The controller references `hackathonId` from the request, but it's never validated or attached by middleware:
```typescript
const hackathonId = (req as any).hackathonId || undefined;
```

**Impact**: Dashboard may return incorrect/mixed data from multiple hackathons.

**Required Backend Fix** in `dashboard.routes.ts`:
```typescript
import { requireHackathonId } from "../../middlewares/requireHackathon.middleware";

router.get(
  "/dashboard",
  verifyAuthToken,
  requireRole(["participant"]),
  requireHackathonId, // Add this
  getParticipantDashboardController
);
```

And update the controller to use the validated hackathonId:
```typescript
const hackathonId = (req as any).hackathonId; // This is now guaranteed to exist
```

---

## Frontend Issues (Can Be Fixed Without Backend Changes)

### 4. `front-end/lib/api.ts` - API Calls Already Fixed ✅

The `getHeaders()` function correctly injects `x-hackathon-id` from localStorage. All API functions use this helper.

### 5. Hackathon Context - Already Implemented ✅

- `HackathonContext.tsx` provides global state management
- Auto-syncs with localStorage
- Used across all role-based layouts

---

## Current Workarounds (Until Backend is Fixed)

### For Issue #1 (Admin Hackathons Endpoint):
**Workaround**: The frontend CANNOT work around this. The backend must be fixed. Currently, admins cannot use the platform.

**Temporary Option**: Hard-code a hackathon ID in localStorage before testing, but this defeats the multi-hackathon purpose.

### For Issue #2 (Judge Events Endpoint):
**Workaround**: Use `/api/judge/assignments` endpoint with `x-hackathon-id` header, but this requires knowing the hackathon ID first - circular dependency. No viable workaround.

### For Issue #3 (Participant Dashboard Middleware):
**Workaround**: The frontend already sends the header via `getHeaders()`. The issue is the backend might not validate it, leading to potential data leakage across hackathons.

---

## Testing Checklist (After Backend Fixes)

- [ ] Admin can load `/admin/hackathons` and see their list
- [ ] Admin can click "Enter Manager Mode" and navigate to `/admin` with context set
- [ ] Admin pages (Teams, Judges, etc.) only show data for the selected hackathon
- [ ] Judge can load `/judge/events` and see assigned hackathons  
- [ ] Judge can select an event and view assignments scoped to that hackathon
- [ ] Participant can load `/participant/discover` and see active hackathons
- [ ] Participant can select a hackathon and see dashboard data scoped to it
- [ ] Switching hackathons refreshes all data correctly

---

## Summary

**3 CRITICAL backend issues block the multi-hackathon feature:**
1. Admin hackathon selection endpoint has wrong validation logic
2. Judge events endpoint doesn't exist
3. Participant dashboard missing hackathon validation middleware

**Without these backend fixes, the frontend cannot be fully tested or used.**

The frontend is already properly implemented and ready to work once the backend issues are resolved.

