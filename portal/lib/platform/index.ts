/**
 * Later milestones, behind the interfaces the portal will use. Every implementation here is a
 * STUB: it reports "not connected" and never pretends to have done something.
 */

/** Allows or blocks an agent's model and tool calls. Plan: Amazon Bedrock AgentCore. */
export interface AgentGateway {
  readonly connected: boolean;
  authorize(call: { appId: string; agentId: string; tool: string; dataLevel: string }): Promise<{ allowed: boolean; reason: string }>;
}

export class NotConnectedError extends Error {
  constructor(service: string) {
    super(`${service} is a stub in this milestone and is not connected`);
  }
}

const refuse = (service: string) => async (): Promise<never> => {
  throw new NotConnectedError(service);
};

export const agentGateway: AgentGateway = { connected: false, authorize: refuse("The agent gateway") };
