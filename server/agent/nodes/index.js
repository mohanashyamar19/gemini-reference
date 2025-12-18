/**
 * Node Exports - Modular LangGraph Nodes
 * 
 * This file re-exports all individual node modules for easy importing.
 * Each node is in its own file following the single responsibility principle.
 */

module.exports = {
    // Memory management (runs first)
    memoryNode: require("./memoryNode"),

    // Router layer (intent classification)
    routerNode: require("./routerNode"),
    chatNode: require("./chatNode"),
    guardrailNode: require("./guardrailNode"),

    // Plan-and-Execute layer
    architectNode: require("./architectNode"),
    planReviewNode: require("./planReviewNode"),
    planReviserNode: require("./planReviserNode"),
    developerNode: require("./developerNode"),
    criticNode: require("./criticNode"),

    // Memory persistence (runs after critic approval)
    saveMemoryNode: require("./saveMemoryNode"),

    // Error recovery
    fallbackNode: require("./fallbackNode")
};

