/**
 * Vultr Serverless Inference route facts for @local/vultr-credits.
 *
 * Pure data + one builder, kept free of harness imports so the seed payload can
 * be asserted directly (see _build/verify-vultr-credits.mjs).
 *
 * The table was generated from the profile configuration the user verified
 * working in DSH (session 55622df1 + live checks 2026-12-17): real ids from
 * GET https://api.vultrinference.com/v1/models (text-output chat models only),
 * descriptions with the endpoint's own per-1M prices, and the compat flags the
 * endpoint requires (no developer role, no reasoning-effort parameter).
 *
 * The seed WRITES this profile only when no `vultr` route exists in the
 * llm-pi-ai user layer — an already-configured route is never touched.
 *
 * @license MIT
 */

/** llm-pi-ai settings key of the provider card on Settings -> Models. */
export const ROUTE_KEY = 'vultr'
export const VULTR_ROUTE = {
  "displayName": "Vultr Cloud Inference",
  "apiKeyEnv": "VULTR_API_KEY",
  "api": "openai-completions",
  "baseURL": "https://api.vultrinference.com/v1",
  "compat": {
    "supportsDeveloperRole": false,
    "supportsReasoningEffort": false
  },
  "models": [
    {
      "id": "deepseek-v4.1-flash-1214",
      "name": "DeepSeek V4.1 Flash 1214",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Mixture-of-experts model with a 1M-token context, reasoning, and tool calling. Input $0.150 / Output $0.600 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "deepseek-v4.1-flash-1214:free",
      "name": "DeepSeek V4.1 Flash 1214 (free)",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Mixture-of-experts model with a 1M-token context, reasoning, and tool calling. Free tier.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "glm-5.3",
      "name": "GLM 5.3",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Post-trained for substantially stronger complex coding and long-horizon agentic work across a 1M-token context. Input $0.750 / Output $3.000 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "glm-5.3-flash",
      "name": "GLM 5.3 Flash",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Z.ai's natively multimodal MoE for fast, low-cost coding and agentic work over a 1M-token context. Input $0.100 / Output $0.350 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "inkling-2-mini",
      "name": "Inkling 2 Mini",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Thinking Machines' looped multimodal MoE with a 1M-token context, reasoning, vision, and tool calling. Input $0.080 / Output $0.300 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "kimi-k3.1-pro",
      "name": "Kimi K3.1 Pro",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Moonshot AI's Kimi K3.1 Pro, served from Nota AI's Global-Pruned-30 checkpoint, 1M-token context, reasoning, tool calling and image input. Input $0.900 / Output $5.000 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "mimo-v2.6-flash",
      "name": "MiMo V2.6 Flash",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Xiaomi's efficiency-balanced MoE with a 1M-token context, reasoning, and tool calling. Input $0.100 / Output $0.250 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "mimo-v2.6-pro",
      "name": "MiMo V2.6 Pro",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Xiaomi's flagship MoE with a 1M-token context, reasoning, and tool calling. Input $0.400 / Output $0.800 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "minimax-m3.1-flash",
      "name": "MiniMax M3.1 Flash",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "MiniMax M3 rebuilt for speed: sparse attention, quantization-aware training and a 1M-token context for agentic coding and long documents. Input $0.150 / Output $0.600 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "nemotron-3-nano-omni",
      "name": "Nemotron 3 Nano Omni",
      "contextWindow": 262144,
      "maxTokens": 262144,
      "description": "Unified video, audio, image, and text understanding for enterprise Q&A, summarization, and document intelligence. Input $0.100 / Output $0.250 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "nemotron-3.5-content-safety",
      "name": "Nemotron 3.5 Content Safety",
      "contextWindow": 131072,
      "maxTokens": 131072,
      "description": "Small multimodal, multilingual moderation model that classifies prompts, images, and responses against safety policies. Input $0.050 / Output $0.150 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "qwen3.8-27b",
      "name": "Qwen 3.8 27B",
      "contextWindow": 262144,
      "maxTokens": 262144,
      "description": "Compact dense vision-language model with flexible thinking and strong coding and agentic skills. Input $0.150 / Output $1.000 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "qwen3.8-flash-next",
      "name": "Qwen 3.8 Flash Next",
      "contextWindow": 262144,
      "maxTokens": 262144,
      "description": "Fast multimodal model with a 262K-token context, reasoning, and tool calling. Input $0.100 / Output $0.200 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "qwen3.8-flash-next:free",
      "name": "Qwen 3.8 Flash Next (free)",
      "contextWindow": 262144,
      "maxTokens": 262144,
      "description": "Fast multimodal model with a 262K-token context, reasoning, and tool calling. Free tier.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "qwen4-35b-a3b",
      "name": "Qwen 4 35B A3B",
      "contextWindow": 1048576,
      "maxTokens": 1048576,
      "description": "Efficient mixture-of-experts vision-language model with a 1M-token context, flexible thinking and strong agentic skills. Input $0.060 / Output $0.360 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    },
    {
      "id": "raon-1-mini",
      "name": "Raon-1 mini",
      "contextWindow": 262144,
      "maxTokens": 262144,
      "description": "Hybrid-attention MoE with a 262K-token context, reasoning, and tool calling. Input $0.100 / Output $0.300 per 1M tokens.",
      "input": [
        "text",
        "image"
      ]
    }
  ]
}

/**
 * The provider profile one seed write carries: endpoint, wire protocol,
 * display name, credential reference, compat flags, and the model list.
 * Deep-cloned per call so a caller can never mutate the table.
 * @returns {object} a PiAiProviderProfile-shaped plain object.
 */
export function buildVultrRouteProfile() {
  return {
    ...VULTR_ROUTE,
    compat: { ...VULTR_ROUTE.compat },
    models: VULTR_ROUTE.models.map((model) => ({ ...model, input: [...model.input] })),
  }
}
