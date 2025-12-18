import { Router } from "express";
import { getPublicLeaderboardController } from "../controllers/public.controller";
import { getActiveHackathonsController } from "../controllers/public.controller";

const router = Router();

// This route uses NO authentication middleware.

// 1. GET /api/public/leaderboard (Get Published Leaderboard)
router.get("/leaderboard", getPublicLeaderboardController); 

// 2. GET /api/public/hackathons/active (Get List of Active Hackathons)
router.get("/hackathons/active", getActiveHackathonsController);

export default router;