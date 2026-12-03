import { actionJson, actionOptions } from "@/lib/actions";

/** Tells Blink clients which site URLs are actions: /check, and every shared wallet or token report. */
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: "/check", apiPath: "/api/actions/ice" },
      { pathPattern: "/w/*", apiPath: "/api/actions/ice/a/*" },
      { pathPattern: "/t/*", apiPath: "/api/actions/ice/a/*" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  });
}

export const OPTIONS = actionOptions;
