/**
 * Concrete agent-loop plugin: creates scoped ReactLoopAgents, publishes them
 * through the agent/session registries, and owns their ordered teardown.
 *
 * @module @deepseek-ai/dsh-agent-loop
 */
import type { Volatile } from '@deepseek-ai/cosmokit';
import { Context, Service } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { DEFAULT_MAX_PARALLEL_TOOL_CALLS } from './constants.ts';
declare module '@deepseek-ai/cordis' {
    interface Context {
        agentLoop: AgentLoop;
    }
}
export { DEFAULT_MAX_PARALLEL_TOOL_CALLS };
/** Agent-loop plugin configuration. */
export interface Config {
    /**
     * Maximum parallel-safe calls in flight per agent step. `1` is serial;
     * omission defaults to {@link DEFAULT_MAX_PARALLEL_TOOL_CALLS}.
     */
    maxParallelToolCalls: Volatile<number>;
    /**
     * Ignored at startup. Falsy values and empty arrays are silent. Other values produce one warning per load.
     * @deprecated Create and resume Agents through `ctx.agents`.
     */
    agents?: unknown;
}
/** Concrete agent driver service that registers its creation factory on `ctx.agents`. */
export declare class AgentLoop extends Service {
    static inject: string[];
    /** Runtime schema for the parallel-call budget and the deprecated startup configuration. */
    static Config: z<{
        maxParallelToolCalls?: number;
        agents?: unknown;
    }, Config>;
    /** Validated configuration owned by the agent-loop service. */
    readonly config: Config;
    private readonly ownership;
    /** Plain holder prevents Cordis from re-tracing the factory's dependency context through a caller shadow. */
    private readonly runtime;
    private readonly factory;
    private modelProjectionHandle;
    private inboxProjectionHandle;
    constructor(ctx: Context, config: Config);
    protected [Service.init](): Promise<void>;
    /**
     * Own initialization and teardown from an acquired Session to a published Agent.
     * Registers factory teardown and caller cancellation before constructing the scope.
     * Failed initialization drains cleanup while retaining stored events and inbox input.
     * @param ownerCtx - caller context that owns the Agent lifecycle.
     * @param options - acquired Session and its data, loop options, start source, setup, and cancellation.
     * @returns the initialized Agent and its shared disposer.
     */
    private initializeAgent;
    /** Forward caller, owner and factory cancellation until the data service hands over a writer. */
    private acquireSessionData;
    /** Own the writer through Session preparation, then transfer it to the Agent lifecycle. */
    private startAgent;
}
export default AgentLoop;
//# sourceMappingURL=index.d.ts.map