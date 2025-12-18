# Quick Start: 3 Backend Fixes Needed

Your frontend is **100% complete** and ready to launch. However, 3 backend bugs are blocking it.

---

## Fix #1: Admin Hackathons Endpoint (5 minutes)

**File**: `nextor-backend/src/controllers/admin/hackathon.controller.ts`

**Find** (around line 54-88):
```typescript
export const getMyHackathonsController = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const adminId = req.user?.id;
    const hackathonId = req.headers['x-hackathon-id'] as string; // ❌ REMOVE THIS

    if (!hackathonId) {  // ❌ REMOVE THIS
      return res.status(400).json({ message: "Hackathon ID is required." });
    }

    const { data, error } = await supabase
      .from('HackathonAdmins')
      .select(`...`)
      .eq('admin_id', adminId)
      .eq('hackathon_id', hackathonId); // ❌ REMOVE THIS LINE
```

**Replace with**:
```typescript
export const getMyHackathonsController = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const adminId = req.user?.id;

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

**Why**: This is a hackathon *selection* endpoint. Admins need to see ALL their hackathons to choose one. Requiring a hackathon ID creates a circular dependency.

---

## Fix #2: Add Judge Events Endpoint (10 minutes)

### Step A: Add Controller

**File**: `nextor-backend/src/controllers/judge/judge.controller.ts`

**Add at the end** (before the final `};`):

```typescript
// GET /api/judge/events (List events where judge is assigned - used for selection)
export const getJudgeEventsController = async (req: AuthenticatedRequest, res: Response): Promise<any> => {
    try {
        const judgeId = req.user!.id;

        if (!judgeId) {
            return res.status(401).json({ message: "Authentication required." });
        }

        // Get all hackathons where this judge has assignments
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

        // Aggregate by hackathon to show one card per event
        const eventsMap = new Map();
        
        data.forEach((assignment: any) => {
            const hackathon = assignment.hackathon;
            if (!hackathon) return;

            if (!eventsMap.has(hackathon.id)) {
                eventsMap.set(hackathon.id, {
                    id: hackathon.id,
                    name: hackathon.name,
                    submission_deadline: hackathon.submission_deadline,
                    status: hackathon.status,
                    max_team_size: hackathon.max_team_size,
                    totalAssignments: 0,
                });
            }
            eventsMap.get(hackathon.id).totalAssignments++;
        });

        const events = Array.from(eventsMap.values());

        return res.status(200).json({
            message: "Judge events retrieved successfully.",
            events: events
        });

    } catch (error: any) {
        console.error("Controller Error [getJudgeEventsController]:", error.message);
        return res.status(500).json({ message: "Failed to retrieve judge events" });
    }
};
```

### Step B: Add Route

**File**: `nextor-backend/src/routes/judge/judge.routes.ts`

**Find** (around line 10):
```typescript
import { getAssignedTeamsController, 
        getJudgeDashboardController, 
        getSubmissionForEvaluationController, 
        ...
```

**Add** `getJudgeEventsController` to imports:
```typescript
import { getAssignedTeamsController, 
        getJudgeDashboardController, 
        getSubmissionForEvaluationController, 
        ...
        getMyReviewsController,
        getJudgeEventsController } from "../../controllers/judge/judge.controller";
```

**Find** (around line 49):
```typescript
// 9. GET /api/judge/my-reviews (List Completed and Draft Reviews)
router.get("/my-reviews", requireJudgeScope, getMyReviewsController);

export default router;
```

**Add this line BEFORE `export default router;`**:
```typescript
// 10. GET /api/judge/events (List Events - No hackathon_id required, this is for selection)
router.get("/events", getJudgeEventsController);

export default router;
```

**Why**: Judges need to see which hackathons they're assigned to before they can select one.

---

## Fix #3: Add Middleware to Participant Dashboard (2 minutes)

**File**: `nextor-backend/src/routes/participant/dashboard.routes.ts`

**Find** (around line 9):
```typescript
router.get("/dashboard", verifyAuthToken, requireRole(["participant"]), getParticipantDashboardController);
```

**Replace with**:
```typescript
import { requireHackathonId } from "../../middlewares/requireHackathon.middleware"; // Add this import at top

router.get("/dashboard", verifyAuthToken, requireRole(["participant"]), requireHackathonId, getParticipantDashboardController);
```

**Why**: Prevents participants from seeing data from other hackathons they're not part of.

---

## Verification

After making these 3 changes, test with curl or Postman:

### Test Fix #1:
```bash
curl -X GET http://localhost:4000/api/admin/hackathons/my-hackathons \
  -H "Cookie: your-admin-cookie-here"
  
# Should return 200 with list of hackathons (no 400 error)
```

### Test Fix #2:
```bash
curl -X GET http://localhost:4000/api/judge/events \
  -H "Cookie: your-judge-cookie-here"
  
# Should return 200 with list of events (not 404)
```

### Test Fix #3:
```bash
curl -X GET http://localhost:4000/api/participant/dashboard \
  -H "Cookie: your-participant-cookie-here"
  
# Should return 400 "Missing required parameter: hackathonId"

# Now with header:
curl -X GET http://localhost:4000/api/participant/dashboard \
  -H "Cookie: your-participant-cookie-here" \
  -H "x-hackathon-id: some-hackathon-uuid"
  
# Should return 200 with dashboard data
```

---

## Done!

After these 3 fixes, the entire multi-hackathon system will work end-to-end. The frontend is already complete and waiting for these backend corrections.

**Total Time**: ~15-20 minutes

