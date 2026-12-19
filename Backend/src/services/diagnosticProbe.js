"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runLiveDiagnosticProbe = runLiveDiagnosticProbe;
const promises_1 = __importDefault(require("dns/promises"));
/**
 * Perform a lightweight live URL, DNS, and HTTP check on the monitored target
 * so Root-Cause Analysis has concrete failure codes (e.g. ENOTFOUND for typos/fake domains).
 */
async function runLiveDiagnosticProbe(targetUrl) {
    let parsed;
    try {
        parsed = new URL(targetUrl);
    }
    catch {
        return {
            url_valid: false,
            dns_resolved: false,
            http_reachable: false,
            probe_error_code: "ERR_INVALID_URL",
            probe_error_message: `Malformed URL: ${targetUrl}`,
            diagnosis_hint: "The configured monitor URL is malformed or invalid. Correct the URL format (e.g. https://example.com).",
        };
    }
    const hostname = parsed.hostname;
    let dnsAddress;
    let dnsErrorCode;
    try {
        const lookup = await promises_1.default.lookup(hostname);
        dnsAddress = lookup.address;
    }
    catch (err) {
        dnsErrorCode =
            err?.code || "DNS_LOOKUP_FAILED";
        return {
            url_valid: true,
            hostname,
            dns_resolved: false,
            dns_error_code: dnsErrorCode,
            http_reachable: false,
            probe_error_code: dnsErrorCode,
            probe_error_message: err instanceof Error ? err.message : "DNS resolution failed",
            diagnosis_hint: dnsErrorCode === "ENOTFOUND"
                ? `Domain "${hostname}" does not exist or has no DNS records (ENOTFOUND). Most likely a mistyped/wrong website URL or unregistered/expired domain.`
                : `DNS resolution failed for "${hostname}" with ${dnsErrorCode}.`,
        };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
        const res = await fetch(parsed.toString(), {
            method: "GET",
            redirect: "follow",
            signal: controller.signal,
        });
        clearTimeout(timer);
        return {
            url_valid: true,
            hostname,
            dns_resolved: true,
            dns_address: dnsAddress,
            http_reachable: true,
            http_status: res.status,
            diagnosis_hint: res.status >= 400
                ? `DNS resolved to ${dnsAddress}, but server returned HTTP ${res.status} (${res.statusText}).`
                : `Target currently resolves (${dnsAddress}) and responds with HTTP ${res.status}.`,
        };
    }
    catch (err) {
        clearTimeout(timer);
        const cause = err?.cause;
        const code = cause?.code ||
            err?.code ||
            (err instanceof Error && err.name === "AbortError"
                ? "ETIMEDOUT"
                : "FETCH_ERROR");
        const msg = cause?.message || (err instanceof Error ? err.message : "Request failed");
        return {
            url_valid: true,
            hostname,
            dns_resolved: true,
            dns_address: dnsAddress,
            http_reachable: false,
            probe_error_code: code,
            probe_error_message: msg,
            diagnosis_hint: `DNS resolved (${dnsAddress}), but HTTP/TLS connection failed with ${code}: ${msg}`,
        };
    }
}
//# sourceMappingURL=diagnosticProbe.js.map