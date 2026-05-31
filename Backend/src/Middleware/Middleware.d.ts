import { Request, Response, NextFunction } from "express";
interface AuthRequest extends Request {
    userId?: number;
}
export declare const authMiddleware: (req: AuthRequest, res: Response, next: NextFunction) => Response<any, Record<string, any>> | undefined;
export {};
//# sourceMappingURL=Middleware.d.ts.map