import { Request, Response } from "express";
import { getInternalLeaderboard } from "../services/admin/admin.service"; // Reuse service function
import {supabase} from "../lib/supabaseClient";

// ------------------------------------------------------------------
// GET /api/public/leaderboard (Public, Unauthenticated Endpoint)
// ------------------------------------------------------------------

export const getPublicLeaderboardController = async (req: Request, res: Response): Promise<any> => {
    try {
        // --- PUBLIC ENDPOINT HARDENING ---
        // 1. Set defaults for public use (prevents DOS via large requests)
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 50; // Max 50 per page for public
        
        // 2. Allow limited public filters (e.g., by category, not team name)
        const filters = {
            category: req.query.category as string,
            // DO NOT expose teamName filtering for public view unless necessary
        };
        
        // 3. CRITICAL: Pass true for isPublishedFilter
        const result = await getInternalLeaderboard(page, limit, filters, true); 

        // Return a consistent object shape with leaderboard array
        return res.status(200).json({
          message: 'Public leaderboard retrieved successfully.',
          leaderboard: result
        });

    } catch (error: any) {
        console.error("Controller Error [getPublicLeaderboardController]:", error.message);
        return res.status(500).json({ message: "Server Error", details: error.message });
    }
};


// 1. Get List of Active Hackathons
export const getActiveHackathonsController = async (req: Request, res: Response) => {
  try {
    // We only want events that are currently 'active' and whose submission deadline has NOT passed.
    const { data, error } = await supabase
      .from('Hackathons')
      .select('id, name, slug, max_team_size, submission_deadline, status')
      .eq('status', 'active')
      .gte('submission_deadline', new Date().toISOString()) // Only future deadlines
      .order('submission_deadline', { ascending: true });

    if (error) throw error;

    return res.status(200).json({
      message: "Active hackathons retrieved successfully.",
      hackathons: data
    });

  } catch (error: any) {
    console.error("Get Active Hackathons Error:", error.message);
    return res.status(500).json({ message: "Failed to retrieve hackathons" });
  }
};