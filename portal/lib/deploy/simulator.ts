import type { AmplifyPort } from "./types";

/**
 * Stands in for Amplify on a developer's machine. It creates nothing and has no address to give,
 * and the portal labels its deployments "Simulated".
 */
export function createSimulatedPort(stepMs = 1_500): AmplifyPort {
  const gates = new Set<string>();
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, stepMs));
  return {
    ensureApp: wait,
    signInReady: async () => (await wait(), true),
    publishedUrl: async () => "https://simulated.invalid",
    gateState: async (name, environment) => (gates.has(name + environment) ? "on" : "absent"),
    enableGate: async (name, environment) => void gates.add(name + environment),
    upload: async () => (await wait(), "simulated"),
    startDeployment: async () => "simulated",
    deployment: async () => (await wait(), { state: "succeeded", url: "https://simulated.invalid", reason: null }),
    asksForSignIn: async () => true,
  };
}
