const { StateGraph, END, START } = require("@langchain/langgraph");
const { MemorySaver } = require("@langchain/langgraph");
const { AgentState } = require("./state");
const { routerNode, chatNode, guardrailNode, architectNode, planReviewNode, planReviserNode, developerNode, criticNode, fallbackNode, memoryNode, saveMemoryNode } = require("./nodes");
const { createNamespaceLogger } = require("../utils/logger");
const { getSqlJsCheckpointer } = require("../persistence");
const modelService = require("../services/modelService");

const logger = createNamespaceLogger("Graph");


/**
 * Level 5 Plan-and-Execute Agent Graph with Context Management
 * 
 * Architecture:
 * START → Memory (Prune) → Router → Architect (Plan) → Developer (Code) → Critic (Review)
 *                                           ↑                              ↓
 *                                           └──────── (if fails) ─────────┘
 */
class Level5AgentGraph {
    constructor(model, correlationId = null) {
        this.model = model;
        this.correlationId = correlationId;
        this.logger = logger;
    }

    /**
     * Router conditional: decides where to send based on intent
     */
    routeIntent(state) {
        const { intent, correlationId } = state;

        switch (intent) {
            case "CONVERSATIONAL":
                this.logger.debug("Router decision: chat (conversational)", { correlationId });
                return "chat";

            case "IRRELEVANT":
                this.logger.debug("Router decision: guardrail (irrelevant)", { correlationId });
                return "guardrail";

            case "EXCEL_TASK":
            default:
                this.logger.debug("Router decision: architect (Excel task)", { correlationId });
                return "architect";
        }
    }

    /**
     * Conditional router: decides whether to save memory, retry, or end
     */
    shouldContinue(state) {
        const { feedback, iterations, correlationId } = state;

        // If approved, save to memory first
        if (feedback === "APPROVED") {
            this.logger.debug("Router decision: saveMemory (approved)", {
                correlationId,
                iterations
            });
            return "saveMemory";
        }

        // Max iterations reached - end without saving
        if (iterations >= 3) {
            this.logger.debug("Router decision: END (max iterations)", {
                correlationId,
                iterations
            });
            return END;
        }

        // Send back to developer to fix
        this.logger.debug("Router decision: developer (retry)", {
            correlationId,
            iterations
        });
        return "developer";
    }

    /**
     * Error Router: checks if node encountered error
     * Routes to fallback node for error recovery
     */
    checkForError(state) {
        const { status, correlationId } = state;

        if (status === "error") {
            this.logger.warn("Error detected, routing to fallback", { correlationId });
            return "fallback";
        }

        // No error, continue normal flow
        return "continue";
    }

    /**
     * HITL Router: decides what to do after plan review
     */
    routeAfterReview(state) {
        const { userCommand, correlationId } = state;

        if (userCommand === "approve") {
            this.logger.debug("HITL decision: approve -> developer", { correlationId });
            return "developer";
        } else if (userCommand === "edit") {
            this.logger.debug("HITL decision: edit -> reviser", { correlationId });
            return "reviser";
        } else if (userCommand === "reject") {
            this.logger.debug("HITL decision: reject -> END", { correlationId });
            return END;
        }

        // Default: stay in review (shouldn't happen with interruption)
        this.logger.warn("HITL decision: no command, staying in review", { correlationId });
        return "planReview";
    }

    /**
     * Build and compile the graph with HITL support
     */
    build() {
        const workflow = new StateGraph(AgentState)
            // ===== MEMORY MANAGEMENT =====
            .addNode("memory", (state) => memoryNode(state))  // NEW: Context pruning (runs first)

            // ===== ROUTER LAYER =====
            // Use fast tier for quick routing decisions
            .addNode("router", (state) => routerNode(state, modelService.getModelForTask('router')))
            .addNode("chat", (state) => chatNode(state, modelService.getModelForTask('chat')))
            .addNode("guardrail", (state) => guardrailNode(state, modelService.getModelForTask('guardrail')))

            // ===== PLAN-AND-EXECUTE LAYER WITH HITL =====
            // Use strong tier for architect (complex planning)
            .addNode("architect", (state) => architectNode(state, modelService.getModelForTask('architect')))
            .addNode("planReview", (state) => planReviewNode(state))  // HITL pause point (no model needed)
            .addNode("reviser", (state) => planReviserNode(state, modelService.getModelForTask('architect')))  // Use strong tier for revisions
            // Use standard tier for developer and critic
            .addNode("developer", (state) => developerNode(state, modelService.getModelForTask('developer')))
            .addNode("critic", (state) => criticNode(state, modelService.getModelForTask('critic')))
            .addNode("saveMemory", (state) => saveMemoryNode(state))  // Persist to long-term memory
            .addNode("fallback", (state) => fallbackNode(state, modelService.getModelForTask('developer')))  // Error recovery


            // ===== ROUTING LOGIC =====
            // Entry: Always prune context first, then classify intent
            .addEdge(START, "memory")
            .addConditionalEdges("memory", this.checkForError.bind(this), { fallback: "fallback", continue: "router" })

            // Router conditionally routes to chat, guardrail, or architect
            .addConditionalEdges("router", this.routeIntent.bind(this))

            // Fast-path terminals (with error checking)
            .addConditionalEdges("chat", this.checkForError.bind(this), { fallback: "fallback", continue: END })
            .addConditionalEdges("guardrail", this.checkForError.bind(this), { fallback: "fallback", continue: END })

            // HITL workflow edges (with error checking)
            .addConditionalEdges("architect", this.checkForError.bind(this), { fallback: "fallback", continue: "planReview" })
            .addConditionalEdges("planReview", this.routeAfterReview.bind(this))  // User decision routing
            .addConditionalEdges("reviser", this.checkForError.bind(this), { fallback: "fallback", continue: "developer" })

            // Developer -> Critic -> SaveMemory loop (with error checking)
            .addConditionalEdges("developer", this.checkForError.bind(this), { fallback: "fallback", continue: "critic" })
            .addConditionalEdges("critic", this.shouldContinue.bind(this))
            .addEdge("saveMemory", END)  // Save memory then end

            // Fallback always ends the flow
            .addEdge("fallback", END);

        this.logger.info("Level 5 Graph with HITL and Error Handling compiled", {
            correlationId: this.correlationId,
            hasErrorRecovery: true
        });

        // Use durable SqlJs checkpointer (falls back to MemorySaver if issues)
        let checkpointer;
        try {
            checkpointer = getSqlJsCheckpointer();
            // Initialize async
            checkpointer.initialize().catch(err => {
                this.logger.warn("Checkpointer init warning (will retry):", err.message);
            });
            this.logger.info("Using durable SqlJs checkpointer");
        } catch (error) {
            this.logger.warn("Falling back to MemorySaver:", error.message);
            checkpointer = new MemorySaver();
        }

        return workflow.compile({
            checkpointer,
            interruptBefore: ["planReview"]  // Pause before plan review
        });
    }
}

module.exports = { Level5AgentGraph };
