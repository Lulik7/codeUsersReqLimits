import {AuthRequest, Roles} from "../utils/libTypes.js";
import {Response, NextFunction} from "express";
import {HttpError} from "../errorHandler/HttpError.js";

// Store request counts per user
const userRequestCounts = new Map<number, {
    count: number,
    resetTime: number
}>();
// number-is key, object is value

// Configuration from environment or defaults
const REQUEST_LIMIT = parseInt(process.env.RATE_LIMIT_USER || "60");
const TIME_WINDOW = parseInt(process.env.RATE_LIMIT_WINDOW_MS || "60000");

export const rateLimitMiddleware = () => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        // Skip rate limiting if user is not authenticated
        if (!req.userId || !req.roles) {
            return next();
        }

        // Check if user has USER role (not PREMIUM_USER or other roles)
        const isUserRole = req.roles.includes(Roles.USER);
        const isPremiumUser = req.roles.includes(Roles.PREMIUM_USER);
        
        // Skip rate limiting for PREMIUM_USER and other non-USER roles
        if (!isUserRole || isPremiumUser) {
            return next();
        }

        const now = Date.now();
        const userId = req.userId;
        
        // Get or create user's request count record
        let userRecord = userRequestCounts.get(userId);
        
        if (!userRecord || now > userRecord.resetTime) {
            // Reset counter for new time window
            userRecord = {
                count: 1,
                resetTime: now + TIME_WINDOW
            };
            userRequestCounts.set(userId, userRecord);
            return next();
        }
        
        // Check if user has exceeded the limit
        if (userRecord.count >= REQUEST_LIMIT) {
            throw new HttpError(403, "requests per minute limit exceeded for USER");
        }
        
        // Increment request count
        userRecord.count++;
        userRequestCounts.set(userId, userRecord);
        
        // Add rate limit headers for client information
        res.setHeader('X-RateLimit-Limit', REQUEST_LIMIT.toString());
        res.setHeader('X-RateLimit-Remaining', (REQUEST_LIMIT - userRecord.count).toString());
        res.setHeader('X-RateLimit-Reset', Math.ceil(userRecord.resetTime / 1000).toString());
        
        next();
    };
}

// Cleanup function to remove old records
setInterval(() => {
    const now = Date.now();
    for (const [userId, record] of userRequestCounts.entries()) {
        if (now > record.resetTime) {
            userRequestCounts.delete(userId);
        }
    }
}, TIME_WINDOW * 2);
