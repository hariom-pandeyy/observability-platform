export interface LiveDiagnosticResult {
    url_valid: boolean;
    hostname?: string;
    dns_resolved: boolean;
    dns_address?: string;
    dns_error_code?: string;
    http_reachable: boolean;
    http_status?: number;
    probe_error_code?: string;
    probe_error_message?: string;
    diagnosis_hint: string;
}
/**
 * Perform a lightweight live URL, DNS, and HTTP check on the monitored target
 * so Root-Cause Analysis has concrete failure codes (e.g. ENOTFOUND for typos/fake domains).
 */
export declare function runLiveDiagnosticProbe(targetUrl: string): Promise<LiveDiagnosticResult>;
//# sourceMappingURL=diagnosticProbe.d.ts.map